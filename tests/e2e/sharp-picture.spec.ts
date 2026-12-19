import { expect, test, type Page, type ViewportSize } from '@playwright/test';
import { elfColors, palette } from '../../src/client/common/palette';
import { PILL_TEXT_X } from '../../src/client/tv/stripLayout';
import {
  KEEN_EAR_PLACE,
  STRIP,
  blurredPixels,
  drawn,
  edgesOf,
  expectNoProblems,
  openTv,
  startedPlayers,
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

test('in 4K the letters have more pixels, and are not only enlarged', async ({ browser }) => {
  const tv = await openTv(browser, { viewport: UHD });
  const enlarged = await openTv(browser, { viewport: UHD, query: '?picture=720' });
  const expectSharper = async (part: Part): Promise<void> => {
    await drawn(enlarged);
    const blurred = await blurredPixels(enlarged, part);
    expect(blurred).toBeGreaterThan(0);
    expect(await blurredPixels(tv, part)).toBeLessThan(blurred / 2);
  };
  await drawn(tv);
  await expectSharper(CODE_LETTER);
  const phones = await startedPlayers(browser, tv, PAIR);
  for (const page of [tv, enlarged]) await expect(page.getByTestId('tv-room')).toBeAttached();
  await drawn(tv);
  await expectSharper(await nameInStrip(tv));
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
