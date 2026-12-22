import { readdirSync } from 'node:fs';
import { expect, test, type Browser, type Page, type WebSocketRoute } from '@playwright/test';
import { strings as commonStrings } from '../../src/client/common/strings';
import { strings } from '../../src/client/phone/strings';
import { loadAdventure } from '../../src/server/adventureFile';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { ACTION_NAMES } from '../../src/shared/game/deeds';
import { FILM_MS } from '../../src/shared/game/film';
import { TOAST_CODES } from '../../src/shared/game/gameState';
import type { CloseUpView, PhoneView } from '../../src/shared/game/phoneView';
import type { Language } from '../../src/shared/i18n/language';
import type { LocalizedText } from '../../src/shared/i18n/localizedText';
import { ELF_IDS } from '../../src/shared/lobby/elves';
import { LEVELS, type Level } from '../../src/shared/lobby/level';
import { MAX_CODE_LENGTH } from '../../src/shared/rooms/keypad';
import { MAX_PLATES } from '../../src/shared/rooms/plates';
import { roomNow } from '../../src/shared/rooms/placedRoom';
import { MAX_NAME_LENGTH } from '../../src/shared/lobby/playerName';
import { PROTOCOL_VERSION, type ServerToPhoneMessage } from '../../src/shared/protocol';
import { expectNoProblems, openPhone } from './pages';

// The real page with a fake server behind it, so that every close-up of every room file can be measured.

test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

const SMALL_PHONE = { width: 360, height: 640 };
const MIN_TEXT = 16;
const MIN_DIGIT = 64;
const MIN_CLOSE = 44;
const MIN_MAGNIFIER = 84;
const MIN_KEY = 56;
/** `palette.gold`, as the browser writes it. */
const GOLD = 'rgb(235, 189, 87)';
/** The looks whose cards have digits of this color. */
const GOLD_DIGITS = ['crate', 'shelf', 'bed', 'tree', 'reindeer', 'boiler', 'valve', 'toy', 'clock', 'book'];
/** Ink blue on the cream paper of the letter. */
const INK = 'rgb(31, 78, 140)';

const ROOM_IDS = readdirSync(ROOMS_DIR)
  .filter((file) => file.endsWith('.json'))
  .map((file) => file.slice(0, -'.json'.length));

/** Of this room on every level. */
const objectsOf = (roomId: string) =>
  LEVELS.flatMap((level) =>
    roomNow(loadRoom(roomId, ROOMS_DIR, level), { movedTiles: {}, flags: [], seed: 0 }).objects.map(
      (object) => ({ ...object, id: `${object.id} on ${level}`, level }),
    ),
  );
const objects = ROOM_IDS.flatMap(objectsOf);

/** Most texts are the same on every level, and one measurement of them is enough. */
function withoutRepeated<T>(items: readonly T[], whatIsShown: (item: T) => unknown): T[] {
  const shown = items.map((item) => JSON.stringify(whatIsShown(item)));
  return items.filter((_, i) => shown.indexOf(shown[i] ?? '') === i);
}

/** The longest message a phone can get, from the room files or from its own texts. */
function longestMessage(language: Language): NonNullable<PhoneView['toast']>['text'] {
  const effects = objects.flatMap(({ rules }) => rules.flatMap((rule) => rule.effects));
  const all = [
    ...effects.flatMap((effect) => {
      if (effect.type === 'message') return [{ text: effect.text, shown: effect.text[language] }];
      if (effect.type === 'push') return [{ text: effect.blockedText, shown: effect.blockedText[language] }];
      return [];
    }),
    ...TOAST_CODES.map((code) => ({ text: code, shown: strings[language][code] })),
  ];
  return all.reduce((longest, next) => (next.shown.length > longest.shown.length ? next : longest)).text;
}

const onPad: PhoneView = {
  screen: 'pad',
  elf: 'handyman',
  takenElves: [],
  isHost: true,
  hostName: 'Ola',
  canStart: false,
  waitingFor: [],
  level: 'normal',
  toast: null,
  nearby: null,
  closeUp: null,
  plate: null,
  carrying: null,
  itemHere: null,
  action: 'use',
  hasNextRoom: false,
};

interface Case {
  readonly name: string;
  readonly view: PhoneView;
  /** A test id and the text that says that the view is already on the screen. */
  readonly shows: [testId: string, text: LocalizedText | null];
}

/** Any digit can be drawn. All ten are tried only on Hard, where every kind of card has one; the others take one. */
function digitsToTry(digit: CloseUpView['digit'], level: Level): CloseUpView['digit'][] {
  if (digit === null || level !== 'hard') return [digit];
  return Array.from({ length: 10 }, (_, value) => ({ ...digit, value }));
}

