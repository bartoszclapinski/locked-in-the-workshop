import { expect, test, type Page } from '@playwright/test';
import { expectNoProblems, fingersOf, openTv, sentCount, startedPair } from './pages';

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
