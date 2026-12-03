const { test, expect } = require("@playwright/test");

test("solicita un nuevo token de Turnstile tras un intento rechazado", async ({ page }) => {
  test.skip(!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY, "Necesita la clave pública de prueba al compilar el frontend");
  const requests = [];
  await page.route(/challenges\.cloudflare\.com\/turnstile\/v0\/api\.js/, (route) => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: `window.turnstile = {
      render: function(element, options) {
        window.turnstileRenders = (window.turnstileRenders || 0) + 1;
        var token = 'test-token-' + window.turnstileRenders;
        setTimeout(function() { options.callback(token); }, 10);
        return token;
      },
      remove: function() {}
    };`,
  }));
  await page.route("**/api/auth/login", async (route) => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ detail: "Credenciales inválidas", captcha_required: true }),
    });
  });

  await page.goto("/auth/login");
  await page.getByLabel("Correo electrónico").fill("security@example.com");
  await page.getByLabel("Contraseña", { exact: true }).fill("SecurePass_123!");
  const submit = page.getByRole("button", { name: "Entrar" });
  await submit.click();
  await expect.poll(() => requests.length).toBe(1);
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect.poll(() => requests.length).toBe(2);
  expect(requests[1].captcha_token).toBe("test-token-1");
  await expect.poll(() => page.evaluate(() => window.turnstileRenders)).toBe(2);
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect.poll(() => requests.length).toBe(3);
  expect(requests[2].captcha_token).toBe("test-token-2");
});
