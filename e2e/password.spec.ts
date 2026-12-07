import { expect, test } from './coverage';
import { registerAndSetup } from './helpers';

// Password rotation is where data-loss bugs live (the epoch/rewrap schemes). The
// master-password change re-wraps every record key server-side in one
// transaction, so these tests assert the data survives and the old credential
// stops working while the new one takes over.

test('changing the service password re-authenticates under the new one', async ({ page }) => {
  const account = await registerAndSetup(page);

  await page.getByRole('link', { name: 'Settings' }).click();

  const serviceForm = page.locator('form').filter({ hasText: 'Current password' });
  await page.getByRole('button', { name: 'Change service password' }).click();
  await serviceForm.getByLabel('Current password').fill(account.servicePassword);
  await serviceForm.getByLabel('New password').fill('e2e-service-password-2');
  await serviceForm.getByLabel('Repeat the new one').fill('e2e-service-password-2');
  await serviceForm.getByRole('button', { name: 'Update service password' }).click();

  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(page.getByText('Service password changed')).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);

  // the old password is dead
  await page.getByLabel('Username').fill(account.username);
  await page.getByLabel('Password', { exact: true }).fill(account.servicePassword);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Wrong username or password.')).toBeVisible();

  // the new password opens the vault
  await page.getByLabel('Password', { exact: true }).fill('e2e-service-password-2');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/unlock/);
  await page.getByLabel('Master password').fill(account.masterPassword);
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page).toHaveURL(/\/notes/);
});

test('changing the master password keeps records readable', async ({ page }) => {
  test.setTimeout(120_000);

  const account = await registerAndSetup(page);

  // seed data that the rewrap must preserve
  await page.getByRole('button', { name: 'New entry' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Keep me');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Keep me')).toBeVisible();

  await page.getByRole('link', { name: 'Settings' }).click();

  const masterForm = page.locator('form').filter({ hasText: 'Current master password' });
  await page.getByRole('button', { name: 'Change master password' }).click();
  await masterForm.getByLabel('Current master password').fill(account.masterPassword);
  await masterForm.getByLabel('New master password').fill('e2e-master-password-2');
  await masterForm.getByLabel('Repeat the new one').fill('e2e-master-password-2');
  await masterForm.getByRole('button', { name: 'Update master password' }).click();

  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(page.getByText('Master password changed')).toBeVisible({ timeout: 30_000 });

  // the record is still there right after the rewrap
  await page.getByRole('link', { name: 'Vault', exact: true }).click();
  await expect(page.getByText('Keep me')).toBeVisible();

  // lock, then the old master password is rejected and the new one opens it
  await page.reload();
  await expect(page).toHaveURL(/\/unlock/);

  await page.getByLabel('Master password').fill(account.masterPassword);
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByText('Wrong master password.')).toBeVisible();

  await page.getByLabel('Master password').fill('e2e-master-password-2');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page).toHaveURL(/\/notes/);
  await expect(page.getByText('Keep me')).toBeVisible();
});