/** An elf on a plate, with every number of plates, in time and too early. */
const plateCases = Array.from({ length: MAX_PLATES }, (_, i) => i + 1).flatMap((needed): Case[] =>
  [false, true].map((goneOut) => ({
    name: `${needed} plates, ${goneOut ? 'too early' : 'in time'}`,
    view: { ...onPad, plate: { occupied: needed - 1, needed, goneOut } },
    shows: [
      'plate-text',
      goneOut
        ? { pl: strings.pl.goneOutText, en: strings.en.goneOutText }
        : { pl: strings.pl.plateText, en: strings.en.plateText },
    ],
  })),
);

/** Ordinary words of exactly the longest allowed length; `content/rooms/rooms.test.ts` checks the rooms. */
const LONGEST_ITEM: LocalizedText = { pl: 'Paczka z zieloną wstążką', en: 'Parcel with a red ribbon' };
const LONGEST_LABEL: LocalizedText = {
  pl: 'Nalepka: lalka i miś dla Zosi z Krakowa.',
  en: 'Label: a doll and a bear for Sophie Reed',
};
const LONGEST_OBJECT: LocalizedText = {
  pl: 'Nowy drewniany stół z kartką od Mikołaja',
  en: 'An old wooden table with a note of Santa',
};

/** An item in the hands with and without a label, and one on the floor; each next to nothing and to an object. */
const itemCases = [null, LONGEST_OBJECT].flatMap((nearby): Case[] => {
  const next = nearby === null ? '' : ', next to an object';
  return [
    ...[LONGEST_LABEL, null].map((label): Case => ({
      name: `carrying ${label === null ? 'without' : 'with'} a label${next}`,
      view: { ...onPad, nearby, carrying: { name: LONGEST_ITEM, label }, action: 'putDown' },
      shows: [
        'item-text',
        label === null
          ? { pl: strings.pl.carryingHint, en: strings.en.carryingHint }
          : { pl: strings.pl.labelHint, en: strings.en.labelHint },
      ],
    })),
    {
      name: `an item on the floor${next}`,
      view: { ...onPad, nearby, itemHere: LONGEST_ITEM, action: 'pickUp' },
      shows: ['item-text', { pl: strings.pl.itemHereHint, en: strings.en.itemHereHint }],
    },
  ];
});

/** In the dark with empty hands, and with an item that cannot be put down there. */
const darkCases: Case[] = [
  {
    name: 'in the dark',
    view: { ...onPad, inDark: true },
    shows: ['dark-text', { pl: strings.pl.darkText, en: strings.en.darkText }],
  },
  {
    name: 'in the dark with an item',
    view: { ...onPad, inDark: true, carrying: { name: LONGEST_ITEM, label: null } },
    shows: ['item-text', { pl: strings.pl.carryingHint, en: strings.en.carryingHint }],
  },
];

/** Everything the card can show about a room. A close-up with a keypad has its own screen and its own test. */
const roomCases = (roomId: string): Case[] => [
  ...ELF_IDS.flatMap((elf): Case[] => [
    { name: `${elf} away from everything`, view: { ...onPad, elf }, shows: ['nearby', null] },
    ...objectsOf(roomId).flatMap(({ id, name }): Case[] =>
      name === null
        ? []
        : [{ name: `${elf} next to ${id}`, view: { ...onPad, elf, nearby: name }, shows: ['nearby', name] }],
    ),
  ]),
  ...objectsOf(roomId).flatMap(({ id, level, look, name, closeUps }) =>
    closeUps.flatMap(({ title, lines, digit, helper, keypad }, i): Case[] => {
      if (keypad !== null) return [];
      const last = lines.at(-1);
      if (!last) throw new Error('a close-up without lines');
      return digitsToTry(digit, level).map((tried) => ({
        name: `close-up ${i} of ${id}, digit ${tried?.value ?? 'none'}`,
        view: {
          ...onPad,
          nearby: name,
          closeUp: { look, open: false, title, lines, digit: tried, helper, keypad: null },
        },
        shows: ['close-up-line', last.text],
      }));
    }),
  ),
];

