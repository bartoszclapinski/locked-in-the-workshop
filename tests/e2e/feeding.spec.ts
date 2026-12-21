import { expect, test, type Page, type WebSocketRoute } from '@playwright/test';
import { palette } from '../../src/client/common/palette';
import { feedLines } from '../../src/client/tv/feedLines';
import { canvasFont } from '../../src/client/tv/fonts';
import type { Feeding } from '../../src/client/tv/feedings';
import { PLATE_LINE, plateLineBoxes } from '../../src/client/tv/plateLinesLayout';
import { roomProjection } from '../../src/client/tv/roomShapes';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { familyRooms } from '../../src/server/testServer';
import { DOUBLE_TAP_MS } from '../../src/shared/game/doubleTap';
import { Play, RecordedPlay } from '../../src/shared/game/testPlay';
import { TEST_ROOM_INFO } from '../../src/shared/game/testTvInfo';
import { viewForTv, type TvItem } from '../../src/shared/game/tvView';
import type { Tile } from '../../src/shared/grid/tile';
import { project } from '../../src/shared/iso/iso';
import type { ElfId } from '../../src/shared/lobby/elves';
import { PROTOCOL_VERSION, type ServerToTvMessage } from '../../src/shared/protocol';
import { TEST_SEED } from '../../src/shared/rooms/testCodes';
import { playOnOwnServer } from './ownServer';
import {
  STRIP,
  changedPixels,
  countAllPixels,
  drawn,
  edgesOf,
  expectNoProblems,
  openTv,
  openTvPage,
  picture,
  startedPair,
  type Part,
} from './pages';
import { replay } from './replay';

// Feeding in the Reindeer Stable on Normal: everybody can see on the TV who ate what.

playOnOwnServer(3109, familyRooms('reindeer-stable'));

test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

const room = loadRoom('reindeer-stable', ROOMS_DIR);
const projection = roomProjection(room);

/** The main colors of the feed, as in `bucketShapes.ts`. */
const HAY = '#eccb62';
const APPLE = '#d23a35';

/** The middle of the heap in the left and in the right half of the trough of the bell; narrow, so that the other heap is outside. */
const HALVES: readonly Part[] = [4.675, 5.325].map((x) => {
  const middle = project(projection, x, 0.84, 13);
  return { x: Math.round(middle.x) - 10, y: Math.round(middle.y) - 14, width: 20, height: 20 };
});

/** Pixels of hay on the left and on the right, then of apples on the left and on the right. */
const inTrough = (tv: Page): Promise<number[]> =>
  countAllPixels(
    tv,
    [HAY, APPLE].flatMap((color) => HALVES.map((part) => ({ part, color }))),
  );
const ENOUGH = 40;

const sentences = (tv: Page) => tv.getByTestId('tv-feed-line');

