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

test("preoperación: la ruta autorizada carga el formulario de operación", async ({ page }, info) => {
  await prepareAuthorizedPage(page, ["preoperations.create"]);
  await page.goto("/pre-operations/manage");

  await expect(page.locator("h4.legacy-page-title")).toHaveText("Registrar Operación");
  await expect(page.getByTestId("numero-operacion")).toBeVisible();
  await expect(page.getByTestId("campo-gastoMantenimiento").first()).toBeVisible();
  await page.screenshot({ path: info.outputPath("invoice.png"), fullPage: true });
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

test("resumen: la tabla mantiene sus columnas y acciones durante la carga", async ({ page }, testInfo) => {
  await prepareAuthorizedPage(page, ["negotiations.view", "negotiations.create"]);
  let release;
  const waiting = new Promise(resolve => { release = resolve; });
  await page.route("**/api/report/negotiationSummary**", async route => {
    await waiting;
    await route.fulfill({ json: { count: 0, results: [] } });
  });
  await page.goto("/administration/negotiation-summary/summaryList");
  const toolbar = page.getByRole("search");
  const loading = page.getByRole("status", { name: "Cargando tabla" });
  await expect(loading).toBeVisible({ timeout: 15000 });
  await expect(toolbar.getByRole("link", { name: "Nuevo resumen" })).toHaveAttribute("href", "/administration/negotiation-summary?register");
  const headers = page.locator(".MuiDataGrid-columnHeader");
  const widths = await headers.evaluateAll(items => items.map(item => item.offsetWidth));
  expect(widths.length).toBeGreaterThan(2);
  expect(await loading.locator("> div:first-child > div").evaluateAll(items =>
    items.map(item => item.offsetWidth)
  ).then(all => all.slice(0, widths.length))).toEqual(widths);
  await page.screenshot({ path: testInfo.outputPath("desktop.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(toolbar.getByRole("textbox")).toBeVisible();
  await expect.poll(() => toolbar.evaluate(el => el.getBoundingClientRect().right)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: testInfo.outputPath("mobile.png") });
  release();
  await expect(loading).toHaveCount(0);
  await expect(page.getByText(/No hay resúmenes/)).toBeVisible();
  const picker = toolbar.getByRole("button", { name: /Seleccionar rango|\d{2}\/\d{2}\/\d{4}/ });
  await picker.click();
  const filtered = page.waitForRequest(req => req.url().includes("negotiationSummary?") && req.url().includes("startDate="));
  await page.getByRole("button", { name: "Aplicar" }).click();
  expect(new URL((await filtered).url()).searchParams.get("endDate")).toBeTruthy();
  await expect(page).toHaveURL(/startDate=/);
  await picker.click();
  await page.getByRole("button", { name: "Limpiar", exact: true }).click();
  await expect(page).not.toHaveURL(/startDate=/);
});

for (const [path, permission] of [
  ["/administration/deposit-emitter/depositList", "deposits.view"],
  ["/administration/deposit-investor/depositList", "deposits.view"],
  ["/administration/refund/refundList", "refunds.view"],
  ["/brokers/brokerList", "brokers.view"],
  ["/brochures", "prospects.view"],
  ["/customers/accountList", "client_accounts.view"],
  ["/operations/notifications", "operations.view"],
  ["/operations/electronicSignature", "operations.view"],
]) {
  test("listado adaptable " + path, async ({ page }) => {
    await prepareAuthorizedPage(page, [permission]);
    await page.goto(path);
    const toolbar = page.getByRole("search");
    await expect(toolbar.getByRole("textbox")).toBeVisible({ timeout: 12000 });
    await expect(page.locator(".MuiDataGrid-columnHeaders").first()).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => toolbar.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(page.getByRole("status", { name: "Cargando tabla" })).toHaveCount(0);
  });
}

test("resumen: campos alineados en los pasos del giro y totales", async ({ page }, info) => {
  await page.setViewportSize({ width: 1260, height: 650 });
  await openSummary(page);
  await page.screenshot({ path: info.outputPath("summary.png"), fullPage: true });
  await page.getByRole("button", { name: "Editar giro Beneficiario" }).click();
  const modal = page.locator(".MuiModal-root:visible").last();
  for (let i = 0; i < 3; i++) {
    await expect(modal.getByRole("button", { name: /Siguiente|Modificar/i })).toBeVisible();
    await modal.screenshot({ path: info.outputPath("step" + i + ".png") });
    const bounds = await modal.locator(".MuiTextField-root:visible").evaluateAll(fields =>
      fields.map(el => { const r = el.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }));
    expect(bounds.length).toBeGreaterThanOrEqual(2);
    expect(Math.abs(bounds[0][1] - bounds[1][1])).toBeLessThan(2);
    expect(bounds[0][0] + bounds[0][2] + 10).toBeLessThan(bounds[1][0]);
    expect(await modal.locator("form").evaluate(form => form.scrollWidth <= form.clientWidth)).toBe(true);
    if (i < 2) await modal.getByRole("button", { name: "Siguiente" }).click();
  }
});

test("corredores: identificación y ubicación se alinean en dos columnas", async ({ page }, info) => {
  await prepareAuthorizedPage(page, ["brokers.create"]);
  await page.goto("/brokers?register");
  await expect(page.locator("#document_number")).toBeVisible();
  await page.screenshot({ path: info.outputPath("broker.png"), fullPage: true });
  const fields = page.locator("form .MuiTextField-root");
  for (const index of [0, 2, 4, 6]) {
    const a = await fields.nth(index).boundingBox();
    const b = await fields.nth(index + 1).boundingBox();
    expect(a.x + a.width + 10).toBeLessThan(b.x);
    expect(Math.abs(a.y - b.y)).toBeLessThan(2);
  }
});

test("operaciones: el rango de fechas cabe en el botón", async ({ page }, info) => {
  await prepareAuthorizedPage(page, ["operations.view"]);
  await page.goto("/operations");
  const bar = page.getByRole("search");
  await expect(bar).toBeVisible();
  expect((await bar.boundingBox()).height).toBeLessThan(50);
  await bar.screenshot({ path: info.outputPath("ops.png") });
  const dates = bar.locator(".date-picker button, button:has(svg[data-testid=CalendarTodayIcon])").first();
  await expect(dates).toBeVisible();
  expect(await dates.evaluate(el => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth)).toBe(true);
});
