const { test, expect } = require("@playwright/test");

test("muestra Turnstile tras tres fallos y renueva el token después de usarlo", async ({ page }) => {
  test.skip(!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY, "Necesita la clave pública de prueba al compilar el frontend");
  const requests = [];
  await page.route(/challenges\.cloudflare\.com\/turnstile\/v0\/api\.js/, (route) => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: `window.turnstile = {
      render: function(element, options) {
        element.setAttribute('data-turnstile-appearance', options.appearance);
        element.setAttribute('data-turnstile-size', options.size);
        element.setAttribute('data-turnstile-theme', options.theme);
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
      body: JSON.stringify({ detail: "Credenciales inválidas", captcha_required: requests.length >= 3 }),
    });
  });

  await page.goto("/auth/login");
  await page.getByLabel("Correo electrónico").fill("security@example.com");
  await page.getByLabel("Contraseña", { exact: true }).fill("SecurePass_123!");
  const submit = page.getByRole("button", { name: "Entrar" });
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    await submit.click();
    await expect.poll(() => requests.length).toBe(attempt);
    if (attempt < 3) await expect(page.locator('[data-turnstile-appearance="always"]')).toHaveCount(0);
    await expect(submit).toBeEnabled();
  }
  await expect(page.locator('[data-turnstile-appearance="always"]')).toBeAttached();
  await expect(page.locator('[data-turnstile-theme="light"]')).toHaveAttribute('data-turnstile-size', 'flexible');
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect.poll(() => requests.length).toBe(4);
  expect(requests[3].captcha_token).toBe("test-token-1");
  await expect.poll(() => page.evaluate(() => window.turnstileRenders)).toBe(2);
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect.poll(() => requests.length).toBe(5);
  expect(requests[4].captcha_token).toBe("test-token-2");
  await page.setViewportSize({ width: 320, height: 700 });
  await expect(page.locator('[data-turnstile-theme="light"]')).toHaveAttribute('data-turnstile-size', 'compact');
  const dimensions = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  expect(dimensions.page).toBeLessThanOrEqual(dimensions.viewport);
});
