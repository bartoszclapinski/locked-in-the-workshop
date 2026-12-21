import { describe, expect, it } from 'vitest';
import boilerRoom from '../../../content/rooms/boiler-room.json';
import clockTower from '../../../content/rooms/clock-tower.json';
import gingerbreadKitchen from '../../../content/rooms/gingerbread-kitchen.json';
import letterSortingRoom from '../../../content/rooms/letter-sorting-room.json';
import warehouse from '../../../content/rooms/parcel-warehouse.json';
import stable from '../../../content/rooms/reindeer-stable.json';
import runeLibrary from '../../../content/rooms/rune-library.json';
import bedroom from '../../../content/rooms/santas-bedroom.json';
import toyWorkshop from '../../../content/rooms/toy-workshop.json';
import type { TvPlateGroup } from '../../shared/game/plates';
import { project } from '../../shared/iso/iso';
import { LEVELS } from '../../shared/lobby/level';
import { BUCKET_LOOKS, type ItemLook } from '../../shared/rooms/items';
import { REINDEER_SIGNS, type ReindeerSign } from '../../shared/rooms/objects';
import { parseRoom } from '../../shared/rooms/room';
import { feedLines } from './feedLines';
import { flatShapes, standingPieces } from './objectShapes';
import { plateLines, type PlateLine } from './plateLines';
import { PLATE_LINE, plateLineBoxes } from './plateLinesLayout';
import { roomProjection, roomShapes, type Shape } from './roomShapes';
import { HEIGHT, WIDTH } from './screen';
import { PILL } from './stripLayout';

// The bigger rooms of the family: do their pictures fit the screen?

const ROOMS = [
  ['parcel-warehouse', warehouse],
  ['reindeer-stable', stable],
  ['boiler-room', boilerRoom],
  ['letter-sorting-room', letterSortingRoom],
  ['toy-workshop', toyWorkshop],
  ['gingerbread-kitchen', gingerbreadKitchen],
  ['rune-library', runeLibrary],
  ['clock-tower', clockTower],
  ['santas-bedroom', bedroom],
] as const;
const ROOMS_WITH_PLATES = ROOMS.filter(([id, data]) => parseRoom(id, data).plates.length > 0);

