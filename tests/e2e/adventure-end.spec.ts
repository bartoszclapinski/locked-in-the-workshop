import { expect, test, type Page } from '@playwright/test';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { Solver as KitchenSolver } from '../../content/rooms/testGingerbreadKitchen';
import { Solver as LibrarySolver } from '../../content/rooms/testRuneLibrary';
import { Solver as BedroomSolver } from '../../content/rooms/testSantasBedroom';
import { Solver as ToySolver } from '../../content/rooms/testToyWorkshop';
import type { PlayedStep, RecordedPlay } from '../../src/shared/game/testPlay';
import { familyFrom } from '../../src/server/testServer';
import { FamilyPair, middleOf } from './familyPair';
import { playOnOwnServer } from './ownServer';
import { WITHIN_A_SECOND, countAllPixels, expectNoProblems, playAgain, type Part } from './pages';

// The last part of the adventure of the family on Easy: the Toy Workshop, the Gingerbread Kitchen, the Rune Library, Santa's
// Bedroom and the end of the story. The rooms before them are only doors, because `adventure-start.spec.ts` and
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

    const play = pair.recorded('toy-workshop');
    new ToySolver(play).solve({ mistake: true });
    const { playTo, playTheRest } = inParts(pair, play);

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
    await expect(reader.getByTestId('close-up-digit')).toHaveCSS('color', GOLD);
    await playTheRest();
    await pair.expectRoomDone('Co za koncert! Zabawki są gotowe na święta!');
  });

  await test.step('up to the Gingerbread Kitchen, where they bake after one wrong attempt', async () => {
    await pair.goOn('gingerbread-kitchen');
    await pair.expectAtStart('gingerbread-kitchen');
    const cookies = tv.locator('[data-testid="tv-object"][data-look="cookie"]');
    const withIcing = cookies.and(tv.locator('[data-open="true"]'));
    const oven = tv.locator('[data-testid="tv-object"][data-id="oven"]');
    await expect(cookies).toHaveCount(12);
    await expect(withIcing).toHaveCount(0);

    const play = pair.recorded('gingerbread-kitchen');
    new KitchenSolver(play).solve({ mistake: true });
    const { playTo, playTheRest } = inParts(pair, play);

    await playTo((step) => says(step, 'Piernik ma lukier!'));
    await expect(withIcing).toHaveCount(1);
    await expect(withIcing).toHaveAttribute('data-id', 'star1');
    const wrong = await playTo((step) => says(step, 'Jeszcze nie.'));
    await expect(wrong.getByTestId('toast')).toHaveText('Jeszcze nie. Sprawdźcie księżyce!');
    await expect(oven).toHaveAttribute('data-open', 'false');
    await expect(withIcing).toHaveCount(6);

    await playTo((step) => says(step, 'Piernik ma lukier!'));
    await expect(withIcing).toHaveCount(7);
    // One with icing and a plain one, both without an elf on them or in front of them.
    const seen = async () => {
      const [iced = 0, plain = 0] = await countAllPixels(tv, [
        { part: placeOfCookie('star1'), color: ICING },
        { part: placeOfCookie('heart4'), color: ICING },
      ]);
      return { iced: iced > 100, plain };
    };
    await expect.poll(seen).toEqual({ iced: true, plain: 0 });

    await playTo((step) => says(step, 'Upieczone!'));
    await expect(oven).toHaveAttribute('data-open', 'true');
    const reader = await playTo(({ by, game }) => by !== null && game.inspecting[by.elf] === 'oven');
    await expect(reader.getByTestId('close-up-digit')).toHaveCSS('color', GOLD);
    await playTheRest();
    await pair.expectRoomDone('Pierniki gotowe! Mikołaj będzie zachwycony!');
  });

  await test.step('along the floor to the Rune Library', async () => {
    await pair.goOn('rune-library');
    await pair.expectAtStart('rune-library');
    const library = pair.recorded('rune-library');
    new LibrarySolver(library).solve();
    await pair.replay(library);
    await pair.expectRoomDone('Cicho sza! Biblioteka otwarta. Coraz bliżej Mikołaja!');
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

/** Plays a game that a solver has recorded, one part after the other. */
function inParts(pair: FamilyPair, { room, lobby, steps }: RecordedPlay) {
  let done = 0;
  return {
    /** Up to and with the next step like this; returns the phone that took it. */
    playTo: async (isIt: (step: PlayedStep) => boolean): Promise<Page> => {
      const next = steps.findIndex((step, i) => i >= done && isIt(step)) + 1;
      expect(next).toBeGreaterThan(done);
      await pair.replay({ room, lobby, steps: steps.slice(done, next) });
      done = next;
      return steps[next - 1]?.by?.elf === 'keenEar' ? pair.ola : pair.kuba;
    },
    playTheRest: () => pair.replay({ room, lobby, steps: steps.slice(done) }),
  };
}

/** Whether this step is an Action after which the phone has a message that starts like this. */
function says({ by, game }: PlayedStep, start: string): boolean {
  const text = by?.action.t === 'action' ? game.toasts[by.elf]?.text : undefined;
  return typeof text === 'object' && text.pl.startsWith(start);
}

/** `palette.gold`, as the browser writes it. */
const GOLD = 'rgb(235, 189, 87)';
const ICING = '#fff1dc';

/** Where the TV draws this cookie of the Gingerbread Kitchen. */
function placeOfCookie(id: string): Part {
  const cookie = loadRoom('gingerbread-kitchen', ROOMS_DIR, 'easy').objects.find((one) => one.id === id);
  const [tile] = cookie?.tiles ?? [];
  if (!tile) throw new Error(`no ${id}`);
  const { x, y, width, height } = middleOf(tile);
  return { x: x - 24, y: y - 12, width: width + 48, height: height + 24 };
}
