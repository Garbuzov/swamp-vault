import { expect, test } from './coverage';
import { registerAndSetup } from './helpers';

// Full-stack vault lifecycle. Each test registers its own throwaway account, so
// it never touches real data.

test('register, unlock, create a note and read it back after reload', async ({ page }) => {
  const { masterPassword } = await registerAndSetup(page);

  await page.getByRole('button', { name: 'New entry' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Test note');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Test note')).toBeVisible();

  // Reload drops the in-memory key, so the vault locks again; unlock and verify.
  await page.reload();
  await expect(page).toHaveURL(/\/unlock/);
  await page.getByLabel('Master password').fill(masterPassword);
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByText('Test note')).toBeVisible();
});

test('create, edit, search and delete a password entry', async ({ page }) => {
  await registerAndSetup(page);

  // create a password entry
  await page.getByRole('button', { name: 'New entry' }).click();
  await page.getByLabel('Name', { exact: true }).fill('GitHub');
  await page.getByLabel('Username', { exact: true }).fill('octo');
  await page.getByLabel('Password', { exact: true }).fill('s3cret-password');
  await page.getByLabel('URL', { exact: true }).fill('https://github.com');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('GitHub')).toBeVisible();

  // edit it
  await page.getByText('GitHub').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill('GitHub (work)');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('GitHub (work)')).toBeVisible();

  // search narrows the list
  await page.getByRole('searchbox').fill('does-not-match');
  await expect(page.getByText('GitHub (work)')).toHaveCount(0);

  // delete it
  await page.getByRole('searchbox').fill('work');
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('GitHub (work)')).toHaveCount(0);
});
