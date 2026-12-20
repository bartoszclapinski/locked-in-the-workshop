import { expect, test, type Browser, type Page, type WebSocketRoute } from '@playwright/test';
import { palette } from '../../src/client/common/palette';
import { doneLayout } from '../../src/client/tv/doneLayout';
import { doneView } from '../../src/client/tv/doneView';
import { canvasFont } from '../../src/client/tv/fonts';
import { GDD_FLOORS, mapOf } from '../../src/client/tv/testFactory';
import { HUD_WIDTHS } from '../../src/client/tv/testHudWidths';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { packingRoomOnly } from '../../src/server/testServer';
import type { PhoneView } from '../../src/shared/game/phoneView';
import { Play } from '../../src/shared/game/testPlay';
import { TEST_ROOM_INFO } from '../../src/shared/game/testTvInfo';
import { viewForTv, type TvRoomView, type TvView } from '../../src/shared/game/tvView';
import { ELF_IDS } from '../../src/shared/lobby/elves';
import {
  PROTOCOL_VERSION,
  type ServerToPhoneMessage,
  type ServerToTvMessage,
} from '../../src/shared/protocol';
import { CHECKED_LETTERS } from '../tooling/gameLetters';
import { playOnOwnServer } from './ownServer';
import {
  drawn,
  edgesOf,
  expectNoProblems,
  finish,
  joinAs,
  joinPath,
  openPhone,
  openTv,
  openTvPage,
  SEAT_ENDS,
  takeElf,
  takesTaps,
  tapReady,
  walkOlaToTheSafe,
  type Part,
} from './pages';

// The fonts of the game, Fredoka and Rubik, on the real pages.

playOnOwnServer(3110, packingRoomOnly());

test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

/** One text drawn on a canvas of the TV; `at` is `Date.now()`. */
interface DrawnText {
  readonly text: string;
  readonly font: string;
  readonly at: number;
}

/** From now on the page remembers every text it draws. Phaser draws each new one twice, which does not matter here. */
const recordTexts = (page: Page): Promise<unknown> =>
  page.addInitScript(() => {
    const texts: object[] = [];
    Object.assign(window, { drawnTexts: texts });
    const draw = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'fillText')?.value as (
      this: CanvasRenderingContext2D,
      ...args: unknown[]
    ) => void;
    CanvasRenderingContext2D.prototype.fillText = function (text: string, ...rest: unknown[]) {
      // A line that was wrapped ends with a space.
      texts.push({ text: text.trim(), font: this.font, at: Date.now() });
      draw.call(this, text, ...rest);
    };
  });

const drawnTexts = (tv: Page): Promise<DrawnText[]> =>
  tv.evaluate(() => (window as unknown as { drawnTexts: DrawnText[] }).drawnTexts);

const withoutSize = (font: string): string => font.replace(/[\d.]+px /, '');
const isBold = (font: string): boolean => font.startsWith('600 ');
/** As the canvas writes them: without the weight 400. */
const BOLD = withoutSize(canvasFont(24, true));
const NORMAL = withoutSize(canvasFont(24, false)).replace('400 ', '');

/** A TV with a fake server behind it, which starts with this message. */
async function openFakeTv(browser: Browser, first: ServerToTvMessage) {
  let socket: WebSocketRoute | undefined;
  const send = (msg: ServerToTvMessage): void => socket?.send(JSON.stringify(msg));
  const tv = await openTvPage(browser, {}, async (page) => {
    await recordTexts(page);
    await page.routeWebSocket(/\/ws/, (route) => {
      socket = route;
      send(first);
    });
  });
  const show = async (view: TvView): Promise<void> => {
    send({ v: PROTOCOL_VERSION, t: 'tvView', ...view });
    await expect(tv.getByTestId(SCENE_MARKS[view.scene])).toBeAttached();
    await drawn(tv);
  };
  return { tv, show };
}

const SCENE_MARKS = { room: 'tv-room', roomDone: 'tv-done-title', map: 'tv-map-title' } as const;

/** Six players with these names, all ready with their elves, or without one. */
const lobbyWith = (names: readonly string[], withElves = true): ServerToTvMessage => ({
  ...{ v: PROTOCOL_VERSION, t: 'lobbyInfo', joinUrl: 'http://192.168.178.120:3000/phone/?room=X' },
  ...{ room: 'ŻÓŚĆ', hostId: 'p0', canStart: withElves, level: 'normal' },
  players: names.map((name, i) => ({
    ...{ id: `p${i}`, name, ready: withElves, connected: true },
    elf: withElves ? (ELF_IDS[i] ?? null) : null,
  })),
});

