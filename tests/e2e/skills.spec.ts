import { expect, test, type Page } from '@playwright/test';
import { elfColors } from '../../src/client/common/palette';
import {
  CODE,
  countPixels,
  elfPlace,
  expectNoProblems,
  openTv,
  startedPair,
  startedPlayers,
  type Part,
} from './pages';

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

async function walk(phone: Page, ...dirs: string[]): Promise<void> {
  for (const dir of dirs) await phone.getByTestId(`arrow-${dir}`).tap();
}

/** Presses the Magnifier and waits for the close-up with this title. */
async function openCloseUp(phone: Page, title: string): Promise<void> {
  await phone.getByTestId('magnifier-button').tap();
  await expect(phone.getByTestId('close-up-title')).toHaveText(title, WITHIN_A_SECOND);
}

/** The colors of the open close-up. */
function cardColors(phone: Page) {
  return phone.getByTestId('card').evaluate((card) => {
    const digit = card.querySelector('[data-testid="close-up-digit"]');
    if (!digit?.parentElement) throw new Error('no digit');
    const { backgroundColor, backgroundImage } = getComputedStyle(card);
    const { color, textShadow } = getComputedStyle(digit);
    return {
      background: backgroundColor,
      picture: backgroundImage,
      digit: color,
      glow: textShadow,
      paper: getComputedStyle(digit.parentElement).backgroundColor,
    };
  });
}

test('the torch and the shaft have cards in the colors of the design', async ({ browser }) => {
  const tv = await openTv(browser);
  const [ola, kuba] = await startedPlayers(browser, tv, [
    { name: 'Ola', elf: 'uvTorch' },
    { name: 'Kuba', elf: 'tiny' },
  ]);
  if (!ola || !kuba) throw new Error('a phone is missing');
  await walk(ola, 'sw');
  await expect(ola.getByTestId('nearby')).toHaveText('Duży prezent');
  await openCloseUp(ola, 'Latarka UV');
  const torch = await cardColors(ola);
  expect(torch.picture).toContain('radial-gradient');
  for (const color of ['rgb(71, 19, 124)', 'rgb(15, 2, 44)']) expect(torch.picture).toContain(color);
  expect(torch.digit).toBe('rgb(129, 253, 160)');
  expect(torch.glow).toContain('rgb(59, 224, 116)');

  // Nobody is the Strongman, so Tiny can push the crate, too.
  await kuba.getByTestId('action-button').tap();
  await expect(crateOnTv(tv)).toHaveAttribute('data-tiles', '3,5');
  await openCloseUp(kuba, 'W szybie');
  const shaft = await cardColors(kuba);
  expect(shaft.picture).toContain('repeating-linear-gradient');
  for (const color of ['rgb(33, 39, 46)', 'rgb(26, 32, 38)']) expect(shaft.picture).toContain(color);
  expect(shaft).toMatchObject({ digit: 'rgb(27, 33, 48)', paper: 'rgb(245, 238, 220)' });

  // The present of an elf without the torch stays red.
  await walk(kuba, 'ne', 'nw', 'nw');
  await expect(kuba.getByTestId('nearby')).toHaveText('Duży prezent');
  await openCloseUp(kuba, 'Duży prezent');
  await expect(kuba.getByTestId('close-up-helper')).toHaveText('Zielony');
  expect(await cardColors(kuba)).toMatchObject({ background: 'rgb(168, 54, 52)', picture: 'none' });
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('four phones find a digit each, and only the own one', async ({ browser }) => {
  test.setTimeout(90_000);
  const tv = await openTv(browser);
  const [ola, kuba, zosia, stas] = await startedPlayers(browser, tv, [
    { name: 'Ola', elf: 'strongman' },
    { name: 'Kuba', elf: 'tiny' },
    { name: 'Zosia', elf: 'runeReader' },
    { name: 'Staś', elf: 'uvTorch' },
  ]);
  if (!ola || !kuba || !zosia || !stas) throw new Error('a phone is missing');
  await ola.getByTestId('action-button').tap();
  await expect(ola.getByTestId('toast')).toHaveText('Skrzynia przesunięta!', WITHIN_A_SECOND);
  await expect(kuba.getByTestId('nearby')).toHaveText('Szyb wentylacyjny');
  await walk(zosia, 'sw', 'nw');
  await expect(zosia.getByTestId('nearby')).toHaveText('Ściana z runami');
  await walk(stas, 'sw');
  await expect(stas.getByTestId('nearby')).toHaveText('Duży prezent');

  const finds = [
    { phone: kuba, title: 'W szybie', digit: CODE.charAt(3), place: 'cyfra 4 z 4' },
    { phone: zosia, title: 'Runy elfów', digit: CODE.charAt(1), place: 'cyfra 2 z 4' },
    { phone: stas, title: 'Latarka UV', digit: CODE.charAt(2), place: 'cyfra 3 z 4' },
  ];
  for (const { phone, title, digit, place } of finds) {
    await openCloseUp(phone, title);
    await expect(phone.getByTestId('close-up-digit')).toHaveText(digit);
    await expect(phone.getByTestId('close-up')).toContainText(place);
    await expect(phone.getByTestId('close-up-helper')).toBeHidden();
  }

  await openCloseUp(ola, 'Za wąsko');
  await expect(ola.getByTestId('close-up-helper')).toHaveText('Żółty');
  await expect(ola.getByTestId('close-up-helper').locator('svg')).toBeVisible();
  await expect(ola.getByTestId('close-up-digit')).toBeHidden();

  // All four close-ups are open now.
  for (const { title, place, phone: owner } of finds) {
    for (const page of [tv, ola, kuba, zosia, stas]) {
      if (page === owner) continue;
      await expect(page.locator('body')).not.toContainText(place);
      await expect(page.getByTestId('close-up-title').filter({ hasText: title })).toHaveCount(0);
    }
  }
  for (const page of [tv, ola, kuba, zosia, stas]) expectNoProblems(page);
});
