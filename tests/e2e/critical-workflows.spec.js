const { test, expect } = require("@playwright/test");

const token = (permissions) => {
  const payload = Buffer.from(
    JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, permissions, account_scope: "INTERNAL" })
  ).toString("base64url");
  return `eyJhbGciOiJub25lIn0.${payload}.test-signature`;
};

async function prepareAuthorizedPage(page, permissions) {
  await page.context().addCookies([{ name: "se_csrf", value: "test-csrf", url: "http://127.0.0.1:3000" }]);
  // The UI must render its form independently from production data. Individual
  // submission tests will replace these generic responses with exact fixtures.
  await page.route("**/api/**", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({ error: false, data: [], results: [] }) })
  );
  await page.route("**/api/access-control/me/", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({ data: { permissions } }) })
  );
  await page.route("**/api/auth/token/refresh", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({ access: token(permissions) }) })
  );
  // Customer wizard selectors expect these response shapes even when empty.
  await page.route("**/api/department", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({ data: [] }) })
  );
  await page.route("**/api/country/", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({ data: [] }) })
  );
  await page.route("**/api/broker/", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({ brokers: [] }) })
  );
}

test("cliente: la ruta autorizada carga el formulario de registro", async ({ page }) => {
  await prepareAuthorizedPage(page, ["clients.create"]);
  await page.goto("/customers?register");

  await expect(page.getByText("Registrar Nuevo Cliente")).toBeVisible();
  await expect(page.locator('input[name="document_number"]')).toBeVisible();
});

test("cliente: el asistente marca pasos incompletos y no registra datos vacíos", async ({ page }) => {
  await prepareAuthorizedPage(page, ["clients.create"]);
  await page.goto("/customers?register");

  await page.getByRole("button", { name: "SIGUIENTE" }).click();
  await expect(page.getByText("Información de contacto")).toBeVisible();
  await expect(page.getByText("Incompleto").first()).toBeVisible();
});

test("factura: la ruta autorizada carga el formulario y separa adjuntos de la extracción XML", async ({ page }) => {
  await prepareAuthorizedPage(page, ["bills.create"]);
  await page.goto("/bills/createBill");

  await expect(page.getByText("Creación de Facturas")).toBeVisible();
  await expect(page.getByRole("button", { name: "Seleccionar archivo" })).toBeVisible();
  await expect(page.locator('input[type="file"]').last()).toHaveAttribute("accept", ".pdf,.jpg,.jpeg,.png");
});

test("preoperación: la ruta autorizada carga el formulario de operación", async ({ page }) => {
  await prepareAuthorizedPage(page, ["preoperations.create"]);
  await page.goto("/pre-operations/manage");

  await expect(page.locator("h4.legacy-page-title")).toHaveText("Registrar Operación");
  await expect(page.getByTestId("numero-operacion")).toBeVisible();
});

async function openSummary(page) {
  await prepareAuthorizedPage(page, ["negotiations.update", "negotiations.view"]);
  const pendingAccounts = ["Primero", "Segundo", "Tercero"].map((description, i) => ({
    id: "discount-" + i, description, amount: 100, date: "2026-12-01", updated_at: null,
  }));
  await page.route("**/api/report/negotiationSummary?*", (route) => route.fulfill({ json: { data: {
    id: "summary", opId: "4745", emitter: "Emisor", payer: "Pagador", billId: "FE-001",
    date: "2026-12-01", expectedSummary: { billId: "FE-001", observations: "", manualAdjustment: "0" }, pendingAccounts, hasDetail: true, pendingToDeposit: 700,
    valueToDiscount: 1000, emitterDeposits: [{
      id: "deposit", amount: 30, client: "client", operation: "operation", accountType: "type",
      accountingControls: [{ account: "account", type: "egress" }], state: true, updated_at: null, date: "2026-12-01",
      bank: { id: "bank", description: "Banco" }, accountNumber: "123", beneficiary: "Beneficiario",
    }],
  } } }));
  await page.goto("/administration/negotiation-summary?modify&id=summary&opId=4745");
  await expect(page.locator("#billId")).toHaveValue("001");
}

test("resumen: anular el primer descuento conserva el último y envía la anulación explícita", async ({ page }) => {
  await openSummary(page);
  await page.route("**/api/report/negotiationSummary/summary", (route) => route.fulfill({ json: { error: false } }));
  await page.getByRole("button", { name: "Anular descuento Primero" }).click();
  await page.getByRole("button", { name: "Anular", exact: true }).click();
  await expect(page.getByRole("button", { name: "Anular descuento Tercero" })).toBeVisible();
  const request = page.waitForRequest((req) => req.method() === "PATCH");
  await page.getByRole("button", { name: /MODIFICAR/i }).first().click();
  const payload = (await request).postDataJSON();
  expect(payload.removedPendingAccountIds).toEqual(["discount-0"]);
  expect(payload.pendingAccounts.map((row) => row.id)).toEqual(["discount-1", "discount-2"]);
  expect(payload.expectedPendingAccounts).toHaveLength(3);
  expect(payload.expectedDeposits).toEqual({ deposit: null });
});

test("resumen: un fallo al anular un giro conserva el registro", async ({ page }) => {
  await openSummary(page);
  await page.route("**/api/emitter-deposit/deposit", (route) => route.fulfill({
    status: 409, json: { error: true, message: "El giro cambió" },
  }));
  await page.getByRole("button", { name: "Anular giro Beneficiario" }).click();
  await page.getByRole("button", { name: "Anular", exact: true }).click();
  await expect(page.getByText("El giro cambió").first()).toBeVisible();
  await page.getByRole("button", { name: "Volver", exact: true }).click();
  await expect(page.getByRole("button", { name: "Anular giro Beneficiario" })).toBeVisible();
});

test("resumen: no anuncia éxito ni cierra el giro si la red falla", async ({ page }) => {
  await openSummary(page);
  await page.route("**/api/emitter-deposit/deposit", (route) => route.abort("failed"));
  await page.getByRole("button", { name: "Editar giro Beneficiario" }).click();
  await page.getByRole("button", { name: "Siguiente" }).click();
  await page.getByRole("button", { name: "Siguiente" }).click();
  await page.getByRole("button", { name: /modificar/i }).last().click();
  await expect(page.getByText(/No se pudo confirmar el giro/).first()).toBeVisible();
  await expect(page.getByText("Modificar giro-emisor")).toBeVisible();
  await expect(page.getByText("Giro guardado")).toHaveCount(0);
});
