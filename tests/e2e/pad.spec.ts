import { expect, test, type Page } from '@playwright/test';
import { elfColors } from '../../src/client/common/palette';
import { DIRECTIONS, type Direction } from '../../src/shared/grid/direction';
import {
  actionsSent,
  countPixels,
  elfPlace,
  expectNoProblems,
  fingersOf,
  joinAs,
  joinPath,
  openPhone,
  openTv,
  readyPair,
  sentCount,
  sentMessages,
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

/** The phones of spec 035 with the smallest arrow, Action and Magnifier each must have. */
const PHONES = [
  { size: SMALL_PHONE, arrow: 96 },
  { size: { width: 390, height: 844 }, arrow: 106 },
  { size: { width: 412, height: 915 }, arrow: 112 },
];
type PhoneSize = (typeof PHONES)[number];
const MIN_ACTION = 100;
const MIN_MAGNIFIER = 84;
/** Between two arrows, and between any other two of the six buttons. */
const ARROW_GAP = 6;
const BUTTON_GAP = 12;
/** Each icon points to the corner of its own arrow. */
const ICON_TURNS: Record<Direction, number> = { ne: 45, se: 135, sw: 225, nw: 315 };

const ARROW_NAMES = {
  pl: ['w prawo w górę', 'w prawo w dół', 'w lewo w dół', 'w lewo w górę'],
  en: ['up right', 'down right', 'down left', 'up left'],
};

async function expectArrows(phone: Page, language: 'pl' | 'en'): Promise<void> {
  await expect(phone.getByTestId('dpad').getByRole('button')).toHaveCount(4);
  await expect(phone.getByTestId('pad').getByRole('button')).toHaveCount(6);
  for (const [i, dir] of DIRECTIONS.entries()) {
    await expect(phone.getByTestId(`arrow-${dir}`)).toHaveAccessibleName(ARROW_NAMES[language][i] ?? '');
  }
}

test('after start the pad shows the own elf, what is next to it and the buttons', async ({
  browser,
}, testInfo) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  for (const dir of DIRECTIONS) {
    const turn = await ola
      .getByTestId(`arrow-${dir}`)
      .locator('svg')
      .evaluate((svg) => {
        const { a, b } = new DOMMatrix(getComputedStyle(svg).transform);
        return Math.round(((Math.atan2(b, a) * 180) / Math.PI + 360) % 360);
      });
    expect(turn, dir).toBe(ICON_TURNS[dir]);
  }
  await ola.setViewportSize(SMALL_PHONE);
  await testInfo.attach('pad at 360×640', { body: await ola.screenshot(), contentType: 'image/png' });
  await expect(ola.getByTestId('pad-elf')).toHaveText('Czerwony · Siłacz');
  await expect(kuba.getByTestId('pad-elf')).toHaveText('Żółty · Mały');
  const pad = ola.getByTestId('pad');
  await expect(pad).toContainText('Przesuwa ciężkie skrzynie');
  await expect(pad).toContainText('Obok ciebie');
  await expect(ola.getByTestId('nearby')).toHaveText('Skrzynia');
  await expectArrows(ola, 'pl');

  await ola.getByTestId('language-button').tap();
  await expect(ola.getByTestId('pad-elf')).toHaveText('Red · Strongman');
  await expect(pad).toContainText('Moves heavy crates');
  await expect(pad).toContainText('Next to you');
  await expect(ola.getByTestId('nearby')).toHaveText('Crate');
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

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A button must be inside the screen, big enough, not rotated and not covered. */
async function buttonPlace(phone: Page, testId: string, { size }: PhoneSize, min: number): Promise<Rect> {
  const button = await phone.getByTestId(testId).evaluate((el: HTMLElement) => {
    const { left, top, right, bottom } = el.getBoundingClientRect();
    const atCentre = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
    return {
      place: { left, top, right, bottom },
      width: el.offsetWidth,
      height: el.offsetHeight,
      transform: getComputedStyle(el).transform,
      isOnTop: atCentre?.closest('button') === el,
    };
  });
  const { place } = button;
  expect(button.width, testId).toBe(button.height);
  expect(button.width, testId).toBeGreaterThanOrEqual(min);
  expect(button.transform, testId).toBe('none');
  expect(button.isOnTop, testId).toBe(true);
  expect(place.left).toBeGreaterThanOrEqual(0);
  expect(place.top).toBeGreaterThanOrEqual(0);
  expect(place.right).toBeLessThanOrEqual(size.width);
  expect(place.bottom).toBeLessThanOrEqual(size.height);
  return place;
}

/** How far apart two rectangles are; negative when they overlap. */
function distance(a: Rect, b: Rect): number {
  return Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
}

const middleX = ({ left, right }: Rect): number => (left + right) / 2;

/** Checks the whole pad as it is now and gives the places of the arrows, Action and the Magnifier. */
async function padPlaces(phone: Page, phoneSize: PhoneSize): Promise<Rect[]> {
  const page = await phone.evaluate(() => {
    const { scrollWidth, scrollHeight } = document.documentElement;
    return { scrollWidth, scrollHeight };
  });
  expect(page.scrollWidth).toBeLessThanOrEqual(phoneSize.size.width);
  expect(page.scrollHeight).toBeLessThanOrEqual(phoneSize.size.height);

  const [ne, se, sw, nw] = await Promise.all(
    DIRECTIONS.map((dir) => buttonPlace(phone, `arrow-${dir}`, phoneSize, phoneSize.arrow)),
  );
  if (!ne || !se || !sw || !nw) throw new Error('an arrow is missing');
  const action = await buttonPlace(phone, 'action-button', phoneSize, MIN_ACTION);
  const magnifier = await buttonPlace(phone, 'magnifier-button', phoneSize, MIN_MAGNIFIER);

  // ↖ ↗ above ↙ ↘.
  expect(nw.right).toBeLessThanOrEqual(ne.left);
  expect(nw.bottom).toBeLessThanOrEqual(sw.top);
  expect(sw.right).toBeLessThanOrEqual(se.left);
  // The Magnifier straight above Action, both right of the arrows, Action level with the lower arrows.
  expect(Math.abs(middleX(magnifier) - middleX(action))).toBeLessThan(1);
  expect(magnifier.bottom).toBeLessThanOrEqual(action.top);
  for (const round of [magnifier, action])
    expect(round.left).toBeGreaterThanOrEqual(Math.max(ne.right, se.right));
  expect(Math.abs(action.bottom - sw.bottom)).toBeLessThanOrEqual(1);

  const arrows = [ne, se, sw, nw];
  const all = [...arrows, action, magnifier];
  for (const [i, a] of all.entries()) {
    for (const b of all.slice(i + 1)) {
      const min = arrows.includes(a) && arrows.includes(b) ? ARROW_GAP : BUTTON_GAP;
      expect(distance(a, b)).toBeGreaterThanOrEqual(min);
    }
  }
  return all;
}

for (const phoneSize of PHONES) {
  const { width, height } = phoneSize.size;
  test(`on a phone of ${width}×${height} the whole pad fits in both languages, also with the longest messages`, async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const tv = await openTv(browser);
    const path = await joinPath(tv);
    // The Handyman has the longest label and gets the longest message at the crate. The Strongman pushes it at the first
    // press and at the second one gets „Tu nic nie da się zrobić. Spróbuj Lupy.”, the longest message of the phone itself.
    const ola = await openPhone(browser, path, phoneSize.size);
    await joinAs(ola, 'Ola');
    await takeElf(ola, 'handyman');
    await tapReady(ola);
    const kuba = await openPhone(browser, path, phoneSize.size);
    await joinAs(kuba, 'Kuba');
    await takeElf(kuba, 'strongman');
    await tapReady(kuba);
    await ola.getByTestId('start-button').tap();
    for (const phone of [ola, kuba]) await expect(phone.getByTestId('pad')).not.toHaveAttribute('inert');
    for (const dir of ['sw', 'nw']) await ola.getByTestId(`arrow-${dir}`).tap();
    await expect(tv.getByTestId('tv-player').first()).toHaveAttribute('data-tile', '5,5');

    for (const phone of [ola, kuba]) {
      const message = phone.getByTestId('toast');
      for (const language of ['pl', 'en']) {
        await expect(phone.locator('html')).toHaveAttribute('lang', language);
        await expect(message).toBeEmpty({ timeout: 6000 });
        const before = await padPlaces(phone, phoneSize);
        await phone.getByTestId('action-button').tap();
        await expect(message).not.toBeEmpty();
        expect(await padPlaces(phone, phoneSize)).toEqual(before);
        const fits = await message.evaluate((el: HTMLElement) => {
          const own = el.getBoundingClientRect();
          const place = el.parentElement?.getBoundingClientRect();
          if (!place) throw new Error('the message has no place');
          return own.height > 0 && own.top >= place.top && own.bottom <= place.bottom;
        });
        expect(fits).toBe(true);
        await phone.getByTestId('language-button').tap();
      }
      expectNoProblems(phone);
    }
  });
}

/** The directions of all steps this phone has asked for. */
function stepsSent(phone: Page): string[] {
  return sentMessages(phone).flatMap(({ t, dir }) => (t === 'move' && dir !== undefined ? [dir] : []));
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
  const touch = await fingersOf(ola);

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

  /** Checks that a hold sent at least `min` steps, all in its direction, and nothing after the release. */
  const expectHeld = async (dir: Direction, min: number, expected: string): Promise<void> => {
    await ola.waitForTimeout(100);
    const held = stepsSent(ola).slice(before);
    expect(held.length).toBeGreaterThanOrEqual(min);
    expect(new Set(held)).toEqual(new Set([dir]));
    before += held.length;
    await ola.waitForTimeout(1000);
    await expectSteps([], expected);
  };

  await test.step('a finger held toward the wall walks and stops at the release', async () => {
    await touch('touchStart', [{ ...(await centreOf(ola, 'se')), id: 1 }]);
    await ola.waitForTimeout(3000);
    await touch('touchEnd', []);
    await expectHeld('se', 10, '7,4');
    await ola.getByTestId('arrow-sw').tap();
    await expectSteps(['sw'], '7,5');
  });

  await test.step('arrow keys, also held', async () => {
    await ola.keyboard.down('ArrowRight');
    await ola.waitForTimeout(1000);
    await ola.keyboard.up('ArrowRight');
    await expectHeld('se', 4, '7,5');
    // Every further `down` of the same key is a repeat; together they are shorter than the delay of a walk.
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

  await test.step('on an arrow with the focus Enter is the Magnifier and Space is Action, not a step', async () => {
    await ola.getByTestId('arrow-ne').focus();
    await ola.keyboard.press('Enter');
    await expect.poll(() => sentCount(ola, 'inspect')).toBe(1);
    expect(actionsSent(ola)).toBe(0);
    await ola.keyboard.press('Space');
    await expect.poll(() => actionsSent(ola)).toBe(1);
    for (let i = 0; i < 5; i++) await ola.keyboard.down('Enter');
    await ola.keyboard.up('Enter');
    await expect.poll(() => sentCount(ola, 'inspect')).toBe(2);
    await expectSteps([], '7,5');
  });

  await expect(tv.getByTestId('tv-player').nth(1)).toHaveAttribute('data-tile', '5,5');
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('Space is Action wherever the focus is, also when it is held', async ({ browser }) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const html = ola.locator('html');
  const language = ola.getByTestId('language-button');
  const focusOn: [string, () => Promise<unknown>][] = [
    ['nothing', () => ola.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())],
    ['Action', () => ola.getByTestId('action-button').focus()],
    ['the language button', () => language.focus()],
  ];
  for (const [i, [name, focus]] of focusOn.entries()) {
    await test.step(`with the focus on ${name}`, async () => {
      await focus();
      await ola.keyboard.press('Space');
      await expect.poll(() => actionsSent(ola)).toBe(i + 1);
      await expect(html).toHaveAttribute('lang', 'pl');
    });
  }
  await ola.keyboard.press('Enter');
  await expect(html).toHaveAttribute('lang', 'en');

  // Every further `down` of the same key is a repeat.
  for (let i = 0; i < 6; i++) {
    await ola.keyboard.down('Space');
    await ola.waitForTimeout(500);
  }
  await ola.keyboard.up('Space');
  expect(actionsSent(ola)).toBe(focusOn.length + 1);
  expect(stepsSent(ola)).toEqual([]);
  expect(await ola.evaluate(() => window.scrollY)).toBe(0);
  await expect(html).toHaveAttribute('lang', 'en');
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('Enter is the Magnifier, except on the two buttons that keep it, and Escape closes', async ({
  browser,
}) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const html = ola.locator('html');
  const language = ola.getByTestId('language-button');
  const closeUp = ola.getByTestId('close-up');
  const counts = (): number[] => ['inspect', 'closePanel'].map((type) => sentCount(ola, type));

  await test.step('Escape with nothing open does nothing', async () => {
    await ola.keyboard.press('Escape');
    expect(counts()).toEqual([0, 0]);
  });

  const focusOn: [string, () => Promise<unknown>][] = [
    ['nothing', () => ola.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())],
    ['an arrow', () => ola.getByTestId('arrow-ne').focus()],
    ['Action', () => ola.getByTestId('action-button').focus()],
  ];
  for (const [i, [name, focus]] of focusOn.entries()) {
    await test.step(`with the focus on ${name}`, async () => {
      await focus();
      await ola.keyboard.press('Enter');
      await expect(closeUp).toBeVisible();
      await ola.keyboard.press('Escape');
      await expect(closeUp).toBeHidden();
      expect(counts()).toEqual([i + 1, i + 1]);
    });
  }

  await test.step('held for 3 seconds it is one press', async () => {
    // Every further `down` of the same key is a repeat.
    for (let i = 0; i < 6; i++) {
      await ola.keyboard.down('Enter');
      await ola.waitForTimeout(500);
    }
    await ola.keyboard.up('Enter');
    await expect(closeUp).toBeVisible();
    expect(counts()).toEqual([4, 3]);
  });

  await test.step('on the language button it only switches the language', async () => {
    await language.focus();
    await ola.keyboard.press('Enter');
    await expect(html).toHaveAttribute('lang', 'en');
    await expect(closeUp).toBeVisible();
    expect(counts()).toEqual([4, 3]);
  });

  await test.step('on "Close" it closes once', async () => {
    await ola.getByTestId('close-button').focus();
    await ola.keyboard.press('Enter');
    await expect(closeUp).toBeHidden();
    expect(counts()).toEqual([4, 4]);
  });

  expect(stepsSent(ola)).toEqual([]);
  expect(actionsSent(ola)).toBe(0);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('before Start Enter submits the form and presses the focused button', async ({ browser }) => {
  const tv = await openTv(browser);
  const ola = await openPhone(browser, await joinPath(tv));
  await ola.getByTestId('name-input').fill('Ola');
  await ola.getByTestId('name-input').press('Enter');
  await takeElf(ola, 'strongman');
  await expect(ola.getByTestId('choose')).not.toHaveAttribute('inert');
  await ola.getByTestId('ready-button').focus();
  await ola.keyboard.press('Enter');
  await expect(ola.getByTestId('waiting')).toBeVisible();
  expect(sentCount(ola, 'inspect')).toBe(0);
  for (const page of [tv, ola]) expectNoProblems(page);
});

test('before Start Space types and presses the focused button', async ({ browser }) => {
  const tv = await openTv(browser);
  const path = await joinPath(tv);
  const kuba = await openPhone(browser, path);
  const name = kuba.getByTestId('name-input');
  await name.fill('Jan');
  await name.press('Space');
  await kuba.keyboard.type('K');
  await expect(name).toHaveValue('Jan K');
  await kuba.getByTestId('join-button').tap();
  await takeElf(kuba, 'tiny');
  await expect(kuba.getByTestId('choose')).not.toHaveAttribute('inert');
  await kuba.getByTestId('ready-button').focus();
  await kuba.keyboard.press('Space');
  await expect(kuba.getByTestId('waiting')).toBeVisible();

  const ola = await openPhone(browser, path);
  await joinAs(ola, 'Ola');
  await takeElf(ola, 'strongman');
  await tapReady(ola);
  // The one who joined first is the host.
  const start = kuba.getByTestId('start-button');
  await expect(start).toBeEnabled();
  await start.focus();
  await kuba.keyboard.press('Space');
  await expect(kuba.getByTestId('pad')).toBeVisible();
  for (const phone of [ola, kuba]) expect(actionsSent(phone)).toBe(0);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('keys do nothing in the game before the pad is ready', async ({ browser }) => {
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

  // Presses the keys in the very moment the pad appears, long before its pause is over.
  await ola.evaluate(() => {
    const main = document.querySelector('main');
    if (!main) throw new Error('no main element');
    new MutationObserver(() => {
      const results = ['ArrowUp', ' ', 'Enter'].map((key) => {
        const press = new KeyboardEvent('keydown', { key, cancelable: true });
        window.dispatchEvent(press);
        return press.defaultPrevented ? 'swallowed' : 'left to the browser';
      });
      main.dataset.earlyKeys = results.join(', ');
    }).observe(main, { attributeFilter: ['data-screen'] });
  });
  await ola.getByTestId('start-button').tap();
  const pad = ola.getByTestId('pad');
  await expect(pad).toBeVisible();
  await expect(ola.locator('main')).toHaveAttribute('data-early-keys', 'swallowed, swallowed, swallowed');
  await expect(pad).not.toHaveAttribute('inert');
  expect(stepsSent(ola)).toEqual([]);
  expect(actionsSent(ola)).toBe(0);
  expect(sentCount(ola, 'inspect')).toBe(0);

  await ola.keyboard.press('ArrowUp');
  await expect(tv.getByTestId('tv-player').first()).toHaveAttribute('data-tile', '4,3', WITHIN_A_SECOND);
  expect(stepsSent(ola)).toEqual(['ne']);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});
