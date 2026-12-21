import { expect, test } from '@playwright/test';
import { Solver as BedroomSolver } from '../../content/rooms/testSantasBedroom';
import { familyFrom } from '../../src/server/testServer';
import { FamilyPair } from './familyPair';
import { playOnOwnServer } from './ownServer';
import { WITHIN_A_SECOND, expectNoProblems, playAgain } from './pages';

// The last part of the adventure of the family on Easy: Santa's Bedroom and the end of the story. The rooms before it are
// only doors, because `adventure-start.spec.ts` and `adventure-middle.spec.ts` play them.
playOnOwnServer(3108, familyFrom('santas-bedroom'));

test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

test("two players go from Santa's Bedroom to the end of the story, and start again", async ({ browser }) => {
  test.setTimeout(240_000);
  const pair = await FamilyPair.start(browser);
  const { tv, ola, kuba } = pair;

  await test.step('quick rooms', () => pair.hurryTo('santas-bedroom'));

  const room = tv.getByTestId('tv-room');

  await test.step("Santa's Bedroom in the attic", async () => {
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
