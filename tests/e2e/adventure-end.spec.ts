import { expect, test, type Page } from '@playwright/test';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { SMALL_CLOCKS, Solver as TowerSolver } from '../../content/rooms/testClockTower';
import { Solver as KitchenSolver } from '../../content/rooms/testGingerbreadKitchen';
import { Solver as LibrarySolver } from '../../content/rooms/testRuneLibrary';
import { Solver as BedroomSolver } from '../../content/rooms/testSantasBedroom';
import { Solver as ToySolver } from '../../content/rooms/testToyWorkshop';
import type { PlayedStep, RecordedPlay } from '../../src/shared/game/testPlay';
import type { Tile } from '../../src/shared/grid/tile';
import { familyFrom } from '../../src/server/testServer';
import { FamilyPair, middleOf } from './familyPair';
import { playOnOwnServer } from './ownServer';
import { WITHIN_A_SECOND, countAllPixels, expectNoProblems, playAgain, type Part } from './pages';

// The last part of the adventure of the family on Easy: the Toy Workshop, the Gingerbread Kitchen, the Rune Library, the
// Clock Tower, Santa's Bedroom and the end of the story. The rooms before them are only doors, because
// `adventure-start.spec.ts` and `adventure-middle.spec.ts` play them.
playOnOwnServer(3108, familyFrom('toy-workshop'));

test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

