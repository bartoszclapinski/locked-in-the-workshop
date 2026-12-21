import { expect, test, type Page } from '@playwright/test';
import type { Direction } from '../../src/shared/grid/direction';
import {
  actionsSent,
  expectNoProblems,
  fingersOf,
  openTv,
  sentCount,
  sentMessages,
  startedPair,
  type TouchPoint,
} from './pages';

// A held arrow walks on: one step at once, again after 400 ms and then every 250 ms (spec 035).

// The server is shared: a phone left open would stay in the game of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

const WITHIN_A_SECOND = { timeout: 1000 };

/** The directions of all steps this phone has asked for. */
function stepsSent(phone: Page): string[] {
  return sentMessages(phone).flatMap(({ t, dir }) => (t === 'move' && dir !== undefined ? [dir] : []));
}

async function pointOf(phone: Page, testId: string, id: number): Promise<TouchPoint> {
  const box = await phone.getByTestId(testId).boundingBox();
  if (!box) throw new Error(`${testId} is not visible`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, id };
}

const arrowPoint = (phone: Page, dir: Direction, id = 1): Promise<TouchPoint> =>
  pointOf(phone, `arrow-${dir}`, id);

async function tap(phone: Page, ...dirs: Direction[]): Promise<void> {
  for (const dir of dirs) await phone.getByTestId(`arrow-${dir}`).tap();
}

/** Expects that this phone sends no step for a second, once the frames already sent are seen. */
async function expectNoMoreSteps(phone: Page): Promise<void> {
  await phone.waitForTimeout(100);
  const count = stepsSent(phone).length;
  await phone.waitForTimeout(1000);
  expect(stepsSent(phone)).toHaveLength(count);
}

function tileOf(tv: Page, player: number) {
  return tv.getByTestId('tv-player').nth(player);
}

/** From now on the TV remembers every tile its first player stands on, in order. */
async function recordTiles(tv: Page): Promise<() => Promise<string[]>> {
  await tv.evaluate(() => {
    const seen: string[] = [];
    const record = (): void => {
      const tile = document.querySelector<HTMLElement>('[data-testid="tv-player"]')?.dataset.tile;
      if (tile !== undefined && tile !== seen.at(-1)) seen.push(tile);
    };
    record();
    new MutationObserver(record).observe(document.body, { subtree: true, childList: true, attributes: true });
    Object.assign(window, { seenTiles: seen });
  });
  return () => tv.evaluate(() => (window as unknown as { seenTiles: string[] }).seenTiles);
}