/** Opens the pad and returns a function that sends views to it. */
async function openPad(
  browser: Browser,
  name = 'Ola',
  prepare: (page: Page) => Promise<void> = async () => {},
): Promise<{ phone: Page; show: (view: PhoneView) => void }> {
  let socket: WebSocketRoute | undefined;
  const send = (msg: ServerToPhoneMessage): void => {
    if (!socket) throw new Error('the page has not connected');
    socket.send(JSON.stringify(msg));
  };
  const show = (view: PhoneView): void => send({ v: PROTOCOL_VERSION, t: 'phoneView', ...view });
  const phone = await openPhone(browser, '/phone/?room=MROZ', SMALL_PHONE, async (page) => {
    await prepare(page);
    await page.routeWebSocket(/\/ws/, (route) => {
      socket = route;
      route.onMessage((raw) => {
        if (!String(raw).includes('"join"')) return;
        send({ v: PROTOCOL_VERSION, t: 'welcome', playerId: 'p1', name, sessionToken: 'abc' });
        show(onPad);
      });
    });
  });
  await phone.getByTestId('name-input').fill('Ola');
  await phone.getByTestId('join-button').tap();
  await expect(phone.getByTestId('pad')).not.toHaveAttribute('inert');
  return { phone, show };
}

/** Measures everything that can be seen now. */
function measure(phone: Page) {
  return phone.evaluate(() => {
    const main = document.querySelector('main');
    const card = document.querySelector('#card');
    if (!main || !card) throw new Error('no pad');
    const rectOf = (el: Element): { left: number; top: number; right: number; bottom: number } => {
      const { left, top, right, bottom } = el.getBoundingClientRect();
      return { left, top, right, bottom };
    };
    const ownText = (el: Element): string =>
      [...el.childNodes].map((node) => (node.nodeType === 3 ? (node.textContent ?? '').trim() : '')).join('');
    const isSeen = (el: Element): boolean =>
      el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    const parts = [...main.querySelectorAll('*')].filter(
      (el) =>
        isSeen(el) &&
        (ownText(el) !== '' ||
          el.matches('button, svg:not(svg svg), .helper, .digit-dot, .plate-square, .toast, .slot')),
    );
    const nameOf = (el: Element): string =>
      el.getAttribute('data-testid') ?? `${el.tagName} ${el.getAttribute('class') ?? ''} ${ownText(el)}`;

    const overlaps: string[] = [];
    parts.forEach((a, i) => {
      for (const b of parts.slice(i + 1)) {
        if (a.contains(b) || b.contains(a)) continue;
        const [p, q] = [rectOf(a), rectOf(b)];
        // Less than a pixel is only rounding.
        const isApart =
          p.right <= q.left + 0.5 ||
          q.right <= p.left + 0.5 ||
          p.bottom <= q.top + 0.5 ||
          q.bottom <= p.top + 0.5;
        if (!isApart) overlaps.push(`${nameOf(a)} and ${nameOf(b)}`);
      }
    });
    const isWithin = (el: Element, outer: Element): boolean => {
      const [p, q] = [rectOf(el), rectOf(outer)];
      return p.left >= q.left && p.right <= q.right && p.top >= q.top && p.bottom <= q.bottom;
    };
    const outside = parts.filter((el) => {
      const outer =
        el.parentElement?.closest('button, .helper, #card, .toast-place, .slot, .keypad, .done, .header') ??
        main;
      return !isWithin(el, outer);
    });
    const keypad = main.querySelector('[data-testid="keypad"]');
    const sizeOf = (testId: string): { width: number; height: number; font: number } | null => {
      const el = main.querySelector(`[data-testid="${testId}"]`);
      if (!el || !isSeen(el)) return null;
      const { width, height } = el.getBoundingClientRect();
      return { width, height, font: parseFloat(getComputedStyle(el).fontSize) };
    };
    /** How far the corners of the lines of text are from the middle of the round button, against its radius. */
    const actionText = (): { lines: number; reach: number; radius: number } | null => {
      const button = main.querySelector('[data-testid="action-button"]');
      if (!button || !isSeen(button)) return null;
      const range = document.createRange();
      range.selectNodeContents(button);
      const lines = [...range.getClientRects()];
      const { left, top, width, height } = button.getBoundingClientRect();
      const [x, y] = [left + width / 2, top + height / 2];
      const reach = Math.max(
        ...lines.flatMap((line) =>
          [line.left, line.right].flatMap((cx) =>
            [line.top, line.bottom].map((cy) => Math.hypot(cx - x, cy - y)),
          ),
        ),
      );
      return { lines: lines.length, reach, radius: width / 2 };
    };
    const page = document.documentElement;
    return {
      page: { width: page.scrollWidth, height: page.scrollHeight },
      cardOverflow: [card.scrollWidth - card.clientWidth, card.scrollHeight - card.clientHeight],
      overlaps,
      outside: outside.map(nameOf),
      fonts: parts
        .filter((el) => ownText(el) !== '')
        .map((el) => ({ name: nameOf(el), font: parseFloat(getComputedStyle(el).fontSize) })),
      digit: sizeOf('close-up-digit'),
      close: sizeOf('close-button'),
      magnifier: sizeOf('magnifier-button'),
      actionText: actionText(),
      isMessageSeen: sizeOf('toast') !== null,
      controls: [...main.querySelectorAll('#controls button')].map(rectOf),
      keys: [...(keypad?.querySelectorAll('button') ?? [])].map(rectOf),
    };
  });
}