test('the TV tells who was fed with what, and the trough keeps it', async ({ browser }) => {
  test.setTimeout(120_000);
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  await expect(tv.getByTestId('tv-room')).toHaveAttribute('data-room', 'reindeer-stable');
  const phones = new Map<ElfId, Page>([
    ['strongman', ola],
    ['tiny', kuba],
  ]);
  const play = new RecordedPlay(room, [...phones.keys()], TEST_SEED);
  const bell = room.objects.find(({ id }) => id === 'bell')?.useFrom ?? [];

  /** By the rules first, then on the phones. Starts with a walk, which ends the half second of the press before. */
  const onPhones = async (elf: ElfId, ...stops: (Tile | readonly Tile[])[]): Promise<void> => {
    const from = play.steps.length;
    stops.forEach((stop, i) => {
      play.walk(elf, stop);
      // Away from the stall, so that the elf does not cover the trough.
      if (i === stops.length - 1) return;
      play.wait(DOUBLE_TAP_MS);
      play.act(elf, { t: 'action' });
    });
    await replay({ room, lobby: play.lobby, steps: play.steps.slice(from) }, tv, phones);
  };
  const tileOf = (id: string): Tile => {
    const item = room.items.find((one) => one.id === id);
    if (!item) throw new Error(`no ${id}`);
    return item.tile;
  };

  await test.step('a refused feed is not told, and the trough stays empty', async () => {
    await onPhones('strongman', tileOf('sugar'), bell, { x: 3, y: 4 }, { x: 3, y: 6 });
    await expect(sentences(tv)).toHaveCount(0);
    await drawn(tv);
    expect(await inTrough(tv)).toEqual([0, 0, 0, 0]);
  });

  await test.step('the first of two buckets is told, and fills the trough', async () => {
    await onPhones('tiny', tileOf('hay'), bell, { x: 6, y: 4 });
    await expect(sentences(tv)).toHaveText(['Dzwonek zjadł siano']);
    await tv.keyboard.press('l');
    await expect(sentences(tv)).toHaveText(['The Bell ate hay']);
    await tv.keyboard.press('l');
    await expect(tv.locator('[data-id="bell"]')).toHaveAttribute('data-open', 'false');
    await drawn(tv);
    const [left = 0, right = 0, ...apples] = await inTrough(tv);
    expect(left).toBeGreaterThan(ENOUGH);
    expect(right).toBeGreaterThan(ENOUGH);
    expect(apples).toEqual([0, 0]);
  });

  const expectBoth = async (): Promise<void> => {
    await drawn(tv);
    const [hay = 0, noHay, noApples, apples = 0] = await inTrough(tv);
    expect(hay).toBeGreaterThan(ENOUGH);
    expect(apples).toBeGreaterThan(ENOUGH);
    expect([noHay, noApples]).toEqual([0, 0]);
  };

  await test.step('the second one is told, too, and lies next to the first', async () => {
    await onPhones('strongman', tileOf('apples'), bell, { x: 4, y: 4 });
    await expect(sentences(tv).last()).toHaveText('Dzwonek zjadł jabłka');
    const since = performance.now();
    await expectBoth();
    await expect(sentences(tv)).toHaveCount(0, { timeout: 12_000 });
    // 8 seconds from the feeding, after which the elf has walked away.
    expect(performance.now() - since).toBeGreaterThan(5000);
    expect(performance.now() - since).toBeLessThan(9000);
  });

  await test.step('a reloaded TV has the same trough and no sentence', async () => {
    await tv.reload();
    await expect(tv.getByTestId('tv-room')).toHaveAttribute('data-room', 'reindeer-stable');
    await expectBoth();
    await expect(sentences(tv)).toHaveCount(0);
  });
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

/** The 3 widest sentences of each language, in the order of the stalls; `until` does not matter. */
const WIDEST: Record<'pl' | 'en', readonly (Feeding & { readonly object: string })[]> = {
  pl: [
    { object: 'star', sign: 'star', look: 'carrotBucket', until: 0 },
    { object: 'moon', sign: 'moon', look: 'carrotBucket', until: 0 },
    { object: 'bell', sign: 'bell', look: 'carrotBucket', until: 0 },
  ],
  en: [
    { object: 'star', sign: 'star', look: 'gingerbreadBucket', until: 0 },
    { object: 'moon', sign: 'moon', look: 'gingerbreadBucket', until: 0 },
    { object: 'rudolf', sign: 'nose', look: 'gingerbreadBucket', until: 0 },
  ],
};

/** The edge of the floor at this height, from its front corner to the right one, with its visible side. */
function floorEndsAt(y: number): number {
  const front = project(projection, room.cols, room.rows);
  const right = project(projection, room.cols, 0);
  return front.x + ((front.y + 18 - y) * (right.x - front.x)) / (front.y - right.y);
}

for (const language of ['pl', 'en'] as const) {
  test(`three sentences cover neither the floor nor the strip: ${language}`, async ({ browser }) => {
    const { game, lobby } = new Play(room, 6);
    const view = viewForTv(game, lobby, room, TEST_ROOM_INFO);
    let socket: WebSocketRoute | undefined;
    const show = (items: TvItem[]): void => {
      const msg: ServerToTvMessage = { v: PROTOCOL_VERSION, t: 'tvView', ...view, items };
      socket?.send(JSON.stringify(msg));
    };
    const tv = await openTvPage(browser, {}, async (page) => {
      await page.routeWebSocket(/\/ws/, (route) => {
        socket = route;
        show([]);
      });
    });
    await expect(tv.getByTestId('tv-room')).toHaveAttribute('data-room', 'reindeer-stable');
    if (language === 'en') await tv.keyboard.press('l');
    await expect(tv.locator('html')).toHaveAttribute('lang', language);
    await expect(sentences(tv)).toHaveCount(0);
    await drawn(tv);
    const strip = await picture(tv, STRIP);

    const lines = feedLines(WIDEST[language], language);
    const widths = await tv.evaluate(
      ({ texts, font }) => {
        const context = document.createElement('canvas').getContext('2d');
        if (!context) throw new Error('no 2d context');
        context.font = font;
        return texts.map((text) => [text, context.measureText(text).width] as const);
      },
      { font: canvasFont(PLATE_LINE.textSize, false), texts: lines.map(({ label }) => label) },
    );
    const boxes = plateLineBoxes(lines, (text) => new Map(widths).get(text) ?? NaN);
    expect(boxes).toHaveLength(3);

    show(
      WIDEST[language].map(({ object, look }) => ({
        ...{ look, color: null, hasLabel: false, at: { object, nth: 0 } },
      })),
    );
    await expect(sentences(tv)).toHaveText(lines.map(({ label }) => label));
    await drawn(tv);
    expect(await changedPixels(tv, strip, STRIP)).toBe(0);
    for (const { x, top, width } of boxes) {
      expect(x).toBeGreaterThan(floorEndsAt(top));
      const around: Part = { x: x - 8, y: top - 1, width: width + 16, height: PLATE_LINE.height + 2 };
      const edges = await edgesOf(tv, around, palette.gold.css);
      expect(Math.abs(edges.left - x)).toBeLessThanOrEqual(1);
      expect(Math.abs(edges.right - (x + width))).toBeLessThanOrEqual(1);
    }
    expectNoProblems(tv);
  });
}
