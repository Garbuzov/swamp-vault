import { expect, test } from './coverage';
import type { Page } from '@playwright/test';
import { registerAndSetup, useEnglish } from './helpers';

// Regression guards for the keyboard / screen-reader layer: the dialog focus trap,
// the WAI-ARIA tabs keyboard pattern, form errors wired to their inputs with a live
// role, and the password visibility toggle being reachable without a mouse.

const activeInsideDialog = (page: Page) =>
  page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    return dialog !== null && dialog.contains(document.activeElement);
  });

test('dialog traps Tab and returns focus to its trigger', async ({ page }) => {
  await registerAndSetup(page);

  const trigger = page.getByRole('button', { name: 'New entry' });
  await trigger.click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  // on open the hook moves focus to the first control inside the dialog
  await expect.poll(() => activeInsideDialog(page)).toBe(true);

  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('Tab');
    expect(await activeInsideDialog(page)).toBe(true);
  }
  for (let i = 0; i < 5; i += 1) {
    await page.keyboard.press('Shift+Tab');
    expect(await activeInsideDialog(page)).toBe(true);
  }

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('tabs switch with the arrow keys and use a roving tabindex', async ({ page }) => {
  await registerAndSetup(page);

  await page.getByRole('button', { name: 'New entry' }).click();

  const passwordTab = page.getByRole('tab', { name: 'Password' });
  const noteTab = page.getByRole('tab', { name: 'Note' });

  await expect(passwordTab).toHaveAttribute('aria-selected', 'true');
  await expect(passwordTab).toHaveAttribute('tabindex', '0');
  await expect(noteTab).toHaveAttribute('tabindex', '-1');

  await passwordTab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(noteTab).toHaveAttribute('aria-selected', 'true');
  await expect(noteTab).toBeFocused();

  await page.keyboard.press('ArrowLeft');
  await expect(passwordTab).toHaveAttribute('aria-selected', 'true');
  await expect(passwordTab).toBeFocused();
});

test('validation errors are linked to their inputs and announced', async ({ page }) => {
  await useEnglish(page);
  await page.goto('/login');

  // submitting the empty form only triggers client-side validation, no API call
  await page.getByRole('button', { name: 'Sign in' }).click();

  const username = page.getByLabel('Username');
  const password = page.getByLabel('Password', { exact: true });

  await expect(username).toHaveAttribute('aria-invalid', 'true');
  await expect(password).toHaveAttribute('aria-invalid', 'true');

  const describedBy = await username.getAttribute('aria-describedby');
  expect(describedBy).toBeTruthy();

  const error = page.locator(`[id="${describedBy}"]`);
  await expect(error).toHaveAttribute('role', 'alert');
  await expect(error).not.toBeEmpty();
});

test('the password visibility toggle is reachable from the keyboard', async ({ page }) => {
  await useEnglish(page);
  await page.goto('/login');

  const passwordInput = page.locator('input[autocomplete="current-password"]');
  await expect(passwordInput).toHaveAttribute('type', 'password');

  await passwordInput.focus();
  await page.keyboard.press('Tab');

  const eye = page.locator('.input-wrap .eye');
  await expect(eye).toHaveAttribute('aria-label', 'Show password');
  await expect(eye).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(eye).toHaveAttribute('aria-label', 'Hide password');
  await expect(passwordInput).toHaveAttribute('type', 'text');
});
