import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { elfColors, palette } from '../../src/client/common/palette';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { LEVELS } from '../../src/shared/lobby/level';
import {
  CODE,
  countPixels,
  elfPlace,
  expectNoProblems,
  fingersOf,
  openTv,
  sentCount,
  startedPair,
  type Part,
} from './pages';

// The server is shared: a phone left open would stay in the game of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

const WITHIN_A_SECOND = { timeout: 1000 };

/** Two steps from the starting tile of the Strongman. */
async function walkToTheTable(ola: Page): Promise<void> {
  for (let i = 0; i < 2; i++) await ola.getByTestId('arrow-ne').tap();
  await expect(ola.getByTestId('nearby')).toHaveText('Stół z kartką', WITHIN_A_SECOND);
}

test('the phone names what is next to the elf, and the Magnifier needs something to look at', async ({
  browser,
}) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const card = ola.getByTestId('card');
  await expect(card).toContainText('Obok ciebie');
  await expect(ola.getByTestId('nearby')).toHaveText('Skrzynia');
  await walkToTheTable(ola);
  await expect(card).toContainText('Naciśnij Lupę, żeby się przyjrzeć. Inni tego nie zobaczą.');

  await ola.getByTestId('arrow-sw').tap();
  await expect(ola.getByTestId('nearby')).toBeHidden(WITHIN_A_SECOND);
  await expect(card).toContainText('Ten ekran widzisz tylko ty');
  await expect(card).toContainText('Podejdź do czegoś i naciśnij Lupę. Potem powiedz innym, co widzisz.');

  const magnifier = ola.getByTestId('magnifier-button');
  await expect(magnifier).toHaveText('Lupa');
  await magnifier.tap();
  await expect(ola.getByTestId('toast')).toHaveText('Podejdź bliżej czegoś.', WITHIN_A_SECOND);
  await ola.getByTestId('language-button').tap();
  await expect(ola.getByTestId('toast')).toHaveText('Move closer to something.');
  await expect(magnifier).toHaveText('Magnifier');
  await expect(card).toContainText('Only you can see this screen');

  await expect(kuba.getByTestId('nearby')).toHaveText('Skrzynia');
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('a finger held on the Magnifier for 3 seconds is one press', async ({ browser }) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const button = ola.getByTestId('magnifier-button');
  const box = await button.boundingBox();
  if (!box) throw new Error('the Magnifier is not visible');
  const touch = await fingersOf(ola);
  await touch('touchStart', [{ x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 }]);
  await expect(button).toHaveAttribute('data-pressed');
  // At the touch, not at the release.
  await expect.poll(() => sentCount(ola, 'inspect')).toBe(1);
  await ola.waitForTimeout(3000);
  await touch('touchEnd', []);
  await expect(button).not.toHaveAttribute('data-pressed');
  expect(sentCount(ola, 'inspect')).toBe(1);
  expect(sentCount(ola, 'closePanel')).toBe(0);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('the note is only on the phone that opened it, in its language, until it is closed', async ({
  browser,
}) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const closeUp = ola.getByTestId('close-up');
  const nearby = ola.getByTestId('nearby');
  const magnifier = ola.getByTestId('magnifier-button');
  const lines = ola.getByTestId('close-up-line');
  await walkToTheTable(ola);
  await expect(closeUp).toBeHidden();

  await magnifier.tap();
  await expect(ola.getByTestId('close-up-title')).toHaveText('Lista na dziś', WITHIN_A_SECOND);
  await expect(lines).toHaveText([
    '1. Zapakować 300 kolejek',
    '2. Klucz od drzwi schować do sejfu',
    '3. Kod sejfu zaczyna się od:',
  ]);
  const decorations = await lines.evaluateAll((all) =>
    all.map((line) => getComputedStyle(line).textDecorationLine),
  );
  expect(decorations).toEqual(['line-through', 'none', 'none']);
  await expect(ola.getByTestId('close-up-digit')).toHaveText(CODE.charAt(0));
  await expect(closeUp).toContainText('cyfra 1 z 4');
  await expect(ola.getByTestId('close-up-helper')).toBeHidden();
  await expect(nearby).toBeHidden();
  await expect(kuba.getByTestId('close-up')).toBeHidden();
  await expect(kuba.locator('body')).not.toContainText('Lista na dziś');

  await ola.getByTestId('language-button').tap();
  await expect(ola.getByTestId('close-up-title')).toHaveText('To do today');
  await expect(lines.last()).toHaveText('3. The safe code starts with:');
  await expect(closeUp).toContainText('digit 1 of 4');
  const close = ola.getByTestId('close-button');
  await expect(close).toHaveText('Close');
  await close.tap();
  await expect(closeUp).toBeHidden(WITHIN_A_SECOND);
  await expect(nearby).toHaveText('Table with a note');

  await magnifier.tap();
  await expect(closeUp).toBeVisible(WITHIN_A_SECOND);
  await magnifier.tap();
  await expect(closeUp).toBeHidden(WITHIN_A_SECOND);
  await expect(nearby).toBeVisible();
  expect([sentCount(ola, 'inspect'), sentCount(ola, 'closePanel')]).toEqual([2, 2]);

  await magnifier.tap();
  await expect(closeUp).toBeVisible(WITHIN_A_SECOND);
  await ola.reload();
  await expect(nearby).toHaveText('Table with a note');
  await expect(closeUp).toBeHidden();
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('a close-up that is not for this elf shows who can help', async ({ browser }) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  await kuba.getByTestId('magnifier-button').tap();
  await expect(kuba.getByTestId('close-up-title')).toHaveText('Ani drgnie', WITHIN_A_SECOND);
  await expect(kuba.getByTestId('close-up-line')).toHaveText([
    'Spod skrzyni czuć przeciąg. Przesunie ją tylko Czerwony, czyli Siłacz.',
  ]);
  const helper = kuba.getByTestId('close-up-helper');
  await expect(helper).toHaveText('Czerwony');
  const hat = helper.locator('svg');
  await expect(hat).toBeVisible();
  expect(await hat.evaluate((el) => getComputedStyle(el).getPropertyValue('--elf'))).toBe(
    elfColors.strongman.css,
  );
  await expect(kuba.getByTestId('close-up-digit')).toBeHidden();

  // The one who can help sees something else.
  await ola.getByTestId('magnifier-button').tap();
  await expect(ola.getByTestId('close-up-title')).toHaveText('Ciężka skrzynia', WITHIN_A_SECOND);
  await expect(ola.getByTestId('close-up-helper')).toBeHidden();
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

/** The 34×28 px bubble above an elf whose feet are at this pixel. */
const bubblePlace = (x: number, y: number): Part => ({ x: x - 17, y: y - 114, width: 34, height: 28 });

test('the tv shows a magnifier above an elf only while its player is looking', async ({ browser }) => {
  // Many screenshots, and each one is slow without a graphics card.
  test.setTimeout(90_000);
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const players = tv.getByTestId('tv-player');
  const creamAt = (part: Part): Promise<number> => countPixels(tv, part, palette.cream.css);
  // Kuba goes to the other side of the crate, so the two bubbles are apart.
  for (const dir of ['sw', 'nw']) await kuba.getByTestId(`arrow-${dir}`).tap();
  await expect(players.nth(1)).toHaveAttribute('data-tile', '4,6');
  const [aboveOla, aboveKuba] = [bubblePlace(616, 452), bubblePlace(520, 500)];
  await expect.poll(() => countPixels(tv, elfPlace(520, 500), elfColors.tiny.css)).toBeGreaterThan(600);
  await expect(players.nth(0)).toHaveAttribute('data-looking', 'false');
  expect([await creamAt(aboveOla), await creamAt(aboveKuba)]).toEqual([0, 0]);

  await ola.getByTestId('magnifier-button').tap();
  await expect(players.nth(0)).toHaveAttribute('data-looking', 'true', WITHIN_A_SECOND);
  await expect(players.nth(1)).toHaveAttribute('data-looking', 'false');
  await expect.poll(() => creamAt(aboveOla)).toBeGreaterThan(400);
  expect(await creamAt(aboveKuba)).toBe(0);
  await ola.getByTestId('close-button').tap();
  await expect(players.nth(0)).toHaveAttribute('data-looking', 'false', WITHIN_A_SECOND);
  await expect.poll(() => creamAt(aboveOla)).toBe(0);

  await kuba.getByTestId('magnifier-button').tap();
  await expect.poll(() => creamAt(aboveKuba)).toBeGreaterThan(400);
  await kuba.close();
  await expect(players.nth(1)).toHaveAttribute('data-connected', 'false', WITHIN_A_SECOND);
  await expect(players.nth(1)).toHaveAttribute('data-looking', 'false');
  await expect.poll(() => creamAt(aboveKuba)).toBe(0);
  for (const page of [tv, ola]) expectNoProblems(page);
});

test('no message and no line of a room file is in the pages that everybody can download', () => {
  const files = readdirSync('dist', { recursive: true, encoding: 'utf8' }).filter((file) =>
    /\.(js|css|html|json|map)$/.test(file),
  );
  const pages = files.map((file) => readFileSync(join('dist', file), 'utf8')).join('\n');
  // Otherwise the test could pass because it looks in a wrong place or for letters written in another way.
  for (const known of ['Podejdź bliżej czegoś.', 'Move closer to something.']) expect(pages).toContain(known);

  const rooms = readdirSync(ROOMS_DIR).filter((file) => file.endsWith('.json'));
  const objects = rooms.flatMap((file) =>
    LEVELS.flatMap((level) => loadRoom(file.slice(0, -'.json'.length), ROOMS_DIR, level).objects),
  );
  // Only fixed codes; today no room of the game has one, because drawn codes are in no file.
  const codes = objects.flatMap(({ closeUps }) =>
    closeUps.flatMap(({ keypad }) => (keypad !== null && 'code' in keypad ? keypad.code : [])),
  );
  const texts = objects.flatMap(({ rules, closeUps }) => [
    ...rules.flatMap(({ effects }) =>
      effects.flatMap((effect) => {
        if (effect.type === 'message') return [effect.text];
        if (effect.type === 'completeRoom') return [effect.title];
        return effect.type === 'push' ? [effect.blockedText] : [];
      }),
    ),
    ...closeUps.flatMap(({ lines }) => lines.map(({ text }) => text)),
    ...closeUps.flatMap(({ keypad }) => (keypad === null ? [] : [keypad.message])),
  ]);
  expect(texts.length).toBeGreaterThan(10);
  for (const { pl, en } of texts) {
    expect(pages).not.toContain(pl);
    expect(pages).not.toContain(en);
  }
  for (const code of codes) expect(pages).not.toMatch(new RegExp(`["'\`]${code}["'\`]`));
});
