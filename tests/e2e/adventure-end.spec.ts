import { expect, test, type Page } from '@playwright/test';
import { Solver as KitchenSolver } from '../../content/rooms/testGingerbreadKitchen';
import { Solver as BedroomSolver } from '../../content/rooms/testSantasBedroom';
import { Solver as ToySolver } from '../../content/rooms/testToyWorkshop';
import type { PlayedStep, RecordedPlay } from '../../src/shared/game/testPlay';
import { familyFrom } from '../../src/server/testServer';
import { FamilyPair } from './familyPair';
import { playOnOwnServer } from './ownServer';
import { WITHIN_A_SECOND, expectNoProblems, playAgain } from './pages';

// The last part of the adventure of the family on Easy: the Toy Workshop, the Gingerbread Kitchen, Santa's Bedroom and the
// end of the story. The rooms before them are only doors, because `adventure-start.spec.ts` and
// `adventure-middle.spec.ts` play them.
playOnOwnServer(3108, familyFrom('toy-workshop'));

test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

test('two players go from the Toy Workshop to the end of the story, and start again', async ({ browser }) => {
  test.setTimeout(240_000);
  const pair = await FamilyPair.start(browser);
  const { tv, ola, kuba } = pair;

  await test.step('quick rooms', () => pair.hurryTo('toy-workshop'));

  const room = tv.getByTestId('tv-room');

  await test.step('the Toy Workshop, where the toys play a concert after one wrong note', async () => {
    await pair.expectAtStart('toy-workshop');
    const toys = tv.locator('[data-testid="tv-object"][data-look="toy"]');
    const playing = toys.and(tv.locator('[data-open="true"]'));
    await expect(toys).toHaveCount(4);
    await expect(playing).toHaveCount(0);

    const { room: workshop, lobby, steps } = solved(pair);
    let done = 0;
    /** Plays up to and with the first step like this, and returns the phone that took it. */
    const playTo = async (isIt: (step: PlayedStep) => boolean): Promise<Page> => {
      const next = steps.findIndex((step, i) => i >= done && isIt(step)) + 1;
      expect(next).toBeGreaterThan(done);
      await pair.replay({ room: workshop, lobby, steps: steps.slice(done, next) });
      done = next;
      return steps[next - 1]?.by?.elf === 'keenEar' ? ola : kuba;
    };
    const says = ({ by, game }: PlayedStep, start: string): boolean => {
      const text = by?.action.t === 'action' ? game.toasts[by.elf]?.text : undefined;
      return typeof text === 'object' && text.pl.startsWith(start);
    };

    await playTo((step) => says(step, 'Gra! To był pierwszy'));
    await expect(playing).toHaveCount(1);
    await expect(playing).toHaveAttribute('data-id', 'bear');
    const wrong = await playTo((step) => says(step, 'Jeszcze nie teraz'));
    await expect(wrong.getByTestId('toast')).toHaveText('Jeszcze nie teraz. Kto zna następny dźwięk?');
    await expect(playing).toHaveCount(1);
    await expect(playing).toHaveAttribute('data-id', 'bear');
    await playTo((step) => says(step, 'Koncert!'));
    await expect(playing).toHaveCount(4);
    const reader = await playTo(({ by, game }) => by !== null && game.inspecting[by.elf] === 'duck');
    await expect(reader.getByTestId('close-up-digit')).toHaveCSS('color', 'rgb(235, 189, 87)');
    await pair.replay({ room: workshop, lobby, steps: steps.slice(done) });
    await pair.expectRoomDone('Co za koncert! Zabawki są gotowe na święta!');
  });

  await test.step('up to the Gingerbread Kitchen, where they bake', async () => {
    await pair.goOn('gingerbread-kitchen');
    await pair.expectAtStart('gingerbread-kitchen');
    const kitchen = pair.recorded('gingerbread-kitchen');
    new KitchenSolver(kitchen).solve();
    await pair.replay(kitchen);
    await pair.expectRoomDone('Pierniki gotowe! Mikołaj będzie zachwycony!');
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

function solved(pair: FamilyPair): RecordedPlay {
  const play = pair.recorded('toy-workshop');
  new ToySolver(play).solve({ mistake: true });
  return play;
}