test('a held arrow walks tile after tile and stops at the release', async ({ browser }) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const touch = await fingersOf(ola);
  await tap(ola, 'ne');
  await expect(tileOf(tv, 0)).toHaveAttribute('data-tile', '4,3', WITHIN_A_SECOND);
  const tiles = await recordTiles(tv);
  const before = stepsSent(ola).length;

  await touch('touchStart', [await arrowPoint(ola, 'nw')]);
  await ola.waitForTimeout(2000);
  await touch('touchEnd', []);
  const held = stepsSent(ola).slice(before);
  expect(held.length).toBeGreaterThanOrEqual(3);
  expect(new Set(held)).toEqual(new Set(['nw']));
  await expect.poll(tiles).toEqual(['4,3', '3,3', '2,3', '1,3', '0,3']);
  await expect(tileOf(tv, 1)).toHaveAttribute('data-tile', '5,5');

  await expectNoMoreSteps(ola);
  await expect(tileOf(tv, 0)).toHaveAttribute('data-tile', '0,3');
  const page = await ola.evaluate(() => ({
    scale: window.visualViewport?.scale,
    scroll: [window.scrollX, window.scrollY],
    selected: String(window.getSelection()),
  }));
  expect(page).toEqual({ scale: 1, scroll: [0, 0], selected: '' });
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('a finger that slides off the arrow, also onto another one, keeps walking in the first direction', async ({
  browser,
}) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const touch = await fingersOf(ola);
  const before = stepsSent(ola).length;
  await touch('touchStart', [await arrowPoint(ola, 'se')]);
  await touch('touchMove', [await arrowPoint(ola, 'sw')]);
  await ola.waitForTimeout(400);
  await touch('touchMove', [{ x: 10, y: 10, id: 1 }]);
  await ola.waitForTimeout(400);
  await expect(ola.locator('[data-pressed]')).toHaveCount(1);
  await expect(ola.getByTestId('arrow-se')).toHaveAttribute('data-pressed');
  await touch('touchEnd', []);
  const held = stepsSent(ola).slice(before);
  expect(held.length).toBeGreaterThanOrEqual(3);
  expect(new Set(held)).toEqual(new Set(['se']));
  await expect(ola.locator('[data-pressed]')).toHaveCount(0);
  await expectNoMoreSteps(ola);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('a second finger on another arrow takes over the walk, and the first release does not stop it', async ({
  browser,
}) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const touch = await fingersOf(ola);
  const first = await arrowPoint(ola, 'nw', 1);
  const second = await arrowPoint(ola, 'se', 2);
  const before = stepsSent(ola).length;
  await touch('touchStart', [first]);
  await expect.poll(() => stepsSent(ola).slice(before)).toEqual(['nw']);
  const since = before + 1;
  await touch('touchStart', [first, second]);
  await expect.poll(() => stepsSent(ola).slice(since)).toEqual(['se']);
  await touch('touchEnd', [first]);
  await ola.waitForTimeout(700);
  const taken = stepsSent(ola).slice(since);
  expect(taken.length).toBeGreaterThanOrEqual(2);
  expect(new Set(taken)).toEqual(new Set(['se']));
  await expect(ola.getByTestId('arrow-se')).toHaveAttribute('data-pressed');
  await touch('touchEnd', []);
  await expectNoMoreSteps(ola);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('the Magnifier and Action end a walk, so the close-up stays open', async ({ browser }) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const touch = await fingersOf(ola);
  // Beside the table, which stands in the way of `se`.
  await tap(ola, 'ne', 'ne');
  await expect(ola.getByTestId('nearby')).toHaveText('Stół z kartką', WITHIN_A_SECOND);

  const arrow = await arrowPoint(ola, 'se', 1);
  await touch('touchStart', [arrow]);
  await ola.waitForTimeout(500);
  await touch('touchStart', [arrow, await pointOf(ola, 'magnifier-button', 2)]);
  await expect.poll(() => sentCount(ola, 'inspect')).toBe(1);
  const afterInspect = stepsSent(ola).length;
  await expect(ola.getByTestId('close-up')).toBeVisible(WITHIN_A_SECOND);
  await ola.waitForTimeout(1000);
  await expect(ola.getByTestId('close-up')).toBeVisible();
  expect(stepsSent(ola)).toHaveLength(afterInspect);
  await touch('touchEnd', []);

  // The first step closes the close-up, as a tap does.
  await touch('touchStart', [arrow]);
  await ola.waitForTimeout(500);
  await touch('touchStart', [arrow, await pointOf(ola, 'action-button', 2)]);
  await expect.poll(() => actionsSent(ola)).toBe(1);
  await expectNoMoreSteps(ola);
  await touch('touchEnd', []);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('a lost connection ends a walk, also when the finger is still down after it returns', async ({
  browser,
}) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const touch = await fingersOf(ola);
  const arrow = ola.getByTestId('arrow-nw');
  await touch('touchStart', [await arrowPoint(ola, 'nw')]);
  await ola.evaluate(() => window.dispatchEvent(new Event('offline')));
  await expect(arrow).toBeDisabled();
  await expect(arrow).toBeEnabled({ timeout: 10_000 });
  await expectNoMoreSteps(ola);
  await touch('touchEnd', []);
  const before = stepsSent(ola).length;
  await arrow.tap();
  await expect.poll(() => stepsSent(ola).length).toBe(before + 1);
  await expectNoMoreSteps(ola);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('a cancelled touch and a window that loses the focus end a walk', async ({ browser }) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const touch = await fingersOf(ola);
  await touch('touchStart', [await arrowPoint(ola, 'se')]);
  await ola.waitForTimeout(500);
  await touch('touchCancel', []);
  await expectNoMoreSteps(ola);

  await ola.keyboard.down('ArrowLeft');
  await ola.waitForTimeout(500);
  await ola.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expectNoMoreSteps(ola);
  await ola.keyboard.up('ArrowLeft');
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('a held arrow waits behind another elf and goes on when the way is free', async ({ browser }) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const touch = await fingersOf(ola);
  await tap(ola, 'ne', 'se');
  await expect(tileOf(tv, 0)).toHaveAttribute('data-tile', '5,3', WITHIN_A_SECOND);

  await touch('touchStart', [await arrowPoint(ola, 'sw')]);
  await expect(tileOf(tv, 0)).toHaveAttribute('data-tile', '5,4', WITHIN_A_SECOND);
  await ola.waitForTimeout(1000);
  await expect(tileOf(tv, 0)).toHaveAttribute('data-tile', '5,4');
  await tap(kuba, 'se');
  await expect(tileOf(tv, 1)).toHaveAttribute('data-tile', '6,5', WITHIN_A_SECOND);
  await expect(tileOf(tv, 0)).toHaveAttribute('data-tile', '5,6', WITHIN_A_SECOND);
  await touch('touchEnd', []);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('a held key walks whatever the repeat speed, and a click without a pointer is one step', async ({
  browser,
}) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);

  const repeated = stepsSent(ola).length;
  const end = Date.now() + 1000;
  // Every further `down` of the same key is a repeat of the system.
  while (Date.now() < end) {
    await ola.keyboard.down('ArrowLeft');
    await ola.waitForTimeout(30);
  }
  await ola.keyboard.up('ArrowLeft');
  const withRepeats = stepsSent(ola).length - repeated;
  await expectNoMoreSteps(ola);

  const once = stepsSent(ola).length;
  await ola.keyboard.down('ArrowLeft');
  await ola.waitForTimeout(1000);
  await ola.keyboard.up('ArrowLeft');
  const withoutRepeats = stepsSent(ola).length - once;
  await expectNoMoreSteps(ola);
  expect(withoutRepeats).toBeGreaterThanOrEqual(4);
  expect(Math.abs(withRepeats - withoutRepeats)).toBeLessThanOrEqual(1);

  const clicked = stepsSent(ola).length;
  await ola.getByTestId('arrow-ne').evaluate((el: HTMLElement) => el.click());
  await expect.poll(() => stepsSent(ola).length).toBe(clicked + 1);
  await expectNoMoreSteps(ola);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});