const stable = loadRoom('reindeer-stable', ROOMS_DIR);
const inStable = (): TvRoomView => {
  const { game, lobby } = new Play(stable, 6);
  return viewForTv(game, lobby, stable, TEST_ROOM_INFO);
};
const doneWith = (title: string): TvRoomView & { scene: 'roomDone' } => {
  const room = inStable();
  return {
    ...room,
    ...{ scene: 'roomDone', title: { pl: title, en: title }, seconds: 725, totalSeconds: 2000 },
    ...{ hostId: room.players[0]?.id ?? null, hasNextRoom: true, ending: null },
  };
};

test('every letter of the game comes from the font itself, in every weight', async ({ browser }) => {
  const tv = await openTv(browser);
  for (const { family, weight } of [
    { family: 'Fredoka', weight: 600 },
    { family: 'Fredoka', weight: 700 },
    { family: 'Rubik', weight: 400 },
    { family: 'Rubik', weight: 600 },
  ]) {
    await test.step(`${family} ${weight}`, async () => {
      // With another substitute the picture would be another one, too, if the letter came from it.
      const missing = await tv.evaluate(
        ({ letters, family, weight }) => {
          const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
          if (!context) throw new Error('no 2d context');
          const pictureOf = (letter: string, substitute: string): string => {
            context.clearRect(0, 0, 300, 150);
            context.font = `${weight} 64px ${family}, ${substitute}`;
            context.fillText(letter, 60, 100);
            return context.getImageData(0, 0, 300, 150).data.join();
          };
          return letters.filter((one) => pictureOf(one, 'serif') !== pictureOf(one, 'monospace'));
        },
        // The last one is in neither font, so it shows that this test would notice a missing letter.
        { letters: [...CHECKED_LETTERS, 'Ж'], family, weight },
      );
      expect(missing).toEqual(['Ж']);

      await tv.evaluate(
        ({ letters, family, weight }) => {
          document.querySelector('#letters')?.remove();
          const line = document.createElement('p');
          line.id = 'letters';
          line.textContent = letters;
          line.style.font = `${weight} 24px ${family}, serif`;
          document.body.append(line);
        },
        { letters: CHECKED_LETTERS, family, weight },
      );
      const session = await tv.context().newCDPSession(tv);
      await session.send('DOM.enable');
      await session.send('CSS.enable');
      const { root } = await session.send('DOM.getDocument');
      const { nodeId } = await session.send('DOM.querySelector', {
        nodeId: root.nodeId,
        selector: '#letters',
      });
      const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId });
      expect(fonts).toHaveLength(1);
      expect(fonts[0]).toMatchObject({ isCustomFont: true, glyphCount: [...CHECKED_LETTERS].length });
      expect(fonts[0]?.familyName).toContain(family);
      await session.detach();
    });
  }
});

test('the TV writes bold texts in Fredoka and all others in Rubik', async ({ browser }) => {
  const names = ['Ola', 'Kuba', 'Zuzia', 'Maja', 'Staś', 'Tata'];
  const { tv, show } = await openFakeTv(browser, lobbyWith(names));
  await expect(tv.getByTestId('tv-counter')).toHaveText('6 / 6');
  await drawn(tv);

  const room = inStable();
  const tile = { x: 6, y: 6 };
  await show({
    ...room,
    plates: [
      {
        plates: [{ tile, state: 'occupied' }],
        progress: { occupied: 1, needed: 2, sameTime: false, secondsLeft: 3 },
      },
    ],
  });
  await show({
    ...room,
    items: [{ look: 'hayBucket', color: null, hasLabel: false, at: { object: 'bell', nth: 0 } }],
  });
  await expect(tv.getByTestId('tv-feed-line')).toHaveCount(1);
  await drawn(tv);
  await show(doneWith('Renifery najedzone'));
  await show(mapOf(GDD_FLOORS, 3));
  await show({
    ...doneWith('Mikołaj wstał!'),
    ...{ hasNextRoom: false, ending: [{ pl: 'Wesołych Świąt!', en: 'Merry Christmas!' }] },
  });

  const texts = await drawnTexts(tv);
  expect([...new Set(texts.map(({ font }) => withoutSize(font)))].sort()).toEqual([BOLD, NORMAL].sort());
  const fontsOf = (text: string): string[] => [
    ...new Set(texts.filter((one) => one.text === text).map(({ font }) => withoutSize(font))),
  ];
  const bold = ['Zamknięci w', 'Ola', 'Ż', '1 / 2', 'Pokój ukończony', 'Renifery najedzone', 'Pakowalnia'];
  for (const text of [...bold, 'Mikołaj wstał!']) expect(fontsOf(text), text).toEqual([BOLD]);
  const normal = ['Wejdź na', 'Płyty', 'Dzwonek zjadł siano', 'Parter', 'Wesołych Świąt!'];
  for (const text of normal) expect(fontsOf(text), text).toEqual([NORMAL]);
  expectNoProblems(tv);
});

