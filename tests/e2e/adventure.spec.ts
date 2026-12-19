import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { loadAdventure } from '../../src/server/adventureFile';
import { createGameServer, type GameServer } from '../../src/server/gameServer';
import { TEST_ADVENTURE_DIR, TEST_LAN_ADDRESS, TEST_ROOM } from '../../src/server/testServer';
import {
  CANVAS,
  NO_HURRY,
  WITHIN_A_SECOND,
  changedPixels,
  drawn,
  expectNoProblems,
  finish,
  openTab,
  openTv,
  picture,
  sentCount,
  startedPair,
  takesTaps,
  tapReady,
  walk,
} from './pages';

// From room to room. The game of the family has one room, so these tests have their own server with the test adventure;
// it serves the pages that the server of the other tests has just built.

const PORT = 3101;
const DIST_DIR = fileURLToPath(new URL('../../dist', import.meta.url));
/** As in `playwright.config.ts`: every test waits until the seats of the previous one end. */
const SEAT_MS = 4000;
const CODES = { cellar: '38', hall: '57', attic: '92' };

test.use({ baseURL: `http://localhost:${PORT}` });

let server: GameServer;
test.beforeAll(async () => {
  server = await createGameServer({
    ...{ port: PORT, host: '0.0.0.0', room: TEST_ROOM, lanAddress: TEST_LAN_ADDRESS, distDir: DIST_DIR },
    adventure: loadAdventure(TEST_ADVENTURE_DIR),
    seatLimits: { lobbyMs: SEAT_MS, gameMs: SEAT_MS },
  });
});
test.afterAll(() => server.close());

test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

const roomOnTv = (tv: Page, id: string, limit = {}): Promise<void> =>
  expect(tv.getByTestId('tv-room')).toHaveAttribute('data-room', id, limit);

/** Where the Strongman and Tiny stand, and the crate. */
async function expectTiles(tv: Page, strongman: string, tiny: string, crate: string): Promise<void> {
  await expect(tv.locator('[data-elf="strongman"]')).toHaveAttribute('data-tile', strongman);
  await expect(tv.locator('[data-elf="tiny"]')).toHaveAttribute('data-tile', tiny);
  await expect(tv.locator('[data-id="crate"]')).toHaveAttribute('data-tiles', crate);
}

/** A preparation: this phone opens the next room. */
async function goOn(host: Page): Promise<void> {
  await expect(host.getByTestId('done')).not.toHaveAttribute('inert');
  await host.getByTestId('next-room-button').tap();
  await takesTaps(host, 'pad', NO_HURRY);
}