/** Shows all these cards in both languages and measures them; returns what the big button was called. */
async function expectCardsFit(browser: Browser, allCases: readonly Case[]): Promise<Set<string>> {
  const cases = withoutRepeated(allCases, ({ view }) => view);
  const { phone, show } = await openPad(browser);
  const namesSeen = new Set<string>();
  let places: unknown = null;
  let number = 0;
  for (const language of ['pl', 'en'] as const) {
    if (language === 'en') await phone.getByTestId('language-button').tap();
    await expect(phone.locator('html')).toHaveAttribute('lang', language);
    const text = longestMessage(language);
    for (const { name, view, shows } of cases) {
      const where = `${name}, ${language}`;
      // A new number, so the message is on the screen every time.
      number++;
      show({ ...view, toast: { number, text } });
      const [testId, expected] = shows;
      const mark = phone.getByTestId(testId).last();
      if (expected === null) await expect(mark, where).toBeHidden();
      else await expect(mark, where).toHaveText(expected[language]);
      // Cards that differ only in the digit have the same lines.
      const digit = view.closeUp?.digit;
      if (digit) await expect(phone.getByTestId('close-up-digit'), where).toHaveText(String(digit.value));
      // And cards of plates that differ only in the number.
      const squares = phone.locator('.plate-square:visible');
      await expect(squares, where).toHaveCount(view.plate?.needed ?? 0);
      await expect(phone.getByTestId('action-button'), where).toHaveText(strings[language][view.action]);
      const { carrying, itemHere, nearby } = view;
      if (carrying !== null || itemHere !== null) {
        const itemName = carrying?.name ?? itemHere;
        await expect(phone.getByTestId('item-name'), where).toHaveText(itemName?.[language] ?? '');
        const label = phone.getByTestId('item-label');
        if (carrying?.label) await expect(label, where).toHaveText(carrying.label[language]);
        else await expect(label, where).toBeHidden();
        const also = phone.getByTestId('item-nearby');
        if (nearby === null) await expect(also, where).toBeHidden();
        else await expect(also, where).toHaveText(strings[language].alsoNearby(nearby[language]));
      }
      if (testId === 'nearby') {
        const color = strings[language][`${view.elf ?? 'tiny'}Color`];
        await expect(phone.getByTestId('pad-elf'), where).toContainText(color);
      }

      const seen = await measure(phone);
      expect(seen.isMessageSeen, where).toBe(true);
      expect(seen.page.width, where).toBeLessThanOrEqual(SMALL_PHONE.width);
      expect(seen.page.height, where).toBeLessThanOrEqual(SMALL_PHONE.height);
      expect(Math.max(...seen.cardOverflow), where).toBeLessThanOrEqual(0);
      expect(seen.overlaps, where).toEqual([]);
      expect(seen.outside, where).toEqual([]);
      for (const { name, font } of seen.fonts) {
        expect(font, `${name}, ${where}`).toBeGreaterThanOrEqual(MIN_TEXT);
      }
      expect(seen.digit !== null, where).toBe((view.closeUp?.digit ?? null) !== null);
      if (seen.digit) expect(seen.digit.font, where).toBeGreaterThanOrEqual(MIN_DIGIT);
      // On these cards the usual red could not be read.
      if (seen.digit && GOLD_DIGITS.includes(view.closeUp?.look ?? '')) {
        await expect(phone.getByTestId('close-up-digit'), where).toHaveCSS('color', GOLD);
      }
      if (seen.digit && view.closeUp?.look === 'drawers') {
        await expect(phone.getByTestId('close-up-digit'), where).toHaveCSS('color', INK);
      }
      expect(seen.close !== null, where).toBe(view.closeUp !== null);
      if (seen.close) expect(seen.close.height, where).toBeGreaterThanOrEqual(MIN_CLOSE);
      expect(seen.magnifier?.width, where).toBeGreaterThanOrEqual(MIN_MAGNIFIER);
      expect(seen.magnifier?.height, where).toBeGreaterThanOrEqual(MIN_MAGNIFIER);

      if (!seen.actionText) throw new Error(`no name of the button, ${where}`);
      expect(seen.actionText.reach, where).toBeLessThanOrEqual(seen.actionText.radius);
      namesSeen.add(view.action);

      expect(seen.controls, where).toHaveLength(6);
      places ??= seen.controls;
      expect(seen.controls, where).toEqual(places);
    }
  }
  expectNoProblems(phone);
  return namesSeen;
}