function bounds(shapes: readonly Shape[]) {
  const points = shapes.flatMap((shape) => shape.points);
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

describe.each(ROOMS)('the picture of %s', (id, data) => {
  const room = parseRoom(id, data);
  const projection = roomProjection(room);

  it('has the walls inside the screen, and the floor ends above the strip with the players', () => {
    const { left, right, top, bottom } = bounds(roomShapes(room));
    expect(left).toBeGreaterThan(0);
    expect(right).toBeLessThan(WIDTH);
    expect(top).toBeGreaterThan(0);
    expect(bottom).toBeLessThan(PILL.top);
    expect(PILL.top).toBeLessThan(HEIGHT);
  });

  it('has the door and all furniture between the top of the walls and the edge of the floor', () => {
    const walls = bounds(roomShapes(room));
    for (const open of [false, true]) {
      for (const object of room.objects) {
        // An open book has a rune, and is wider than a closed one.
        const sign = open ? object.signWhen?.[0]?.sign : object.sign;
        const one = [{ ...object, ...(sign && { sign }), open: open && object.openWhen !== null }];
        const pieces = standingPieces(one, projection).flatMap(({ shapes }) => shapes);
        const seen = bounds([...flatShapes(one, projection), ...pieces]);
        expect(seen.left, object.id).toBeGreaterThanOrEqual(walls.left);
        expect(seen.right, object.id).toBeLessThanOrEqual(walls.right);
        expect(seen.top, object.id).toBeGreaterThanOrEqual(walls.top);
        expect(seen.bottom, object.id).toBeLessThanOrEqual(walls.bottom);
      }
    }
  });
});

describe('a tray', () => {
  it('is only in the Gingerbread Kitchen, and its tiles lie along x without a gap', () => {
    const trays = ROOMS.flatMap(([id, data]) =>
      parseRoom(id, data)
        .objects.filter(({ look }) => look === 'tray')
        .map(({ tiles }) => ({ id, tiles })),
    );
    expect(trays.map(({ id }) => id)).toEqual(Array.from({ length: 4 }, () => 'gingerbread-kitchen'));
    for (const { tiles } of trays) {
      const [first = { x: -1, y: -1 }] = tiles;
      expect(tiles).toEqual(tiles.map((_tile, i) => ({ x: first.x + i, y: first.y })));
    }
  });
});

describe('the reindeer of the stable', () => {
  const room = parseRoom('reindeer-stable', stable);
  const projection = roomProjection(room);
  const picture = (id: string, open: boolean) => {
    const one = room.objects.filter((object) => object.id === id).map((object) => ({ ...object, open }));
    const pieces = standingPieces(one, projection).flatMap(({ shapes }) => shapes);
    return bounds([...flatShapes(one, projection), ...pieces]);
  };

  it('do not cover the door, hungry or fed', () => {
    const reindeer = room.objects.filter(({ look }) => look === 'reindeer');
    expect(reindeer).toHaveLength(4);
    for (const { id } of reindeer) {
      for (const open of [false, true]) {
        expect(picture(id, open).right, id).toBeLessThan(picture('door', false).left);
      }
    }
  });
});

describe.each(ROOMS)('every reindeer of %s', (id, data) => {
  it.each(LEVELS)('has a sign, and place in its trough for all buckets it waits for: %s', (level) => {
    const { objects, items } = parseRoom(id, data, level);
    const reindeer = objects.filter(({ look }) => look === 'reindeer');
    expect(reindeer).toHaveLength(id === 'reindeer-stable' ? 4 : 0);
    for (const { id: name, sign, tiles, place } of reindeer) {
      expect(REINDEER_SIGNS, name).toContain(sign);
      const looks = place?.items.map((one) => items.find((item) => item.id === one)?.look) ?? [];
      expect(looks.length, name).toBeGreaterThan(0);
      expect(looks.length, name).toBeLessThanOrEqual(tiles.length);
      for (const look of looks)
        expect(BUCKET_LOOKS as readonly (ItemLook | undefined)[], name).toContain(look);
    }
  });
});

describe('the sentences about feedings in the stable', () => {
  const room = parseRoom('reindeer-stable', stable);
  const projection = roomProjection(room);

  /** Rubik 400 at 24 px, measured in Chromium, rounded up, in the order of `BUCKET_LOOKS`; see the table of plan 025. */
  const WIDTHS: Record<'pl' | 'en', Record<ReindeerSign, readonly number[]>> = {
    pl: {
      star: [232, 238, 294, 264, 241, 235, 253],
      moon: [208, 214, 271, 240, 217, 211, 230],
      bell: [226, 232, 288, 258, 235, 229, 248],
      nose: [198, 204, 260, 230, 206, 201, 219],
    },
    en: {
      star: [183, 216, 222, 218, 206, 202, 278],
      moon: [198, 230, 236, 233, 220, 216, 292],
      bell: [178, 210, 216, 213, 200, 196, 272],
      nose: [182, 215, 221, 217, 205, 201, 277],
    },
  };
  const front = project(projection, room.cols, room.rows);
  const right = project(projection, room.cols, 0);
  /** The edge of the floor from its front corner to the right one, with its visible side. */
  const floorEndsAt = (y: number): number =>
    front.x + ((front.y + 18 - y) * (right.x - front.x)) / (front.y - right.y);

  /** All sentences of one language, the widest first. */
  const sentences = (language: 'pl' | 'en') =>
    REINDEER_SIGNS.flatMap((sign) =>
      BUCKET_LOOKS.map((look, i) => {
        const [line] = feedLines([{ sign, look, until: 1 }], language);
        if (!line) throw new Error('no sentence');
        return { line, width: WIDTHS[language][sign][i] ?? NaN };
      }),
    ).sort((a, b) => b.width - a.width);
  const boxesOf = (language: 'pl' | 'en', more: readonly PlateLine[] = []) => {
    const all = sentences(language);
    const measure = (text: string, size: number, bold: boolean): number => {
      const sentence = all.find(({ line }) => line.label === text);
      if (sentence) expect([size, bold]).toEqual([24, false]);
      return sentence?.width ?? 52;
    };
    return plateLineBoxes([...all.slice(0, 3).map(({ line }) => line), ...more], measure);
  };

  it.each(['pl', 'en'] as const)(
    'cover neither the floor, nor the stalls, nor the strip, also the 3 widest: %s',
    (language) => {
      const reindeer = room.objects.filter(({ look }) => look === 'reindeer');
      const furniture = reindeer.map((object) => ({ ...object, open: true }));
      const stalls = bounds(standingPieces(furniture, projection).flatMap(({ shapes }) => shapes));
      const boxes = boxesOf(language);
      expect(boxes).toHaveLength(3);
      for (const { x, top, width } of boxes) {
        expect(x).toBeGreaterThanOrEqual(floorEndsAt(top) + 8);
        expect(x).toBeGreaterThan(stalls.right);
        expect(x + width).toBeLessThan(WIDTH);
        expect(top + PLATE_LINE.height).toBeLessThanOrEqual(PILL.top - 8);
      }
    },
  );

  it('would not touch the lines about plates in a room that has both', () => {
    const boxes = boxesOf('pl', [{ label: 'x', value: '1 / 2', isNumber: true }]);
    expect(boxes).toHaveLength(4);
    boxes.slice(1).forEach(({ top }, i) => {
      expect(top).toBeGreaterThanOrEqual((boxes[i]?.top ?? NaN) + PLATE_LINE.height + 4);
    });
  });
});

it('only these rooms have plates', () => {
  expect(ROOMS_WITH_PLATES.map(([id]) => id)).toEqual([
    'parcel-warehouse',
    'letter-sorting-room',
    'santas-bedroom',
  ]);
});

describe.each(ROOMS_WITH_PLATES)('the lines about the plates of %s', (id, data) => {
  const room = parseRoom(id, data);
  const projection = roomProjection(room);

  /** In the fonts of the game at 24 px, measured in Chromium, rounded up, as in `plateLinesLayout.test.ts`. */
  const WIDTHS: Record<string, number> = {
    ...{ Płyty: 58, Plates: 70, Trzymajcie: 120, 'Hold on': 86 },
    ...{ 'Wejdźcie razem': 172, 'Step on together': 190 },
  };
  /** Not more than the widest number, `2 / 2`. */
  const measure = (text: string): number => WIDTHS[text] ?? (/^\d( \/ \d| s)$/.test(text) ? 52 : NaN);

  const front = project(projection, room.cols, room.rows);
  const right = project(projection, room.cols, 0);
  /** The edge of the floor from its front corner to the right one, with its visible side. */
  const floorEndsAt = (y: number): number =>
    front.x + ((front.y + 18 - y) * (right.x - front.x)) / (front.y - right.y);

  it.each(LEVELS.flatMap((level) => (['pl', 'en'] as const).map((language) => [level, language] as const)))(
    'are away from the floor and the strip: %s, %s',
    (level, language) => {
      const groups = parseRoom(room.id, data, level).plates.map(({ tiles, way }): TvPlateGroup => {
        const sameTime = 'sameTime' in way;
        return {
          plates: tiles.map((tile) => ({ tile, state: 'occupied' })),
          progress: {
            ...{ occupied: 3, needed: 3, sameTime },
            secondsLeft: sameTime ? null : way.holdSeconds,
          },
        };
      });
      const boxes = plateLineBoxes(plateLines(groups, language), measure);
      expect(boxes).toHaveLength(2);
      for (const { x, top, width } of boxes) {
        expect(x).toBeGreaterThan(floorEndsAt(top) + 20);
        expect(x + width).toBeLessThan(WIDTH);
        expect(top + PLATE_LINE.height).toBeLessThan(PILL.top);
      }
    },
  );
});
