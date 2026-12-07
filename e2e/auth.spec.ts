import { expect, test } from './coverage';
import { registerAndSetup, registerOnly, useEnglish } from './helpers';

// Regression guards for the authentication edges that bit us before: sign-out
// links that did not actually clear the session, and routes that showed the
// wrong screen for the current state (anonymous vs locked vs unlocked).

test('sign out returns to /login and clears the session', async ({ page }) => {
  await registerAndSetup(page);

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);

  // The session cookie is gone: a deep link into the vault bounces to login.
  await page.goto('/notes');
  await expect(page).toHaveURL(/\/login$/);
});

test('switching account from the setup page signs out first', async ({ page }) => {
  await registerOnly(page);

  await page.getByRole('button', { name: 'Use another account' }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto('/notes');
  await expect(page).toHaveURL(/\/login$/);
});

test('switching account from the unlock page signs out first', async ({ page }) => {
  await registerAndSetup(page);

  // Reload drops the in-memory key, so the vault locks while the cookie lives.
  await page.reload();
  await expect(page).toHaveURL(/\/unlock/);

  await page.getByRole('button', { name: 'Use another account' }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto('/notes');
  await expect(page).toHaveURL(/\/login$/);
});

test('a locked visitor deep-linking into the vault is sent to /unlock', async ({ page }) => {
  await registerAndSetup(page);
  await page.reload();
  await expect(page).toHaveURL(/\/unlock/);

  await page.goto('/settings');
  await expect(page).toHaveURL(/\/unlock/);
});

test('a wrong service password is rejected on /login', async ({ page }) => {
  await useEnglish(page);
  await page.goto('/login');
  await page.getByLabel('Username').fill('nobody');
  await page.getByLabel('Password', { exact: true }).fill('wrong-password-1');
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page.getByText('Wrong username or password.')).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test('a wrong master password is rejected on /unlock', async ({ page }) => {
  await registerAndSetup(page);
  await page.reload();
  await expect(page).toHaveURL(/\/unlock/);

  await page.getByLabel('Master password').fill('wrong-master-password');
  await page.getByRole('button', { name: 'Unlock' }).click();

  await expect(page.getByText('Wrong master password.')).toBeVisible();
  await expect(page).toHaveURL(/\/unlock$/);
});

test('deleting the account signs out and returns to the landing page', async ({ page }) => {
  await registerAndSetup(page);

  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Delete account' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Delete permanently' }).click();

  // Lands on the public landing page; the account and session are gone.
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('lie at the bottom.')).toBeVisible();

  await page.goto('/notes');
  await expect(page).toHaveURL(/\/login$/);
});
