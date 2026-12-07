import { expect, type Page } from '@playwright/test';

let seq = 0;

/** A throwaway username, unique across parallel workers and calls. */
export function uniqueUsername(prefix = 'e2e'): string {
  seq += 1;
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${seq}-${random}`;
}

/**
 * Pin the UI to English + plain vocabulary via localStorage so every selector in
 * a test is stable regardless of the current default language. Must run before
 * the first `page.goto`, so it is applied through an init script.
 */
export async function useEnglish(page: Page): Promise<void> {
  await page.addInitScript(() => {
    // Seed English only when no explicit choice exists yet, so a test that flips
    // the language through the UI keeps its choice across a reload.
    if (!localStorage.getItem('swamp-vault:language')) {
      localStorage.setItem('swamp-vault:language', 'en');
      localStorage.setItem('swamp-vault:flavor', 'plain');
    }
  });
}

export interface Account {
  username: string;
  servicePassword: string;
  masterPassword: string;
}

/**
 * Full happy path: register a throwaway account, create the master password and
 * land on the unlocked notes page. Leaves the browser on `/notes`.
 */
export async function registerAndSetup(
  page: Page,
  opts: { servicePassword?: string; masterPassword?: string; username?: string } = {},
): Promise<Account> {
  await useEnglish(page);

  const account: Account = {
    username: opts.username ?? uniqueUsername(),
    servicePassword: opts.servicePassword ?? 'e2e-service-password-1',
    masterPassword: opts.masterPassword ?? 'e2e-master-password-1',
  };

  await page.goto('/register');
  await page.getByLabel('Username').fill(account.username);
  await page.getByLabel('Password', { exact: true }).fill(account.servicePassword);
  await page.getByLabel('Repeat password').fill(account.servicePassword);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL(/\/setup/);
  await page.getByLabel('Create a master password').fill(account.masterPassword);
  await page.getByLabel('Confirm master password').fill(account.masterPassword);
  await page.getByRole('button', { name: 'Create the vault' }).click();

  await expect(page).toHaveURL(/\/notes/);
  return account;
}

/** Register only (no master setup), leaving the browser on the `/setup` page. */
export async function registerOnly(
  page: Page,
  opts: { username?: string; servicePassword?: string } = {},
): Promise<string> {
  await useEnglish(page);

  const username = opts.username ?? uniqueUsername();
  const servicePassword = opts.servicePassword ?? 'e2e-service-password-1';

  await page.goto('/register');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(servicePassword);
  await page.getByLabel('Repeat password').fill(servicePassword);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL(/\/setup/);
  return username;
}