// Every room has its own test with its own limit, so that no limit has to grow with the number of rooms.
for (const roomId of ROOM_IDS) {
  test(`on a small phone every close-up and every name of ${roomId} fits, and the buttons never move`, async ({
    browser,
  }) => {
    test.setTimeout(240_000);
    const cases = roomCases(roomId);
    expect(withoutRepeated(cases, ({ view }) => view).length).toBeGreaterThan(50);
    await expectCardsFit(browser, cases);
  });
}

test('on a small phone every card about a plate, an item or the dark fits, and the buttons never move', async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const namesSeen = await expectCardsFit(browser, [...plateCases, ...itemCases, ...darkCases]);
  expect([...namesSeen].sort()).toEqual([...ACTION_NAMES].sort());
});

/** The keypads of all room files, and one with the longest code. */
function keypadCloseUps(): [name: string, closeUp: CloseUpView & { keypad: object }][] {
  const all = objects.flatMap(({ id, look, closeUps }) =>
    closeUps.flatMap(({ title, lines, keypad }, i) => {
      if (keypad === null) return [];
      const view = { look, open: false, title, lines, digit: null, helper: null };
      const closeUp = { ...view, keypad: { length: keypad.code.length, wrongCodes: 0 } };
      return [[`close-up ${i} of ${id}`, closeUp] as [string, typeof closeUp]];
    }),
  );
  const different = withoutRepeated(all, ([, closeUp]) => closeUp);
  const [first] = different;
  if (!first) throw new Error('no keypad in the room files');
  const longest = { ...first[1], keypad: { length: MAX_CODE_LENGTH, wrongCodes: 0 } };
  return [...different, [`${MAX_CODE_LENGTH} digits`, longest]];
}

test('on a small phone the keypad fits, and the error does not move the keys', async ({ browser }) => {
  const { phone, show } = await openPad(browser);
  let places: unknown = null;
  for (const language of ['pl', 'en'] as const) {
    if (language === 'en') await phone.getByTestId('language-button').tap();
    await expect(phone.locator('html')).toHaveAttribute('lang', language);
    for (const [name, closeUp] of keypadCloseUps()) {
      show(onPad);
      await expect(phone.getByTestId('pad')).toBeVisible();
      for (const wrongCodes of [0, 1]) {
        const where = `${name}, ${wrongCodes} wrong, ${language}`;
        show({ ...onPad, closeUp: { ...closeUp, keypad: { ...closeUp.keypad, wrongCodes } } });
        await expect(phone.getByTestId('slot'), where).toHaveCount(closeUp.keypad.length);
        await expect(phone.getByTestId('keypad-lines'), where).toContainText(
          closeUp.lines.at(-1)?.text[language] ?? 'no line',
        );
        const error = wrongCodes === 0 ? '' : strings[language].wrongCode;
        await expect(phone.getByTestId('wrong-code'), where).toHaveText(error);

        const seen = await measure(phone);
        expect(seen.page, where).toEqual(SMALL_PHONE);
        expect(seen.overlaps, where).toEqual([]);
        expect(seen.outside, where).toEqual([]);
        for (const { name, font } of seen.fonts) {
          expect(font, `${name}, ${where}`).toBeGreaterThanOrEqual(MIN_TEXT);
        }
        expect(seen.keys, where).toHaveLength(13);
        for (const { left, top, right, bottom } of seen.keys) {
          expect(Math.min(right - left, bottom - top), where).toBeGreaterThanOrEqual(MIN_KEY);
        }
        places ??= seen.keys.slice(1);
        expect(seen.keys.slice(1), where).toEqual(places);
      }
    }
  }
  expectNoProblems(phone);
});

