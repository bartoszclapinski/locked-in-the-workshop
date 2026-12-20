import { expect, test, type Page } from '@playwright/test';
import { Solver } from '../../content/rooms/testParcelWarehouse';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { DOUBLE_TAP_MS } from '../../src/shared/game/items';
import { viewForPhone } from '../../src/shared/game/phoneView';
import { nameOf } from '../../src/shared/game/testFloor';
import { RecordedPlay, type PlayedStep } from '../../src/shared/game/testPlay';
import type { ElfId } from '../../src/shared/lobby/elves';
import { TEST_SEED } from '../../src/shared/rooms/testCodes';
import {
  NO_HURRY,
  chooseLevel,
  codeOn,
  expectNoProblems,
  finish,
  openTv,
  startedPlayers,
  takesTaps,
  tapKeys,
  tapReady,
  walk,
  walkOlaToTheSafe,
  type Player,
} from './pages';

// The whole adventure of the family on Easy: the Packing Room, the map and the Parcel Warehouse.

// The server is shared: a phone left open would stay in the game of the next test.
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

/** Does on the real phones what the players of this game did, and compares what they see. */
async function replay(play: RecordedPlay, tv: Page, phones: ReadonlyMap<ElfId, Page>): Promise<void> {
  const usedAt = new Map<ElfId, number>();
  /** The TV shows where this elf should be, so the other phone can go on. */
  const arrived = (elf: ElfId, { game }: PlayedStep): Promise<void> => {
    const tile = game.tiles[elf];
    return expect(tv.locator(`[data-testid="tv-player"][data-elf="${elf}"]`)).toHaveAttribute(
      'data-tile',
      tile ? nameOf(tile) : '',
    );
  };
  for (const [i, step] of play.steps.entries()) {
    if (step.by === null) {
      await expect(tv.locator('[data-testid="tv-plate"][data-state="done"]')).toHaveCount(3);
      continue;
    }
    const { elf, action } = step.by;
    const phone = phones.get(elf);
    if (!phone) throw new Error(`no phone of ${elf}`);
    const view = viewForPhone(step.game, play.lobby, elf, play.room);
    switch (action.t) {
      case 'move': {
        await walk(phone, action.dir);
        const next = play.steps[i + 1]?.by;
        if (next?.elf !== elf || next.action.t !== 'move') await arrived(elf, step);
        break;
      }
      case 'inspect':
        await phone.getByTestId('magnifier-button').tap();
        await expect(phone.getByTestId('close-up-title')).toHaveText(view.closeUp?.title.pl ?? '');
        if (view.closeUp?.digit) {
          await expect(phone.getByTestId('close-up-digit')).toHaveText(String(view.closeUp.digit.value));
        } else await expect(phone.getByTestId('close-up-digit')).toBeHidden();
        break;
      case 'closePanel':
        await phone.getByTestId('close-button').tap();
        await expect(phone.getByTestId('close-up')).toBeHidden();
        break;
      case 'action': {
        const passed = performance.now() - (usedAt.get(elf) ?? -Infinity);
        if (passed < DOUBLE_TAP_MS + 50) await phone.waitForTimeout(DOUBLE_TAP_MS + 50 - passed);
        await phone.getByTestId('action-button').tap();
        usedAt.set(elf, performance.now());
        if (step.game.completed !== null) break;
        if (view.closeUp?.keypad) await takesTaps(phone, 'keypad', NO_HURRY);
        else if (view.carrying) {
          await expect(phone.getByTestId('item-label')).toHaveText(view.carrying.label?.pl ?? '');
        } else await expect(phone.getByTestId('item-label')).toBeHidden();
        break;
      }
      case 'keypad':
        await tapKeys(phone, ...action.digits, 'ok');
        await takesTaps(phone, 'pad', NO_HURRY);
        break;
    }
  }
}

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
