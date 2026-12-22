import { expect, test, type Page } from '@playwright/test';
import { elfColors, palette } from '../../src/client/common/palette';
import { FILM_MS } from '../../src/shared/game/film';
import { ELF_IDS } from '../../src/shared/lobby/elves';
import { lobbyWith } from './fakeTv';
import { FilmTv, LAST_VIEWS } from './filmTv';
import {
  CANVAS,
  WITHIN_A_SECOND,
  changedPixels,
  countAllPixels,
  countPixels,
  drawingSize,
  expectNoProblems,
  picture,
} from './pages';

// The ending film and the results on the real TV page, with a fake server behind it and a clock that jumps.
// `adventure-end.spec.ts` plays the whole film in real time.

const POLISH = [
  'Sanie już lecą, a worek jest pełen prezentów.',
  '„Dziękuję, elfy! Bez was przespałbym święta!”',
  'Wesołych Świąt!',
];
const ENGLISH = [
  'The sleigh is on its way with a sack full of presents.',
  '“Thank you, elves! I would have slept through it all!”',
  'Merry Christmas!',
];

test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

/** In the middle of the big moon, away from its craters. No other shot has its color there. */
const MOON = { x: 860, y: 300, width: 40, height: 40 };

/** `data-shot` comes from the model; this looks at the picture itself. */
async function expectMoon(tv: Page, isThere: boolean): Promise<void> {
  await expect
    .poll(() => countPixels(tv, MOON, palette.cream.css))
    .toBe(isThere ? MOON.width * MOON.height : 0);
}

/** On the chest of each of the 4 elves in the yard, above the belt, also while it hops. */
const CHESTS = ELF_IDS.slice(0, 4).map((elf, nth) => ({
  part: { x: 465 + nth * 110, y: 617, width: 20, height: 8 },
  color: elfColors[elf].css,
}));

/** Two equal pictures, 1.5 s apart. */
async function expectStill(tv: Page): Promise<void> {
  // With the clock of the test several frames of the page may be one on the screen, so counting them is not enough.
  await expect.poll(async () => changedPixels(tv, await picture(tv, CANVAS), CANVAS)).toBe(0);
  const before = await picture(tv, CANVAS);
  await tv.waitForTimeout(1500);
  expect(await changedPixels(tv, before, CANVAS)).toBe(0);
}

test('the film shows its five shots, also in another language, and then the results stand still', async ({
  browser,
}) => {
  const film = await FilmTv.start(browser);
  const { tv } = film;
  await film.expectShot('goodbye');

  await test.step('every elf is there in its own color', async () => {
    await expect
      .poll(() => countAllPixels(tv, CHESTS))
      .toEqual(CHESTS.map(({ part }) => part.width * part.height));
  });

  await test.step('it moves', async () => {
    await film.jumpTo(1500);
    const before = await picture(tv, CANVAS);
    await expect.poll(() => changedPixels(tv, before, CANVAS)).toBeGreaterThan(100);
  });

  await test.step('L in the middle does not start it again', async () => {
    // The first key turns the sound on, which takes a moment of real time; then its line goes away.
    await tv.keyboard.press('Shift');
    await expect(tv.getByTestId('tv-sound-line')).toBeEmpty();
    await film.jumpTo(5000);
    await tv.keyboard.press('l');
    await expect(tv.locator('html')).toHaveAttribute('lang', 'en');
    await film.expectShot('goodbye');
    // Less than two seconds later it is already the next shot.
    await film.jumpTo(6500);
    await film.expectShot('presents');
  });

  await test.step('the other shots and the wishes', async () => {
    await expectMoon(tv, false);
    await film.jumpTo(11_000);
    await film.expectShot('takeOff');
    await expectMoon(tv, true);
    await film.jumpTo(17_000);
    await film.expectShot('roofs');
    await expectMoon(tv, false);
    await film.jumpTo(21_600);
    await film.expectShot('christmas');
    await film.jumpTo(23_000);
    await expect(tv.getByTestId('tv-film-wishes')).toHaveText('Merry Christmas!');
    await film.expectShot('christmas');
  });

  await test.step('the results', async () => {
    await film.jumpTo(FILM_MS);
    await expect(tv.getByTestId('tv-film')).toHaveCount(0);
    await expect(tv.getByTestId('tv-film-wishes')).toHaveCount(0);
    await expect(tv.getByTestId('tv-done-heading')).toHaveText('The end of the adventure');
    await expect(tv.getByTestId('tv-done-title')).toHaveText('Santa is up!');
    await expect(tv.getByTestId('tv-ending-line')).toHaveText(ENGLISH);
    await expect(tv.getByTestId('tv-done-dot')).toHaveCount(4);
    await expectStill(tv);
    await tv.keyboard.press('l');
    await expect(tv.getByTestId('tv-done-heading')).toHaveText('Koniec przygody');
    await expect(tv.getByTestId('tv-done-title')).toHaveText('Mikołaj wstał!');
    await expect(tv.getByTestId('tv-ending-line')).toHaveText(POLISH);
    await expect(tv.getByTestId('tv-done-total')).toHaveText(/45:10$/);
    await expectStill(tv);
  });
  expectNoProblems(tv);
});