test('the host opens the second room, and nothing is left of the first one', async ({ browser }) => {
  test.setTimeout(60_000);
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  await roomOnTv(tv, 'test-cellar');
  await expectTiles(tv, '6,0', '3,4', '3,3');
  await kuba.getByTestId('action-button').tap();
  await expectTiles(tv, '6,0', '3,4', '3,2');
  await finish(ola, CODES.cellar);

  await expect(tv.getByTestId('tv-done-heading')).toHaveText('Pokój ukończony');
  await expect(tv.getByTestId('tv-done-title')).toHaveText('Piwnica otwarta!');
  await expect(tv.getByTestId('tv-done-result')).toHaveText(/^Czas \d\d:\d\d · 2 elfy$/);
  await expect(tv.getByTestId('tv-done-total')).toHaveCount(0);
  await expect(tv.getByTestId('tv-done-again')).toHaveText('Idziemy dalej? Ola naciska Następny pokój');
  const button = ola.getByTestId('next-room-button');
  await expect(button).toHaveText('Następny pokój');
  await expect(kuba.getByTestId('next-room-hint')).toHaveText('Następny pokój otworzy Ola.');
  await expect(kuba.getByTestId('next-room-button')).toBeHidden();
  for (const phone of [ola, kuba]) await expect(phone.getByTestId('play-again-button')).toBeHidden();

  await test.step('two quick taps open exactly one room', async () => {
    await expect(ola.getByTestId('done')).not.toHaveAttribute('inert');
    await button.evaluate((el: HTMLButtonElement) => {
      el.click();
      el.click();
    });
    await roomOnTv(tv, 'test-hall', WITHIN_A_SECOND);
    for (const phone of [ola, kuba]) await takesTaps(phone, 'pad');
    expect(sentCount(ola, 'nextRoom')).toBe(2);
    await expect(ola.getByTestId('toast')).toHaveText('');
    await expect(tv.getByTestId('tv-done-heading')).toHaveCount(0);
    await expect(tv.locator('[data-open="true"]')).toHaveCount(0);
    await expectTiles(tv, '3,0', '1,3', '2,3');
  });

  await test.step('the picture is the same as on a tv that has never seen the first room', async () => {
    await drawn(tv);
    const before = await picture(tv, CANVAS);
    await tv.reload();
    await roomOnTv(tv, 'test-hall');
    await drawn(tv);
    await expect.poll(() => changedPixels(tv, before, CANVAS)).toBe(0);
  });

  await test.step('both can play', async () => {
    await walk(ola, 'sw');
    await walk(kuba, 'nw');
    await expectTiles(tv, '3,1', '0,3', '2,3');
  });
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('the adventure ends after the last room, and a new one starts in the first', async ({ browser }) => {
  test.setTimeout(90_000);
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  await finish(ola, CODES.cellar);
  await goOn(ola);
  await finish(ola, CODES.hall);
  await expect(tv.getByTestId('tv-done-heading')).toHaveText('Pokój ukończony');
  await expect(tv.getByTestId('tv-done-total')).toHaveText(/^Razem \d\d:\d\d$/);

  await test.step('without the host the other player goes on', async () => {
    await expect(kuba.getByTestId('next-room-button')).toBeHidden();
    await ola.close();
    await expect(kuba.getByTestId('next-room-button')).toBeEnabled();
    await expect(kuba.getByTestId('next-room-hint')).toBeHidden();
    await expect(tv.getByTestId('tv-done-again')).toHaveText('Idziemy dalej? Kuba naciska Następny pokój');
    await goOn(kuba);
    await roomOnTv(tv, 'test-attic');
    await expect(tv.locator('[data-elf="strongman"]')).toHaveAttribute('data-connected', 'false');
  });

  const back = await openTab(ola, '/phone/');
  await test.step('the host comes back with the same elf and finishes the last room', async () => {
    await takesTaps(back, 'pad', NO_HURRY);
    await expectTiles(tv, '8,0', '5,5', '5,4');
    await finish(back, CODES.attic);
    await expect(tv.getByTestId('tv-done-heading')).toHaveText('Koniec przygody');
    await expect(tv.getByTestId('tv-done-title')).toHaveText('Strych otwarty!');
    await expect(tv.getByTestId('tv-done-total')).toHaveText(/^Razem \d\d:\d\d$/);
    await expect(tv.getByTestId('tv-done-again')).toHaveText('Jeszcze raz? Ola naciska Zagraj jeszcze raz');
    await expect(back.getByTestId('next-room-button')).toBeHidden();
    await expect(kuba.getByTestId('play-again-hint')).toHaveText('Jeszcze raz? Grę zacznie Ola.');
  });

  await test.step('playing again starts in the first room', async () => {
    await expect(back.getByTestId('done')).not.toHaveAttribute('inert');
    await back.getByTestId('play-again-button').tap();
    for (const phone of [back, kuba]) {
      await expect(phone.getByTestId('choose')).toBeVisible();
      await expect(phone.getByTestId('choose')).not.toHaveAttribute('inert');
      await tapReady(phone);
    }
    await expect(back.getByTestId('start-button')).toBeEnabled();
    await expect(back.getByTestId('waiting')).not.toHaveAttribute('inert');
    await back.getByTestId('start-button').tap();
    for (const phone of [back, kuba]) await takesTaps(phone, 'pad', NO_HURRY);
    await roomOnTv(tv, 'test-cellar');
    await finish(back, CODES.cellar);
    await expect(tv.getByTestId('tv-done-heading')).toHaveText('Pokój ukończony');
    await expect(tv.getByTestId('tv-done-total')).toHaveCount(0);
  });
  for (const page of [tv, kuba, back]) expectNoProblems(page);
});
