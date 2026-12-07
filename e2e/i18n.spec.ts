import { expect, test } from './coverage';
import { registerAndSetup } from './helpers';

// The UI has two independent axes (language en/ru, flavor plain/swamp). These
// tests pin down that the *rendered* labels follow the chosen combination — the
// bug class where a button showed "Sign out" while the rest of the UI was in
// swamp vocabulary, or a choice silently reset after reload.

test('defaults to Russian for a fresh visitor', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Вход' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Войти' })).toBeVisible();
});

test('swamp vocabulary and Russian switch the labels and survive reload', async ({ page }) => {
  await registerAndSetup(page); // English + plain, on /notes

  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();

  // Enable the swamp flavor: the sign-out label flips to the swamp term.
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('switch', { name: 'Swamp vocabulary' }).click();
  await expect(page.getByRole('button', { name: 'Climb out' })).toBeVisible();

  // Switch the language to Russian: now it is the Russian swamp term.
  await page.getByRole('tab', { name: 'Русский' }).click();
  await expect(page.getByRole('button', { name: 'Выбраться' })).toBeVisible();

  // Reload drops the key (locked) but both preferences come back from
  // localStorage, so the unlock button is the Russian swamp label too.
  await page.reload();
  await expect(page).toHaveURL(/\/unlock/);
  await expect(page.getByRole('button', { name: 'Разгрести мох' })).toBeVisible();
});