const onPhone: PhoneView = {
  ...{ screen: 'chooseElf', elf: null, takenElves: [{ elf: 'tiny', name: 'Kuba' }], isHost: true },
  ...{ hostName: 'Ola', canStart: false, waitingFor: ['Kuba'], level: 'normal', toast: null, nearby: null },
  ...{ closeUp: null, plate: null, carrying: null, itemHere: null, action: 'use', hasNextRoom: false },
};

/** The first font and the weight of every element of the screen that has a text of its own, and of the fields. */
const fontsOnPhone = (phone: Page): Promise<{ text: string; family: string; weight: number }[]> =>
  phone.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('main *')].flatMap((el) => {
      const own = [...el.childNodes].map((node) => (node.nodeType === 3 ? node.textContent : '')).join('');
      const text = el instanceof HTMLInputElement ? `<${el.id}>` : own.trim();
      if (text === '' || !el.checkVisibility()) return [];
      const { fontFamily, fontWeight } = getComputedStyle(el);
      return [{ text, family: fontFamily.split(',')[0] ?? '', weight: Number(fontWeight) }];
    }),
  );

test('the phone writes bold texts in Fredoka and all others in Rubik', async ({ browser }) => {
  let socket: WebSocketRoute | undefined;
  const send = (msg: ServerToPhoneMessage): void => socket?.send(JSON.stringify(msg));
  const show = (view: Partial<PhoneView>): void =>
    send({ v: PROTOCOL_VERSION, t: 'phoneView', ...onPhone, ...view });
  const phone = await openPhone(browser, '/phone/?room=MROZ', undefined, async (page) => {
    await page.routeWebSocket(/\/ws/, (route) => {
      socket = route;
      route.onMessage((raw) => {
        if (!String(raw).includes('"join"')) return;
        send({ v: PROTOCOL_VERSION, t: 'welcome', playerId: 'p1', name: 'Ola', sessionToken: 'abc' });
        show({});
      });
    });
  });

  const expectFonts = async (screen: string, ...some: string[]): Promise<void> => {
    await expect(phone.getByTestId(screen)).toBeVisible();
    const found = await fontsOnPhone(phone);
    for (const { text, family, weight } of found) {
      expect({ text, family, weight }).toEqual(
        weight >= 600 ? { text, family: 'Fredoka', weight } : { text, family: 'Rubik', weight: 400 },
      );
    }
    for (const text of some) {
      expect(found).toContainEqual(expect.objectContaining({ text, family: 'Fredoka' }));
    }
    expect(found.some(({ family }) => family === 'Rubik')).toBe(true);
  };

  await expectFonts('join-form', 'Zamknięci w Warsztacie');
  await phone.getByTestId('name-input').fill('Ola');
  await phone.getByTestId('join-button').tap();
  await expectFonts('choose', 'Wybierz elfa', 'Siłacz');
  show({ screen: 'lobby', elf: 'strongman' });
  await expectFonts('waiting', 'Start');
  show({ screen: 'pad', elf: 'strongman', nearby: { pl: 'Sejf', en: 'Safe' } });
  await expectFonts('pad', 'Sejf');
  show({
    ...{ screen: 'pad', elf: 'strongman' },
    closeUp: {
      ...{ look: 'safe', open: false, title: { pl: 'Sejf', en: 'Safe' }, digit: null, helper: null },
      lines: [{ text: { pl: 'Cztery cyfry.', en: 'Four digits.' }, crossedOut: false }],
      keypad: { length: 4, wrongCodes: 0 },
    },
  });
  await expectFonts('keypad', 'Sejf', '7');
  show({ screen: 'done', elf: 'strongman', hasNextRoom: true });
  await expectFonts('done', 'Następny pokój');
  expectNoProblems(phone);
});