test('a TV reloaded during the film shows the results at once', async ({ browser }) => {
  const film = await FilmTv.start(browser);
  const { tv } = film;
  await film.jumpTo(8000);
  // Remembers whether the new page has ever had the film.
  await tv.addInitScript(() => {
    const seen = { film: false };
    Object.assign(window, { seen });
    new MutationObserver(() => {
      if (document.querySelector('[data-testid="tv-film"]')) seen.film = true;
    }).observe(document, { childList: true, subtree: true });
  });
  await tv.reload();
  await expect(tv.getByTestId('tv-done-heading')).toHaveText('Koniec przygody');
  await expect(tv.getByTestId('tv-ending-line')).toHaveText(POLISH);
  // The request to turn on the sound may come a moment after the page; the first key takes it away for good.
  await tv.keyboard.press('Shift');
  await expect(tv.getByTestId('tv-sound-line')).toBeEmpty();
  await expectStill(tv);
  expect(await tv.evaluate(() => (window as unknown as { seen: { film: boolean } }).seen.film)).toBe(false);
  expectNoProblems(tv);
});

test('a lost connection does not stop the film, the lobby does, and the next end starts a new one', async ({
  browser,
}) => {
  test.setTimeout(60_000);
  const film = await FilmTv.start(browser);
  const { tv } = film;
  const status = tv.getByTestId('tv-status');

  await test.step('without a connection it goes on, with the status', async () => {
    await film.jumpTo(6200);
    await film.lose();
    await expect(status).toHaveText('Brak połączenia z serwerem – ponowne łączenie…');
    await film.expectShot('presents');
    await film.jumpTo(12_000);
    await film.expectShot('takeOff');
    await expectMoon(tv, true);
  });

  await test.step('and also after the same view has come again', async () => {
    const before = film.connections;
    film.comeBack();
    await expect(status).toBeEmpty({ timeout: 10_000 });
    expect(film.connections).toBe(before + 1);
    await film.jumpTo(17_000);
    await film.expectShot('roofs');
  });

  await test.step('the lobby ends it at once', async () => {
    film.send(lobbyWith(['Ola', 'Kuba']));
    await expect(tv.getByTestId('tv-film')).toHaveCount(0, WITHIN_A_SECOND);
    await expect(tv.getByTestId('tv-counter')).toBeAttached();
  });

  await test.step('the next end of the last room starts it from the beginning', async () => {
    film.send(LAST_VIEWS.room);
    await expect(tv.getByTestId('tv-room')).toBeAttached();
    await film.playEnd();
    await film.expectShot('goodbye');
    await film.jumpTo(11_000);
    await film.expectShot('takeOff');
    await expectMoon(tv, true);
    await film.jumpTo(FILM_MS);
    await expect(tv.getByTestId('tv-done-heading')).toHaveText('Koniec przygody');
  });
  expectNoProblems(tv);
});

const HD = { width: 1280, height: 720 };
const FULL_HD = { width: 1920, height: 1080 };
const UHD = { width: 3840, height: 2160 };

for (const { query, inUhd, inFullHd } of [
  { query: '?picture=720', inUhd: HD, inFullHd: HD },
  { query: '', inUhd: FULL_HD, inFullHd: FULL_HD },
  { query: '?picture=2160', inUhd: UHD, inFullHd: FULL_HD },
]) {
  test(`the film has the size of the picture at /tv/${query}, also when the window changes`, async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const film = await FilmTv.start(browser, { viewport: UHD, query });
    const { tv } = film;
    await film.jumpTo(6300);
    await film.expectShot('presents');
    expect(await drawingSize(tv)).toEqual(inUhd);

    await tv.setViewportSize(FULL_HD);
    await expect.poll(() => drawingSize(tv)).toEqual(inFullHd);
    // From the start it would still be the first shot.
    await film.jumpTo(11_000);
    await film.expectShot('takeOff');
    expect(await drawingSize(tv)).toEqual(inFullHd);
    await film.jumpTo(23_000);
    await expect(tv.getByTestId('tv-film-wishes')).toHaveText('Wesołych Świąt!');
    expectNoProblems(tv);
  });
}
