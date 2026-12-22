import { expect, test, type Page, type ViewportSize, type WebSocketRoute } from '@playwright/test';
import { elfColors, palette } from '../../src/client/common/palette';
import { qrMatrix } from '../../src/client/tv/qrMatrix';
import { PILL_TEXT_X } from '../../src/client/tv/stripLayout';
import { packingRoomOnly } from '../../src/server/testServer';
import {
  blurredPixels,
  CANVAS,
  changedOutside,
  CODE,
  colorsAt,
  drawingSize,
  drawn,
  edgesOf,
  expectNoProblems,
  finish,
  KEEN_EAR_PLACE,
  openKeypad,
  openTv,
  openTvPage,
  picture,
  socketActivity,
  startedPlayers,
  STRIP,
  takesTaps,
  tapKeys,
  tapReady,
  TIMER_PILL,
  type Edges,
  type Part,
  type Player,
  walk,
  walkOlaToTheSafe,
  WITHIN_A_SECOND,
} from './pages';
import { playOnOwnServer } from './ownServer';

// These tests end the game, so their adventure is only the Packing Room.
playOnOwnServer(3106, packingRoomOnly());

// A phone left open would stay in the game of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

const HD: ViewportSize = { width: 1280, height: 720 };
const FULL_HD: ViewportSize = { width: 1920, height: 1080 };
const UHD: ViewportSize = { width: 3840, height: 2160 };
/** The address of a 4K drawing; without it the drawing is at most Full HD. */
const IN_4K = '?picture=2160';

const PAIR: Player[] = [
  { name: 'Ola', elf: 'keenEar' },
  { name: 'Kuba', elf: 'handyman' },
];

/** The box of the first letter of the room code, as drawn by `LobbyScene`, and the inside of it. */
const CODE_BOX: Part = { x: 314, y: 562, width: 70, height: 82 };
const CODE_LETTER: Part = { x: 324, y: 572, width: 50, height: 62 };
/** All four: the code is random, and one letter alone does not tell a sharp picture from an enlarged one at Full HD. */
const CODE_LETTERS = [0, 1, 2, 3].map((i): Part => ({ ...CODE_LETTER, x: CODE_LETTER.x + i * 70 }));

/** The line with the names, above the skills. */
const NAMES: Part = { ...STRIP, y: 636, height: 28 };

/** Only „Ola” in the first pill of the strip: without the circle, the skill and the next pill. */
async function nameInStrip(tv: Page): Promise<Part> {
  const pills = await edgesOf(tv, STRIP, palette.tile.css);
  return { ...NAMES, x: pills.left + PILL_TEXT_X - 2, width: 60 };
}

/**
 * The limits of `expectSharper` in Full HD, where the difference is smaller than in 4K. Measured: 0.64 and 0.50 when the
 * texts are drawn again for the new size, 0.82 and 0.67 when the old ones are only stretched.
 */
const FULL_HD_TEXT = 0.73;
const FULL_HD_STATUS = 0.58;
/**
 * The same for a drawing in Full HD that the browser enlarges to a 4K window. Measured for all codes of
 * `content/room-codes.json`: 0.66–0.82 for the four letters when the texts are made for Full HD, 0.95–1.18 when they are
 * only stretched. For „Ola” in the strip: 0.72 and 0.97. After a change of the codes, measure both ranges again.
 */
const ENLARGED_FULL_HD_TEXT = 0.88;

/**
 * The parts are drawn with more pixels than the layout has, so less than `most` of the blurred pixels are left in all of
 * them together. `enlarged` is the same screen with `?picture=720`.
 */
async function expectSharper(tv: Page, enlarged: Page, part: Part | Part[], most: number): Promise<void> {
  const blurred = async (page: Page): Promise<number> => {
    await drawn(page);
    let sum = 0;
    for (const one of [part].flat()) sum += await blurredPixels(page, one);
    return sum;
  };
  expect(await blurred(tv)).toBeLessThan(most * (await blurred(enlarged)));
}

test('in a 4K window the letters have more pixels, and are not only enlarged', async ({ browser }) => {
  const tv = await openTv(browser, { viewport: UHD, query: IN_4K });
  const light = await openTv(browser, { viewport: UHD });
  const enlarged = await openTv(browser, { viewport: UHD, query: '?picture=720' });
  expect(await drawingSize(tv)).toEqual(UHD);
  expect(await drawingSize(light)).toEqual(FULL_HD);
  await expectSharper(tv, enlarged, CODE_LETTER, 0.5);
  await expectSharper(light, enlarged, CODE_LETTERS, ENLARGED_FULL_HD_TEXT);
  const phones = await startedPlayers(browser, tv, PAIR);
  for (const page of [tv, light, enlarged]) await expect(page.getByTestId('tv-room')).toBeAttached();
  await drawn(tv);
  const name = await nameInStrip(tv);
  await expectSharper(tv, enlarged, name, 0.5);
  await expectSharper(light, enlarged, name, ENLARGED_FULL_HD_TEXT);
  for (const page of [tv, light, enlarged, ...phones]) expectNoProblems(page);
});

