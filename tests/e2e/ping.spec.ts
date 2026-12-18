import { devices, expect, test, type Browser, type Page } from '@playwright/test';

async function openTv(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  await page.goto('/tv/');
  return page;
}

async function openPhone(browser: Browser): Promise<Page> {
  const context = await browser.newContext(devices['Pixel 7']);
  const page = await context.newPage();
  await page.goto('/phone/');
  return page;
}

test('a phone ping shows on the tv, the other phone is unaffected', async ({ browser }) => {
  const tv = await openTv(browser);
  await expect(tv.getByTestId('tv-status')).toHaveText('Połączono z serwerem');

  const phone1 = await openPhone(browser);
  await expect(phone1.getByTestId('phone-label')).toHaveText('Telefon 1');
  const phone2 = await openPhone(browser);
  await expect(phone2.getByTestId('phone-label')).toHaveText('Telefon 2');
  await expect(phone1.getByTestId('phone-status')).toHaveText('Połączono');
  await expect(tv.getByTestId('tv-phones')).toHaveText('Połączone telefony: 2', { timeout: 1000 });

  const phone2Before = await phone2.locator('main').textContent();
  await phone1.getByTestId('ping-button').tap();
  await expect(tv.getByTestId('tv-notice')).toHaveText('Telefon 1: ping!', { timeout: 1000 });
  await expect(phone1.getByTestId('phone-rtt')).toHaveText(/^Odpowiedź: \d+ ms$/);
  expect(await phone2.locator('main').textContent()).toBe(phone2Before);
  await expect(phone2.getByTestId('phone-rtt')).toHaveText('');

  await phone2.context().close();
  await expect(tv.getByTestId('tv-phones')).toHaveText('Połączone telefony: 1', { timeout: 1000 });
});

test('the ping button becomes usable once connected, with Polish texts', async ({ browser }) => {
  const phone = await openPhone(browser);
  const button = phone.getByTestId('ping-button');
  await expect(button).toBeEnabled();
  await expect(button).toHaveText('Ping');
  expect(await phone.title()).toBe('Zamknięci w Warsztacie');
});

test('/ on the laptop opens the tv page', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/tv\/$/);
  expect(await page.title()).toBe('Zamknięci w Warsztacie');
});
