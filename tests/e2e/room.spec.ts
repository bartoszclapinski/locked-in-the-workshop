import { expect, test, type Page } from '@playwright/test';
import { elfColors } from '../../src/client/common/palette';
import {
  CANVAS,
  changedOutside,
  colorsAt,
  changedPixels,
  countPixels,
  elfPlace,
  expectNoProblems,
  KEEN_EAR_PLACE,
  openTv,
  picture,
  readyPair,
  ROOM,
  roomCode,
  SEAT_ENDS,
  startedPair,
  STRONGMAN_PLACE,
  TIMER_PILL,
  TINY_PLACE,
} from './pages';

// The server is shared: a phone left open would stay in the game of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

const WITHIN_A_SECOND = { timeout: 1000 };

/** Every object of the packing room with its tiles, in the order of the file. */
const FURNITURE = [
  ['tree', '0,0'],
  ['conveyor', '1,0 2,0 3,0 4,0'],
  ['table', '5,2 6,2'],
  ['runeBoard', '0,2 0,3'],
  ['present', '2,4'],
  ['shaft', '4,5'],
  ['safe', '7,0'],
  ['door', '5,0 6,0'],
  ['crate', '4,5'],
];

async function expectFurniture(tv: Page): Promise<void> {
  const objects = tv.getByTestId('tv-object');
  await expect(objects).toHaveCount(FURNITURE.length);
  const shown = await objects.evaluateAll((all: HTMLElement[]) =>
    all.map(({ dataset }) => [dataset.look, dataset.tiles]),
  );
  expect(shown).toEqual(FURNITURE);
}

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
  await expectFurniture(tv);

  const { strongman, tiny, keenEar } = elfColors;
  // Less than the whole elf, because Tiny and the crate cover a part of it.
  await expect.poll(() => countPixels(tv, STRONGMAN_PLACE, strongman.css)).toBeGreaterThan(300);
  expect(await countPixels(tv, TINY_PLACE, tiny.css)).toBeGreaterThan(600);
  expect(await countPixels(tv, KEEN_EAR_PLACE, keenEar.css)).toBe(0);
  // Both elves are here, and the hat of Tiny, who is closer, covers the Strongman.
  expect(await countPixels(tv, { x: 614, y: 447, width: 4, height: 4 }, tiny.css)).toBe(16);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('the shadow of an elf in a room is wider than in the lobby', async ({ browser }) => {
  const tv = await openTv(browser);
  await startedPair(browser, tv);
  await expect.poll(() => countPixels(tv, TINY_PLACE, elfColors.tiny.css)).toBeGreaterThan(600);
  // Under the feet of Tiny, lower than the shadow of the lobby reaches, and the bare floor beside it.
  const [shadow, floor] = await colorsAt(tv, CANVAS, [
    { x: 616, y: 506 },
    { x: 640, y: 506 },
  ]);
  const brightness = (color = ''): number =>
    [1, 3, 5].reduce((sum, i) => sum + Number.parseInt(color.slice(i, i + 2), 16), 0);
  expect(brightness(shadow)).toBeLessThan(brightness(floor) - 20);
});

