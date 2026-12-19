import { expect, test, type Page } from '@playwright/test';
import { elfColors } from '../../src/client/common/palette';
import { DIRECTIONS } from '../../src/shared/grid/direction';
import {
  countPixels,
  elfPlace,
  expectNoProblems,
  joinAs,
  joinPath,
  openPhone,
  openTv,
  startedPair,
  takeElf,
  tapReady,
} from './pages';

// The server is shared: a phone left open would stay in the game of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

const WITHIN_A_SECOND = { timeout: 1000 };
const SMALL_PHONE = { width: 360, height: 640 };
const MIN_ARROW = 56;
/** For the Magnifier and the Action button of the next stories. */
const FREE_ON_THE_RIGHT = 130;

const ARROW_NAMES = {
  pl: ['w prawo w górę', 'w prawo w dół', 'w lewo w dół', 'w lewo w górę'],
  en: ['up right', 'down right', 'down left', 'up left'],
};

async function expectArrows(phone: Page, language: 'pl' | 'en'): Promise<void> {
  await expect(phone.getByTestId('pad').getByRole('button')).toHaveCount(4);
  for (const [i, dir] of DIRECTIONS.entries()) {
    await expect(phone.getByTestId(`arrow-${dir}`)).toHaveAccessibleName(ARROW_NAMES[language][i] ?? '');
  }
}

test('after start the pad shows the own elf, the instruction and four arrows', async ({ browser }) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  await expect(ola.getByTestId('pad-elf')).toHaveText('Czerwony · Siłacz');
  await expect(kuba.getByTestId('pad-elf')).toHaveText('Żółty · Mały');
  const pad = ola.getByTestId('pad');
  await expect(pad).toContainText('Przesuwa ciężkie skrzynie');
  await expect(pad).toContainText('Chodź strzałkami i patrz na telewizor.');
  await expectArrows(ola, 'pl');

  await ola.getByTestId('language-button').tap();
  await expect(ola.getByTestId('pad-elf')).toHaveText('Red · Strongman');
  await expect(pad).toContainText('Moves heavy crates');
  await expect(pad).toContainText('Walk with the arrows and look at the TV.');
  await expectArrows(ola, 'en');
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('a tap on an arrow moves only the own elf on the tv', async ({ browser }) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const players = tv.getByTestId('tv-player');
  await ola.getByTestId('arrow-ne').tap();
  await expect(players.nth(0)).toHaveAttribute('data-tile', '4,3', WITHIN_A_SECOND);
  await expect(players.nth(1)).toHaveAttribute('data-tile', '5,5');
  await expect.poll(() => countPixels(tv, elfPlace(664, 428), elfColors.strongman.css)).toBeGreaterThan(600);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('on a small phone the whole pad fits and every arrow is big enough', async ({ browser }) => {
  const tv = await openTv(browser);
  const path = await joinPath(tv);
  // The Handyman has the longest label.
  const ola = await openPhone(browser, path, SMALL_PHONE);
  await joinAs(ola, 'Ola');
  await takeElf(ola, 'handyman');
  await tapReady(ola);
  const kuba = await openPhone(browser, path);
  await joinAs(kuba, 'Kuba');
  await takeElf(kuba, 'tiny');
  await tapReady(kuba);
  await ola.getByTestId('start-button').tap();
  const pad = ola.getByTestId('pad');
  await expect(pad).toBeVisible();
  await expect(pad).not.toHaveAttribute('inert');

  for (const language of ['pl', 'en']) {
    await expect(ola.locator('html')).toHaveAttribute('lang', language);
    const page = await ola.evaluate(() => {
      const { scrollWidth, scrollHeight } = document.documentElement;
      return { scrollWidth, scrollHeight };
    });
    expect(page.scrollWidth).toBeLessThanOrEqual(SMALL_PHONE.width);
    expect(page.scrollHeight).toBeLessThanOrEqual(SMALL_PHONE.height);

    const dpad = await ola.getByTestId('dpad').boundingBox();
    if (!dpad) throw new Error('the D-pad is not visible');
    expect(dpad.x + dpad.width).toBeLessThanOrEqual(SMALL_PHONE.width - FREE_ON_THE_RIGHT);

    for (const dir of DIRECTIONS) {
      const arrow = await ola.getByTestId(`arrow-${dir}`).evaluate((el: HTMLElement) => {
        const { left, top, right, bottom } = el.getBoundingClientRect();
        const atCentre = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
        // The rectangle is bigger than the arrow, because it surrounds a rotated square.
        const size = Math.min(el.offsetWidth, el.offsetHeight);
        return { left, top, right, bottom, size, isOnTop: atCentre?.closest('button') === el };
      });
      expect(arrow.size).toBeGreaterThanOrEqual(MIN_ARROW);
      expect(arrow.left).toBeGreaterThanOrEqual(0);
      expect(arrow.top).toBeGreaterThanOrEqual(0);
      expect(arrow.right).toBeLessThanOrEqual(SMALL_PHONE.width);
      expect(arrow.bottom).toBeLessThanOrEqual(SMALL_PHONE.height);
      expect(arrow.isOnTop).toBe(true);
    }
    await ola.getByTestId('language-button').tap();
  }
  expectNoProblems(ola);
});
