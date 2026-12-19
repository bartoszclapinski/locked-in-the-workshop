import { expect, test, type Page } from '@playwright/test';
import { elfColors } from '../../src/client/common/palette';
import {
  FIRST_TILE,
  ROOM,
  SEAT_ENDS,
  STRIP,
  countPixels,
  expectNoProblems,
  joinAs,
  joinPath,
  openPhone,
  openTab,
  openTv,
  roomCode,
  socketActivity,
  startedPair,
  takeElf,
  tapReady,
} from './pages';

const WITHIN_A_SECOND = { timeout: 1000 };

// The server is shared: a phone left open would stay in the lobby of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

test('a reloaded phone is back in the lobby without typing, and never shows the form', async ({
  browser,
}) => {
  const tv = await openTv(browser);
  const ola = await openPhone(browser, await joinPath(tv));
  await joinAs(ola, 'Ola');
  await takeElf(ola, 'strongman');
  await tapReady(ola);

  await ola.addInitScript(() => {
    const lookForForm = (): void => {
      const form = document.querySelector<HTMLElement>('[data-testid="join-form"]');
      if (form && !form.hidden) document.documentElement.dataset.formSeen = 'yes';
    };
    const everything = { subtree: true, childList: true, attributes: true };
    new MutationObserver(lookForForm).observe(document, everything);
  });
  await ola.reload();
  await expect(ola.getByTestId('waiting-name')).toHaveText('Cześć, Ola!');
  await expect(ola.getByTestId('waiting-elf')).toHaveText('Czerwony · Siłacz');
  await expect(ola.getByTestId('returning')).toBeHidden();
  await expect(ola.locator('html')).not.toHaveAttribute('data-form-seen');

  const player = tv.getByTestId('tv-player');
  await expect(player).toHaveText(['Ola']);
  await expect(player).toHaveAttribute('data-connected', 'true');
  await expect(player).toHaveAttribute('data-ready', 'true');
  for (const page of [tv, ola]) expectNoProblems(page);
});

test('a closed page opened again from the QR code goes on from the same tile', async ({ browser }) => {
  const tv = await openTv(browser);
  const path = await joinPath(tv);
  const { ola, kuba } = await startedPair(browser, tv);
  const players = tv.getByTestId('tv-player');
  await ola.getByTestId('arrow-ne').tap();
  await expect(players.nth(0)).toHaveAttribute('data-tile', '4,3', WITHIN_A_SECOND);

  await ola.close();
  await expect(players.nth(0)).toHaveAttribute('data-connected', 'false', WITHIN_A_SECOND);
  const back = await openTab(ola, path);
  await expect(back.getByTestId('pad-elf')).toHaveText('Czerwony · Siłacz');
  await expect(players).toHaveText(['Ola', 'Kuba']);
  await expect(players.nth(0)).toHaveAttribute('data-tile', '4,3');

  await expect(back.getByTestId('pad')).not.toHaveAttribute('inert');
  await back.getByTestId('arrow-ne').tap();
  await expect(players.nth(0)).toHaveAttribute('data-tile', '4,2', WITHIN_A_SECOND);
  for (const page of [tv, back, kuba]) expectNoProblems(page);
});

test('a phone that typed the code returns too, and its browser does not remember the name', async ({
  browser,
}) => {
  const tv = await openTv(browser);
  const phone = await openPhone(browser, '/phone/');
  const code = await roomCode(tv);
  await phone.getByTestId('code-input').fill(code);
  await joinAs(phone, 'Maksymiliana');
  await expect(phone.getByTestId('choose')).toBeVisible();
  await phone.getByTestId('language-button').tap();

  await phone.reload();
  await expect(phone.getByTestId('choose')).toBeVisible();
  await expect(tv.getByTestId('tv-player')).toHaveText(['Maksymiliana']);

  const saved = await phone.evaluate(() => ({ ...localStorage }) as Record<string, string>);
  expect(Object.keys(saved).sort()).toEqual(['language-phone', 'seat']);
  const randomText = expect.any(String) as unknown;
  expect(JSON.parse(saved.seat ?? '')).toEqual({ token: randomText, room: code, page: randomText });
  expect(JSON.stringify(saved)).not.toContain('Maksymiliana');
  for (const page of [tv, phone]) expectNoProblems(page);
});

const SMALL_PHONE = { width: 360, height: 640 };
const MIN_TAP_HEIGHT = 56;

