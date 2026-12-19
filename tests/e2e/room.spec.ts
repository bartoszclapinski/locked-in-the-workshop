import { expect, test } from '@playwright/test';
import { elfColors } from '../../src/client/common/palette';
import {
  KEEN_EAR_PLACE,
  STRONGMAN_PLACE,
  TINY_PLACE,
  countPixels,
  expectNoProblems,
  openTv,
  readyPair,
} from './pages';

// The server is shared: a phone left open would stay in the game of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

const WITHIN_A_SECOND = { timeout: 1000 };

test('start opens the room with every elf on its starting tile', async ({ browser }) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await readyPair(browser, tv);
  await ola.getByTestId('start-button').tap();
  const room = tv.getByTestId('tv-room');
  await expect(room).toBeAttached(WITHIN_A_SECOND);
  await expect(room).toHaveAttribute('data-room', 'packing-room-v1');
  for (const testId of ['tv-room-code', 'tv-counter', 'tv-hint', 'tv-empty']) {
    await expect(tv.getByTestId(testId)).toHaveCount(0);
  }
  const players = tv.getByTestId('tv-player');
  await expect(players).toHaveText(['Ola', 'Kuba']);
  await expect(players.nth(0)).toHaveAttribute('data-elf', 'strongman');
  await expect(players.nth(0)).toHaveAttribute('data-tile', '4,4');
  await expect(players.nth(1)).toHaveAttribute('data-elf', 'tiny');
  await expect(players.nth(1)).toHaveAttribute('data-tile', '5,5');

  const { strongman, tiny, keenEar } = elfColors;
  // Less than the whole elf, because Tiny covers a part of it.
  await expect.poll(() => countPixels(tv, STRONGMAN_PLACE, strongman.css)).toBeGreaterThan(400);
  expect(await countPixels(tv, TINY_PLACE, tiny.css)).toBeGreaterThan(600);
  expect(await countPixels(tv, KEEN_EAR_PLACE, keenEar.css)).toBe(0);
  // Both elves are here, and the hat of Tiny, who is closer, covers the Strongman.
  expect(await countPixels(tv, { x: 614, y: 447, width: 4, height: 4 }, tiny.css)).toBe(16);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('the strip under the room shows the color, name and skill of every player', async ({ browser }) => {
  const tv = await openTv(browser);
  const { ola } = await readyPair(browser, tv);
  await ola.getByTestId('start-button').tap();
  await expect(tv.getByTestId('tv-room')).toBeAttached();
  await expect(tv.getByTestId('tv-player')).toHaveText(['Ola', 'Kuba']);
  await expect(tv.getByTestId('tv-skill')).toHaveText(['Siłacz', 'Mały']);

  // Ola joined first, so the red circle is on the left.
  const left = { x: 40, y: 632, width: 600, height: 64 };
  const right = { ...left, x: 640 };
  await expect.poll(() => countPixels(tv, left, elfColors.strongman.css)).toBeGreaterThan(400);
  expect(await countPixels(tv, right, elfColors.tiny.css)).toBeGreaterThan(400);
  expectNoProblems(tv);
});