test('both fonts come from the laptop, once, and nothing is asked from anywhere else', async ({
  browser,
}) => {
  const elsewhere: string[] = [];
  const fontRequests = new Map<Page, number>();
  const sockets: WebSocketRoute[] = [];
  const onlyTheLaptop = async (page: Page): Promise<void> => {
    fontRequests.set(page, 0);
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.startsWith('/fonts/'))
        fontRequests.set(page, (fontRequests.get(page) ?? 0) + 1);
    });
    await page.route(
      (url) => url.host !== 'localhost:3110',
      (route) => {
        elsewhere.push(route.request().url());
        return route.abort();
      },
    );
    await page.routeWebSocket(/\/ws/, (route) => {
      sockets.push(route);
      route.connectToServer();
    });
  };
  const loadedFonts = (page: Page): Promise<string[]> =>
    page.evaluate(() =>
      [...document.fonts]
        .filter(({ status }) => status === 'loaded')
        .map(({ family }) => family)
        .sort(),
    );

  const tv = await openTvPage(browser, {}, onlyTheLaptop);
  await expect(tv.getByTestId('tv-counter')).toHaveText('0 / 6');
  await drawn(tv);
  const phone = await openPhone(browser, await joinPath(tv), undefined, onlyTheLaptop);
  await expect(phone.getByTestId('join-form')).toBeVisible();
  for (const page of [tv, phone]) {
    await expect.poll(() => loadedFonts(page)).toEqual(['Fredoka', 'Rubik']);
    expect(fontRequests.get(page)).toBe(2);
  }
  for (const font of ['Fredoka', 'Rubik']) {
    const license = await tv.request.get(`/fonts/OFL-${font}.txt`);
    expect(license.status()).toBe(200);
    expect(await license.text()).toContain('SIL OPEN FONT LICENSE');
  }

  await tv.keyboard.press('l');
  await expect(tv.getByTestId('tv-title')).toHaveText('Locked in the Workshop');
  await tv.setViewportSize({ width: 1600, height: 900 });
  await phone.getByTestId('language-button').tap();
  expect(sockets).toHaveLength(2);
  for (const socket of [...sockets]) await socket.close();
  await expect.poll(() => sockets.length).toBe(4);
  await expect(tv.getByTestId('tv-status')).toHaveText('');
  await drawn(tv);
  for (const page of [tv, phone]) expect(fontRequests.get(page)).toBe(2);
  expect(elsewhere).toEqual([]);
});

/** How big the ink of this text is with the font it was last drawn with, on an empty canvas with a lot of space. */
const inkOf = (tv: Page, text: string): Promise<{ width: number; height: number; font: string }> =>
  tv.evaluate((text) => {
    const { drawnTexts } = window as unknown as { drawnTexts: DrawnText[] };
    const font = drawnTexts.findLast((one) => one.text === text)?.font;
    const [width, height] = [800, 300];
    const context = new OffscreenCanvas(width, height).getContext('2d');
    if (font === undefined || !context) throw new Error(`"${text}" was not drawn`);
    context.font = font;
    context.fillText(text, 100, 150);
    const { data } = context.getImageData(0, 0, width, height);
    const [xs, ys]: [number[], number[]] = [[], []];
    for (let i = 0; i < width * height; i++) {
      // As `edgesOf`: more ink than background.
      if ((data[4 * i + 3] ?? 0) < 128) continue;
      xs.push(i % width);
      ys.push(Math.floor(i / width));
    }
    const lengthOf = (places: number[]): number =>
      places.reduce((a, b) => Math.max(a, b)) - places.reduce((a, b) => Math.min(a, b)) + 1;
    return { width: lengthOf(xs), height: lengthOf(ys), font };
  }, text);

