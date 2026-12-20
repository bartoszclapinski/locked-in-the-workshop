import { expect, test, type Browser, type Page } from '@playwright/test';
import { LEVELS, type Level } from '../../src/shared/lobby/level';
import { packingRoomOnly } from '../../src/server/testServer';
import {
  NO_HURRY,
  WITHIN_A_SECOND,
  chooseLevel,
  codeOn,
  expectNoProblems,
  finish,
  openKeypad,
  openTv,
  readyPlayers,
  sentCount,
  startedPlayers,
  tapReady,
  walk,
  walkOlaToTheSafe,
  type Player,
} from './pages';
import { playOnOwnServer } from './ownServer';

// The host chooses the level before Start, and the Packing Room is played on it.

// These tests end the game, so their adventure is only the Packing Room.
playOnOwnServer(3105, packingRoomOnly());

// A phone left open would stay in the lobby of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

/** Ola is the host. */
const PLAYERS: readonly Player[] = [
  { name: 'Ola', elf: 'keenEar' },
  { name: 'Kuba', elf: 'handyman' },
];

function both([ola, kuba]: Page[]): { ola: Page; kuba: Page } {
  if (!ola || !kuba) throw new Error('a phone is missing');
  return { ola, kuba };
}

async function expectMarked(
  host: Page,
  marked: Level,
  limit: { timeout?: number } = NO_HURRY,
): Promise<void> {
  for (const level of LEVELS) {
    const button = host.getByTestId(`level-${level}`);
    await expect(button).toHaveAttribute('aria-pressed', String(level === marked), limit);
  }
}

async function startedOn(level: Level, browser: Browser) {
  const tv = await openTv(browser);
  const choose = async ([host]: Page[]): Promise<void> => {
    if (host) await chooseLevel(host, level);
  };
  return { tv, ...both(await startedPlayers(browser, tv, PLAYERS, choose)) };
}

test('the host chooses the level, everybody sees it, and nobody stops being ready', async ({ browser }) => {
  const tv = await openTv(browser);
  await expect(tv.getByTestId('tv-level')).toHaveText('Poziom: Normalny');
  const { ola, kuba } = both(await readyPlayers(browser, tv, PLAYERS));
  await expect(ola.getByTestId('levels')).toContainText('Poziom trudności');
  await expectMarked(ola, 'normal');
  await expect(ola.getByTestId('level')).toBeHidden();
  await expect(kuba.getByTestId('levels')).toBeHidden();
  await expect(kuba.getByTestId('level')).toHaveText('Poziom: Normalny');

  await ola.getByTestId('level-hard').tap();
  await Promise.all([
    expectMarked(ola, 'hard', WITHIN_A_SECOND),
    expect(tv.getByTestId('tv-level')).toHaveText('Poziom: Trudny', WITHIN_A_SECOND),
    expect(kuba.getByTestId('level')).toHaveText('Poziom: Trudny', WITHIN_A_SECOND),
  ]);
  for (const player of await tv.getByTestId('tv-player').all()) {
    await expect(player).toHaveAttribute('data-ready', 'true');
  }
  await kuba.getByTestId('language-button').tap();
  await expect(kuba.getByTestId('level')).toHaveText('Difficulty: Hard');
  await ola.getByTestId('start-button').tap();
  for (const phone of [ola, kuba]) await expect(phone.getByTestId('pad')).toBeVisible();
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('the next host finds the chosen level and can change it', async ({ browser }) => {
  const tv = await openTv(browser);
  const { ola, kuba } = both(await readyPlayers(browser, tv, PLAYERS));
  await chooseLevel(ola, 'hard');
  await ola.close();
  await expect(kuba.getByTestId('levels')).toBeVisible();
  await expect(kuba.getByTestId('level')).toBeHidden();
  await expectMarked(kuba, 'hard');
  await chooseLevel(kuba, 'easy');
  await expect(tv.getByTestId('tv-level')).toHaveText('Poziom: Łatwy');
  for (const page of [tv, kuba]) expectNoProblems(page);
});

test('without a connection the buttons do not work, and nothing is sent later', async ({ browser }) => {
  const tv = await openTv(browser);
  const { ola } = both(await readyPlayers(browser, tv, PLAYERS));
  const hard = ola.getByTestId('level-hard');
  await ola.context().setOffline(true);
  for (const level of LEVELS) await expect(ola.getByTestId(`level-${level}`)).toBeDisabled();
  await hard.tap({ force: true });
  await ola.context().setOffline(false);
  await expect(hard).toBeEnabled({ timeout: 10_000 });
  await expectMarked(ola, 'normal');
  expect(sentCount(ola, 'chooseLevel')).toBe(0);
  await expect(tv.getByTestId('tv-level')).toHaveText('Poziom: Normalny');
});

test('on Easy the table says where to look, and the safe has 3 digits', async ({ browser }) => {
  const { tv, ola, kuba } = await startedOn('easy', browser);
  await walk(kuba, 'ne');
  await expect(kuba.getByTestId('nearby')).toHaveText('Stół z kartką');
  await kuba.getByTestId('magnifier-button').tap();
  await expect(kuba.getByTestId('close-up-line').last()).toHaveText(
    '3. Cyfry kodu ukryć: na ścianie z runami, na dużym prezencie i w szybie pod skrzynią',
  );
  await expect(kuba.getByTestId('close-up-digit')).toBeHidden();

  await walkOlaToTheSafe(ola);
  await openKeypad(ola);
  await expect(ola.getByTestId('slot')).toHaveCount(3);
  await ola.getByTestId('keypad').getByTestId('keypad-close').tap();
  await expect(ola.getByTestId('pad')).not.toHaveAttribute('inert');
  await finish(ola, codeOn('easy'));
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('on Hard the Handyman finds the fifth digit, and the level stays for the next game', async ({
  browser,
}) => {
  const { tv, ola, kuba } = await startedOn('hard', browser);
  await walk(kuba, 'nw', 'ne', 'nw', 'nw', 'ne', 'ne');
  await expect(kuba.getByTestId('nearby')).toHaveText('Taśma');
  await kuba.getByTestId('magnifier-button').tap();
  await expect(kuba.getByTestId('close-up-title')).toHaveText('Pod klapką');
  await expect(kuba.getByTestId('close-up-digit')).toHaveText(codeOn('hard').charAt(4));
  await expect(kuba.getByTestId('close-up')).toContainText('cyfra 5 z 5');

  await walkOlaToTheSafe(ola);
  await openKeypad(ola);
  await expect(ola.getByTestId('slot')).toHaveCount(5);
  await ola.getByTestId('keypad').getByTestId('keypad-close').tap();
  await expect(ola.getByTestId('pad')).not.toHaveAttribute('inert');
  await finish(ola, codeOn('hard'));

  await expect(ola.getByTestId('done')).not.toHaveAttribute('inert');
  await ola.getByTestId('play-again-button').tap();
  await expect(tv.getByTestId('tv-level')).toHaveText('Poziom: Trudny');
  await expect(ola.getByTestId('choose')).not.toHaveAttribute('inert');
  await tapReady(ola);
  await expectMarked(ola, 'hard');
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});
