import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { CARRIED_ABOVE_FEET } from '../../src/client/tv/itemShapes';
import { roomProjection } from '../../src/client/tv/roomShapes';
import { loadAdventures } from '../../src/server/adventureFile';
import { createGameServer, type GameServer } from '../../src/server/gameServer';
import { ITEMS_ADVENTURE_DIR, TEST_LAN_ADDRESS, TEST_ROOM } from '../../src/server/testServer';
import { DOUBLE_TAP_MS } from '../../src/shared/game/items';
import type { Tile } from '../../src/shared/grid/tile';
import { tileCentre } from '../../src/shared/iso/iso';
import {
  chooseLevel,
  countPixels,
  drawn,
  expectNoProblems,
  openTv,
  readyPair,
  takesTaps,
  walk,
  type Part,
} from './pages';

// Carried items. No room of the family has them yet, so this test has its own server with a test adventure, like
// `plates.spec.ts`.

const PORT = 3103;
const DIST_DIR = fileURLToPath(new URL('../../dist', import.meta.url));
/** As in `playwright.config.ts`. */
const SEAT_MS = 4000;

test.use({ baseURL: `http://localhost:${PORT}` });

let server: GameServer;
const adventures = loadAdventures(ITEMS_ADVENTURE_DIR);
test.beforeAll(async () => {
  server = await createGameServer({
    ...{ port: PORT, host: '0.0.0.0', room: TEST_ROOM, lanAddress: TEST_LAN_ADDRESS, distDir: DIST_DIR },
    adventures,
    seatLimits: { lobbyMs: SEAT_MS, gameMs: SEAT_MS },
  });
});
test.afterAll(() => server.close());

test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

/** Where the TV shows all items, in the order of the file: parcel A, parcel B, the red present, the green one. */
const expectItems = (tv: Page, ...places: string[]): Promise<void> =>
  expect
    .poll(() =>
      tv
        .getByTestId('tv-item')
        .evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.at ?? '')),
    )
    .toEqual(places);

/** Waits until the hands are ready again, and presses the button when it has this name. */
async function press(phone: Page, button: string): Promise<void> {
  await expect(phone.getByTestId('action-button')).toHaveText(button);
  await phone.waitForTimeout(DOUBLE_TAP_MS + 50);
  await phone.getByTestId('action-button').tap();
}

/** The left face of the red present, as in `itemShapes.ts`. */
const RED = '#c74b47';

/** A box 44 px wide and high around an item that stands `above` the middle of this tile. */
function placeOf(tile: Tile, above = 0): Part {
  const [room] = adventures.easy.rooms;
  if (!room) throw new Error('no room');
  const { x, y } = tileCentre(roomProjection(room), tile);
  return { x: Math.round(x) - 22, y: Math.round(y) - above - 32, width: 44, height: 44 };
}

