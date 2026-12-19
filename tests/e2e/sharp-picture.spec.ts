import { expect, test, type Page, type ViewportSize, type WebSocketRoute } from '@playwright/test';
import { elfColors, palette } from '../../src/client/common/palette';
import { PILL_TEXT_X } from '../../src/client/tv/stripLayout';
import {
  CANVAS,
  CODE,
  KEEN_EAR_PLACE,
  STRIP,
  WITHIN_A_SECOND,
  blurredPixels,
  changedPixels,
  drawingSize,
  drawn,
  edgesOf,
  expectNoProblems,
  openKeypad,
  openTv,
  openTvPage,
  picture,
  socketActivity,
  startedPlayers,
  takesTaps,
  tapKeys,
  walk,
  walkOlaToTheSafe,
  type Edges,
  type Part,
  type Player,
} from './pages';

// The server is shared: a phone left open would stay in the game of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

const HD: ViewportSize = { width: 1280, height: 720 };
const FULL_HD: ViewportSize = { width: 1920, height: 1080 };
const UHD: ViewportSize = { width: 3840, height: 2160 };

const PAIR: Player[] = [
  { name: 'Ola', elf: 'keenEar' },
  { name: 'Kuba', elf: 'handyman' },
];

/** The box of the first letter of the room code, as drawn by `LobbyScene`, and the inside of it. */
const CODE_BOX: Part = { x: 314, y: 562, width: 70, height: 82 };
const CODE_LETTER: Part = { x: 324, y: 572, width: 50, height: 62 };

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
const FULL_HD_NAME = 0.73;
const FULL_HD_STATUS = 0.58;

/**
 * The part is drawn with more pixels than the layout has, so less than `most` of the blurred pixels are left.
 * `enlarged` is the same screen with `?picture=720`.
 */
async function expectSharper(tv: Page, enlarged: Page, part: Part, most: number): Promise<void> {
  for (const page of [tv, enlarged]) await drawn(page);
  expect(await blurredPixels(tv, part)).toBeLessThan(most * (await blurredPixels(enlarged, part)));
}

test('in 4K the letters have more pixels, and are not only enlarged', async ({ browser }) => {
  const tv = await openTv(browser, { viewport: UHD });
  const enlarged = await openTv(browser, { viewport: UHD, query: '?picture=720' });
  await expectSharper(tv, enlarged, CODE_LETTER, 0.5);
  const phones = await startedPlayers(browser, tv, PAIR);
  for (const page of [tv, enlarged]) await expect(page.getByTestId('tv-room')).toBeAttached();
  await drawn(tv);
  await expectSharper(tv, enlarged, await nameInStrip(tv), 0.5);
  for (const page of [tv, enlarged, ...phones]) expectNoProblems(page);
});

/** A part with one thing of this color on a background, whose edges are compared. */
type Thing = [what: string, part: Part, color: string];

const LOBBY: Thing[] = [
  ['QR code', { x: 58, y: 412, width: 250, height: 250 }, palette.cream.css],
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

test('every size of the window has the same layout', async ({ browser }) => {
  const small = await openTv(browser, { viewport: HD });
  const bigger = [await openTv(browser, { viewport: FULL_HD }), await openTv(browser, { viewport: UHD })];
  const expectSamePlaces = async (things: Thing[]): Promise<void> => {
    for (const tv of [small, ...bigger]) await drawn(tv);
    for (const [what, part, color] of things) {
      const expected = await edgesOf(small, part, color);
      for (const tv of bigger) {
        const edges = await edgesOf(tv, part, color);
        for (const side of ['left', 'top', 'right', 'bottom'] satisfies (keyof Edges)[]) {
          const message = `${side} of ${what} at ${tv.viewportSize()?.width}`;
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
    await expect.poll(async () => changedPixels(tv, await picture(tv, CANVAS), CANVAS)).toBe(0);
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
    await expectSharper(tv, enlarged, await nameInStrip(tv), FULL_HD_NAME);
    const pills = await edgesOf(tv, STRIP, palette.tile.css);
    expect(Math.abs(pills.left - before.pills.left)).toBeLessThanOrEqual(1);
    expect(Math.abs(pills.right - before.pills.right)).toBeLessThanOrEqual(1);
    expect(await tiles()).toEqual(before.tiles);
    await enlarged.close();
  });

  await test.step('and back', async () => {
    await resize(tv, HD);
    await drawn(tv);
    expect(await changedPixels(tv, before.picture, CANVAS)).toBe(0);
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
