import { expect, test, type Page } from '@playwright/test';
import { elfColors } from '../../src/client/common/palette';
import { countPixels, elfPlace, expectNoProblems, openTv, startedPair, type Part } from './pages';

// The server is shared: a phone left open would stay in the game of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

const WITHIN_A_SECOND = { timeout: 1000 };

/** The face of the crate towards the lower left, before and after the push. */
const OLD_FACE: Part = { x: 526, y: 412, width: 42, height: 86 };
const NEW_FACE: Part = { x: 478, y: 436, width: 42, height: 86 };
const SHAFT: Part = { x: 520, y: 452, width: 96, height: 48 };
const CRATE_LEFT = '#a47641';
const CRATE_RIGHT = '#8b5e29';
const SHAFT_HOLE = '#1d252d';

const crateOnTv = (tv: Page) => tv.locator('[data-testid="tv-object"][data-id="crate"]');

test('a pushed crate slides to its new tile among the elves, also on a reloaded tv', async ({ browser }) => {
  // Many screenshots, and each one is slow without a graphics card.
  test.setTimeout(90_000);
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  await expect.poll(() => countPixels(tv, OLD_FACE, CRATE_LEFT)).toBeGreaterThan(1500);
  expect(await countPixels(tv, NEW_FACE, CRATE_LEFT)).toBe(0);
  expect(await countPixels(tv, SHAFT, SHAFT_HOLE)).toBe(0);

  await ola.getByTestId('action-button').tap();
  await expect(crateOnTv(tv)).toHaveAttribute('data-tiles', '4,6', WITHIN_A_SECOND);
  // Before the screenshots, because the message is gone after 4 seconds.
  await expect(ola.getByTestId('toast')).toHaveText('Skrzynia przesunięta!', WITHIN_A_SECOND);
  await expect(ola.getByTestId('nearby')).toHaveText('Szyb wentylacyjny');
  // The slide takes 130 ms, so the first picture must already be right.
  await tv.waitForTimeout(300);
  expect(await countPixels(tv, OLD_FACE, CRATE_LEFT)).toBe(0);
  expect(await countPixels(tv, NEW_FACE, CRATE_LEFT)).toBeGreaterThan(1500);
  expect(await countPixels(tv, SHAFT, SHAFT_HOLE)).toBeGreaterThan(400);
  await expect(kuba.getByTestId('toast')).toBeEmpty();

  // Ola goes behind the crate, Kuba in front of it.
  for (const phone of [ola, kuba]) await phone.getByTestId('arrow-sw').tap();
  const players = tv.getByTestId('tv-player');
  await expect(players.nth(0)).toHaveAttribute('data-tile', '4,5');
  await expect(players.nth(1)).toHaveAttribute('data-tile', '5,6');
  const expectOrder = async (): Promise<void> => {
    await expect.poll(() => countPixels(tv, elfPlace(568, 524), elfColors.tiny.css)).toBeGreaterThan(600);
    expect(await countPixels(tv, { x: 556, y: 464, width: 4, height: 4 }, CRATE_RIGHT)).toBe(16);
    expect(await countPixels(tv, { x: 558, y: 500, width: 4, height: 4 }, elfColors.tiny.css)).toBe(16);
    expect(await countPixels(tv, OLD_FACE, CRATE_LEFT)).toBe(0);
    expect(await countPixels(tv, NEW_FACE, CRATE_LEFT)).toBeGreaterThan(1500);
  };
  await expectOrder();

  await tv.reload();
  await expect(crateOnTv(tv)).toHaveAttribute('data-tiles', '4,6');
  await expectOrder();
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});