/** The whole ink of the text can be seen in this part. */
async function expectWhole(tv: Page, text: string, part: Part, color: string): Promise<void> {
  const ink = await inkOf(tv, text);
  expect(isBold(ink.font), text).toBe(true);
  const { left, top, right, bottom } = await edgesOf(tv, part, color);
  // Soft edges may add a pixel on each side; more would be another text, which could hide that something is cut off.
  for (const [seen, whole, what] of [
    [bottom - top, ink.height, 'height'],
    [right - left, ink.width, 'width'],
  ] as const) {
    expect(seen, `the ${what} of ${text}`).toBeGreaterThanOrEqual(whole - 1);
    expect(seen, `the ${what} of ${text}`).toBeLessThanOrEqual(whole + 2);
  }
}

test('nothing is cut off a letter with a mark above or below', async ({ browser }) => {
  const names = ['Żółtodziób', 'jaś', 'ŚĄĘ ŹŻ'];
  const { tv, show } = await openFakeTv(browser, lobbyWith(names, false));
  await expect(tv.getByTestId('tv-player')).toHaveText(names);
  await drawn(tv);

  // The boxes of the code and the tiles, as drawn by `LobbyScene`.
  for (const [i, letter] of [...'ŻÓŚĆ'].entries()) {
    const box: Part = { x: 318 + i * 70 + 3, y: 566 + 5, width: 56, height: 64 };
    await expectWhole(tv, letter, box, palette.night.css);
  }
  for (const [i, name] of names.entries()) {
    const tile = { x: 696 + (i % 2) * 263, y: 130 + Math.floor(i / 2) * 146 };
    const beside: Part = { x: tile.x + 84, y: tile.y + 36, width: 152, height: 60 };
    await expectWhole(tv, name, beside, palette.cream.css);
  }

  const title = 'ŻÓŚĆ Źdźbło ąęgj';
  const done = doneWith(title);
  await show(done);
  const view = doneView(done, 'pl');
  // Only the widths depend on the font.
  const line = view && doneLayout(view, () => 500).texts.find(({ part }) => part === 'title');
  if (!line) throw new Error('no title');
  const around: Part = { x: 340, y: Math.round(line.centerY) - 43, width: 600, height: 86 };
  await expectWhole(tv, title, around, palette.night.css);
  expectNoProblems(tv);
});

test('the texts of the lobby stay in their places with the longest names', async ({ browser }) => {
  const names = ['Maksymiliana', 'Aleksandrina', 'WWWWWWWWWWWW', 'Żółtodziobek', 'Maksymilia 2', 'Ola'];
  const { tv } = await openFakeTv(browser, lobbyWith(names));
  await expect(tv.getByTestId('tv-player')).toHaveText(names);
  await drawn(tv);
  for (const language of ['pl', 'en']) {
    await expect(tv.locator('html')).toHaveAttribute('lang', language);
    await drawn(tv);
    const { texts, widths } = await tv.evaluate(() => {
      const texts = (window as unknown as { drawnTexts: DrawnText[] }).drawnTexts.splice(0);
      const context = document.createElement('canvas').getContext('2d');
      if (!context) throw new Error('no 2d context');
      const widths = texts.map(({ text, font }) => {
        context.font = font;
        return context.measureText(text).width;
      });
      return { texts, widths };
    });
    // Phaser draws the whole title once before it is told how wide the column is.
    const title = await tv.getByTestId('tv-title').textContent();
    const inTitle = texts.filter(({ text, font }) => font.includes('88px') && text !== title);
    expect(new Set(inTitle.map(({ text }) => text)).size).toBe(2);

    const skills = await tv.getByTestId('tv-skill').allTextContents();
    expect(skills).toHaveLength(6);
    /** A long name may be cut, but it starts like the whole one. */
    const inTile = (text: string): boolean =>
      skills.includes(text) || names.some((name) => text.slice(0, 3) === name.slice(0, 3));
    const inTiles = texts
      .map(({ text }, i) => ({ text, width: widths[i] ?? NaN }))
      .filter((one) => inTile(one.text));
    expect(new Set(inTiles.map(({ text }) => text)).size).toBe(12);
    for (const { text, width } of inTiles) expect(width, text).toBeLessThanOrEqual(133);

    // Tagline, title, description and the QR code below it: each text ends inside its own band, so none covers another.
    for (const { what, top, end, color } of [
      { what: 'tagline', top: 56, end: 100, color: palette.gold.css },
      { what: 'title', top: 100, end: 312, color: palette.cream.css },
      { what: 'description', top: 312, end: 425, color: palette.soft.css },
    ]) {
      const edges = await edgesOf(tv, { x: 60, y: top, width: 590, height: end - top }, color);
      expect(edges.top, `${what}, ${language}`).toBeGreaterThan(top);
      expect(edges.bottom, `${what}, ${language}`).toBeLessThan(end);
      expect(edges.right, `${what}, ${language}`).toBeLessThanOrEqual(632);
    }
    await tv.keyboard.press('l');
  }
  expectNoProblems(tv);
});