test('a second tab takes the seat, and the first one can take it back with a tap', async ({ browser }) => {
  const tv = await openTv(browser);
  const path = await joinPath(tv);
  const first = await openPhone(browser, path, SMALL_PHONE);
  await joinAs(first, 'Ola');
  await takeElf(first, 'strongman');
  await expect(tv.getByTestId('tv-player')).toHaveText(['Ola']);
  // Writes down every list of players the TV shows from now on.
  await tv.evaluate(() => {
    const lists = new Set<string>();
    const note = (): void => {
      const players = document.querySelectorAll<HTMLElement>('[data-testid="tv-player"]');
      lists.add([...players].map((el) => `${el.textContent} ${el.dataset.connected}`).join());
      document.documentElement.dataset.lists = [...lists].join(' | ');
    };
    note();
    new MutationObserver(note).observe(document.body, { subtree: true, childList: true });
  });

  const second = await openTab(first, path);
  await expect(second.getByTestId('elf-strongman')).toHaveAttribute('aria-pressed', 'true');
  const replaced = first.getByTestId('replaced');
  await expect(replaced).toContainText('Grasz już w innej karcie.');
  const playHere = first.getByTestId('play-here-button');
  await expect(playHere).toHaveText('Graj tutaj');
  await expect(playHere).toBeEnabled();
  const box = await playHere.boundingBox();
  if (!box) throw new Error('the button is not visible');
  expect(box.height).toBeGreaterThanOrEqual(MIN_TAP_HEIGHT);
  expect(box.y + box.height).toBeLessThanOrEqual(SMALL_PHONE.height);
  expect(box.x + box.width).toBeLessThanOrEqual(SMALL_PHONE.width);

  await first.waitForTimeout(1000);
  await expect(replaced).toBeVisible();
  await expect(second.getByTestId('choose')).toBeVisible();

  await playHere.tap();
  await expect(first.getByTestId('elf-strongman')).toHaveAttribute('aria-pressed', 'true');
  await expect(second.getByTestId('replaced')).toBeVisible();
  await second.getByTestId('language-button').tap();
  await expect(second.getByTestId('replaced')).toContainText('You are already playing in another tab.');
  await expect(second.getByTestId('play-here-button')).toHaveText('Play here');

  await expect(tv.locator('html')).toHaveAttribute('data-lists', 'Ola true');
  for (const page of [tv, first, second]) expectNoProblems(page);
});

/** Tells the page that the network is gone; whether each button seen on the pad is disabled at that moment. */
function disabledWhenOffline(phone: Page): Promise<boolean[]> {
  return phone.evaluate(() => {
    window.dispatchEvent(new Event('offline'));
    const buttons = document.querySelectorAll<HTMLButtonElement>('[data-testid="pad"] button');
    return [...buttons].filter((button) => button.offsetParent !== null).map(({ disabled }) => disabled);
  });
}

