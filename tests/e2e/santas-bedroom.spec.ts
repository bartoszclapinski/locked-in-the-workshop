import { expect, test, type Page } from '@playwright/test';
import { Solver as WarehouseSolver } from '../../content/rooms/testParcelWarehouse';
import { Solver as StableSolver } from '../../content/rooms/testReindeerStable';
import { Solver as BedroomSolver } from '../../content/rooms/testSantasBedroom';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { RecordedPlay } from '../../src/shared/game/testPlay';
import type { ElfId } from '../../src/shared/lobby/elves';
import { TEST_SEED } from '../../src/shared/rooms/testCodes';
import {
  WITHIN_A_SECOND,
  chooseLevel,
  codeOn,
  expectNoProblems,
  finish,
  openTv,
  playAgain,
  startedPlayers,
  takesTaps,
  walkOlaToTheSafe,
  type Player,
} from './pages';
import { replay } from './replay';

// The whole adventure of the family on the server of the game, on Easy: all rooms, the map and the end of the story.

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

test('two players go through the whole adventure, see its end, and start again', async ({ browser }) => {
  test.setTimeout(240_000);
  const tv = await openTv(browser);
  const [ola, kuba] = await startedPlayers(browser, tv, PLAYERS, async ([host]) => {
    if (host) await chooseLevel(host, 'easy');
  });
  if (!ola || !kuba) throw new Error('a phone is missing');
  const phones = new Map<ElfId, Page>([
    ['keenEar', ola],
    ['handyman', kuba],
  ]);

  /** The host goes on; the map has the names of all rooms and floors, and the room opens with the same elves. */
  const goOn = async (id: string, name: string, states: string[]): Promise<void> => {
    await expect(ola.getByTestId('done')).not.toHaveAttribute('inert');
    await ola.getByTestId('next-room-button').tap();
    await expect(tv.getByTestId('tv-map-next')).toHaveText(`Następny pokój: ${name}`);
    await expect(tv.getByTestId('tv-map-floor')).toHaveText(['Parter', 'Strych']);
    const rooms = tv.getByTestId('tv-map-room');
    await expect(rooms).toHaveText([
      'Pakowalnia',
      'Magazyn paczek',
      'Stajnia reniferów',
      'Sypialnia Mikołaja',
    ]);
    for (const [i, state] of states.entries()) {
      await expect(rooms.nth(i)).toHaveAttribute('data-state', state);
    }
    for (const phone of [ola, kuba]) await takesTaps(phone, 'pad', AFTER_THE_WALK);
    await expect(tv.getByTestId('tv-room')).toHaveAttribute('data-room', id);
  };
  const recorded = (id: string): RecordedPlay =>
    new RecordedPlay(
      loadRoom(id, ROOMS_DIR, 'easy'),
      PLAYERS.map(({ elf }) => elf),
      TEST_SEED,
    );

  await test.step('the Packing Room', async () => {
    await walkOlaToTheSafe(ola);
    await finish(ola, codeOn('easy'));
  });

  await test.step('the Parcel Warehouse, which is not the end', async () => {
    await goOn('parcel-warehouse', 'Magazyn paczek', ['finished', 'next', 'later', 'later']);
    const play = recorded('parcel-warehouse');
    new WarehouseSolver(play).solve();
    await replay(play, tv, phones);
    await expect(tv.getByTestId('tv-done-heading')).toHaveText('Pokój ukończony');
    await expect(tv.getByTestId('tv-ending-line')).toHaveCount(0);
  });

  await test.step('the Reindeer Stable, where all reindeer are fed', async () => {
    await goOn('reindeer-stable', 'Stajnia reniferów', ['finished', 'finished', 'next', 'later']);
    await expect(tv.locator('[data-elf="keenEar"]')).toHaveAttribute('data-tile', '6,8');
    await expect(tv.locator('[data-elf="handyman"]')).toHaveAttribute('data-tile', '5,7');
    await expect(tv.getByTestId('tv-item')).toHaveCount(4);
    const fed = tv.locator('[data-testid="tv-object"][data-look="reindeer"][data-open="true"]');
    await expect(fed).toHaveCount(0);
    const play = recorded('reindeer-stable');
    new StableSolver(play).solve();
    await replay(play, tv, phones);
    await expect(fed).toHaveCount(4);
    await expect(tv.getByTestId('tv-done-heading')).toHaveText('Pokój ukończony');
    await expect(tv.getByTestId('tv-done-title')).toHaveText('Renifery najedzone!');
    await expect(tv.getByTestId('tv-ending-line')).toHaveCount(0);
  });

  await test.step("up to the attic and through Santa's Bedroom", async () => {
    await goOn('santas-bedroom', 'Sypialnia Mikołaja', ['finished', 'finished', 'finished', 'next']);
    await expect(tv.locator('[data-elf="keenEar"]')).toHaveAttribute('data-tile', '6,8');
    await expect(tv.locator('[data-elf="handyman"]')).toHaveAttribute('data-tile', '5,7');
    await expect(tv.getByTestId('tv-item')).toHaveCount(4);
    const play = recorded('santas-bedroom');
    new BedroomSolver(play).solve();
    await replay(play, tv, phones);
  });

  await test.step('the end of the story on the TV, and the golden screens on the phones', async () => {
    await expect(tv.getByTestId('tv-done-heading')).toHaveText('Koniec przygody', WITHIN_A_SECOND);
    await expect(tv.getByTestId('tv-done-title')).toHaveText('Mikołaj wstał!');
    await expect(tv.getByTestId('tv-ending-line')).toHaveText([
      'Sanie już lecą, a worek jest pełen prezentów.',
      '„Dziękuję, elfy! Bez was przespałbym święta!”',
      'Wesołych Świąt!',
    ]);
    await expect(tv.getByTestId('tv-done-total')).toHaveText(/Razem \d\d:\d\d$/);
    await expect(tv.getByTestId('tv-done-again')).toContainText('Ola');
    for (const phone of [ola, kuba]) {
      await expect(phone.getByTestId('done')).toBeVisible();
      await expect(phone.getByTestId('next-room-button')).toBeHidden();
    }
    await expect(kuba.getByTestId('play-again-button')).toBeHidden();
  });

  await test.step('the host starts again, and it is the Packing Room', async () => {
    await playAgain([ola, kuba]);
    await expect(tv.getByTestId('tv-room')).toHaveAttribute('data-room', 'packing-room-v1');
    await expect(tv.getByTestId('tv-ending-line')).toHaveCount(0);
  });
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});