test('on a small phone the end screen has no button during the ending film, and gets it after it', async ({
  browser,
}) => {
  const host = `${'W'.repeat(MAX_NAME_LENGTH)} 2`;
  // The clock can jump, so nobody waits 26 seconds.
  const { phone, show } = await openPad(browser, 'Ola', (page) => page.clock.install());
  const parts = ['play-again-button', 'play-again-hint', 'next-room-button', 'next-room-hint'];
  for (const language of ['pl', 'en'] as const) {
    if (language === 'en') await phone.getByTestId('language-button').tap();
    const t = strings[language];
    for (const { isHost, seen: part } of [
      { isHost: true, seen: 'play-again-button' },
      { isHost: false, seen: 'play-again-hint' },
    ]) {
      const where = `${part}, ${language}`;
      const expectFits = async (): Promise<void> => {
        const seen = await measure(phone);
        expect(seen.page, where).toEqual(SMALL_PHONE);
        expect(seen.overlaps, where).toEqual([]);
        expect(seen.outside, where).toEqual([]);
        for (const { name, font } of seen.fonts) {
          expect(font, `${name}, ${where}`).toBeGreaterThanOrEqual(MIN_TEXT);
        }
      };
      show(onPad);
      await expect(phone.getByTestId('pad')).toBeVisible();
      show({ ...onPad, screen: 'done', isHost, hostName: host, film: true });
      await expect(phone.getByTestId('done')).toContainText(t.doneTitle);
      await expect(phone.getByTestId('done')).toContainText(t.doneText);
      for (const one of parts) await expect(phone.getByTestId(one), `${one}, ${where}`).toBeHidden();
      await expectFits();
      await phone.clock.fastForward(FILM_MS);
      await expect(phone.getByTestId(part), where).toBeVisible();
      for (const other of parts.filter((one) => one !== part)) {
        await expect(phone.getByTestId(other), `${other} instead of ${where}`).toBeHidden();
      }
      await expectFits();
    }
  }
  expectNoProblems(phone);
});

test('on a small phone the end screen fits, and its button is not where Action was', async ({ browser }) => {
  const { phone, show } = await openPad(browser);
  const action = await phone.getByTestId('action-button').boundingBox();
  if (!action) throw new Error('Action is not visible');
  // The longest name the server gives: a repeated one gets a number.
  const host = `${'W'.repeat(MAX_NAME_LENGTH)} 2`;
  const parts = ['play-again-button', 'play-again-hint', 'next-room-button', 'next-room-hint'];
  for (const language of ['pl', 'en'] as const) {
    if (language === 'en') await phone.getByTestId('language-button').tap();
    const t = strings[language];
    const ends = [
      { hasNextRoom: false, isHost: true, seen: 'play-again-button', text: t.playAgain },
      { hasNextRoom: false, isHost: false, seen: 'play-again-hint', text: t.hostCanPlayAgain(host) },
      { hasNextRoom: true, isHost: true, seen: 'next-room-button', text: t.nextRoom },
      { hasNextRoom: true, isHost: false, seen: 'next-room-hint', text: t.hostCanOpenNextRoom(host) },
    ];
    for (const { hasNextRoom, isHost, seen: part, text } of ends) {
      const where = `${part}, ${language}`;
      show({ ...onPad, screen: 'done', isHost, hostName: host, hasNextRoom });
      await expect(phone.getByTestId('done')).toContainText(t.doneTitle);
      await expect(phone.getByTestId(part), where).toHaveText(text);
      await expect(phone.getByTestId(part), where).toBeVisible();
      for (const other of parts.filter((one) => one !== part)) {
        await expect(phone.getByTestId(other), `${other} instead of ${where}`).toBeHidden();
      }
      if (isHost) {
        const box = await phone.getByTestId(part).boundingBox();
        if (!box) throw new Error('no button');
        expect(box.height, where).toBeGreaterThanOrEqual(MIN_KEY);
        expect(box.y >= action.y + action.height || box.y + box.height <= action.y, where).toBe(true);
      }
      const seen = await measure(phone);
      expect(seen.page, where).toEqual(SMALL_PHONE);
      expect(seen.overlaps, where).toEqual([]);
      expect(seen.outside, where).toEqual([]);
      for (const { name, font } of seen.fonts) {
        expect(font, `${name}, ${where}`).toBeGreaterThanOrEqual(MIN_TEXT);
      }
    }
  }
  expectNoProblems(phone);
});

test('on a small phone the screen of the walk fits, and has no button', async ({ browser }) => {
  const { phone, show } = await openPad(browser);
  const section = phone.getByTestId('on-the-way');
  for (const language of ['pl', 'en'] as const) {
    if (language === 'en') await phone.getByTestId('language-button').tap();
    const t = strings[language];
    show({ ...onPad, screen: 'onTheWay' });
    await expect(section.locator('h1'), language).toHaveText(t.onTheWayTitle);
    await expect(section.locator('p'), language).toHaveText(t.onTheWayText);
    await expect(section, language).toBeVisible();
    await expect(section.locator('button'), language).toHaveCount(0);
    const seen = await measure(phone);
    expect(seen.page, language).toEqual(SMALL_PHONE);
    expect(seen.overlaps, language).toEqual([]);
    expect(seen.outside, language).toEqual([]);
    for (const { name, font } of seen.fonts) {
      expect(font, `${name}, ${language}`).toBeGreaterThanOrEqual(MIN_TEXT);
    }
  }
  expectNoProblems(phone);
});