test('a close-up cannot be closed without a connection, and is closed after the return', async ({
  browser,
}) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  await ola.getByTestId('magnifier-button').tap();
  await expect(ola.getByTestId('close-button')).toBeVisible();

  // The same six and „Zamknij”.
  expect(await disabledWhenOffline(ola)).toEqual(Array(7).fill(true));
  await expect(ola.getByTestId('phone-status')).toHaveText('Połączono');
  await expect(ola.getByTestId('close-up')).toBeHidden();
  await expect(ola.getByTestId('nearby')).toHaveText('Skrzynia');
  await expect(ola.getByTestId('magnifier-button')).toBeEnabled();
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('a phone told that the network is gone stops at once and returns without a tap', async ({ browser }) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const players = tv.getByTestId('tv-player');
  await ola.getByTestId('arrow-ne').tap();
  await expect(players.nth(0)).toHaveAttribute('data-tile', '4,3', WITHIN_A_SECOND);

  // The arrows, the Magnifier and Action.
  expect(await disabledWhenOffline(ola)).toEqual(Array(6).fill(true));
  await expect(ola.getByTestId('phone-status')).toHaveText('Brak połączenia – próbuję ponownie…');

  await expect(ola.getByTestId('arrow-ne')).toBeEnabled();
  await expect(ola.getByTestId('phone-status')).toHaveText('Połączono');
  expect(socketActivity(ola).opened).toBe(2);
  await expect(players.nth(0)).toHaveAttribute('data-tile', '4,3');
  await ola.getByTestId('arrow-ne').tap();
  await expect(players.nth(0)).toHaveAttribute('data-tile', '4,2', WITHIN_A_SECOND);
  await expect(players).toHaveText(['Ola', 'Kuba']);

  // The page is visible again: a new connection at once, although the old one still looks open.
  await ola.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect.poll(() => socketActivity(ola).opened).toBe(3);
  await expect(ola.getByTestId('arrow-ne')).toBeEnabled();
  await expect(players.nth(0)).toHaveAttribute('data-connected', 'true');
  await expect(players.nth(0)).toHaveAttribute('data-tile', '4,2');
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('the tv shows who is napping in the lobby until the seat ends', async ({ browser }) => {
  const tv = await openTv(browser);
  const path = await joinPath(tv);
  const ola = await openPhone(browser, path);
  await joinAs(ola, 'Ola');
  await takeElf(ola, 'strongman');
  await tapReady(ola);
  const kuba = await openPhone(browser, path);
  await joinAs(kuba, 'Kuba');
  await takeElf(kuba, 'tiny');
  const players = tv.getByTestId('tv-player');
  const secondLines = tv.getByTestId('tv-skill');
  await expect(secondLines).toHaveText(['Siłacz', 'Mały']);
  const red = (): Promise<number> => countPixels(tv, FIRST_TILE, elfColors.strongman.css);
  await expect.poll(red).toBeGreaterThan(700);

  await ola.close();
  await expect(secondLines).toHaveText(['Drzemie…', 'Mały'], WITHIN_A_SECOND);
  await expect.poll(red).toBe(0);
  // Still the dimmed tile, not the empty one after the seat has ended.
  expect(await secondLines.allTextContents()).toEqual(['Drzemie…', 'Mały']);
  await expect(players).toHaveText(['Ola', 'Kuba']);
  await expect(players.first()).toHaveAttribute('data-ready', 'false');
  await expect(kuba.getByTestId('elf-strongman')).toBeDisabled();

  await expect(players).toHaveText(['Kuba'], SEAT_ENDS);
  await expect(kuba.getByTestId('elf-strongman')).toBeEnabled();
  for (const page of [tv, kuba]) expectNoProblems(page);
});

test('a napping elf leaves the floor and is dimmed in the strip until it returns', async ({ browser }) => {
  // Many screenshots, and each one is slow without a graphics card.
  test.setTimeout(90_000);
  const tv = await openTv(browser);
  const path = await joinPath(tv);
  const { ola, kuba } = await startedPair(browser, tv);
  const secondLines = tv.getByTestId('tv-skill');
  const { strongman, tiny } = elfColors;
  // Away from the crate, which covers a part of the elf on the starting tile.
  await ola.getByTestId('arrow-ne').tap();
  await expect(tv.getByTestId('tv-player').first()).toHaveAttribute('data-tile', '4,3');
  await expect.poll(() => countPixels(tv, ROOM, strongman.css)).toBeGreaterThan(600);
  await expect.poll(() => countPixels(tv, ROOM, tiny.css)).toBeGreaterThan(600);
  expect(await countPixels(tv, STRIP, tiny.css)).toBeGreaterThan(400);

  await kuba.close();
  await expect(secondLines).toHaveText(['Siłacz', 'Drzemie…'], WITHIN_A_SECOND);
  await expect.poll(() => countPixels(tv, ROOM, tiny.css)).toBe(0);
  expect(await countPixels(tv, STRIP, tiny.css)).toBe(0);
  expect(await countPixels(tv, ROOM, strongman.css)).toBeGreaterThan(600);
  expect(await countPixels(tv, STRIP, strongman.css)).toBeGreaterThan(400);
  await tv.keyboard.press('l');
  await expect(secondLines).toHaveText(['Strongman', 'Napping…']);
  await tv.keyboard.press('l');

  const back = await openTab(kuba, path);
  await expect(back.getByTestId('pad')).toBeVisible();
  await expect(secondLines).toHaveText(['Siłacz', 'Mały'], WITHIN_A_SECOND);
  await expect.poll(() => countPixels(tv, ROOM, tiny.css)).toBeGreaterThan(600);
  expect(await countPixels(tv, STRIP, tiny.css)).toBeGreaterThan(400);
  for (const page of [tv, ola, back]) expectNoProblems(page);
});