/** A part with one thing of this color on a background, whose edges are compared. */
type Thing = [what: string, part: Part, color: string];

const LOBBY: Thing[] = [
  ['QR code', { x: 58, y: 412, width: 250, height: 240 }, palette.cream.css],
  ['box of the code', CODE_BOX, palette.cream.css],
  ['tagline', { x: 60, y: 60, width: 600, height: 42 }, palette.gold.css],
  ['title', { x: 60, y: 106, width: 600, height: 206 }, palette.cream.css],
  ['description', { x: 60, y: 314, width: 600, height: 100 }, palette.soft.css],
];
const LOBBY_WITH_PLAYER: Thing[] = [
  ['tile', { x: 692, y: 126, width: 257, height: 140 }, palette.tile.css],
  ['shortened name', { x: 788, y: 168, width: 150, height: 28 }, palette.cream.css],
];
const ROOM_THINGS: Thing[] = [
  ['pills', STRIP, palette.tile.css],
  ['names in the strip', NAMES, palette.cream.css],
  ['skills in the strip', { ...STRIP, y: 664, height: 32 }, palette.soft.css],
  ['elf', KEEN_EAR_PLACE, elfColors.keenEar.css],
];

/** The windows bigger than the layout, and the size of the drawing in them. */
const BIGGER = [
  { viewport: FULL_HD, query: '', drawing: FULL_HD },
  { viewport: UHD, query: IN_4K, drawing: UHD },
  { viewport: UHD, query: '', drawing: FULL_HD },
];

test('every size of the window has the same layout', async ({ browser }) => {
  test.setTimeout(60_000);
  const small = await openTv(browser, { viewport: HD });
  const bigger: Page[] = [];
  for (const { viewport, query, drawing } of BIGGER) {
    const tv = await openTv(browser, { viewport, query });
    expect(await drawingSize(tv)).toEqual(drawing);
    bigger.push(tv);
  }
  const expectSamePlaces = async (things: Thing[]): Promise<void> => {
    for (const tv of [small, ...bigger]) await drawn(tv);
    for (const [what, part, color] of things) {
      const expected = await edgesOf(small, part, color);
      for (const tv of bigger) {
        const edges = await edgesOf(tv, part, color);
        for (const side of ['left', 'top', 'right', 'bottom'] satisfies (keyof Edges)[]) {
          const message = `${side} of ${what} at ${tv.viewportSize()?.width} in ${tv.url()}`;
          expect.soft(Math.abs(edges[side] - expected[side]), message).toBeLessThanOrEqual(1);
        }
      }
    }
  };
  await expectSamePlaces(LOBBY);
  const phones = await startedPlayers(
    browser,
    small,
    [
      { name: 'WAWAWAWAWAWA', elf: 'keenEar' },
      { name: 'Kuba', elf: 'handyman' },
    ],
    () => expectSamePlaces(LOBBY_WITH_PLAYER),
  );
  for (const tv of bigger) await expect(tv.getByTestId('tv-room')).toBeAttached();
  await expectSamePlaces(ROOM_THINGS);
  for (const page of [small, ...bigger, ...phones]) expectNoProblems(page);
});

/** Changes the window and waits until the drawing has its size. */
async function resize(tv: Page, viewport: ViewportSize): Promise<void> {
  await tv.setViewportSize(viewport);
  await expect.poll(() => drawingSize(tv), WITHIN_A_SECOND).toEqual(viewport);
}