test('on low and wide screens the height decides how big the arrows are', async ({ browser }) => {
  const { phone } = await openPad(browser);
  const sizes = async () =>
    phone.evaluate(() => ({
      arrow: document.querySelector<HTMLElement>('[data-testid="arrow-ne"]')?.offsetWidth,
      card: document.querySelector<HTMLElement>('#card')?.offsetHeight ?? 0,
      page: document.documentElement.scrollHeight,
    }));
  for (const size of [
    { width: 412, height: 640 },
    { width: 600, height: 640 },
    { width: 844, height: 390 },
  ]) {
    await phone.setViewportSize(size);
    const seen = await sizes();
    expect(seen.arrow, `${size.width}×${size.height}`).toBe(100);
    expect(seen.page, `${size.width}×${size.height}`).toBeLessThanOrEqual(640);
  }
  await phone.setViewportSize({ width: 360, height: 600 });
  expect((await sizes()).page, 'as high as today').toBe(640);
  for (const width of [360, 412]) {
    await phone.setViewportSize({ width, height: 701 });
    expect((await sizes()).card, `${width}×701`).toBeGreaterThanOrEqual(300);
  }
  expectNoProblems(phone);
});

/** The longest name the server gives: a repeated one gets a number. */
const longName = (number: number): string => `${'W'.repeat(MAX_NAME_LENGTH)} ${number}`;
const FIVE_LONGEST = [1, 2, 3, 4, 5].map(longName);
const FAMILY = ['Maksymiliana', 'Władysława', 'Bartłomiej', 'Babcia Hania', 'Aleksandra'];

/** Whether exactly the chosen button is marked, not only by its color, and how small the buttons are. */
async function expectMarked(
  phone: Page,
  buttons: readonly [string, boolean][],
  where: string,
): Promise<void> {
  for (const [testId, isChosen] of buttons) {
    const button = phone.getByTestId(testId);
    await expect(button, where).toHaveAttribute('aria-pressed', String(isChosen));
    const sign = await button.evaluate((el) => getComputedStyle(el, '::before').content);
    expect(sign.includes('✓'), `${testId}, ${where}`).toBe(isChosen);
    const box = await button.boundingBox();
    expect(Math.min(box?.height ?? 0, box?.width ?? 0), where).toBeGreaterThanOrEqual(MIN_KEY);
  }
}

async function expectLobbyFits(phone: Page, size: typeof SMALL_PHONE, where: string): Promise<void> {
  const seen = await measure(phone);
  expect(seen.page, where).toEqual(size);
  expect(seen.overlaps, where).toEqual([]);
  expect(seen.outside, where).toEqual([]);
  for (const { name, font } of seen.fonts) {
    expect(font, `${name}, ${where}`).toBeGreaterThanOrEqual(MIN_TEXT);
  }
}