test('the furniture stands among the elves, and Action changes nothing on the tv', async ({ browser }) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const { strongman, tiny } = elfColors;
  await expect.poll(() => countPixels(tv, STRONGMAN_PLACE, strongman.css)).toBeGreaterThan(300);

  // The faces towards the lower left.
  expect(await countPixels(tv, { x: 526, y: 412, width: 42, height: 86 }, '#a47641')).toBeGreaterThan(1500);
  expect(await countPixels(tv, { x: 912, y: 345, width: 40, height: 104 }, '#414853')).toBeGreaterThan(1500);
  expect(await countPixels(tv, { x: 577, y: 205, width: 39, height: 56 }, '#0f6a31')).toBeGreaterThan(400);

  // The left side of the Strongman is behind the crate.
  expect(await countPixels(tv, { x: 604, y: 442, width: 4, height: 4 }, '#8b5e29')).toBe(16);

  const before = await picture(tv, CANVAS);
  await kuba.getByTestId('action-button').tap();
  await expect(kuba.getByTestId('toast')).not.toBeEmpty();
  await tv.waitForTimeout(300);
  expect(await changedOutside(tv, before, TIMER_PILL)).toBe(0);

  // On the other side of the crate Tiny is in front of it.
  for (const dir of ['sw', 'nw']) await kuba.getByTestId(`arrow-${dir}`).tap();
  await expect(tv.getByTestId('tv-player').nth(1)).toHaveAttribute('data-tile', '4,6');
  await expect.poll(() => countPixels(tv, elfPlace(520, 500), tiny.css)).toBeGreaterThan(600);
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

/** One step up and right from the starting tile of the Strongman. */
const WALKED_PLACE = elfPlace(664, 428);

test('elves stay where they walked after a language switch, a player who leaves and a reload of the tv', async ({
  browser,
}) => {
  // Many screenshots, and each one is slow without a graphics card.
  test.setTimeout(90_000);
  const tv = await openTv(browser);
  const code = await roomCode(tv);
  const { ola, kuba } = await startedPair(browser, tv);
  const room = tv.getByTestId('tv-room');
  const players = tv.getByTestId('tv-player');
  const skills = tv.getByTestId('tv-skill');
  await expect(room).toBeAttached();
  const { strongman, tiny } = elfColors;
  await expect.poll(() => countPixels(tv, ROOM, tiny.css)).toBeGreaterThan(0);

  await test.step('Ola walks one step', async () => {
    await ola.getByTestId('arrow-ne').tap();
    await expect(players.nth(0)).toHaveAttribute('data-tile', '4,3', WITHIN_A_SECOND);
    // Two equal pictures in a row: the elf does not slide any more.
    await expect.poll(async () => changedPixels(tv, await picture(tv, ROOM), ROOM)).toBe(0);
    expect(await countPixels(tv, WALKED_PLACE, strongman.css)).toBeGreaterThan(600);
    expect(await countPixels(tv, STRONGMAN_PLACE, strongman.css)).toBe(0);
  });

  await test.step('L changes the skill names and nothing in the room', async () => {
    const roomBefore = await picture(tv, ROOM);
    const screenBefore = await picture(tv, CANVAS);
    await expect(skills).toHaveText(['Siłacz', 'Mały']);
    await tv.keyboard.press('l');
    await expect(skills).toHaveText(['Strongman', 'Tiny']);
    await expect(players.nth(0)).toHaveAttribute('data-tile', '4,3');
    await expect(players.nth(1)).toHaveAttribute('data-tile', '5,5');
    await expect.poll(() => changedPixels(tv, screenBefore, CANVAS)).toBeGreaterThan(0);
    expect(await changedPixels(tv, roomBefore, ROOM)).toBe(0);
  });

  await test.step('the elf of a player who leaves disappears from the floor', async () => {
    await kuba.context().close();
    await expect(players.nth(1)).toHaveAttribute('data-connected', 'false');
    await expect(players).toHaveText(['Ola', 'Kuba']);
    await expect(players.nth(0)).toHaveAttribute('data-tile', '4,3');
    await expect(players.nth(1)).toHaveAttribute('data-tile', '');
    await expect.poll(() => countPixels(tv, ROOM, tiny.css)).toBe(0);
    expect(await countPixels(tv, WALKED_PLACE, strongman.css)).toBeGreaterThan(600);
  });

  await test.step('a reloaded tv shows the room again', async () => {
    await tv.reload();
    await expect(room).toHaveAttribute('data-room', 'packing-room-v1', WITHIN_A_SECOND);
    await expectFurniture(tv);
    await expect(players).toHaveText(['Ola', 'Kuba']);
    await expect(players.nth(0)).toHaveAttribute('data-tile', '4,3');
    await expect.poll(() => countPixels(tv, WALKED_PLACE, strongman.css)).toBeGreaterThan(600);
    expect(await countPixels(tv, STRONGMAN_PLACE, strongman.css)).toBe(0);
  });

  await test.step('the lobby with the same code comes back after the last player', async () => {
    expectNoProblems(ola);
    await ola.context().close();
    await expect(tv.getByTestId('tv-counter')).toHaveText('0 / 6', SEAT_ENDS);
    await expect(room).toHaveCount(0);
    expect(await roomCode(tv)).toBe(code);
    await expect.poll(() => countPixels(tv, WALKED_PLACE, strongman.css)).toBe(0);
  });

  await test.step('the next game begins on the starting tiles', async () => {
    await startedPair(browser, tv);
    await expect(players.nth(0)).toHaveAttribute('data-tile', '4,4');
    await expect.poll(() => countPixels(tv, STRONGMAN_PLACE, strongman.css)).toBeGreaterThan(300);
    expect(await countPixels(tv, WALKED_PLACE, strongman.css)).toBe(0);
  });
  expectNoProblems(tv);
});
