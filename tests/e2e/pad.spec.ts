import { expect, test, type Page } from '@playwright/test';
import { elfColors } from '../../src/client/common/palette';
import { DIRECTIONS, type Direction } from '../../src/shared/grid/direction';
import {
  countPixels,
  elfPlace,
  expectNoProblems,
  joinAs,
  joinPath,
  openPhone,
  openTv,
  readyPair,
  socketActivity,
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

/** The directions of all steps this phone has asked for. */
function stepsSent(phone: Page): string[] {
  const messages = socketActivity(phone).sent.map(
    (frame) => JSON.parse(frame) as { t: string; dir?: string },
  );
  return messages.flatMap(({ t, dir }) => (t === 'move' && dir !== undefined ? [dir] : []));
}

async function centreOf(phone: Page, dir: Direction): Promise<{ x: number; y: number }> {
  const box = await phone.getByTestId(`arrow-${dir}`).boundingBox();
  if (!box) throw new Error(`the arrow ${dir} is not visible`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test('one press is exactly one step, with fingers and with keys', async ({ browser }) => {
  // One long walk of Ola; a held finger alone takes 3 seconds.
  test.setTimeout(60_000);
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const fingers = await ola.context().newCDPSession(ola);
  type TouchPoint = { x: number; y: number; id: number };
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: TouchPoint[]): Promise<unknown> =>
    fingers.send('Input.dispatchTouchEvent', { type, touchPoints });

  const tile = async (expected: string): Promise<void> => {
    await expect(tv.getByTestId('tv-player').first()).toHaveAttribute('data-tile', expected, WITHIN_A_SECOND);
  };
  let before = 0;
  /** Checks the steps sent since the last check and where they led. */
  const expectSteps = async (steps: Direction[], expected: string): Promise<void> => {
    await expect.poll(() => stepsSent(ola).slice(before)).toEqual(steps);
    before += steps.length;
    await tile(expected);
  };
  await tile('4,4');

  await test.step('quick taps', async () => {
    const tapQuickly = async (dir: Direction, times: number): Promise<void> => {
      const { x, y } = await centreOf(ola, dir);
      for (let i = 0; i < times; i++) await ola.touchscreen.tap(x, y);
    };
    // Past the large present, which stands on (2, 4).
    await tapQuickly('ne', 1);
    await expectSteps(['ne'], '4,3');
    await tapQuickly('nw', 4);
    await expectSteps(['nw', 'nw', 'nw', 'nw'], '0,3');
    await tapQuickly('se', 5);
    await expectSteps(['se', 'se', 'se', 'se', 'se'], '5,3');
    const page = await ola.evaluate(() => ({
      scale: window.visualViewport?.scale,
      scroll: [window.scrollX, window.scrollY],
      selected: String(window.getSelection()),
    }));
    expect(page).toEqual({ scale: 1, scroll: [0, 0], selected: '' });
  });

  await test.step('two fingers on two arrows', async () => {
    const first = { ...(await centreOf(ola, 'sw')), id: 1 };
    const second = { ...(await centreOf(ola, 'se')), id: 2 };
    await touch('touchStart', [first]);
    await touch('touchStart', [first, second]);
    await expect(ola.locator('[data-pressed]')).toHaveCount(2);
    await touch('touchEnd', []);
    await expect(ola.locator('[data-pressed]')).toHaveCount(0);
    await expectSteps(['sw', 'se'], '6,4');
  });

  await test.step('an arrow pressed at the wall reacts, but the elf stays', async () => {
    await ola.getByTestId('arrow-se').tap();
    await expectSteps(['se'], '7,4');
    const arrow = ola.getByTestId('arrow-se');
    await touch('touchStart', [{ ...(await centreOf(ola, 'se')), id: 1 }]);
    await expect(arrow).toHaveAttribute('data-pressed');
    await touch('touchEnd', []);
    await expect(arrow).not.toHaveAttribute('data-pressed');
    await expectSteps(['se'], '7,4');
  });

  await test.step('a finger held for 3 seconds', async () => {
    await touch('touchStart', [{ ...(await centreOf(ola, 'sw')), id: 1 }]);
    await ola.waitForTimeout(3000);
    await touch('touchEnd', []);
    await expectSteps(['sw'], '7,5');
  });

  await test.step('arrow keys, also held', async () => {
    // Every further `down` of the same key is a repeat.
    for (let i = 0; i < 5; i++) await ola.keyboard.down('ArrowUp');
    await ola.keyboard.up('ArrowUp');
    await expectSteps(['ne'], '7,4');
    await ola.keyboard.press('ArrowLeft');
    await expectSteps(['nw'], '6,4');
    await ola.keyboard.press('ArrowDown');
    await expectSteps(['sw'], '6,5');
    await ola.keyboard.press('ArrowRight');
    await expectSteps(['se'], '7,5');
    expect(await ola.evaluate(() => window.scrollY)).toBe(0);
  });

  await test.step('Enter and Space on an arrow with the focus', async () => {
    await ola.getByTestId('arrow-ne').focus();
    await ola.keyboard.press('Enter');
    await expectSteps(['ne'], '7,4');
    await ola.keyboard.press('Space');
    await expectSteps(['ne'], '7,3');
    for (let i = 0; i < 5; i++) await ola.keyboard.down('Enter');
    await ola.keyboard.up('Enter');
    await expectSteps(['ne'], '7,2');
  });

  await expect(tv.getByTestId('tv-player').nth(1)).toHaveAttribute('data-tile', '5,5');
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('arrow keys do nothing in the game before the pad is ready', async ({ browser }) => {
  const tv = await openTv(browser);
  const form = await openPhone(browser, await joinPath(tv));
  const name = form.getByTestId('name-input');
  await name.fill('Ola');
  await name.press('ArrowLeft');
  await form.keyboard.type('x');
  // The cursor has moved, so the key was left to the browser.
  await expect(name).toHaveValue('Olxa');
  await form.context().close();

  const { ola, kuba } = await readyPair(browser, tv);
  await ola.keyboard.press('ArrowUp');
  await ola.getByTestId('change-button').tap();
  await expect(ola.getByTestId('choose')).toBeVisible();
  await ola.keyboard.press('ArrowUp');
  await tapReady(ola);

  // Presses the key in the very moment the pad appears, long before its pause is over.
  await ola.evaluate(() => {
    const main = document.querySelector('main');
    if (!main) throw new Error('no main element');
    new MutationObserver(() => {
      const press = new KeyboardEvent('keydown', { key: 'ArrowUp', cancelable: true });
      window.dispatchEvent(press);
      main.dataset.earlyKey = press.defaultPrevented ? 'swallowed' : 'left to the browser';
    }).observe(main, { attributeFilter: ['data-screen'] });
  });
  await ola.getByTestId('start-button').tap();
  const pad = ola.getByTestId('pad');
  await expect(pad).toBeVisible();
  await expect(ola.locator('main')).toHaveAttribute('data-early-key', 'swallowed');
  await expect(pad).not.toHaveAttribute('inert');
  expect(stepsSent(ola)).toEqual([]);

  await ola.keyboard.press('ArrowUp');
  await expect(tv.getByTestId('tv-player').first()).toHaveAttribute('data-tile', '4,3', WITHIN_A_SECOND);
  expect(stepsSent(ola)).toEqual(['ne']);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});