test('a window that changes in the middle of a game changes only the number of pixels', async ({
  browser,
}) => {
  test.setTimeout(60_000);
  const tv = await openTv(browser);
  const [ola, kuba, zosia] = await startedPlayers(browser, tv, [...PAIR, { name: 'Zosia', elf: 'tiny' }]);
  if (!ola || !kuba || !zosia) throw new Error('a phone is missing');
  const phones = [ola, kuba];

  await test.step('elves that have moved, an open safe and a napping player', async () => {
    await walkOlaToTheSafe(ola);
    await openKeypad(ola);
    await tapKeys(ola, ...CODE, 'ok');
    await takesTaps(ola, 'pad');
    await ola.getByTestId('close-button').tap();
    await walk(kuba, 'ne');
    await zosia.close();
    await expect(tv.getByTestId('tv-skill').nth(2)).toHaveText('Drzemie…');
    await expect(tv.locator('[data-id="safe"]')).toHaveAttribute('data-open', 'true');
    // Two equal pictures in a row: nobody slides any more.
    await expect.poll(async () => changedOutside(tv, await picture(tv, CANVAS), TIMER_PILL)).toBe(0);
  });

  const players = tv.getByTestId('tv-player');
  const tiles = (): Promise<(string | undefined)[]> =>
    players.evaluateAll((all: HTMLElement[]) => all.map(({ dataset }) => dataset.tile));
  const messages = (): number[] =>
    phones.flatMap((phone) => [socketActivity(phone).sent.length, socketActivity(phone).received]);
  const before = {
    picture: await picture(tv, CANVAS),
    pills: await edgesOf(tv, STRIP, palette.tile.css),
    tiles: await tiles(),
    messages: messages(),
  };
  expect(before.tiles).toEqual(['6,0', '6,3', '']);

  await test.step('bigger, and sharp', async () => {
    await resize(tv, FULL_HD);
    const enlarged = await openTvPage(browser, { viewport: FULL_HD, query: '?picture=720' });
    await expect(enlarged.getByTestId('tv-room')).toBeAttached();
    await expectSharper(tv, enlarged, await nameInStrip(tv), FULL_HD_TEXT);
    const pills = await edgesOf(tv, STRIP, palette.tile.css);
    expect(Math.abs(pills.left - before.pills.left)).toBeLessThanOrEqual(1);
    expect(Math.abs(pills.right - before.pills.right)).toBeLessThanOrEqual(1);
    expect(await tiles()).toEqual(before.tiles);
    await enlarged.close();
  });

  await test.step('and back', async () => {
    await resize(tv, HD);
    await drawn(tv);
    expect(await changedOutside(tv, before.picture, TIMER_PILL)).toBe(0);
    expect(await tiles()).toEqual(before.tiles);
  });
  expect(socketActivity(tv).opened).toBe(1);
  expect(messages()).toEqual(before.messages);
  for (const phone of phones) await expect(phone.getByTestId('pad')).toBeVisible();
  for (const page of [tv, ...phones]) expectNoProblems(page);
});

test('the status without a connection stays in its place and is sharp', async ({ browser }) => {
  /** A TV that shows the lobby and then loses the server for good. */
  const openLost = async (viewport: ViewportSize, query = ''): Promise<Page> => {
    const sockets: WebSocketRoute[] = [];
    const tv = await openTvPage(browser, { viewport, query }, async (page) => {
      await page.routeWebSocket(/\/ws/, async (route) => {
        sockets.push(route);
        if (sockets.length === 1) route.connectToServer();
        // Never answered: the page goes on trying to connect.
        else await new Promise(() => {});
      });
    });
    await expect(tv.getByTestId('tv-room-code')).not.toBeEmpty();
    await sockets[0]?.close();
    await expect(tv.getByTestId('tv-status')).toHaveText('Brak połączenia z serwerem – ponowne łączenie…');
    await drawn(tv);
    return tv;
  };
  /** The gold pill at the top, without the language label next to it. */
  const top: Part = { x: 300, y: 4, width: 680, height: 60 };
  const tv = await openLost(HD);
  const enlarged = await openLost(FULL_HD, '?picture=720');
  const before = await edgesOf(tv, top, palette.gold.css);
  await resize(tv, FULL_HD);
  await drawn(tv);
  const after = await edgesOf(tv, top, palette.gold.css);
  for (const side of ['left', 'top', 'right', 'bottom'] as const) {
    expect(Math.abs(after[side] - before[side]), side).toBeLessThanOrEqual(1);
  }
  const inside = { x: before.left + 28, y: 14, width: before.right - before.left - 56, height: 40 };
  await expectSharper(tv, enlarged, inside, FULL_HD_STATUS);
  for (const page of [tv, enlarged]) expectNoProblems(page);
});

/** Right of everything else at the top of the screen. */
const LANGUAGE_LABEL: Part = { x: 1000, y: 30, width: 230, height: 40 };
/** The white square with the QR code, as drawn by `LobbyScene`. */
const QR: Part = { x: 72, y: 426, width: 222, height: 222 };
const QUIET_MODULES = 4;

