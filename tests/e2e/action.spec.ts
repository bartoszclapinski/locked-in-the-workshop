import { expect, test, type Page } from '@playwright/test';
import { expectNoProblems, fingersOf, openTv, sentMessages, startedPair } from './pages';

// The server is shared: a phone left open would stay in the game of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

const WITHIN_A_SECOND = { timeout: 1000 };
const actionsSent = (phone: Page): number => sentMessages(phone).filter(({ t }) => t === 'action').length;

test('only the player who pressed Action reads what is next to the elf', async ({ browser }) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const button = kuba.getByTestId('action-button');
  const message = kuba.getByTestId('toast');
  await expect(button).toHaveText('Akcja');
  await expect(message).toBeEmpty();

  await button.tap();
  await expect(message).toHaveText('Ani drgnie. Potrzebny Siłacz.', WITHIN_A_SECOND);
  await kuba.getByTestId('language-button').tap();
  await expect(message).toHaveText("It won't budge. You need the Strongman.", WITHIN_A_SECOND);
  await expect(button).toHaveText('Action');
  await expect(ola.getByTestId('toast')).toBeEmpty();
  await expect(tv.locator('[data-testid="tv-object"][data-id="crate"]')).toHaveAttribute('data-tiles', '4,5');
  // By itself, after 4 seconds.
  await expect(message).toBeEmpty({ timeout: 6000 });

  await kuba.getByTestId('language-button').tap();
  await kuba.getByTestId('arrow-se').tap();
  await expect(tv.getByTestId('tv-player').nth(1)).toHaveAttribute('data-tile', '6,5');
  await button.tap();
  await expect(message).toHaveText('Tu nic nie da się zrobić.', WITHIN_A_SECOND);
  await expect(ola.getByTestId('toast')).toBeEmpty();
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('a finger held on Action for 3 seconds is one press', async ({ browser }) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const button = kuba.getByTestId('action-button');
  const box = await button.boundingBox();
  if (!box) throw new Error('Action is not visible');
  const touch = await fingersOf(kuba);
  await touch('touchStart', [{ x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 }]);
  await expect(button).toHaveAttribute('data-pressed');
  // At the touch, not at the release.
  await expect.poll(() => actionsSent(kuba)).toBe(1);
  await kuba.waitForTimeout(3000);
  await touch('touchEnd', []);
  await expect(button).not.toHaveAttribute('data-pressed');
  expect(actionsSent(kuba)).toBe(1);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});
