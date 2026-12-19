import { devices, expect, type Browser, type Page, type ViewportSize } from '@playwright/test';
import type { ElfId } from '../../src/shared/lobby/elves';

/** Page errors and console errors collected since the page was opened. */
const problems = new WeakMap<Page, string[]>();

/** What the page did on the network since it was opened. */
export interface SocketActivity {
  opened: number;
  sent: string[];
}

const activities = new WeakMap<Page, SocketActivity>();

async function openPage(browser: Browser, options: object, path: string): Promise<Page> {
  // An English browser, because the game must start in Polish anyway.
  const context = await browser.newContext({ ...options, locale: 'en-US' });
  const page = await context.newPage();
  const found: string[] = [];
  problems.set(page, found);
  page.on('pageerror', (err) => found.push(err.message));
  page.on('console', (msg) => msg.type() === 'error' && found.push(msg.text()));
  const activity: SocketActivity = { opened: 0, sent: [] };
  activities.set(page, activity);
  page.on('websocket', (socket) => {
    activity.opened++;
    socket.on('framesent', ({ payload }) => activity.sent.push(payload.toString()));
  });
  await page.goto(path);
  return page;
}

export function expectNoProblems(page: Page): void {
  expect(problems.get(page)).toEqual([]);
}

export function socketActivity(page: Page): SocketActivity {
  const activity = activities.get(page);
  if (!activity) throw new Error('the page was not opened with openTv or openPhone');
  return activity;
}

/** The server is shared by all tests, so this waits until the players of the previous test are gone. */
export async function openTv(browser: Browser): Promise<Page> {
  const tv = await openPage(browser, { viewport: { width: 1280, height: 720 } }, '/tv/');
  await expect(tv.getByTestId('tv-counter')).toHaveText('0 / 6');
  return tv;
}

/** `path` is `/phone/` or the path and query from the QR code. */
export function openPhone(
  browser: Browser,
  path: string,
  viewport: ViewportSize = devices['Pixel 7'].viewport,
): Promise<Page> {
  return openPage(browser, { ...devices['Pixel 7'], viewport }, path);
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

/** Takes a free elf on the choice screen and waits until it belongs to this phone. */
export async function takeElf(phone: Page, elf: ElfId): Promise<void> {
  const row = phone.getByTestId(`elf-${elf}`);
  await row.tap();
  await expect(row).toHaveAttribute('aria-pressed', 'true');
}

/** Confirms the elf and waits for the waiting screen. */
export async function tapReady(phone: Page): Promise<void> {
  await phone.getByTestId('ready-button').tap();
  await expect(phone.getByTestId('waiting')).toBeVisible();
}
