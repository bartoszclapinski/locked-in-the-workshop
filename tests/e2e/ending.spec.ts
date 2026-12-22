import { expect, test, type Page } from '@playwright/test';
import { FILM_MS } from '../../src/shared/game/film';
import { FilmTv } from './filmTv';
import { CANVAS, changedPixels, expectNoProblems, picture } from './pages';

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
    await film.jumpTo(11_000);
    await film.expectShot('takeOff');
    await film.jumpTo(17_000);
    await film.expectShot('roofs');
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