for (const size of [SMALL_PHONE, { width: 360, height: 720 }]) {
  test(`on a phone of 360×${size.height} the host chooses between the saved game and a new one`, async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const rooms = loadAdventure().floors.flatMap((floor) => floor.rooms.map(({ name }) => name));
    for (const name of [longName(6), 'Ola']) {
      const { phone, show } = await openPad(browser, name);
      await phone.setViewportSize(size);
      const inLobby: PhoneView = { ...onPad, screen: 'lobby', hostName: name };
      const views = [FIVE_LONGEST, FAMILY, []].flatMap((waitingFor): PhoneView[] => [
        ...rooms.map((nextRoom): PhoneView => ({
          ...{ ...inLobby, waitingFor, canStart: waitingFor.length === 0 },
          savedGame: { nextRoom, playOn: true },
        })),
        ...LEVELS.flatMap((level) =>
          rooms.slice(-1).flatMap((nextRoom): PhoneView[] => [
            { ...inLobby, level, waitingFor, savedGame: { nextRoom, playOn: true } },
            { ...inLobby, level, waitingFor, savedGame: { nextRoom, playOn: false } },
            { ...inLobby, level, isHost: false, savedGame: { nextRoom, playOn: true } },
            { ...inLobby, level, isHost: false, savedGame: { nextRoom, playOn: false } },
          ]),
        ),
      ]);
      for (const language of ['pl', 'en'] as const) {
        if (language === 'en') await phone.getByTestId('language-button').tap();
        await expect(phone.locator('html')).toHaveAttribute('lang', language);
        const [t, names] = [strings[language], commonStrings[language]];
        for (const view of withoutRepeated(views, (shown) => shown)) {
          const { isHost, level, savedGame, waitingFor } = view;
          if (!savedGame) throw new Error('no saved game');
          const { playOn, nextRoom } = savedGame;
          const where = `${JSON.stringify({ isHost, level, playOn, nextRoom, waitingFor })}, ${language}`;
          show(view);
          const line = phone.getByTestId('level');
          const lineText = playOn
            ? names.nextIs(nextRoom[language], names[level])
            : names.levelIs(names[level]);
          await expect(line, where).toHaveText(lineText);
          await expect(phone.getByTestId('start-button'), where).toBeVisible({ visible: isHost });
          await expect(line, where).toBeVisible({ visible: playOn || !isHost });
          await expect(phone.getByTestId('games'), where).toBeVisible({ visible: isHost });
          await expect(phone.getByTestId('levels'), where).toBeVisible({ visible: isHost && !playOn });
          if (isHost) {
            await expect(phone.getByTestId('games'), where).toContainText(t.gameHeading);
            await expect(phone.getByTestId('play-on'), where).toHaveText(t.playOn);
            await expect(phone.getByTestId('from-start'), where).toHaveText(t.fromStart);
            await expectMarked(
              phone,
              [
                ['play-on', playOn],
                ['from-start', !playOn],
              ],
              where,
            );
            if (!playOn) {
              await expectMarked(
                phone,
                LEVELS.map((one) => [`level-${one}`, one === level]),
                where,
              );
            }
            const blocker = waitingFor.length === 0 && !view.canStart ? t.tooFewElves : null;
            if (waitingFor.length > 0)
              await expect(phone.getByTestId('start-blocker'), where).toHaveText(
                t.waitingFor(waitingFor.join(', ')),
              );
            else if (blocker !== null)
              await expect(phone.getByTestId('start-blocker'), where).toHaveText(blocker);
          }
          await expectLobbyFits(phone, size, where);
        }
      }
      expectNoProblems(phone);
      await phone.context().close();
    }
  });
}

test('on a small phone the lobby fits, and only the host has the buttons of the levels', async ({
  browser,
}) => {
  test.setTimeout(60_000);
  const { phone, show } = await openPad(browser, longName(6));
  const inLobby: PhoneView = { ...onPad, screen: 'lobby', hostName: longName(6) };
  const views: PhoneView[] = [
    ...ELF_IDS.map((elf): PhoneView => ({ ...inLobby, elf, waitingFor: FIVE_LONGEST })),
    ...LEVELS.flatMap((level) => [
      ...[FIVE_LONGEST, FAMILY, ['Ola']].map((waitingFor): PhoneView => ({ ...inLobby, level, waitingFor })),
      { ...inLobby, level, canStart: true },
      { ...inLobby, level },
      { ...inLobby, level, isHost: false },
    ]),
  ];
  for (const language of ['pl', 'en'] as const) {
    if (language === 'en') await phone.getByTestId('language-button').tap();
    const [t, names] = [strings[language], commonStrings[language]];
    for (const view of views) {
      const { elf, level, isHost, waitingFor } = view;
      const where = `${elf}, ${level}, ${isHost ? `waiting for ${waitingFor.join()}` : 'not the host'}, ${language}`;
      show(view);
      await expect(phone.getByTestId('waiting-elf'), where).toContainText(names[elf ?? 'tiny']);
      // Without a saved game everything is as it always was.
      await expect(phone.getByTestId('games'), where).toBeHidden();
      await expect(phone.locator('#waiting-skill'), where).toBeVisible();
      const blocker = phone.getByTestId('start-blocker');
      if (isHost && waitingFor.length > 0)
        await expect(blocker, where).toHaveText(t.waitingFor(waitingFor.join(', ')));
      else if (isHost && !view.canStart) await expect(blocker, where).toHaveText(t.tooFewElves);
      else await expect(blocker, where).toBeHidden();

      if (isHost) {
        await expect(phone.getByTestId('levels'), where).toContainText(t.levelHeading);
        await expect(phone.getByTestId('level'), where).toBeHidden();
        for (const other of LEVELS) {
          await expect(phone.getByTestId(`level-${other}`), where).toHaveText(names[other]);
        }
        await expectMarked(
          phone,
          LEVELS.map((other) => [`level-${other}`, other === level]),
          where,
        );
        const start = await phone.getByTestId('start-button').boundingBox();
        expect(start?.height, where).toBeGreaterThanOrEqual(MIN_KEY);
      } else {
        await expect(phone.getByTestId('levels'), where).toBeHidden();
        await expect(phone.getByTestId('level'), where).toHaveText(names.levelIs(names[level]));
      }
      await expectLobbyFits(phone, SMALL_PHONE, where);
    }
  }
  expectNoProblems(phone);
});
