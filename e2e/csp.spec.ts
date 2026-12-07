import { expect, test } from './coverage';

// Runs against the built SPA served by `vite preview` (npm start, :3000). That
// server applies the production CSP from vite.config.ts. Build with
// VITE_API_URL=/api so the API is same-origin, then stub it: this spec needs no
// database or vault server.
//
// It fails if the bundle regresses to inline scripts, if the served policy
// relaxes script-src with 'unsafe-inline', if Trusted Types is dropped, or if
// any resource or DOM sink is blocked.

const SCRIPT_SRC = "script-src 'self' 'wasm-unsafe-eval'";
const TRUSTED_TYPES = "require-trusted-types-for 'script'";

const ROUTES = [
  { path: '/', ready: 'h1' },
  { path: '/login', ready: 'form' },
  { path: '/register', ready: 'form' },
];

function stubApi(page: import('@playwright/test').Page) {
  return page.route('**/api/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ authenticated: false }),
    }),
  );
}

test.describe('strict CSP', () => {
  for (const route of ROUTES) {
    test(`serves ${route.path} without CSP violations`, async ({ page }) => {
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') consoleErrors.push(message.text());
      });
      page.on('pageerror', (error) => pageErrors.push(error.message));

      await page.addInitScript(() => {
        const violations: string[] = [];
        (window as Window & { __cspViolations?: string[] }).__cspViolations = violations;
        document.addEventListener('securitypolicyviolation', (event) => {
          violations.push(`${event.violatedDirective} ${event.blockedURI}`);
        });
      });
      await stubApi(page);

      const response = await page.goto(route.path);
      expect(response?.status()).toBe(200);

      const csp = response?.headers()['content-security-policy'] ?? '';
      expect(csp).toContain(SCRIPT_SRC);
      expect(csp).toContain(TRUSTED_TYPES);
      expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);

      await expect(page.locator(route.ready).first()).toBeVisible();
      expect(await page.locator('script:not([src])').count()).toBe(0);

      // The fonts are self-hosted: a missing file would fail here instead of
      // silently falling back to Arial.
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.fonts.check('16px Inter'))).toBe(true);

      const violations = await page.evaluate(
        () => (window as Window & { __cspViolations?: string[] }).__cspViolations ?? [],
      );
      expect(violations).toEqual([]);
      expect(consoleErrors).toEqual([]);
      expect(pageErrors).toEqual([]);
    });
  }

  test('a deep link falls back to index.html and redirects to /login', async ({ page }) => {
    await stubApi(page);
    const response = await page.goto('/notes');
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.locator('form')).toBeVisible();
  });

  test('Trusted Types blocks a string-to-innerHTML sink', async ({ page }) => {
    await stubApi(page);
    await page.goto('/');
    const blocked = await page.evaluate(() => {
      const element = document.createElement('div');
      try {
        element.innerHTML = '<b>probe</b>';
        return false;
      } catch {
        return true;
      }
    });
    expect(blocked).toBe(true);
  });
});