test('the texts of the hud are as wide as the layout of the hud expects', async ({ browser }) => {
  const name = { pl: 'Stajnia reniferów', en: 'Reindeer Stable' };
  const view = inStable();
  const { tv, show } = await openFakeTv(browser, lobbyWith(['Ola']));
  await show({ ...view, room: { ...view.room, number: 3, name } });
  const named = (await drawnTexts(tv)).filter(({ text }) => text === name.pl);
  expect(named.length).toBeGreaterThan(0);
  const fonts = Object.fromEntries(
    [24, 26, 36].flatMap((size) => [true, false].map((bold) => [`${size} ${bold}`, canvasFont(size, bold)])),
  );
  const measured = await tv.evaluate(
    ({ table, fonts, named }) => {
      const context = document.createElement('canvas').getContext('2d');
      if (!context) throw new Error('no 2d context');
      const width = (text: string, font: string): number => {
        context.font = font;
        return context.measureText(text).width;
      };
      return [
        ...named.map(({ text, font }) => [text, width(text, font)] as const),
        ...Object.entries(table).map(
          ([text, [size, bold]]) => [text, width(text, fonts[`${size} ${bold}`] ?? '')] as const,
        ),
      ];
    },
    { table: HUD_WIDTHS, fonts, named },
  );
  for (const [text, width] of measured) {
    expect(Math.abs(width - (HUD_WIDTHS[text]?.[2] ?? NaN)), text).toBeLessThanOrEqual(1);
  }
  expectNoProblems(tv);
});

// Fonts that come late or not at all.

/** Without the names of the own fonts; canvases write 700 as "bold". */
const isOfDevice = ({ font }: DrawnText): boolean =>
  !/Fredoka|Rubik/.test(font) && font.includes('system-ui');

interface HeldPage {
  readonly page: Page;
  /** When the page began to load. */
  readonly start: number;
  /** Lets the fonts go and waits until the page has loaded. */
  readonly letGo: () => Promise<void>;
}

/** `page.goto` waits for the fonts, too, so the page comes from `prepare`, before it is open. */
async function openWithHeldFonts(
  open: (prepare: (page: Page) => Promise<void>) => Promise<Page>,
): Promise<HeldPage> {
  let release = (): void => undefined;
  const released = new Promise<void>((resolve) => (release = resolve));
  let opening: Promise<Page> | undefined;
  const page = await new Promise<Page>((resolve, reject) => {
    opening = open(async (page) => {
      await recordTexts(page);
      await page.route('**/*.woff2', async (route) => {
        await released;
        await route.continue();
      });
      resolve(page);
    });
    opening.catch(reject);
  });
  const start = Date.now();
  return {
    page,
    start,
    letGo: async () => {
      release();
      await opening;
    },
  };
}

/** Bright pixels in the place of the title of the form. Not `page.screenshot`, which waits for the fonts. */
async function brightInTitle(phone: Page): Promise<number> {
  const box = await phone.locator('#title').boundingBox();
  if (!box) throw new Error('no title');
  const session = await phone.context().newCDPSession(phone);
  const { data } = await session.send('Page.captureScreenshot', { clip: { ...box, scale: 1 } });
  await session.detach();
  return phone.evaluate(async (png) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const context = new OffscreenCanvas(image.width, image.height).getContext('2d');
    if (!context) throw new Error('no 2d context');
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    return pixels.filter((value, i) => i % 4 === 0 && value > 200).length;
  }, data);
}

