import { expect, test } from '@playwright/test';
import { Solver as BoilerSolver } from '../../content/rooms/testBoilerRoom';
import { Solver as LetterSolver } from '../../content/rooms/testLetterSortingRoom';
import { Solver as BedroomSolver } from '../../content/rooms/testSantasBedroom';
import { elfColors, palette } from '../../src/client/common/palette';

import { familyFrom } from '../../src/server/testServer';
import { FLOOR_COLOR, FamilyPair, middleOf } from './familyPair';
import { playOnOwnServer } from './ownServer';
import { STRIP, WITHIN_A_SECOND, countAllPixels, expectNoProblems, playAgain } from './pages';

// The second half of the adventure of the family on Easy: the Boiler Room, the Letter Sorting Room, Santa's Bedroom and
// the end of the story.
// The rooms before them are only doors, because `adventure-start.spec.ts` plays them.
playOnOwnServer(3108, familyFrom('boiler-room'));

test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

test('two players go from the Boiler Room to the end of the story, and start again', async ({ browser }) => {
  test.setTimeout(240_000);
  const pair = await FamilyPair.start(browser);
  const { tv, ola, kuba } = pair;

  await test.step('three quick rooms', async () => {
    for (const id of ['parcel-warehouse', 'reindeer-stable', 'boiler-room'] as const) {
      await ola.getByTestId('action-button').tap();
      await expect(ola.getByTestId('done')).toBeVisible();
      await pair.goOn(id);
    }
  });

  const room = tv.getByTestId('tv-room');
  /** A corner of the room where nobody goes. */
  const corner = middleOf({ x: 13, y: 0 });
  const wholeCorner = corner.width * corner.height;
  const farTile = middleOf({ x: 12, y: 3 });
  /** The sign of the valve with the moon, far from the lantern at the start. */
  const moon = { x: farTile.x - 10, y: farTile.y - 89, width: 32, height: 32 };
  /**
   * How many pixels of the corner are dark and how many are floor, whether the moon can be seen, and whether the strip has
   * the color of Ola.
   */
  const seen = async () => {
    const [dark, floor, sign = 0, strip = 0] = await countAllPixels(tv, [
      { part: corner, color: palette.edge.css },
      { part: corner, color: FLOOR_COLOR },
      { part: moon, color: palette.cream.css },
      { part: STRIP, color: elfColors.keenEar.css },
    ]);
    return { dark, floor, moon: sign > 0, strip: strip > 400 };
  };

  await test.step('the Boiler Room is dark, and an elf away from the lantern can only walk', async () => {
    await pair.expectAtStart('boiler-room');
    await expect(room).toHaveAttribute('data-dark', 'true');
    await expect.poll(seen).toEqual({ dark: wholeCorner, floor: 0, moon: false, strip: true });
    await expect(kuba.getByTestId('dark')).toBeHidden();
  });

  const play = pair.recorded('boiler-room');
  // Next to a valve.
  play.walk('handyman', { x: 2, y: 3 });
  await pair.replay(play);
  await expect(kuba.getByTestId('dark-title')).toHaveText('Ciemno tu!');
  await expect(kuba.getByTestId('nearby')).toBeHidden();
  await expect(ola.getByTestId('dark')).toBeHidden();

  await test.step('they set the valves by the light of the lantern, and the steam brings back the light', async () => {
    const before = play.steps.length;
    new BoilerSolver(play).solve();
    const steam = play.steps.findIndex(({ game }) => game.flags.includes('steamOn')) + 1;
    expect(steam).toBeGreaterThan(before);
    const { room: boilerRoom, lobby, steps } = play;
    await pair.replay({ room: boilerRoom, lobby, steps: steps.slice(0, steam) }, before);
    await expect(room).not.toHaveAttribute('data-dark');
    await expect.poll(seen).toEqual({ dark: 0, floor: wholeCorner, moon: true, strip: true });
    await pair.replay(play, steam);
    await pair.expectRoomDone('Para bucha, kotłownia działa!');
  });

  await test.step('the Letter Sorting Room, where the letter is in the drawer with the snowflake', async () => {
    await pair.goOn('letter-sorting-room');
    await pair.expectAtStart('letter-sorting-room');
    const drawers = tv.locator('[data-testid="tv-object"][data-look="drawers"]');
    await expect(drawers).toHaveCount(8);
    await expect(drawers.and(tv.locator('[data-open="true"]'))).toHaveCount(0);
    const letters = pair.recorded('letter-sorting-room');
    new LetterSolver(letters).solve();
    const found = letters.steps.findIndex(({ game }) => game.flags.includes('letterFound')) + 1;
    expect(found).toBeGreaterThan(0);
    const { room: lettersRoom, lobby, steps } = letters;
    await pair.replay({ room: lettersRoom, lobby, steps: steps.slice(0, found) });
    await expect(tv.locator('[data-testid="tv-object"][data-id="snowflake"]')).toHaveAttribute(
      'data-open',
      'true',
    );
    const opener = steps[found - 1]?.by?.elf === 'keenEar' ? ola : kuba;
    await expect(opener.getByTestId('close-up-title')).toHaveText('List do Mikołaja');
    await expect(opener.getByTestId('close-up-digit')).toHaveCSS('color', 'rgb(31, 78, 140)');
    await pair.replay(letters, found);
    await pair.expectRoomDone('Listy posortowane, Mikołaj je przeczyta!');
  });

  await test.step("up to the attic and through Santa's Bedroom", async () => {
    await pair.goOn('santas-bedroom');
    await pair.expectAtStart('santas-bedroom');
    await expect(room).not.toHaveAttribute('data-dark');
    await expect(tv.getByTestId('tv-item')).toHaveCount(4);
    const bedroom = pair.recorded('santas-bedroom');
    new BedroomSolver(bedroom).solve();
    await pair.replay(bedroom);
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
    await expect(room).toHaveAttribute('data-room', 'packing-room-v1');
    await expect(tv.getByTestId('tv-ending-line')).toHaveCount(0);
  });
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});
