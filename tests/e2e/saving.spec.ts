import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { loadAdventures } from '../../src/server/adventureFile';
import type { GameServer } from '../../src/server/gameServer';
import { openSaves } from '../../src/server/saves';
import { TEST_ADVENTURE_DIR } from '../../src/server/testServer';
import { startOwnServer } from './ownServer';
import {
  WITHIN_A_SECOND,
  chooseLevel,
  drawn,
  edgesOf,
  expectNoProblems,
  finish,
  openTv,
  readyPair,
  roomCode,
  takeElf,
  takesTaps,
  tapReady,
} from './pages';

// A break between rooms: the server is stopped and started again, and the pages stay open.

const PORT = 3111;
const CODES_ON_HARD = { cellar: '38', hall: '846' };
/** The pages try again every 3 seconds at most. */
const PAGES_ARE_BACK = { timeout: 10_000 };
/** The browser writes it in the console at every try without a server. */
const NO_SERVER = /WebSocket connection to .* failed/;
/** The row on the card between rooms that says that the game is saved, without a total above it. */
const SAVED_ROW = { x: 360, y: 434, width: 560, height: 33 };
/** Of this row, see `DONE_TEXT` in `RoomScene.ts`. */
const SAVED_COLOR = '#404858';

test.use({ baseURL: `http://localhost:${PORT}` });

const adventures = loadAdventures(TEST_ADVENTURE_DIR);
let dir: string;
let server: GameServer;

const startServer = async (): Promise<void> => {
  server = await startOwnServer(PORT, adventures, openSaves(dir, adventures.normal));
};

test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'saves-'));
  await startServer();
});
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
  await server.close();
  rmSync(dir, { recursive: true });
});

const marked = (phone: Page, testId: string, isMarked: boolean): Promise<void> =>
  expect(phone.getByTestId(testId)).toHaveAttribute('aria-pressed', String(isMarked), WITHIN_A_SECOND);

test('after a break the family plays on from the next room', async ({ browser }) => {
  test.setTimeout(90_000);
  const tv = await openTv(browser);
  const code = await roomCode(tv);
  const { ola, kuba } = await readyPair(browser, tv);
  const phones = [ola, kuba];
  for (const phone of phones) await expect(phone.getByTestId('games')).toBeHidden();
  await chooseLevel(ola, 'hard');
  await ola.getByTestId('start-button').tap();
  await takesTaps(ola, 'pad');
  await finish(ola, CODES_ON_HARD.cellar);

  await test.step('the card says that a break is safe', async () => {
    for (const text of ['Zapisano. To dobry moment na przerwę.', 'Saved. A good moment for a break.']) {
      await expect(tv.getByTestId('tv-done-saved')).toHaveText(text);
      await drawn(tv);
      const { left, top, right, bottom } = await edgesOf(tv, SAVED_ROW, SAVED_COLOR);
      expect(left).toBeGreaterThan(SAVED_ROW.x);
      expect(right).toBeLessThan(SAVED_ROW.x + SAVED_ROW.width);
      // In the middle of the screen, and as high as the letters of 24 px are.
      expect(Math.abs((left + right) / 2 - 640)).toBeLessThan(3);
      expect(bottom - top).toBeGreaterThanOrEqual(16);
      await tv.keyboard.press('l');
    }
  });

  await server.close();
  await expect(ola.getByTestId('phone-status')).toContainText('Brak połączenia');
  await startServer();

  await test.step('the pages come back without a tap, to the same code', async () => {
    for (const phone of phones) await expect(phone.getByTestId('choose')).toBeVisible(PAGES_ARE_BACK);
    await expect(tv.getByTestId('tv-counter')).toHaveText('2 / 6', PAGES_ARE_BACK);
    expect(await roomCode(tv)).toBe(code);
    const names = await tv.getByTestId('tv-player').allTextContents();
    expect(names.sort()).toEqual(['Kuba', 'Ola']);
  });

  // Other elves than before. The host is the one whose page came back first.
  await takeElf(ola, 'tiny');
  await takeElf(kuba, 'strongman');
  for (const phone of phones) await tapReady(phone);
  const isOlaHost = await ola.getByTestId('start-button').isVisible();
  const [host, other] = isOlaHost ? [ola, kuba] : [kuba, ola];

  const NEXT = 'Dalej: Testowy korytarz · Trudny';
  await test.step('only the host has the choice, and it is to play on', async () => {
    await expect(host.getByTestId('games')).toBeVisible();
    await marked(host, 'play-on', true);
    await marked(host, 'from-start', false);
    await expect(host.getByTestId('levels')).toBeHidden();
    for (const phone of phones) {
      await expect(phone.getByTestId('level')).toBeVisible();
      await expect(phone.getByTestId('level')).toHaveText(NEXT);
    }
    await expect(other.getByTestId('games')).toBeHidden();
    await expect(other.getByTestId('start-button')).toBeHidden();
    await expect(tv.getByTestId('tv-level')).toHaveText(NEXT);
  });

  await test.step('a new game and back: everybody sees it, and nobody stops being ready', async () => {
    await host.getByTestId('from-start').tap();
    await marked(host, 'from-start', true);
    await marked(host, 'play-on', false);
    await expect(host.getByTestId('levels')).toBeVisible();
    await marked(host, 'level-normal', true);
    for (const line of [tv.getByTestId('tv-level'), other.getByTestId('level')]) {
      await expect(line).toHaveText('Poziom: Normalny', WITHIN_A_SECOND);
    }
    await expect(host.getByTestId('start-button')).toBeEnabled();
    await host.getByTestId('play-on').tap();
    await marked(host, 'play-on', true);
    for (const line of [tv.getByTestId('tv-level'), other.getByTestId('level')]) {
      await expect(line).toHaveText(NEXT, WITHIN_A_SECOND);
    }
    await expect(host.getByTestId('levels')).toBeHidden();
    await expect(host.getByTestId('start-button')).toBeEnabled();
    await expect(other.getByTestId('waiting')).toBeVisible();
  });

  await host.getByTestId('start-button').tap();
  for (const phone of phones) await takesTaps(phone, 'pad');
  await expect(tv.getByTestId('tv-room')).toHaveAttribute('data-room', 'test-hall');
  await finish(kuba, CODES_ON_HARD.hall);
  await expect(tv.getByTestId('tv-done-title')).toHaveText('Korytarz otwarty!');
  await expect(tv.getByTestId('tv-done-total')).toHaveText(/^Razem \d\d:\d\d$/);
  await expect(tv.getByTestId('tv-done-saved')).toHaveCount(1);
  for (const page of [tv, ...phones]) expectNoProblems(page, NO_SERVER);
});