test('two players carry the parcels to their places, with one mistake, and leave', async ({ browser }) => {
  test.setTimeout(90_000);
  const tv = await openTv(browser);
  const { ola, kuba } = await readyPair(browser, tv);
  await chooseLevel(ola, 'easy');
  await ola.getByTestId('start-button').tap();
  for (const phone of [ola, kuba]) await takesTaps(phone, 'pad', { timeout: 10_000 });

  await test.step('the items lie on the floor', async () => {
    await expect(tv.getByTestId('tv-room')).toHaveAttribute('data-room', 'test-parcels');
    await expectItems(tv, '8,5', '1,5', '6,4', '1,7');
    await expect(ola.getByTestId('action-button')).toHaveText('Akcja');
  });

  await test.step('only the one who carries the parcel reads its label', async () => {
    await walk(ola, 'nw', 'nw', 'ne');
    await expect(ola.getByTestId('item')).toContainText('Tu leży');
    await expect(ola.getByTestId('item-name')).toHaveText('Brązowa paczka');
    await expect(ola.getByTestId('item-label')).toBeHidden();
    await press(ola, 'Podnieś');
    await expect(ola.getByTestId('item')).toContainText('Niesiesz');
    await expect(ola.getByTestId('item-label')).toHaveText('Nalepka: na taśmę');
    await expectItems(tv, '8,5', 'elf:strongman', '6,4', '1,7');
    await expect(tv.locator('[data-at="elf:strongman"]')).toHaveAttribute('data-label', 'true');
    for (const page of [kuba, tv]) expect(await page.content()).not.toContain('Nalepka');
  });

  await test.step('next to the table the Magnifier still opens the note', async () => {
    await walk(ola, 'ne', 'ne');
    await expect(ola.getByTestId('item-nearby')).toHaveText('Obok ciebie: Stół z kartką');
    await ola.getByTestId('magnifier-button').tap();
    await expect(ola.getByTestId('close-up-title')).toHaveText('Kartka od pakowacza');
    await expect(ola.getByTestId('item')).toBeHidden();
    await expect(tv.locator('[data-elf="strongman"][data-looking="true"]')).toHaveCount(1);
    await expectItems(tv, '8,5', 'elf:strongman', '6,4', '1,7');
    await ola.getByTestId('close-button').tap();
    await expect(ola.getByTestId('item-label')).toBeVisible();
  });

  await test.step('the present is drawn above the elf, and no longer on the floor', async () => {
    const onFloor = placeOf({ x: 6, y: 4 });
    const carried = placeOf({ x: 6, y: 2 }, CARRIED_ABOVE_FEET);
    await drawn(tv);
    expect(await countPixels(tv, onFloor, RED)).toBeGreaterThan(100);
    expect(await countPixels(tv, carried, RED)).toBe(0);
    await walk(kuba, 'se', 'ne', 'ne');
    await press(kuba, 'Podnieś');
    await walk(kuba, 'ne', 'ne');
    await expectItems(tv, '8,5', 'elf:strongman', 'elf:tiny', '1,7');
    // The elf slides to the tile for a moment.
    await expect.poll(() => countPixels(tv, carried, RED)).toBeGreaterThan(50);
    expect(await countPixels(tv, onFloor, RED)).toBe(0);
  });

  await test.step('the conveyor refuses the present, and the table takes it', async () => {
    await press(kuba, 'Połóż');
    await expect(kuba.getByTestId('toast')).toHaveText('To nie na taśmę. Przeczytaj nalepkę.');
    await expectItems(tv, '8,5', 'elf:strongman', 'elf:tiny', '1,7');
    await walk(kuba, 'nw', 'nw', 'nw');
    await press(kuba, 'Połóż');
    await expect(kuba.getByTestId('toast')).toHaveText('Pasuje!');
    await expect(kuba.getByTestId('item')).toBeHidden();
    await expectItems(tv, '8,5', 'elf:strongman', 'object:table', '1,7');
  });

  await test.step('everything gets to its place', async () => {
    await walk(ola, 'se', 'se', 'se', 'se', 'se', 'se');
    await press(ola, 'Połóż');
    await expect(ola.getByTestId('toast')).toHaveText('Pasuje!');
    await walk(kuba, 'sw', 'sw', 'sw', 'sw', 'sw', 'nw', 'nw');
    await press(kuba, 'Podnieś');
    await expectItems(tv, '8,5', 'object:conveyor', 'object:table', 'elf:tiny');
    await walk(ola, 'se', 'sw', 'sw');
    await press(ola, 'Podnieś');
    await walk(ola, 'nw', 'nw', 'nw', 'nw', 'nw', 'nw', 'ne', 'ne');
    await press(ola, 'Połóż');
    await expect(ola.getByTestId('toast')).toHaveText('Na stole jest już wszystko.');
    await walk(kuba, 'se', 'se', 'se', 'se', 'se', 'se', 'se', 'se', 'ne', 'ne', 'ne', 'ne', 'ne');
    await press(kuba, 'Połóż');
    await expect(kuba.getByTestId('toast')).toHaveText('Taśma ma już wszystko.');
    await expectItems(tv, 'object:table', 'object:conveyor', 'object:table', 'object:conveyor');
  });

  await test.step('the first Action opens the door, and the second one leaves', async () => {
    const door = tv.locator('[data-id="door"]');
    await walk(ola, 'se', 'ne', 'ne', 'ne', 'se');
    await expect(door).toHaveAttribute('data-open', 'false');
    await press(ola, 'Akcja');
    await expect(ola.getByTestId('toast')).toHaveText('Drzwi się otwierają. Wychodzimy!');
    await expect(door).toHaveAttribute('data-open', 'true');
    await press(ola, 'Akcja');
    await expect(tv.getByTestId('tv-done-heading')).toHaveText('Pokój ukończony');
    await expect(tv.getByTestId('tv-done-title')).toHaveText('Sortownia otwarta!');
    for (const phone of [ola, kuba]) await expect(phone.getByTestId('done')).toBeVisible();
  });
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});
