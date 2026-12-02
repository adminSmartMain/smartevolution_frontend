const { test, expect } = require("@playwright/test");
const corsHeaders = {
  "access-control-allow-origin": "http://127.0.0.1:3000",
  "access-control-allow-credentials": "true",
};

test("muestra el formulario de inicio de sesión", async ({ page }) => {
  await page.goto("/auth/login");

  await expect(page).toHaveTitle("Smart Evolution - Inicio de sesión");
  await expect(page.getByRole("heading", { name: "Bienvenido" })).toBeVisible();
  await expect(page.getByLabel("Correo electrónico")).toBeVisible();
  await expect(page.getByLabel("Contraseña", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
  await expect(page.getByRole("link", { name: "¿Olvidaste tu contraseña?" })).toHaveAttribute(
    "href",
    "/auth/forgotPassword"
  );
});

test("mantiene los campos utilizables en una pantalla móvil", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/auth/login");
  const email = page.getByLabel("Correo electrónico");
  const password = page.getByLabel("Contraseña", { exact: true });
  await email.fill("usuario@example.com");
  await password.fill("contraseña123");
  await page.getByRole("button", { name: "Mostrar contraseña" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(password).toHaveValue("contraseña123");
  const metrics = await page.evaluate(() => ({
    pageWidth: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
  }));
  expect(metrics.pageWidth).toBeLessThanOrEqual(metrics.viewportWidth);
  await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
});

test("bloquea doble envío mientras el login está en curso", async ({ page }) => {
  let requests = 0;
  let releaseRequest;
  await page.route("**/api/auth/login", (route) => {
    if (route.request().method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: corsHeaders });
    }
    requests += 1;
    return new Promise((resolve) => {
      releaseRequest = () => resolve(route.fulfill({
        status: 401,
        contentType: "application/json",
        headers: corsHeaders,
        body: JSON.stringify({ detail: "Usuario y/o Contraseña Incorrectos" }),
      }));
    });
  });

  await page.goto("/auth/login");
  await page.locator('input[name="email"]').fill("security@example.com");
  await page.locator('input[name="password"]').fill("SecurePass_123!");
  const submit = page.locator('button[type="submit"]');

  await submit.dblclick();
  await expect(submit).toBeDisabled();
  await expect.poll(() => requests).toBe(1);
  releaseRequest();
  await expect(submit).toBeEnabled();
});
