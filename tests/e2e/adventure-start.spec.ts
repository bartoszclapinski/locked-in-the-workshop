import { expect, test } from '@playwright/test';
import { Solver as WarehouseSolver } from '../../content/rooms/testParcelWarehouse';
import { Solver as StableSolver } from '../../content/rooms/testReindeerStable';
import { palette } from '../../src/client/common/palette';
import { FLOOR_COLOR, FamilyPair, middleOf } from './familyPair';
import { codeOn, countPixels, expectNoProblems, finish, walkOlaToTheSafe } from './pages';

// The first half of the adventure of the family on the server of the game, on Easy: the ground floor and the way up.

// The tests share a server: a phone left open would stay in the game of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

test('two players go through the ground floor and up to the Boiler Room', async ({ browser }) => {
  test.setTimeout(240_000);
  const pair = await FamilyPair.start(browser);
  const { tv, ola, kuba } = pair;

  await test.step('the Packing Room', async () => {
    await walkOlaToTheSafe(ola);
    await finish(ola, codeOn('easy'));
  });

  await test.step('the Parcel Warehouse, which is not the end', async () => {
    await pair.goOn('parcel-warehouse');
    const play = pair.recorded('parcel-warehouse');
    new WarehouseSolver(play).solve();
    await pair.replay(play);
    await pair.expectRoomDone('Magazyn otwarty!');
  });

  await test.step('the Reindeer Stable, where all reindeer are fed', async () => {
    await pair.goOn('reindeer-stable');
    await pair.expectAtStart('reindeer-stable');
    await expect(tv.getByTestId('tv-item')).toHaveCount(4);
    const fed = tv.locator('[data-testid="tv-object"][data-look="reindeer"][data-open="true"]');
    await expect(fed).toHaveCount(0);
    const play = pair.recorded('reindeer-stable');
    new StableSolver(play).solve();
    await pair.replay(play);
    await expect(fed).toHaveCount(4);
    await pair.expectRoomDone('Renifery najedzone!');
  });

  await test.step('up to the Boiler Room, which is dark', async () => {
    await pair.goOn('boiler-room');
    await pair.expectAtStart('boiler-room');
    await expect(tv.getByTestId('tv-room')).toHaveAttribute('data-dark', 'true');
    await expect(tv.getByTestId('tv-item')).toHaveCount(1);
    // The lantern shines as far as on Easy: the lit tile is 2.8 tiles away, and on Normal it would be dark.
    const [lit, dark] = [middleOf({ x: 7, y: 8 }), middleOf({ x: 9, y: 5 })];
    await expect.poll(() => countPixels(tv, lit, FLOOR_COLOR)).toBe(lit.width * lit.height);
    expect(await countPixels(tv, dark, palette.edge.css)).toBe(dark.width * dark.height);
  });
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});
