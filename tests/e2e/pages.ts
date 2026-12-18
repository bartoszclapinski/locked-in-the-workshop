import { devices, expect, type Browser, type Page } from '@playwright/test';

/** Page errors and console errors collected since the page was opened. */
const problems = new WeakMap<Page, string[]>();

async function openPage(browser: Browser, options: object, path: string): Promise<Page> {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const found: string[] = [];
  problems.set(page, found);
  page.on('pageerror', (err) => found.push(err.message));
  page.on('console', (msg) => msg.type() === 'error' && found.push(msg.text()));
  await page.goto(path);
  return page;
}

export function expectNoProblems(page: Page): void {
  expect(problems.get(page)).toEqual([]);
}

/** The server is shared by all tests, so this waits until the players of the previous test are gone. */
export async function openTv(browser: Browser): Promise<Page> {
  const tv = await openPage(browser, { viewport: { width: 1280, height: 720 } }, '/tv/');
  await expect(tv.getByTestId('tv-counter')).toHaveText('0 / 6');
  return tv;
}

/** `path` is `/phone/` or the path and query from the QR code. */
export function openPhone(browser: Browser, path: string): Promise<Page> {
  return openPage(browser, devices['Pixel 7'], path);
}

export async function roomCode(tv: Page): Promise<string> {
  const code = tv.getByTestId('tv-room-code');
  await expect(code).toHaveText(/^\p{Lu}{4}$/u);
  return (await code.textContent()) ?? '';
}

/** Path and query of the address in the QR code; its host is a LAN address the test machine does not have. */
export async function joinPath(tv: Page): Promise<string> {
  const url = new URL((await tv.getByTestId('tv-join-url').textContent()) ?? '');
  return url.pathname + url.search;
}

export async function joinAs(phone: Page, name: string): Promise<void> {
  await phone.getByTestId('name-input').fill(name);
  await phone.getByTestId('join-button').tap();
}