test('a font that is a second late: no text in another one before', async ({ browser }) => {
  const tv = await openWithHeldFonts((prepare) => openTvPage(browser, {}, prepare));
  const phone = await openWithHeldFonts((prepare) => openPhone(browser, '/phone/', undefined, prepare));
  // The TV is already connected, and the form is there, without letters.
  await expect(tv.page.getByTestId('tv-counter')).toHaveText('0 / 6');
  await expect(phone.page.getByTestId('join-form')).toBeVisible();
  expect(await brightInTitle(phone.page)).toBe(0);
  await tv.page.waitForTimeout(Math.max(0, tv.start + 1000 - Date.now()));
  expect(await drawnTexts(tv.page)).toEqual([]);

  const released = Date.now();
  // Otherwise the limit of 3 seconds could have passed on a slow computer, and this test would say nothing.
  expect(released - tv.start).toBeLessThan(2500);
  await Promise.all([tv.letGo(), phone.letGo()]);
  await expect.poll(async () => (await drawnTexts(tv.page)).length).toBeGreaterThan(0);
  const texts = await drawnTexts(tv.page);
  expect(withoutSize(texts[0]?.font ?? '')).toBe(BOLD);
  expect(texts.filter(isOfDevice)).toEqual([]);
  await expect.poll(() => brightInTitle(phone.page)).toBeGreaterThan(100);
  for (const { page } of [tv, phone]) expectNoProblems(page);
});

test('fonts later than 3 seconds: the TV keeps the font of the device', async ({ browser }) => {
  const tv = await openWithHeldFonts((prepare) => openTvPage(browser, {}, prepare));
  const phone = await openWithHeldFonts((prepare) => openPhone(browser, '/phone/', undefined, prepare));
  await expect.poll(async () => (await drawnTexts(tv.page)).length, { timeout: 4500 }).toBeGreaterThan(0);
  const [first] = await drawnTexts(tv.page);
  expect((first?.at ?? 0) - tv.start).toBeGreaterThan(2900);
  await expect.poll(() => brightInTitle(phone.page), { timeout: 4500 }).toBeGreaterThan(100);
  await tv.page.waitForTimeout(Math.max(0, phone.start + 5000 - Date.now()));

  await Promise.all([tv.letGo(), phone.letGo()]);
  await tv.page.evaluate(() => document.fonts.ready);
  const before = (await drawnTexts(tv.page)).length;
  await tv.page.keyboard.press('l');
  await expect(tv.page.getByTestId('tv-title')).toHaveText('Locked in the Workshop');
  await expect.poll(async () => (await drawnTexts(tv.page)).length).toBeGreaterThan(before);
  await drawn(tv.page);
  const texts = await drawnTexts(tv.page);
  expect(texts.filter((one) => !isOfDevice(one))).toEqual([]);
  for (const { page } of [tv, phone]) expectNoProblems(page);
});

test('without the fonts the game can be played to the end', async ({ browser }) => {
  test.setTimeout(60_000);
  // No `expectNoProblems` here, because the browser reports the missing files.
  const block = async (page: Page): Promise<void> => {
    await recordTexts(page);
    await page.route('**/*.woff2', (route) => route.abort());
  };
  const tv = await openTvPage(browser, {}, block);
  await expect(tv.getByTestId('tv-counter')).toHaveText('0 / 6', SEAT_ENDS);
  const path = await joinPath(tv);
  const open = async (name: string, elf: 'keenEar' | 'handyman'): Promise<Page> => {
    const phone = await openPhone(browser, path, undefined, block);
    await joinAs(phone, name);
    await takeElf(phone, elf);
    await tapReady(phone);
    return phone;
  };
  const [ola, kuba] = [await open('Ola', 'keenEar'), await open('Kuba', 'handyman')];
  await ola.getByTestId('start-button').tap();
  for (const phone of [ola, kuba]) await takesTaps(phone, 'pad', {});
  await walkOlaToTheSafe(ola);
  await finish(ola);
  await expect(kuba.getByTestId('done')).toBeVisible();
  await expect(tv.getByTestId('tv-done-heading')).toHaveText('Pokój ukończony');
  await drawn(tv);

  const texts = await drawnTexts(tv);
  expect(texts.map(({ text }) => text)).toContain('Pokój ukończony');
  expect(texts.filter((one) => !isOfDevice(one))).toEqual([]);
  for (const page of [tv, ola, kuba]) {
    const loaded = await page.evaluate(
      () => [...document.fonts].filter(({ status }) => status === 'loaded').length,
    );
    expect(loaded).toBe(0);
  }
});
