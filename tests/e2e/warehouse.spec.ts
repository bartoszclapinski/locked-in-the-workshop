import { expect, test, type Page } from '@playwright/test';
import { Solver } from '../../content/rooms/testParcelWarehouse';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { familyRooms } from '../../src/server/testServer';
import { RecordedPlay } from '../../src/shared/game/testPlay';
import type { ElfId } from '../../src/shared/lobby/elves';
import { TEST_SEED } from '../../src/shared/rooms/testCodes';
import { playOnOwnServer } from './ownServer';
import {
  NO_HURRY,
  chooseLevel,
  codeOn,
  expectNoProblems,
  finish,
  openTv,
  startedPlayers,
  takesTaps,
  tapReady,
  walkOlaToTheSafe,
  type Player,
} from './pages';
import { replay } from './replay';

// Two rooms of the family on Easy: the Packing Room, the map and the Parcel Warehouse as the last room.
playOnOwnServer(3107, familyRooms('packing-room-v1', 'parcel-warehouse'));

// The tests share a server: a phone left open would stay in the game of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

/** Ola is the host. */
const PLAYERS = [
  { name: 'Ola', elf: 'keenEar' },
  { name: 'Kuba', elf: 'handyman' },
] as const satisfies readonly Player[];

/** The walk of 6 seconds and some time for a slow machine. */
const AFTER_THE_WALK = { timeout: 10_000 };

test('two players go from the Packing Room to the warehouse, complete it, and start again', async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const tv = await openTv(browser);
  const [ola, kuba] = await startedPlayers(browser, tv, PLAYERS, async ([host]) => {
    if (host) await chooseLevel(host, 'easy');
  });
  if (!ola || !kuba) throw new Error('a phone is missing');
  await walkOlaToTheSafe(ola);
  await finish(ola, codeOn('easy'));

  await test.step('the map has the names of both rooms, and the warehouse opens with the same elves', async () => {
    await expect(tv.getByTestId('tv-done-heading')).toHaveText('Pokój ukończony');
    await expect(ola.getByTestId('done')).not.toHaveAttribute('inert');
    await ola.getByTestId('next-room-button').tap();
    await expect(tv.getByTestId('tv-map-next')).toHaveText('Następny pokój: Magazyn paczek');
    await expect(tv.getByTestId('tv-map-room')).toHaveText(['Pakowalnia', 'Magazyn paczek']);
    for (const phone of [ola, kuba]) await takesTaps(phone, 'pad', AFTER_THE_WALK);
    await expect(tv.getByTestId('tv-room')).toHaveAttribute('data-room', 'parcel-warehouse');
    await expect(tv.locator('[data-elf="keenEar"]')).toHaveAttribute('data-tile', '6,8');
    await expect(tv.locator('[data-elf="handyman"]')).toHaveAttribute('data-tile', '5,7');
    await expect(tv.getByTestId('tv-item')).toHaveCount(4);
  });

  await test.step('they carry the parcels, stand on the plates, type the code and leave', async () => {
    const play = new RecordedPlay(
      loadRoom('parcel-warehouse', ROOMS_DIR, 'easy'),
      PLAYERS.map(({ elf }) => elf),
      TEST_SEED,
    );
    new Solver(play).solve();
    await replay(
      play,
      tv,
      new Map<ElfId, Page>([
        ['keenEar', ola],
        ['handyman', kuba],
      ]),
    );
  });

  await test.step('the adventure is over, with the total time', async () => {
    await expect(tv.getByTestId('tv-done-heading')).toHaveText('Koniec przygody');
    await expect(tv.getByTestId('tv-done-title')).toHaveText('Magazyn otwarty!');
    await expect(tv.getByTestId('tv-done-total')).toHaveText(/^Razem \d\d:\d\d$/);
    for (const phone of [ola, kuba]) await expect(phone.getByTestId('done')).toBeVisible();
    await expect(ola.getByTestId('next-room-button')).toBeHidden();
    await expect(kuba.getByTestId('play-again-button')).toBeHidden();
  });

  await test.step('the host starts again, and it is the Packing Room', async () => {
    await expect(ola.getByTestId('done')).not.toHaveAttribute('inert');
    await ola.getByTestId('play-again-button').tap();
    for (const phone of [ola, kuba]) {
      await expect(phone.getByTestId('choose')).toBeVisible();
      await expect(phone.getByTestId('choose')).not.toHaveAttribute('inert');
      await tapReady(phone);
    }
    await expect(ola.getByTestId('start-button')).toBeEnabled();
    await expect(ola.getByTestId('waiting')).not.toHaveAttribute('inert');
    await ola.getByTestId('start-button').tap();
    for (const phone of [ola, kuba]) await takesTaps(phone, 'pad', NO_HURRY);
    await expect(tv.getByTestId('tv-room')).toHaveAttribute('data-room', 'packing-room-v1');
  });
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});
