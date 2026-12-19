import { expect, test, type Browser, type Page } from '@playwright/test';
import { elfColors, palette } from '../../src/client/common/palette';
import {
  countAllPixels,
  countPixels,
  expectNoProblems,
  openTv,
  sentCount,
  sentMessages,
  startedPlayers,
  takeElf,
  tapReady,
  type Part,
} from './pages';

// The server is shared: a phone left open would stay in the game of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

const WITHIN_A_SECOND = { timeout: 1000 };
/** The default limit of Playwright, where the spec sets no time or the step is only a preparation. */
const NO_HURRY = {};
const CODE = '4719';

interface Evening {
  tv: Page;
  /** The Keen Ear, the host. */
  ola: Page;
  /** The Handyman. */
  kuba: Page;
}

async function startedEvening(browser: Browser): Promise<Evening> {
  const tv = await openTv(browser);
  const [ola, kuba] = await startedPlayers(browser, tv, [
    { name: 'Ola', elf: 'keenEar' },
    { name: 'Kuba', elf: 'handyman' },
  ]);
  if (!ola || !kuba) throw new Error('a phone is missing');
  return { tv, ola, kuba };
}

async function walk(phone: Page, ...dirs: string[]): Promise<void> {
  for (const dir of dirs) await phone.getByTestId(`arrow-${dir}`).tap();
}

/** Ola at (6, 0), from where the door can be used, too. */
async function walkOlaToTheSafe(ola: Page): Promise<void> {
  await walk(ola, 'ne');
  await expect(ola.getByTestId('nearby')).toHaveText('Sejf');
}

/** Kuba at (7, 1). */
async function walkKubaToTheSafe(kuba: Page): Promise<void> {
  await walk(kuba, 'ne', 'se', 'ne', 'ne');
  await expect(kuba.getByTestId('nearby')).toHaveText('Sejf', WITHIN_A_SECOND);
}

/** Waits until the new screen takes taps. */
async function takesTaps(
  phone: Page,
  screen: 'pad' | 'keypad',
  limit: { timeout?: number } = WITHIN_A_SECOND,
): Promise<void> {
  await expect(phone.getByTestId(screen)).toBeVisible(limit);
  await expect(phone.getByTestId(screen)).not.toHaveAttribute('inert');
}

/** A preparation, unless the test gives a limit. */
async function openKeypad(
  phone: Page,
  button: 'action' | 'magnifier' = 'action',
  limit: { timeout?: number } = NO_HURRY,
): Promise<void> {
  await phone.getByTestId(`${button}-button`).tap();
  await takesTaps(phone, 'keypad', limit);
}

async function closeKeypad(phone: Page): Promise<void> {
  await phone.getByTestId('keypad-close').tap();
  await takesTaps(phone, 'pad');
}

async function tapKeys(phone: Page, ...keys: string[]): Promise<void> {
  for (const key of keys) await phone.getByTestId(`key-${key}`).tap();
}

const expectSlots = (phone: Page, digits: string): Promise<void> =>
  expect(phone.getByTestId('slot')).toHaveText(Array.from({ length: 4 }, (_, i) => digits[i] ?? ''));

const codesSent = (phone: Page): unknown[] => sentMessages(phone).filter(({ t }) => t === 'keypad');
const codeMessage = (digits: string): object => ({ v: 0, t: 'keypad', digits });

/** Ola opens the safe and goes out through the door. A preparation; other tests check how quick it is. */
async function finish(ola: Page): Promise<void> {
  await ola.getByTestId('action-button').tap();
  await takesTaps(ola, 'keypad', NO_HURRY);
  await tapKeys(ola, ...CODE, 'ok');
  await takesTaps(ola, 'pad', NO_HURRY);
  await ola.getByTestId('action-button').tap();
  await expect(ola.getByTestId('done')).toBeVisible();
}

const backgroundOf = (phone: Page, testId: string): Promise<string> =>
  phone.getByTestId(testId).evaluate((el) => {
    const channels = getComputedStyle(el).backgroundColor.match(/\d+/g) ?? [];
    return `#${channels.map((value) => Number(value).toString(16).padStart(2, '0')).join('')}`;
  });