test('two players go from the Toy Workshop to the end of the story, and start again', async ({ browser }) => {
  test.setTimeout(300_000);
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

  await test.step('along the floor to the Rune Library, where they say the spell after one wrong attempt', async () => {
    await pair.goOn('rune-library');
    await pair.expectAtStart('rune-library');
    const books = tv.locator('[data-testid="tv-object"][data-look="book"]');
    const withRune = books.and(tv.locator('[data-sign]'));
    await expect(books).toHaveCount(4);
    await expect(withRune).toHaveCount(0);

    const play = pair.recorded('rune-library');
    new LibrarySolver(play).solve({ mistake: true });
    const { playTo, playTheRest } = inParts(pair, play);

    await playTo((step) => says(step, 'Szeleści kartka'));
    await expect(withRune).toHaveCount(1);
    await expect(withRune).toHaveAttribute('data-id', 'book1');
    // The ink of the rune, and none on the books that are still closed.
    const seen = async () => {
      const parts = ['book1', 'book2', 'book3', 'book4'].map(placeOfPages);
      const [first = 0, ...closed] = await countAllPixels(
        tv,
        parts.map((part) => ({ part, color: INK })),
      );
      return { first: first > 100, closed };
    };
    await expect.poll(seen).toEqual({ first: true, closed: [0, 0, 0] });

    const wrong = await playTo((step) => says(step, 'Jeszcze nie to zaklęcie'));
    await expect(wrong.getByTestId('toast')).toHaveText(
      'Jeszcze nie to zaklęcie. Sprawdźcie czwartą księgę!',
    );
    await expect(withRune).toHaveCount(3);
    const right = await playTo((step) => says(step, AWAKE));
    await expect(right.getByTestId('toast')).toContainText(AWAKE);
    await expect(withRune).toHaveCount(4);
    const reader = await playTo(
      ({ by, game }) => by?.action.t === 'inspect' && game.inspecting[by.elf] === 'book3',
    );
    await expect(reader.getByTestId('close-up-digit')).toHaveCSS('color', GOLD);
    await playTheRest();
    await pair.expectRoomDone('Cicho sza! Biblioteka otwarta. Coraz bliżej Mikołaja!');
  });

  await test.step('to the end of the floor and the Clock Tower, which runs after one wrong attempt', async () => {
    await pair.goOn('clock-tower');
    await pair.expectAtStart('clock-tower');
    const bigClock = tv.locator('[data-testid="tv-object"][data-look="bigClock"]');
    const smallClocks = tv.locator('[data-testid="tv-object"][data-look="smallClock"]');
    const set = smallClocks.and(tv.locator('[data-sign]'));
    const crank = tv.locator('[data-testid="tv-object"][data-id="crank"]');
    await expect(bigClock).toHaveCount(1);
    await expect(bigClock).not.toHaveAttribute('data-sign');
    await expect(smallClocks).toHaveCount(3);
    await expect(set).toHaveCount(0);
    // The hanging hands and the dashes are ink, too, so the pictures of the times are compared with them.
    const ink = () =>
      countAllPixels(
        tv,
        [placeOfFace('bigClock', 121, 40), ...SMALL_CLOCKS.map((id) => placeOfFace(id, 95, 26))].map(
          (part) => ({ part, color: INK }),
        ),
      );
    const stopped = await ink();
    /** Which faces have another picture than at the start: the big one, then the small ones. */
    const changed = async () => (await ink()).map((count, i) => Math.abs(count - (stopped[i] ?? 0)) > 10);

    const play = pair.recorded('clock-tower');
    new TowerSolver(play).solve({ mistake: true });
    const { playTo, playTheRest } = inParts(pair, play);

    await playTo((step) => says(step, 'Tik-tak!'));
    await expect(bigClock).toHaveAttribute('data-sign', 'bell');
    await expect(set).toHaveCount(0);
    await expect.poll(changed).toEqual([true, false, false, false]);
    expect((await ink())[0]).toBeGreaterThan(stopped[0] ?? 0);

    await playTo((step) => says(step, 'Zegar kuchni zadzwoni'));
    await expect(set).toHaveCount(1);
    await expect(set).toHaveAttribute('data-id', 'kitchen');
    await expect.poll(changed).toEqual([true, true, false, false]);

    const wrong = await playTo((step) => says(step, 'Zgrzyt!'));
    await expect(wrong.getByTestId('toast')).toHaveText('Zgrzyt! Zegar warsztatu dzwoni o złej porze.');
    await expect(set).toHaveCount(3);
    await expect(crank).toHaveAttribute('data-open', 'false');
    await playTo((step) => says(step, 'Bim-bam!'));
    await expect(crank).toHaveAttribute('data-open', 'true');
    const reader = await playTo(
      ({ by, game }) => by?.action.t === 'inspect' && game.inspecting[by.elf] === 'crank',
    );
    await expect(reader.getByTestId('close-up-digit')).toHaveCSS('color', GOLD);
    await playTheRest();
    await pair.expectRoomDone('Wieża bije! Tylko Mikołaj jeszcze śpi.');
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

  // The only film of the tests in real time; the others jump with the clock of the page.
  await test.step('the ending film on the TV, and no button on the phones', async () => {
    await expect(tv.getByTestId('tv-film')).toHaveAttribute('data-shot', 'goodbye', WITHIN_A_SECOND);
    const start = performance.now();
    await expect(tv.getByTestId('tv-done-heading')).toHaveCount(0);
    const expectOnlyTheLine = async (): Promise<void> => {
      for (const phone of [ola, kuba]) {
        await expect(phone.getByTestId('done')).toContainText('Brawo, elfy!');
        await expect(phone.getByTestId('done')).toContainText('Spójrz na telewizor.');
        await expect(phone.getByTestId('play-again-button')).toBeHidden();
        await expect(phone.getByTestId('play-again-hint')).toBeHidden();
      }
    };
    await expectOnlyTheLine();
    await expect(tv.getByTestId('tv-film-wishes')).toHaveText('Wesołych Świąt!', { timeout: 25_000 });
    await expectOnlyTheLine();
    await expect(tv.getByTestId('tv-done-heading')).toBeAttached({ timeout: 10_000 });
    const seconds = (performance.now() - start) / 1000;
    expect(seconds).toBeGreaterThan(25);
    expect(seconds).toBeLessThan(28);
    await expect(tv.getByTestId('tv-film')).toHaveCount(0);
  });

  await test.step('the end of the story on the TV, and the golden screens on the phones', async () => {
    await expect(tv.getByTestId('tv-done-heading')).toHaveText('Koniec przygody');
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
    await expect(ola.getByTestId('play-again-button')).toBeVisible();
    await expect(ola.getByTestId('play-again-hint')).toBeHidden();
    await expect(kuba.getByTestId('play-again-button')).toBeHidden();
    await expect(kuba.getByTestId('play-again-hint')).toHaveText(/^Jeszcze raz\? Grę zacznie Ola/);
    await expect(kuba.getByTestId('play-again-hint')).toBeVisible();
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
const INK = '#1b2130';
/** How the message about the right spell of the Rune Library starts. */
const AWAKE = 'Hu!';

/** Where the TV draws this cookie of the Gingerbread Kitchen. */
function placeOfCookie(id: string): Part {
  const { x, y, width, height } = middleOf(tileOf('gingerbread-kitchen', id));
  return { x: x - 24, y: y - 12, width: width + 48, height: height + 24 };
}

/** The pages of this book of the Rune Library, when it is open, without their edges. */
function placeOfPages(id: string): Part {
  const { x, y, width, height } = middleOf(tileOf('rune-library', id));
  return { x: x + width / 2 - 28, y: y + height / 2 - 122, width: 56, height: 42 };
}

/** A square in the face of this clock of the Clock Tower; `up` is how high its middle is above the floor. */
function placeOfFace(id: string, up: number, size: number): Part {
  const { x, y, width, height } = middleOf(tileOf('clock-tower', id));
  return { x: x + width / 2 - size / 2, y: y + height / 2 - up - size / 2, width: size, height: size };
}

function tileOf(roomId: string, id: string): Tile {
  const object = loadRoom(roomId, ROOMS_DIR, 'easy').objects.find((one) => one.id === id);
  const [tile] = object?.tiles ?? [];
  if (!tile) throw new Error(`no ${id}`);
  return tile;
}
