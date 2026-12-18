import { expect, test } from '@playwright/test';

test('/ on the laptop opens the tv page', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/tv\/$/);
  expect(await page.title()).toBe('Zamknięci w Warsztacie');
});