for (const { viewport, query, drawing } of BIGGER) {
  test(`/tv/${query} at ${viewport.width}×${viewport.height}: a click on the label changes the language, and the QR code is right`, async ({
    browser,
  }) => {
    const tv = await openTv(browser, { viewport, query });
    expect(await drawingSize(tv)).toEqual(drawing);
    // The request to turn on the sound comes a moment after the page, and the first key takes it away. The lobby is drawn
    // again both times, and a click in that frame would be lost.
    await expect(tv.getByTestId('tv-sound-line')).not.toBeEmpty();
    await tv.keyboard.press('Shift');
    await expect(tv.getByTestId('tv-sound-line')).toBeEmpty();
    await drawn(tv);

    await test.step('the label', async () => {
      const scale = viewport.width / CANVAS.width;
      const { left, top, right, bottom } = await edgesOf(tv, LANGUAGE_LABEL, palette.muted.css);
      const click = (x: number, y: number): Promise<void> => tv.mouse.click(x * scale, y * scale);
      const [x, y] = [(left + right) / 2, (top + bottom) / 2];
      const html = tv.locator('html');
      await click(x, y);
      await expect(html).toHaveAttribute('lang', 'en');
      // The new label takes clicks from the next frame on, which is sooner than anybody can click twice.
      await drawn(tv);
      await click(x, y);
      await expect(html).toHaveAttribute('lang', 'pl');
      for (const [nextX, nextY] of [
        [left - 20, y],
        [right + 20, y],
        [x, bottom + 25],
      ] as const) {
        await click(nextX, nextY);
      }
      await drawn(tv);
      await expect(html).toHaveAttribute('lang', 'pl');
    });

    await test.step('every module of the QR code and the quiet zone around it', async () => {
      const qr = qrMatrix((await tv.getByTestId('tv-join-url').textContent()) ?? '');
      const side = Math.floor(QR.width / (qr.size + 2 * QUIET_MODULES));
      const margin = Math.floor((QR.width - qr.size * side) / 2);
      const places: { x: number; y: number; color: string }[] = [];
      for (let row = -QUIET_MODULES; row < qr.size + QUIET_MODULES; row++) {
        for (let col = -QUIET_MODULES; col < qr.size + QUIET_MODULES; col++) {
          const [rowInside, colInside] = [row, col].map((i) => i >= 0 && i < qr.size);
          // The round corners of the white square.
          if (!rowInside && !colInside) continue;
          const dark = rowInside && colInside && qr.isDark(row, col);
          const { css } = dark ? palette.night : palette.cream;
          // The middle and two opposite corners, so a code that is shifted or too small is found.
          for (const at of [0.2, 0.5, 0.8]) {
            places.push({
              x: QR.x + margin + (col + at) * side,
              y: QR.y + margin + (row + at) * side,
              color: css,
            });
          }
        }
      }
      const colors = await colorsAt(tv, QR, places);
      const isDark = (color: string): boolean => parseInt(color.slice(1, 3), 16) < 128;
      const wrong = places.filter(({ color }, i) => isDark(colors[i] ?? '') !== isDark(color));
      expect(wrong).toEqual([]);
    });
    expectNoProblems(tv);
  });
}

/** „Elfy w warsztacie”: the same in every game, unlike the room code. */
const HEADING: Part = { x: 690, y: 70, width: 300, height: 40 };

test('the lobby and the room are sharp again in the second game', async ({ browser }) => {
  test.setTimeout(60_000);
  const tv = await openTv(browser, { viewport: FULL_HD });
  const enlarged = await openTv(browser, { viewport: FULL_HD, query: '?picture=720' });
  const phones = await startedPlayers(browser, tv, PAIR);
  const [ola] = phones;
  if (!ola) throw new Error('a phone is missing');
  await walkOlaToTheSafe(ola);
  await finish(ola);
  await expect(tv.getByTestId('tv-done-title')).toBeAttached();
  await expect(ola.getByTestId('done')).not.toHaveAttribute('inert');
  await ola.getByTestId('play-again-button').tap();

  for (const page of [tv, enlarged]) await expect(page.getByTestId('tv-counter')).toHaveText('2 / 6');
  await expectSharper(tv, enlarged, HEADING, FULL_HD_TEXT);
  for (const phone of phones) {
    await expect(phone.getByTestId('choose')).not.toHaveAttribute('inert');
    await tapReady(phone);
  }
  await expect(ola.getByTestId('start-button')).toBeEnabled();
  await expect(ola.getByTestId('waiting')).not.toHaveAttribute('inert');
  await ola.getByTestId('start-button').tap();
  for (const page of [tv, enlarged]) await expect(page.getByTestId('tv-room')).toBeAttached();
  await expectSharper(tv, enlarged, await nameInStrip(tv), FULL_HD_TEXT);
  for (const page of [tv, enlarged, ...phones]) expectNoProblems(page);
});