test('the keypad collects four digits, and only OK sends them', async ({ browser }) => {
  const { tv, ola, kuba } = await startedEvening(browser);
  await walkOlaToTheSafe(ola);
  await openKeypad(ola, 'action', WITHIN_A_SECOND);
  const ok = ola.getByTestId('key-ok');
  const wrongCode = ola.getByTestId('wrong-code');
  const slots = ola.getByTestId('slots');

  await test.step('digits, C and a fifth digit', async () => {
    await expect(ola.getByTestId('pad')).toBeHidden();
    await expect(ola.getByTestId('keypad-title')).toHaveText('Sejf');
    await expect(ola.getByTestId('close-up-line').filter({ visible: true })).toHaveText([
      'Wpisz 4 cyfry i naciśnij OK.',
      'Słyszysz cichy trzask zapadek. Ten sejf ma 4 cyfry.',
    ]);
    await expectSlots(ola, '');
    await expect(ok).toBeDisabled();
    await tapKeys(ola, '0', '7', '1');
    await expectSlots(ola, '071');
    await expect(ok).toBeDisabled();
    await tapKeys(ola, 'clear');
    await expectSlots(ola, '');
    await tapKeys(ola, '4', '7', '9', '1', '5');
    await expectSlots(ola, '4791');
    await expect(ok).toBeEnabled();
    expect(codesSent(ola)).toEqual([]);
  });

  await test.step('the language changes nothing in the slots', async () => {
    await ola.getByTestId('language-button').tap();
    await expect(ola.getByTestId('keypad-title')).toHaveText('Safe');
    await expectSlots(ola, '4791');
    await ola.getByTestId('language-button').tap();
  });

  await test.step('a wrong code, twice', async () => {
    for (const count of [1, 2]) {
      await ok.tap();
      await expect(wrongCode).toHaveText('Zły kod. Spróbujcie jeszcze raz.', WITHIN_A_SECOND);
      await expect(slots).toHaveAttribute('data-wrong');
      await expectSlots(ola, '');
      expect(codesSent(ola)).toEqual(Array.from({ length: count }, () => codeMessage('4791')));
      await tapKeys(ola, '4');
      await expect(wrongCode).toHaveText('');
      await expect(slots).not.toHaveAttribute('data-wrong');
      await tapKeys(ola, '7', '9', '1');
    }
  });

  await test.step('closed and opened again it is empty', async () => {
    await closeKeypad(ola);
    await openKeypad(ola, 'magnifier', WITHIN_A_SECOND);
    await expectSlots(ola, '');
    await expect(wrongCode).toHaveText('');
  });

  await test.step('every player sees only their own digits', async () => {
    await walkKubaToTheSafe(kuba);
    await openKeypad(kuba, 'action', WITHIN_A_SECOND);
    await expect(kuba.getByTestId('keypad-lines')).not.toContainText('Słyszysz');
    await tapKeys(ola, '1', '2');
    await tapKeys(kuba, '8');
    await expectSlots(ola, '12');
    await expectSlots(kuba, '8');
  });

  await test.step('the right code closes both keypads', async () => {
    await tapKeys(ola, 'clear', ...CODE, 'ok');
    for (const phone of [ola, kuba]) {
      await expect(phone.getByTestId('keypad')).toBeHidden(WITHIN_A_SECOND);
      await expect(phone.getByTestId('close-up-title')).toHaveText('Sejf otwarty');
    }
    await expect(ola.getByTestId('toast')).toHaveText('Klik! Sejf otwarty.');
    await expect(kuba.getByTestId('toast')).toHaveText('');
  });
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

type Place = [x: number, y: number];

/**
 * Calls `change`, and at the very moment when it shows `screen`, presses a key and taps these places. The page does it
 * by itself, because on a slow computer the taps of the test could come after the 400 ms.
 */
async function pressAtOnce(
  phone: Page,
  screen: 'pad' | 'keypad',
  press: { places: Place[]; key: string },
  change: () => Promise<void>,
): Promise<void> {
  const pressed = phone.evaluate(
    ({ screen, places, key }) =>
      new Promise<string[]>((resolve) => {
        const section = document.querySelector<HTMLElement>(`[data-testid="${screen}"]`);
        if (!section) throw new Error(`no ${screen}`);
        const observer = new MutationObserver(() => {
          if (section.hidden) return;
          observer.disconnect();
          const hit = places.map(([x, y]) => document.elementFromPoint(x, y)?.closest('button') ?? null);
          for (const button of hit) {
            button?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
          }
          window.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
          resolve(hit.map((button) => button?.dataset.testid ?? 'nothing'));
        });
        observer.observe(section, { attributes: true, attributeFilter: ['hidden'] });
      }),
    { screen, ...press },
  );
  await change();
  expect(await pressed).toEqual(press.places.map(() => 'nothing'));
}

test('a quick second tap presses nothing on a keypad that has just opened or closed', async ({ browser }) => {
  const { tv, ola, kuba } = await startedEvening(browser);
  await walkOlaToTheSafe(ola);
  const centreOf = async (testId: string): Promise<Place> => {
    const box = await ola.getByTestId(testId).boundingBox();
    if (!box) throw new Error(`${testId} is not visible`);
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  const action = await centreOf('action-button');
  await openKeypad(ola);
  const nine = await centreOf('key-9');
  await closeKeypad(ola);

  // Where Action was is OK, which would do nothing anyway.
  await pressAtOnce(ola, 'keypad', { places: [action, nine], key: '5' }, () =>
    ola.getByTestId('action-button').tap(),
  );
  await takesTaps(ola, 'keypad');
  await expectSlots(ola, '');
  await ola.touchscreen.tap(...nine);
  await expectSlots(ola, '9');

  const before = sentCount(ola, 'action');
  await pressAtOnce(ola, 'pad', { places: [action], key: ' ' }, () => ola.getByTestId('keypad-close').tap());
  await takesTaps(ola, 'pad');
  expect(sentCount(ola, 'action')).toBe(before);
  await ola.touchscreen.tap(...action);
  await expect.poll(() => sentCount(ola, 'action')).toBe(before + 1);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('the keys of a computer work on the keypad wherever the focus is', async ({ browser }) => {
  const { tv, ola, kuba } = await startedEvening(browser);
  await walkOlaToTheSafe(ola);
  await openKeypad(ola);
  const { keyboard } = ola;
  const moves = sentCount(ola, 'move');

  await test.step('digits, Backspace, and keys that do nothing', async () => {
    await keyboard.press('4');
    await keyboard.press('7');
    await expectSlots(ola, '47');
    await ola.getByTestId('key-5').focus();
    for (const key of ['Space', 'ArrowUp', 'ArrowDown', 'a', 'Enter', 'Control+1']) await keyboard.press(key);
    await expectSlots(ola, '47');
    expect(codesSent(ola)).toEqual([]);
    await keyboard.press('Backspace');
    await expectSlots(ola, '');
    // Every further `down` of the same key is a repeat.
    for (let i = 0; i < 4; i++) await keyboard.down('3');
    await keyboard.up('3');
    await expectSlots(ola, '3');
    expect(sentCount(ola, 'move')).toBe(moves);
    expect(sentCount(ola, 'action')).toBe(1);
  });

  await test.step('Enter is OK, also with the focus on a key', async () => {
    await ola.getByTestId('key-5').focus();
    await keyboard.type('333');
    await keyboard.press('Enter');
    await expect(ola.getByTestId('slots')).toHaveAttribute('data-wrong', '', WITHIN_A_SECOND);
    expect(codesSent(ola)).toEqual([codeMessage('3333')]);
  });

  await test.step('Enter belongs to the language button and to "Zamknij"', async () => {
    await keyboard.type('1234');
    await ola.getByTestId('language-button').focus();
    await keyboard.press('Enter');
    await expect(ola.locator('html')).toHaveAttribute('lang', 'en');
    await expectSlots(ola, '1234');
    await keyboard.press('Enter');
    await expect(ola.locator('html')).toHaveAttribute('lang', 'pl');
    await ola.getByTestId('keypad-close').focus();
    await keyboard.press('Enter');
    await takesTaps(ola, 'pad');
    expect(codesSent(ola)).toHaveLength(1);
  });

  await test.step('Escape closes', async () => {
    await openKeypad(ola);
    await keyboard.press('9');
    await keyboard.press('Escape');
    await takesTaps(ola, 'pad');
    expect(sentCount(ola, 'closePanel')).toBe(2);
  });
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('without a connection the keys look inactive and send nothing, also later', async ({ browser }) => {
  const { tv, ola, kuba } = await startedEvening(browser);
  await walkOlaToTheSafe(ola);
  await openKeypad(ola);
  await tapKeys(ola, ...CODE);
  // At once, because the page starts to connect again.
  const offline = await ola.evaluate((code) => {
    window.dispatchEvent(new Event('offline'));
    for (const key of [...code, 'Enter']) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
    }
    const slots = [...document.querySelectorAll('[data-testid="slot"]')].map((slot) => slot.textContent);
    const buttons = document.querySelectorAll<HTMLButtonElement>('[data-testid="keypad"] button');
    return { slots, disabled: [...buttons].map(({ disabled }) => disabled) };
  }, CODE);
  // Twelve keys and „Zamknij”.
  expect(offline).toEqual({ slots: ['', '', '', ''], disabled: Array(13).fill(true) });
  // The page waits 500 ms before it connects again.
  await takesTaps(ola, 'pad', NO_HURRY);
  await expect(ola.getByTestId('nearby')).toHaveText('Sejf');
  expect(codesSent(ola)).toEqual([]);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('the open door and the end are golden, and only the host can play again', async ({ browser }) => {
  const { tv, ola, kuba } = await startedEvening(browser);
  const kubasButton = kuba.getByTestId('play-again-button');
  await walkOlaToTheSafe(ola);
  await openKeypad(ola);
  await tapKeys(ola, ...CODE, 'ok');
  await takesTaps(ola, 'pad');
  await expect(ola.getByTestId('close-up-title')).toHaveText('Sejf otwarty');
  expect(await backgroundOf(ola, 'card')).toBe('#202730');
  await ola.getByTestId('close-button').tap();
  // The name is already there under the close-up, and with one open the Magnifier would only close it.
  await expect(ola.getByTestId('close-up')).toBeHidden(WITHIN_A_SECOND);
  await expect(ola.getByTestId('nearby')).toHaveText('Drzwi wyjściowe');
  await ola.getByTestId('magnifier-button').tap();
  await expect(ola.getByTestId('close-up-title')).toHaveText('Drzwi otwarte', WITHIN_A_SECOND);
  expect(await backgroundOf(ola, 'card')).toBe(palette.gold.css);

  await ola.getByTestId('action-button').tap();
  for (const phone of [ola, kuba]) {
    await expect(phone.getByTestId('done')).toBeVisible(WITHIN_A_SECOND);
    await expect(phone.getByTestId('done')).toContainText('Brawo, elfy!');
    await expect(phone.getByTestId('done')).toContainText('Spójrz na telewizor.');
    expect(await backgroundOf(phone, 'done')).toBe(palette.gold.css);
  }
  await expect(ola.getByTestId('play-again-button')).toHaveText('Zagraj jeszcze raz');
  await expect(ola.getByTestId('play-again-hint')).toBeHidden();
  await expect(kubasButton).toBeHidden();
  await expect(kuba.getByTestId('play-again-hint')).toHaveText('Jeszcze raz? Grę zacznie Ola.');

  await ola.close();
  await expect(kubasButton).toBeEnabled();
  await expect(kuba.getByTestId('play-again-hint')).toBeHidden();
  await kubasButton.tap();
  await expect(kuba.getByTestId('choose')).toBeVisible(WITHIN_A_SECOND);
  await expect(kuba.getByTestId('elf-handyman')).toHaveAttribute('aria-pressed', 'true');
  for (const page of [tv, kuba]) expectNoProblems(page);
});

const SAFE: Part = { x: 900, y: 320, width: 64, height: 110 };
const DOORWAY: Part = { x: 862, y: 250, width: 40, height: 70 };
const LAMP: Part = { x: 892, y: 238, width: 24, height: 24 };

/** A part of the picture with more than `atLeast` pixels of this color, or without any. */
interface Mark {
  readonly part: Part;
  readonly color: string;
  readonly atLeast: number;
  readonly whenOpen: boolean;
}
const MARKS: Mark[] = [
  { part: SAFE, color: '#0c121a', atLeast: 1000, whenOpen: true },
  { part: DOORWAY, color: '#905a33', atLeast: 600, whenOpen: false },
  { part: DOORWAY, color: '#f5cb70', atLeast: 1000, whenOpen: true },
  { part: LAMP, color: '#e64343', atLeast: 40, whenOpen: false },
  { part: LAMP, color: '#56d57b', atLeast: 40, whenOpen: true },
];

async function expectOnTv(tv: Page, open: boolean): Promise<void> {
  const seen = async (): Promise<string[]> => {
    const counts = await countAllPixels(tv, MARKS);
    return MARKS.map(({ color, atLeast }, i) => {
      const count = counts[i] ?? 0;
      return `${color}: ${count > atLeast ? 'yes' : count === 0 ? 'no' : count}`;
    });
  };
  const expected = MARKS.map(({ color, whenOpen }) => `${color}: ${whenOpen === open ? 'yes' : 'no'}`);
  await expect.poll(seen).toEqual(expected);
  for (const id of ['safe', 'door']) {
    await expect(tv.locator(`[data-id="${id}"]`)).toHaveAttribute('data-open', String(open));
  }
}

test('the tv shows the open safe and the open door, also after a reload', async ({ browser }) => {
  // Many screenshots, and each one is slow without a graphics card.
  test.setTimeout(90_000);
  const { tv, ola, kuba } = await startedEvening(browser);
  await walkOlaToTheSafe(ola);
  await openKeypad(ola);
  await expectOnTv(tv, false);
  await tapKeys(ola, ...CODE, 'ok');
  await expectOnTv(tv, true);
  await tv.reload();
  await expect(tv.locator('canvas')).toBeVisible();
  await expectOnTv(tv, true);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('the tv shows "Room complete" over the dark room', async ({ browser }) => {
  // Many screenshots, and each one is slow without a graphics card.
  test.setTimeout(90_000);
  const { tv, ola, kuba } = await startedEvening(browser);
  await walkOlaToTheSafe(ola);
  await finish(ola);
  const texts = (language: string, ...expected: string[]) =>
    test.step(language, async () => {
      for (const [i, part] of ['heading', 'title', 'result', 'again'].entries()) {
        await expect(tv.getByTestId(`tv-done-${part}`)).toHaveText(new RegExp(expected[i] ?? ''));
      }
    });
  await texts(
    'pl',
    '^Pokój ukończony$',
    '^Pakowalnia otwarta!$',
    '^Czas 00:\\d\\d · 2 elfy$',
    '^Jeszcze raz\\? Ola naciska Zagraj jeszcze raz$',
  );
  // The padding of the card, above the texts: nothing but cream.
  const top: Part = { x: 540, y: 206, width: 200, height: 20 };
  await expect.poll(() => countPixels(tv, top, palette.cream.css)).toBe(top.width * top.height);
  const dots: Part = { x: 600, y: 410, width: 80, height: 34 };
  for (const elf of ['keenEar', 'handyman'] as const) {
    await expect.poll(() => countPixels(tv, dots, elfColors[elf].css), elf).toBeGreaterThan(250);
  }
  // The layer covers the light of the door.
  await expect.poll(() => countPixels(tv, DOORWAY, '#f5cb70')).toBe(0);

  await tv.keyboard.press('l');
  await texts(
    'en',
    '^Room complete$',
    '^The Packing Room is open!$',
    '^Time 00:\\d\\d · 2 elves$',
    '^Once more\\? Ola presses Play again$',
  );
  await ola.close();
  await expect(tv.getByTestId('tv-done-again')).toHaveText('Once more? Kuba presses Play again');
  for (const page of [tv, kuba]) expectNoProblems(page);
});

test('two players find the code, leave the room and play again', async ({ browser }) => {
  // The whole evening, with one reload of the tv.
  test.setTimeout(90_000);
  const { tv, ola, kuba } = await startedEvening(browser);
  const crate = tv.locator('[data-id="crate"]');
  const startTiles = (await crate.getAttribute('data-tiles')) ?? '';

  /** The digit that this phone finds here, at its place in the code. */
  const code = ['', '', '', ''];
  const findDigit = async (phone: Page, what: string, place: number): Promise<void> => {
    await expect(phone.getByTestId('nearby')).toHaveText(what, WITHIN_A_SECOND);
    await phone.getByTestId('magnifier-button').tap();
    await expect(phone.getByTestId('close-up')).toContainText(`cyfra ${place} z 4`, WITHIN_A_SECOND);
    code[place - 1] = (await phone.getByTestId('close-up-digit').textContent()) ?? '';
    await phone.getByTestId('close-button').tap();
    await expect(phone.getByTestId('nearby')).toBeVisible(WITHIN_A_SECOND);
  };

  await test.step('four digits from two phones', async () => {
    await walk(kuba, 'nw', 'nw');
    await kuba.getByTestId('action-button').tap();
    await expect(crate).not.toHaveAttribute('data-tiles', startTiles, WITHIN_A_SECOND);
    await findDigit(kuba, 'Szyb wentylacyjny', 4);
    await walk(kuba, 'ne', 'nw', 'nw', 'nw', 'nw');
    await findDigit(kuba, 'Ściana z runami', 2);
    await walk(kuba, 'sw', 'se');
    await findDigit(kuba, 'Duży prezent', 3);
    await walk(ola, 'nw');
    await findDigit(ola, 'Stół z kartką', 1);
  });

  await test.step('the code opens the safe and the door', async () => {
    await walk(ola, 'se', 'ne');
    await expect(ola.getByTestId('nearby')).toHaveText('Sejf', WITHIN_A_SECOND);
    await openKeypad(ola, 'magnifier', WITHIN_A_SECOND);
    await tapKeys(ola, ...code.join(''), 'ok');
    await expect(ola.getByTestId('close-up-title')).toHaveText('Sejf otwarty', WITHIN_A_SECOND);
    for (const id of ['safe', 'door']) {
      await expect(tv.locator(`[data-id="${id}"]`)).toHaveAttribute('data-open', 'true', WITHIN_A_SECOND);
    }
  });

  const title = tv.getByTestId('tv-done-title');
  const result = tv.getByTestId('tv-done-result');
  await test.step('Action at the door ends the room everywhere, also after a reload', async () => {
    await takesTaps(ola, 'pad');
    await ola.getByTestId('close-button').tap();
    await walk(ola, 'nw');
    await ola.getByTestId('action-button').tap();
    await expect(title).toHaveText('Pakowalnia otwarta!', WITHIN_A_SECOND);
    for (const phone of [ola, kuba]) await expect(phone.getByTestId('done')).toBeVisible(WITHIN_A_SECOND);
    await expect(result).toHaveText(/^Czas \d\d:\d\d · 2 elfy$/);
    const before = (await result.textContent()) ?? '';
    await tv.reload();
    await expect(result).toHaveText(before);
    await kuba.reload();
    await expect(kuba.getByTestId('done')).toBeVisible();
  });

  await test.step('the host takes everybody back to the choice', async () => {
    await expect(ola.getByTestId('done')).not.toHaveAttribute('inert');
    await ola.getByTestId('play-again-button').tap();
    await expect(tv.getByTestId('tv-counter')).toHaveText('2 / 6', WITHIN_A_SECOND);
    await expect(tv.getByTestId('tv-player')).toHaveText(['Ola', 'Kuba']);
    await expect(ola.getByTestId('elf-keenEar')).toHaveAttribute('aria-pressed', 'true');
    await expect(kuba.getByTestId('elf-handyman')).toHaveAttribute('aria-pressed', 'true');
    for (const phone of [ola, kuba]) await expect(phone.getByTestId('choose')).not.toHaveAttribute('inert');
  });

  await test.step('the second game starts from the beginning, with another elf', async () => {
    await takeElf(kuba, 'tiny');
    for (const phone of [ola, kuba]) await tapReady(phone);
    await expect(ola.getByTestId('start-button')).toBeEnabled();
    await expect(ola.getByTestId('waiting')).not.toHaveAttribute('inert');
    await ola.getByTestId('start-button').tap();
    for (const phone of [ola, kuba]) await takesTaps(phone, 'pad', NO_HURRY);
    await expect(title).toHaveCount(0);
    await expect(tv.locator('[data-open="true"]')).toHaveCount(0);
    await expect(crate).toHaveAttribute('data-tiles', startTiles);
    await expect(tv.getByTestId('tv-player').nth(1)).toHaveAttribute('data-elf', 'tiny');
    await walkOlaToTheSafe(ola);
    await openKeypad(ola);
    await expectSlots(ola, '');
  });
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});
