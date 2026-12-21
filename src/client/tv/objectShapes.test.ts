import { describe, expect, it } from 'vitest';
import boilerRoom from '../../../content/rooms/boiler-room.json';
import clockTower from '../../../content/rooms/clock-tower.json';
import gingerbreadKitchen from '../../../content/rooms/gingerbread-kitchen.json';
import letterSortingRoom from '../../../content/rooms/letter-sorting-room.json';
import packingRoom from '../../../content/rooms/packing-room-v1.json';
import warehouse from '../../../content/rooms/parcel-warehouse.json';
import stable from '../../../content/rooms/reindeer-stable.json';
import runeLibrary from '../../../content/rooms/rune-library.json';
import bedroom from '../../../content/rooms/santas-bedroom.json';
import toyWorkshop from '../../../content/rooms/toy-workshop.json';
import { isFree } from '../../shared/game/floor';
import { allTiles } from '../../shared/game/testFloor';
import type { TvItem, TvObject } from '../../shared/game/tvView';
import { DIRECTIONS, neighbour } from '../../shared/grid/direction';
import type { Tile } from '../../shared/grid/tile';
import { inDrawingOrder, project, tileCentre } from '../../shared/iso/iso';
import { BUCKET_LOOKS, type BucketLook } from '../../shared/rooms/items';
import {
  BOOK_SIGNS,
  CLOCK_SIGNS,
  COOKIE_SIGNS,
  DRAWERS_SIGNS,
  OBJECT_LOOKS,
  OPENING_LOOKS,
  REINDEER_SIGNS,
  TOY_SIGNS,
  VALVE_SIGNS,
  type ObjectSign,
} from '../../shared/rooms/objects';
import { roomNow } from '../../shared/rooms/placedRoom';
import { parseRoom, type Room } from '../../shared/rooms/room';
import { bucket } from './bucketShapes';
import { drawersPlate, wallOf } from './drawersShapes';
import { flatShapes, pieceTile, standingPieces, type ObjectPiece } from './objectShapes';
import { roomProjection, type Shape } from './roomShapes';

const AT_START = { movedTiles: {}, flags: [], seed: 0 };

/** Everything about one room that the tests below need. */
function sceneOf(room: Room) {
  const projection = roomProjection(room);
  /** As the TV gets it at Start. */
  const furniture = room.objects.map((object) => ({ ...object, open: false }));
  /** Also the books and the clocks, which have a sign when they are open or show a time. */
  const opened = furniture.map(({ signWhen: [first] = [], ...object }) => ({
    ...{ ...object, open: object.openWhen !== null },
    ...(first && { sign: first.sign }),
  }));
  return { room, projection, furniture, opened, tiles: allTiles(roomNow(room, AT_START)) };
}
const packing = sceneOf(parseRoom('packing-room-v1', packingRoom));
const SCENES = [
  packing,
  sceneOf(parseRoom('parcel-warehouse', warehouse)),
  sceneOf(parseRoom('reindeer-stable', stable)),
  sceneOf(parseRoom('boiler-room', boilerRoom)),
  sceneOf(parseRoom('letter-sorting-room', letterSortingRoom)),
  sceneOf(parseRoom('toy-workshop', toyWorkshop)),
  sceneOf(parseRoom('gingerbread-kitchen', gingerbreadKitchen)),
  sceneOf(parseRoom('rune-library', runeLibrary)),
  sceneOf(parseRoom('clock-tower', clockTower)),
  sceneOf(parseRoom('santas-bedroom', bedroom)),
].map((scene) => [scene.room.id, scene] as const);
const { room, projection, furniture, tiles: roomTiles } = packing;

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function bounds(shapes: readonly Shape[]): Box {
  const points = shapes.flatMap((shape) => shape.points);
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

const piecesOf = (look: string): ObjectPiece[] =>
  standingPieces(
    furniture.filter((object) => object.look === look),
    projection,
  );

describe('the shapes of the furniture', () => {
  it.each(OBJECT_LOOKS)('%s is either flat or standing', (look) => {
    const object: TvObject = { id: 'thing', look, tiles: [{ x: 2, y: 3 }], open: false };
    const flat = flatShapes([object], projection);
    const standing = standingPieces([object], projection);
    expect(flat.length > 0).toBe(['runeBoard', 'shaft', 'door', 'cookie', 'tray'].includes(look));
    expect(standing.length > 0).toBe(flat.length === 0);
    for (const { shapes } of standing) expect(shapes.length).toBeGreaterThan(0);
  });

  it.each(SCENES)('are cut into one piece for every tile of a blocking object: %s', (_id, scene) => {
    const { room, projection, furniture } = scene;
    const tiles = room.objects.filter(({ blocks }) => blocks).flatMap((object) => object.tiles);
    expect(standingPieces(furniture, projection).map(({ tile }) => tile)).toEqual(tiles);
  });

  it.each(SCENES)('stay in the columns of their tile: %s', (_id, { projection, furniture, opened }) => {
    for (const { tile, shapes } of [furniture, opened].flatMap((all) => standingPieces(all, projection))) {
      const { left, right } = bounds(shapes);
      const name = JSON.stringify(tile);
      expect(left, name).toBeGreaterThanOrEqual(project(projection, tile.x, tile.y + 1).x);
      expect(right, name).toBeLessThanOrEqual(project(projection, tile.x + 1, tile.y).x);
    }
  });

  it.each(SCENES)('stay on the screen: %s', (_id, { projection, furniture, opened }) => {
    for (const objects of [furniture, opened]) {
      const all = standingPieces(objects, projection).flatMap(({ shapes }) => shapes);
      const { left, right, top, bottom } = bounds([...all, ...flatShapes(objects, projection)]);
      expect(left).toBeGreaterThan(0);
      expect(right).toBeLessThan(1280);
      expect(top).toBeGreaterThan(0);
      expect(bottom).toBeLessThan(720);
    }
  });

  it.each(OBJECT_LOOKS)('%s looks different when it is open only if it can be opened', (look) => {
    const shapes = (open: boolean) => {
      const object: TvObject = { id: 'thing', look, tiles: [{ x: 2, y: 3 }], open };
      return [flatShapes([object], projection), standingPieces([object], projection)];
    };
    const isSame = JSON.stringify(shapes(true)) === JSON.stringify(shapes(false));
    expect(isSame).toBe(!(OPENING_LOOKS as readonly string[]).includes(look));
  });

  it.each(['conveyor', 'table'])('of the %s have the same corners on both sides of a cut', (look) => {
    const pieces = piecesOf(look);
    expect(pieces.length).toBeGreaterThan(1);
    const corners = (piece?: ObjectPiece): Set<string> =>
      new Set(piece?.shapes.flatMap(({ points }) => points.map(({ x, y }) => `${x},${y}`)));
    for (let i = 1; i < pieces.length; i++) {
      const before = corners(pieces[i - 1]);
      const shared = [...corners(pieces[i])].filter((corner) => before.has(corner));
      // At least the cut of the top and of the front face.
      expect(shared.length).toBeGreaterThanOrEqual(3);
    }
  });
});

/** Where an elf standing here is on the screen. */
function elfBox(tile: Tile, projection = packing.projection): Box {
  const { x, y } = tileCentre(projection, tile);
  return { left: x - 20, right: x + 20, top: y - 70, bottom: y };
}

const moved = ({ left, right, top, bottom }: Box, x: number, y: number): Box => ({
  ...{ left: left + x, right: right + x },
  ...{ top: top + y, bottom: bottom + y },
});

const overlap = (a: Box, b: Box): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** The whole tile of `a` is farther from the viewer than the one of `b`, along one of the axes. */
const isBehind = (a: Tile, b: Tile): boolean => a.x + 1 <= b.x || a.y + 1 <= b.y;

/** Whether the point is inside the polygon, by the number of its edges to the right of the point. */
const isInside = (x: number, y: number, { points }: Shape): boolean =>
  points.filter((a, i) => {
    const b = points[(i + 1) % points.length] ?? a;
    return a.y > y !== b.y > y && x < a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y);
  }).length %
    2 ===
  1;

describe.each(SCENES)('an elf among the furniture of %s', (_id, { room, projection, furniture, tiles }) => {
  const pieces = standingPieces(furniture, projection);

  /** All free tiles and ten places on the way between every two neighbours. */
  function places(): Tile[] {
    const now = roomNow(room, AT_START);
    const free = tiles.filter((tile) => isFree({}, now, tile));
    const ways = free.flatMap((from) =>
      DIRECTIONS.map((dir) => neighbour(from, dir))
        .filter((to) => isFree({}, now, to))
        .flatMap((to) =>
          Array.from({ length: 10 }, (_, i) => ({
            x: from.x + ((to.x - from.x) * i) / 10,
            y: from.y + ((to.y - from.y) * i) / 10,
          })),
        ),
    );
    return [...free, ...ways];
  }

  it('covers what is behind it and is covered by what is in front of it, also in the middle of a step', () => {
    const order = { inFront: 0, behind: 0 };
    for (const tile of places()) {
      const elf = { tile };
      const drawn = inDrawingOrder<{ tile: Tile }>([...pieces, elf]);
      for (const piece of pieces) {
        if (!overlap(elfBox(tile, projection), bounds(piece.shapes))) continue;
        const isInFront = isBehind(piece.tile, tile);
        // Side by side, diagonally: neither covers the other.
        if (isInFront && isBehind(tile, piece.tile)) continue;
        const name = `elf ${JSON.stringify(tile)}, piece ${JSON.stringify(piece.tile)}`;
        expect(drawn.indexOf(elf) > drawn.indexOf(piece), name).toBe(isInFront);
        order[isInFront ? 'inFront' : 'behind']++;
      }
    }
    expect(order.inFront).toBeGreaterThan(50);
    expect(order.behind).toBeGreaterThan(50);
  });
});

describe('the shelf', () => {
  const big = roomProjection({ id: 'big', cols: 14, rows: 10, tileWidth: 72 });
  const tiles = [3, 4, 5].map((x) => ({ x, y: 0 }));
  const pieces = standingPieces([{ id: 'shelf', look: 'shelf', tiles, open: false }], big);
  const shelf = bounds(pieces.flatMap(({ shapes }) => shapes));
  /** The wood of the shelf; everything else on it is a toy. */
  const WOOD = [0x82583b, 0x6a4225, 0x9e7255, 0x66442c, 0x502f17, 0x815d44];
  const toysOf = ({ shapes }: ObjectPiece): Shape[] => shapes.filter(({ fill }) => !WOOD.includes(fill));

  it('has one piece above each of its tiles', () => {
    expect(pieces.map(({ tile }) => tile)).toEqual(tiles);
    for (const { tile, shapes } of pieces) {
      const { left, right, bottom } = bounds(shapes);
      expect(left).toBeGreaterThanOrEqual(project(big, tile.x, tile.y + 1).x);
      expect(right).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y).x);
      expect(bottom).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y + 1).y);
    }
  });

  it('is lower than the door and does not cover it', () => {
    expect(shelf.top).toBeGreaterThan(project(big, 3, 0, 120).y);
    const door: TvObject = { id: 'door', look: 'door', tiles: [{ x: 10, y: 0 }], open: false };
    expect(shelf.right).toBeLessThan(bounds(flatShapes([door], big)).left);
  });

  it('has toys in every piece, and the next piece, which is drawn later, does not cut them', () => {
    pieces.forEach((piece, i) => {
      const toys = toysOf(piece);
      expect(new Set(toys.map(({ fill }) => fill)).size).toBeGreaterThan(4);
      const next = pieces[i + 1]?.shapes ?? [];
      const corners = toys.flatMap(({ points }) => points);
      const covered = corners.filter(({ x, y }) => next.some((shape) => isInside(x, y, shape)));
      expect(covered, `piece ${i}`).toEqual([]);
    });
  });

  it('is covered by an elf in front of it', () => {
    for (const { x } of tiles) {
      const tile = { x, y: 1 };
      const elf = { tile };
      const drawn = inDrawingOrder<{ tile: Tile }>([elf, ...pieces]);
      const { x: middle, y: feet } = tileCentre(big, tile);
      const place = { left: middle - 20, right: middle + 20, top: feet - 70, bottom: feet };
      const behind = pieces.filter(({ shapes }) => overlap(place, bounds(shapes)));
      expect(behind.length).toBeGreaterThan(0);
      for (const piece of behind) expect(drawn.indexOf(elf)).toBeGreaterThan(drawn.indexOf(piece));
    }
  });
});

describe('the bed with Santa', () => {
  const big = roomProjection({ id: 'big', cols: 12, rows: 10, tileWidth: 72 });
  const tiles = [4, 5, 6].map((x) => ({ x, y: 4 }));
  const bed = (open: boolean): ObjectPiece[] =>
    standingPieces([{ id: 'bed', look: 'bed', tiles, open }], big);
  const states = [
    ['asleep', bed(false)],
    ['awake', bed(true)],
  ] as const;

  it.each(states)('has one piece above each of its tiles and in its columns: %s', (_state, pieces) => {
    expect(pieces.map(({ tile }) => tile)).toEqual(tiles);
    for (const { tile, shapes } of pieces) {
      const { left, right, bottom } = bounds(shapes);
      expect(left).toBeGreaterThanOrEqual(project(big, tile.x, tile.y + 1).x);
      expect(right).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y).x);
      expect(bottom).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y + 1).y);
    }
  });

  it('is never higher than 70 px, and he sits higher than he lies', () => {
    for (const [, pieces] of states) {
      for (const { tile, shapes } of pieces) {
        // The middle of the tile, because nothing high stands at its back corner.
        expect(bounds(shapes).top).toBeGreaterThanOrEqual(tileCentre(big, tile).y - 70);
      }
    }
    /** Only what is different in the two states is Santa. */
    const santa = (open: boolean): Shape[] => {
      const others = JSON.stringify(bed(!open)[0]?.shapes);
      return (bed(open)[0]?.shapes ?? []).filter((shape) => !others.includes(JSON.stringify(shape)));
    };
    expect(bounds(santa(true)).top).toBeLessThan(bounds(santa(false)).top - 10);
  });

  it('changes only where Santa is', () => {
    const [asleep, awake] = [bed(false), bed(true)];
    expect(awake[0]).not.toEqual(asleep[0]);
    expect(awake.slice(1)).toEqual(asleep.slice(1));
  });

  it.each(states)('is covered by an elf in front of it, and covers one behind it: %s', (_state, pieces) => {
    for (const { x } of tiles) {
      for (const [y, isInFront] of [
        [5, true],
        [3, false],
      ] as const) {
        const elf = { tile: { x, y } };
        const drawn = inDrawingOrder<{ tile: Tile }>([elf, ...pieces]);
        const touching = pieces.filter(({ shapes }) => overlap(elfBox(elf.tile, big), bounds(shapes)));
        expect(touching.length).toBeGreaterThan(0);
        for (const piece of touching) {
          if (isBehind(piece.tile, elf.tile) && isBehind(elf.tile, piece.tile)) continue;
          expect(drawn.indexOf(elf) > drawn.indexOf(piece)).toBe(isInFront);
        }
      }
    }
  });

  it.each(states)('leaves the face of an elf behind it to be seen: %s', (_state, pieces) => {
    const shapes = pieces.flatMap((piece) => piece.shapes);
    for (const { x } of tiles) {
      const { x: middle, y: feet } = tileCentre(big, { x, y: 3 });
      // See `drawElf`: the eyes are 40 px above the feet.
      for (const dx of [-4.5, 0, 4.5]) {
        expect(shapes.some((shape) => isInside(middle + dx, feet - 40, shape))).toBe(false);
      }
    }
  });
});

describe('the alarm clock', () => {
  const big = roomProjection({ id: 'big', cols: 12, rows: 10, tileWidth: 72 });
  const tile = { x: 11, y: 0 };
  const clock = (open: boolean): ObjectPiece[] =>
    standingPieces([{ id: 'clock', look: 'clock', tiles: [tile], open }], big);

  it('is as tall as an elf and stays in the columns of its tile', () => {
    const { left, right, top, bottom } = bounds(clock(false).flatMap(({ shapes }) => shapes));
    expect(left).toBeGreaterThanOrEqual(project(big, tile.x, tile.y + 1).x);
    expect(right).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y).x);
    expect(bottom).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y + 1).y);
    const height = tileCentre(big, tile).y - top;
    expect(height).toBeGreaterThan(60);
    expect(height).toBeLessThanOrEqual(75);
  });

  it('never changes', () => {
    expect(clock(true)).toEqual(clock(false));
  });
});

describe('a reindeer in its stall', () => {
  const big = roomProjection({ id: 'big', cols: 14, rows: 10, tileWidth: 72 });
  const stall = (
    nth: number,
    open: boolean,
    sign?: ObjectSign,
    eaten: readonly BucketLook[] = [],
  ): ObjectPiece[] => {
    const id = `stall${nth}`;
    const tiles = [2 * nth, 2 * nth + 1].map((x) => ({ x, y: 0 }));
    const object = { id, look: 'reindeer', tiles, open } as const;
    const items = eaten.map((look, i): TvItem => ({
      ...{ look, color: null, hasLabel: false, at: { object: id, nth: i } },
    }));
    return standingPieces([sign === undefined ? object : { ...object, sign }], big, items);
  };
  const shapesOf = (pieces: readonly ObjectPiece[]): Shape[] => pieces.flatMap(({ shapes }) => shapes);
  /** Only what is there because of the sign, above the reindeer. */
  function signShapes(nth: number, sign: ObjectSign, open = false): Shape[] {
    const without = shapesOf(stall(nth, open)).map((shape) => JSON.stringify(shape));
    const lowest = project(big, 2 * nth + 1, 0, 70).y;
    return shapesOf(stall(nth, open, sign)).filter(
      (shape) => !without.includes(JSON.stringify(shape)) && bounds([shape]).bottom < lowest,
    );
  }
  const withoutColors = (shapes: readonly Shape[]): string =>
    JSON.stringify(shapes.map(({ points }) => points));

  const FEEDS: BucketLook[][] = [[], ...BUCKET_LOOKS.map((look) => [look]), ['hayBucket', 'appleBucket']];

  it('has one piece above each of its tiles and in its columns, with every sign, hungry and fed', () => {
    for (const sign of [undefined, ...REINDEER_SIGNS]) {
      for (const open of [false, true]) {
        for (const eaten of FEEDS) {
          const pieces = stall(1, open, sign, eaten);
          expect(pieces.map(({ tile }) => tile.x)).toEqual([2, 3]);
          for (const { tile, shapes } of pieces) {
            const { left, right, bottom } = bounds(shapes);
            expect(left).toBeGreaterThanOrEqual(project(big, tile.x, tile.y + 1).x);
            expect(right).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y).x);
            expect(bottom).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y + 1).y);
          }
        }
      }
    }
  });

  /** What lies in each of the two pieces of the trough, from the left. */
  const heapsOf = (eaten: readonly BucketLook[], open = false): Shape[][] => {
    const empty = stall(0, open, 'bell');
    return stall(0, open, 'bell', eaten).map(({ shapes }, i) => {
      const others = empty[i]?.shapes.map((shape) => JSON.stringify(shape)) ?? [];
      return shapes.filter((shape) => !others.includes(JSON.stringify(shape)));
    });
  };
  const fillsOf = (shapes: readonly Shape[]): Set<number> => new Set(shapes.map(({ fill }) => fill));

  it('has what it has eaten in its trough, in the colors of the bucket', () => {
    for (const look of BUCKET_LOOKS) {
      const colors = fillsOf(bucket(look, { x: 0, y: 0 }, 27));
      const heaps = heapsOf([look]);
      expect(heaps).toHaveLength(2);
      for (const heap of heaps) {
        expect(heap.length, look).toBeGreaterThan(0);
        for (const fill of fillsOf(heap)) expect(colors, look).toContain(fill);
      }
    }
  });

  it('has two kinds side by side, the first one on the left', () => {
    const [hay, apples] = [heapsOf(['hayBucket']), heapsOf(['appleBucket'])];
    const both = heapsOf(['hayBucket', 'appleBucket']);
    expect(both).toEqual([hay[0], apples[1]]);
    expect(heapsOf(['appleBucket', 'hayBucket'])).toEqual([apples[0], hay[1]]);
    const [left, right] = both.map(bounds);
    expect((left?.left ?? NaN) + (left?.right ?? NaN)).toBeLessThan(
      (right?.left ?? NaN) + (right?.right ?? NaN),
    );
  });

  it('has another shape in the trough for every kind, also without colors', () => {
    expect(new Set(BUCKET_LOOKS.map((look) => withoutColors(heapsOf([look]).flat()))).size).toBe(7);
  });

  it('still looks hungry after the first of two buckets', () => {
    const empty = stall(0, false, 'bell');
    stall(0, false, 'bell', ['hayBucket']).forEach(({ shapes }, i) => {
      const heap = (heapsOf(['hayBucket'])[i] ?? []).map((shape) => JSON.stringify(shape));
      expect(shapes.filter((shape) => !heap.includes(JSON.stringify(shape)))).toEqual(empty[i]?.shapes);
    });
  });

  it('has the same feed when it is full, and an empty trough when nothing is eaten', () => {
    expect(heapsOf(['hayBucket', 'appleBucket'], true)).toEqual(heapsOf(['hayBucket', 'appleBucket']));
    const trough = project(big, 0.675, 0.84, 11);
    for (const open of [false, true]) {
      const [first] = stall(0, open, 'bell');
      const seen = first?.shapes.filter((shape) => isInside(trough.x, trough.y, shape)).at(-1);
      // The dark inside of the trough.
      expect(seen?.fill).toBe(0x2c190a);
    }
  });

  it('is the same picture for the same view', () => {
    const eaten = ['acornBucket', 'sugarBucket'] as const;
    expect(stall(2, true, 'moon', eaten)).toEqual(stall(2, true, 'moon', eaten));
  });

  it('has nothing in the trough for a bucket that is somewhere else', () => {
    const [object] = [{ id: 'bell', look: 'reindeer', tiles: [{ x: 0, y: 0 }], open: false }] as const;
    const hay = { look: 'hayBucket', color: null, hasLabel: false } as const;
    const items: TvItem[] = [
      { ...hay, at: { elf: 'tiny' } },
      { ...hay, at: { tile: { x: 0, y: 1 } } },
      { ...hay, at: { object: 'star', nth: 0 } },
    ];
    expect(standingPieces([object], big, items)).toEqual(standingPieces([object], big));
  });

  it('looks different when it is fed, also without colors', () => {
    for (const sign of REINDEER_SIGNS) {
      expect(withoutColors(shapesOf(stall(0, true, sign)))).not.toBe(
        withoutColors(shapesOf(stall(0, false, sign))),
      );
    }
  });

  it('has a sign of its own shape, the same for a hungry and a fed one', () => {
    const signs = REINDEER_SIGNS.map((sign) => withoutColors(signShapes(0, sign)));
    expect(new Set(signs).size).toBe(4);
    for (const sign of REINDEER_SIGNS) {
      expect(signShapes(0, sign).length).toBeGreaterThan(1);
      expect(signShapes(0, sign, true)).toEqual(signShapes(0, sign));
    }
  });

  it('has a nose that shines only with the sign of the nose and only when it is fed', () => {
    const isLight = ({ alpha }: Shape): boolean => alpha !== undefined;
    for (const sign of [undefined, ...REINDEER_SIGNS]) {
      for (const open of [false, true]) {
        const shines = shapesOf(stall(0, open, sign)).some(isLight);
        expect(shines, `${sign}, ${open}`).toBe(sign === 'nose' && open);
      }
    }
  });

  it('next to others never covers a sign, because the later pieces are lower', () => {
    const all = REINDEER_SIGNS.map((sign, nth) => stall(nth, true, sign));
    REINDEER_SIGNS.forEach((sign, nth) => {
      const shapes = signShapes(nth, sign);
      const later = shapesOf(all.slice(nth + 1).flat());
      const corners = shapes.flatMap(({ points }) => points);
      expect(corners.filter(({ x, y }) => later.some((shape) => isInside(x, y, shape)))).toEqual([]);
      const others = later.flatMap(({ points }) => points);
      expect(others.filter(({ x, y }) => shapes.some((shape) => isInside(x, y, shape)))).toEqual([]);
    });
  });

  it('has a head that the next stall does not cover', () => {
    const [first, second] = [stall(0, false, 'nose'), stall(1, false, 'star')];
    const hungry = shapesOf(first).map((shape) => JSON.stringify(shape));
    /** The eyes, the mouth and the nose. */
    const face = shapesOf(stall(0, true, 'nose')).filter(
      (shape) => !hungry.includes(JSON.stringify(shape)) && shape.alpha === undefined,
    );
    const high = face.filter((shape) => bounds([shape]).bottom < project(big, 1.2, 0.5, 20).y);
    expect(high.length).toBeGreaterThan(2);
    const corners = high.flatMap(({ points }) => points);
    const covered = corners.filter(({ x, y }) => shapesOf(second).some((shape) => isInside(x, y, shape)));
    expect(covered).toEqual([]);
  });

  it('leaves the signs free when an elf stands in front of it', () => {
    for (const sign of REINDEER_SIGNS) {
      for (const x of [0, 1, 2]) {
        expect(overlap(elfBox({ x, y: 1 }, big), bounds(signShapes(0, sign)))).toBe(false);
      }
    }
  });
});

describe('a valve', () => {
  const big = roomProjection({ id: 'big', cols: 14, rows: 10, tileWidth: 72 });
  const tile = { x: 7, y: 4 };
  const valve = (open: boolean, sign?: ObjectSign): Shape[] => {
    const object = { id: 'valve', look: 'valve', tiles: [tile], open } as const;
    return standingPieces([sign === undefined ? object : { ...object, sign }], big).flatMap(
      ({ shapes }) => shapes,
    );
  };
  const points = (shapes: readonly Shape[]): string => JSON.stringify(shapes.map((shape) => shape.points));
  /** The plate with the sign, without the post under it. */
  const signShapes = (open: boolean, sign: ObjectSign): Shape[] => {
    const without = valve(open).map((shape) => JSON.stringify(shape));
    return valve(open, sign).filter(
      (shape) =>
        !without.includes(JSON.stringify(shape)) && bounds([shape]).bottom < tileCentre(big, tile).y - 30,
    );
  };

  it('stays in the columns of its tile and is at most 100 px high', () => {
    for (const sign of [undefined, ...VALVE_SIGNS]) {
      for (const open of [false, true]) {
        const { left, right, top, bottom } = bounds(valve(open, sign));
        expect(left).toBeGreaterThanOrEqual(project(big, tile.x, tile.y + 1).x);
        expect(right).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y).x);
        expect(bottom).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y + 1).y);
        expect(top).toBeGreaterThanOrEqual(tileCentre(big, tile).y - 100);
      }
    }
  });

  it('looks different when it is open, also without colors', () => {
    expect(points(valve(true))).not.toBe(points(valve(false)));
    const fills = (open: boolean) => new Set(valve(open).map(({ fill }) => fill));
    expect(fills(true)).toContain(0xebbd57);
    expect(fills(false)).not.toContain(0xebbd57);
  });

  it('has five signs of different shapes, the same on an open and a closed one', () => {
    expect(new Set(VALVE_SIGNS.map((sign) => points(signShapes(false, sign)))).size).toBe(5);
    for (const sign of VALVE_SIGNS) {
      expect(signShapes(false, sign).length).toBeGreaterThan(2);
      expect(signShapes(true, sign)).toEqual(signShapes(false, sign));
    }
  });

  it('has a sign that no elf in front of it covers', () => {
    for (const sign of VALVE_SIGNS) {
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
        [1, 1],
      ] as const) {
        const elf = elfBox({ x: tile.x + dx, y: tile.y + dy }, big);
        expect(overlap(elf, bounds(signShapes(false, sign))), `${sign} ${dx},${dy}`).toBe(false);
      }
    }
  });
});

describe('a cabinet of drawers', () => {
  const big = roomProjection({ id: 'big', cols: 14, rows: 10, tileWidth: 72 });
  /** One at the wall with the door, one at the wall with the runes, with the tile in front of each. */
  const PLACES = [
    { tile: { x: 3, y: 0 }, front: { x: 3, y: 1 } },
    { tile: { x: 0, y: 5 }, front: { x: 1, y: 5 } },
  ];
  const cabinet = (tile: Tile, open: boolean, sign?: ObjectSign): Shape[] => {
    const object = { id: 'cabinet', look: 'drawers', tiles: [tile], open } as const;
    return standingPieces([sign === undefined ? object : { ...object, sign }], big).flatMap(
      ({ shapes }) => shapes,
    );
  };
  const only = (shapes: readonly Shape[], others: readonly Shape[]): Shape[] => {
    const seen = others.map((shape) => JSON.stringify(shape));
    return shapes.filter((shape) => !seen.includes(JSON.stringify(shape)));
  };
  /** The plate with its sign: the rim, the inside and the sign. */
  const plateOf = (tile: Tile, open: boolean, sign: ObjectSign): Shape[] =>
    only(cabinet(tile, open, sign), cabinet(tile, open));
  const centreOf = ({ points }: Shape): { x: number; y: number } => ({
    x: points.reduce((sum, { x }) => sum + x, 0) / points.length,
    y: points.reduce((sum, { y }) => sum + y, 0) / points.length,
  });
  /** The points of a sign, from the centre of its plate and in radii of the plate. */
  const signPoints = (plate: readonly Shape[]): string => {
    const [rim, , ...sign] = plate;
    const centre = rim === undefined ? { x: NaN, y: NaN } : centreOf(rim);
    const radius = (bounds(rim === undefined ? [] : [rim]).right - centre.x) / 100;
    return JSON.stringify(
      sign.map(({ points }) =>
        points.map(({ x, y }) => [round((x - centre.x) / radius), round((y - centre.y) / radius)]),
      ),
    );
  };
  const round = (value: number): number => Math.round(value * 100) / 100;
  const points = (shapes: readonly Shape[]): string => JSON.stringify(shapes.map((shape) => shape.points));

  it('stands at the wall of its first tile', () => {
    expect(PLACES.map(({ tile }) => wallOf(tile))).toEqual(['right', 'left']);
    expect(wallOf({ x: 0, y: 0 })).toBe('right');
  });

  it('stays in the columns of its tile and is at most 112 px high, closed and open, at both walls', () => {
    for (const { tile } of PLACES) {
      for (const sign of [undefined, ...DRAWERS_SIGNS]) {
        for (const open of [false, true]) {
          const { left, right, top, bottom } = bounds(cabinet(tile, open, sign));
          expect(left).toBeGreaterThanOrEqual(project(big, tile.x, tile.y + 1).x);
          expect(right).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y).x);
          expect(bottom).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y + 1).y);
          expect(top).toBeGreaterThanOrEqual(tileCentre(big, tile).y - 112);
        }
      }
    }
  });

  it('looks different when it is open, also without colors', () => {
    for (const { tile } of PLACES) {
      expect(points(cabinet(tile, true, 'star'))).not.toBe(points(cabinet(tile, false, 'star')));
    }
  });

  it('pulls its drawer out toward the room, not toward the wall', () => {
    for (const { tile, front } of PLACES) {
      const [open, closed] = [cabinet(tile, true, 'star'), cabinet(tile, false, 'star')];
      const middle = (shapes: readonly Shape[]): Box => bounds(shapes);
      const distance = (box: Box): number => {
        const { x, y } = tileCentre(big, front);
        return Math.hypot((box.left + box.right) / 2 - x, box.bottom - y);
      };
      expect(distance(middle(only(open, closed)))).toBeLessThan(distance(middle(only(closed, open))));
    }
  });

  it('has eight signs of eight different shapes when all colors are left out, the same open and closed', () => {
    for (const { tile } of PLACES) {
      const signs = DRAWERS_SIGNS.map((sign) => signPoints(plateOf(tile, false, sign)));
      expect(new Set(signs).size).toBe(8);
      for (const sign of DRAWERS_SIGNS) {
        expect(plateOf(tile, false, sign).length).toBeGreaterThan(2);
        expect(plateOf(tile, true, sign)).toEqual(plateOf(tile, false, sign));
      }
    }
  });

  it('has a snowflake of straight arms only, so that it differs from the sun also without colors', () => {
    const [, , ...snowflake] = plateOf({ x: 3, y: 0 }, false, 'snowflake');
    const [, , ...sun] = plateOf({ x: 3, y: 0 }, false, 'sun');
    expect(snowflake.length).toBe(18);
    expect(snowflake.every(({ points }) => points.length === 4)).toBe(true);
    expect(sun.some(({ points }) => points.length > 4)).toBe(true);
  });

  it('has a dark sign on a cream plate', () => {
    for (const sign of DRAWERS_SIGNS) {
      const [rim, inside, ...rest] = plateOf({ x: 3, y: 0 }, false, sign);
      expect(inside?.fill).toBe(0xf6f1e7);
      expect(rim?.fill).not.toBe(0xf6f1e7);
      expect(new Set(rest.map(({ fill }) => fill))).toEqual(new Set([0x1b2130]));
    }
  });

  it('has the plate where the wall decorations expect it', () => {
    for (const { tile } of PLACES) {
      const [rim] = plateOf(tile, false, 'moon');
      const { centre, radius } = drawersPlate(big, tile);
      const box = bounds(rim === undefined ? [] : [rim]);
      expect(round((box.left + box.right) / 2)).toBe(round(centre.x));
      expect(round((box.top + box.bottom) / 2)).toBe(round(centre.y));
      expect(round((box.right - box.left) / 2)).toBe(radius);
    }
  });

  it('never touches the plate of the cabinet next to it', () => {
    const pairs: [Tile, Tile][] = [
      [
        { x: 3, y: 0 },
        { x: 4, y: 0 },
      ],
      [
        { x: 0, y: 5 },
        { x: 0, y: 6 },
      ],
    ];
    for (const [a, b] of pairs) {
      const [first, second] = [drawersPlate(big, a), drawersPlate(big, b)];
      const apart = Math.hypot(first.centre.x - second.centre.x, first.centre.y - second.centre.y);
      expect(apart).toBeGreaterThan(first.radius + second.radius);
    }
  });

  it('leaves the plate free when an elf stands on the tile in front of it', () => {
    for (const { tile, front } of PLACES) {
      for (const sign of DRAWERS_SIGNS) {
        expect(overlap(elfBox(front, big), bounds(plateOf(tile, false, sign))), sign).toBe(false);
      }
    }
  });

  it('has the signs of the valves and the bell of the reindeer', () => {
    const valveTile = { x: 7, y: 4 };
    const valvePlate = (sign: ObjectSign): Shape[] => {
      const object = { id: 'valve', look: 'valve', tiles: [valveTile], open: false } as const;
      const all = standingPieces([{ ...object, sign }], big).flatMap(({ shapes }) => shapes);
      const without = standingPieces([object], big).flatMap(({ shapes }) => shapes);
      // Without the post under the plate.
      return only(all, without).filter((shape) => bounds([shape]).bottom < tileCentre(big, valveTile).y - 30);
    };
    const stallPlate = (sign: ObjectSign): Shape[] => {
      const object = {
        id: 'stall',
        look: 'reindeer',
        tiles: [0, 1].map((x) => ({ x, y: 0 })),
        open: false,
      } as const;
      const all = standingPieces([{ ...object, sign }], big).flatMap(({ shapes }) => shapes);
      const without = standingPieces([object], big).flatMap(({ shapes }) => shapes);
      // Without the two chains above the plate.
      return only(all, without).slice(2);
    };
    for (const sign of VALVE_SIGNS) {
      expect(signPoints(plateOf({ x: 3, y: 0 }, false, sign)), sign).toBe(signPoints(valvePlate(sign)));
    }
    expect(signPoints(plateOf({ x: 0, y: 5 }, false, 'bell'))).toBe(signPoints(stallPlate('bell')));
  });
});

describe('a toy', () => {
  const big = roomProjection({ id: 'big', cols: 14, rows: 10, tileWidth: 72 });
  const tile = { x: 5, y: 5 };
  const { x: middle, y: floor } = tileCentre(big, tile);
  const toy = (open: boolean, sign?: ObjectSign): Shape[] => {
    const object = { id: 'toy', look: 'toy', tiles: [tile], open } as const;
    return standingPieces([sign === undefined ? object : { ...object, sign }], big).flatMap(
      ({ shapes }) => shapes,
    );
  };
  const points = (shapes: readonly Shape[]): string => JSON.stringify(shapes.map((shape) => shape.points));
  const only = (shapes: readonly Shape[], others: readonly Shape[]): Shape[] => {
    const seen = others.map((shape) => JSON.stringify(shape));
    return shapes.filter((shape) => !seen.includes(JSON.stringify(shape)));
  };

  it.each(TOY_SIGNS)('stays in the columns of its tile, about as tall as an elf: %s', (sign) => {
    for (const open of [false, true]) {
      const { left, right, top, bottom } = bounds(toy(open, sign));
      expect(left).toBeGreaterThanOrEqual(project(big, tile.x, tile.y + 1).x);
      expect(right).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y).x);
      expect(bottom).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y + 1).y);
      expect(floor - top).toBeLessThanOrEqual(open ? 96 : 72);
      expect(floor - top).toBeGreaterThan(50);
    }
    const { left, right } = bounds(only(toy(false, sign), toy(false)));
    expect(left).toBeGreaterThanOrEqual(middle - 30);
    expect(right).toBeLessThanOrEqual(middle + 30);
  });

  it('has four different shapes when all colors are left out', () => {
    for (const open of [false, true]) {
      expect(new Set(TOY_SIGNS.map((sign) => points(toy(open, sign)))).size).toBe(4);
    }
    // Not only in small parts: also their outlines differ.
    const boxes = TOY_SIGNS.map((sign) => bounds(only(toy(false, sign), toy(false))));
    expect(new Set(boxes.map((box) => JSON.stringify(box))).size).toBe(4);
  });

  it('has only its stand without a sign', () => {
    const stand = toy(false);
    expect(floor - bounds(stand).top).toBeLessThan(25);
    for (const sign of TOY_SIGNS) expect(toy(false, sign).slice(0, stand.length)).toEqual(stand);
  });

  it('shows no sticks on the drum, because the players have to find them', () => {
    const stand = toy(false);
    const wood = new Set(stand.map(({ fill }) => fill));
    expect(only(toy(false, 'drum'), stand).filter(({ fill }) => wood.has(fill))).toEqual([]);
  });

  it.each(TOY_SIGNS)('plays in a light on the floor and with two notes above it: %s', (sign) => {
    const [quiet, playing] = [toy(false, sign), toy(true, sign)];
    expect(points(playing)).not.toBe(points(quiet));
    expect(only(quiet, playing)).toEqual([]);
    const [light, ...notes] = only(playing, quiet);
    // Drawn first, so that it is under the stand.
    expect(playing[0]).toEqual(light);
    const lightBox = bounds(light === undefined ? [] : [light]);
    expect(lightBox.top).toBeGreaterThanOrEqual(project(big, tile.x, tile.y).y);
    expect(lightBox.bottom).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y + 1).y);
    const sides = [-1, 1].map((side) => notes.filter((note) => side * (bounds([note]).left - middle) > 0));
    expect(sides.map((note) => note.length > 0)).toEqual([true, true]);
    for (const note of notes) {
      const { left, right, bottom } = bounds([note]);
      expect(left >= middle + 10 || right <= middle - 10).toBe(true);
      expect(bottom).toBeLessThan(floor - 55);
    }
  });

  it.each(TOY_SIGNS)('leaves the face of an elf behind it to be seen: %s', (sign) => {
    for (const open of [false, true]) {
      for (const [dx, dy] of [
        [-1, 0],
        [0, -1],
        [-1, -1],
      ] as const) {
        const { x, y } = tileCentre(big, { x: tile.x + dx, y: tile.y + dy });
        // See `drawElf`: the eyes are 40 px above the feet.
        for (const eye of [-4.5, 4.5]) {
          const covered = toy(open, sign).some((shape) => isInside(x + eye, y - 40, shape));
          expect(covered, `${dx},${dy} open ${open}`).toBe(false);
        }
      }
    }
  });
});

describe('the toys of the Toy Workshop', () => {
  const { projection, furniture } = sceneOf(parseRoom('toy-workshop', toyWorkshop));
  const toys = furniture.filter(({ look }) => look === 'toy');
  const isIn = (x: number, y: number, shapes: readonly Shape[]): boolean =>
    shapes.some((shape) => isInside(x, y, shape));

  it.each(TOY_SIGNS)('do not hide each other when the others play: %s', (id) => {
    const pieces = standingPieces(
      toys.map((toy) => ({ ...toy, open: toy.id !== id })),
      projection,
    );
    const drawn = inDrawingOrder(pieces);
    const own = drawn.findIndex((piece) => piece.id === id);
    const shapes = drawn[own]?.shapes ?? [];
    const inFront = drawn.slice(own + 1).flatMap((piece) => piece.shapes);
    const { left, right, top, bottom } = bounds(shapes);
    const pixels = Array.from({ length: Math.ceil(bottom - top) }, (_, y) =>
      Array.from({ length: Math.ceil(right - left) }, (_, x) => ({ x: left + x + 0.5, y: top + y + 0.5 })),
    )
      .flat()
      .filter(({ x, y }) => isIn(x, y, shapes));
    expect(pixels.length).toBeGreaterThan(1000);
    const seen = pixels.filter(({ x, y }) => !isIn(x, y, inFront));
    expect(seen.length / pixels.length).toBeGreaterThanOrEqual(0.75);
  });
});

describe('a cookie', () => {
  const big = roomProjection({ id: 'big', cols: 14, rows: 10, tileWidth: 72 });
  const tile = { x: 5, y: 4 };
  const cookie = (open: boolean, sign?: ObjectSign): Shape[] => {
    const object = { id: 'cookie', look: 'cookie', tiles: [tile], open } as const;
    const objects = [sign === undefined ? object : { ...object, sign }];
    expect(standingPieces(objects, big)).toEqual([]);
    return flatShapes(objects, big);
  };
  const points = (shapes: readonly Shape[]): string => JSON.stringify(shapes.map((shape) => shape.points));
  /** From 0 = black to 1 = white. */
  const luminance = (fill: number): number => {
    const [r, g, b] = [16, 8, 0].map((shift) => {
      const part = ((fill >> shift) & 0xff) / 255;
      return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  it.each(COOKIE_SIGNS)('lies in the columns of its tile, big and flat: %s', (sign) => {
    for (const open of [false, true]) {
      const { left, right, top, bottom } = bounds(cookie(open, sign));
      expect(left).toBeGreaterThanOrEqual(project(big, tile.x, tile.y + 1).x);
      expect(right).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y).x);
      expect(top).toBeGreaterThanOrEqual(project(big, tile.x, tile.y).y);
      expect(bottom).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y + 1).y);
      expect(right - left).toBeGreaterThanOrEqual(56);
      expect(bottom - top).toBeLessThanOrEqual(40);
    }
  });

  it('has only real points, also without a sign', () => {
    for (const sign of [undefined, ...COOKIE_SIGNS]) {
      for (const open of [false, true]) {
        const all = cookie(open, sign).flatMap((shape) => shape.points);
        expect(all.length).toBeGreaterThan(0);
        expect(all.filter(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y))).toEqual([]);
      }
    }
  });

  it('has three different shapes when all colors are left out', () => {
    for (const open of [false, true]) {
      expect(new Set(COOKIE_SIGNS.map((sign) => points(cookie(open, sign)))).size).toBe(3);
      // Not only in small parts: also their outlines differ.
      const boxes = COOKIE_SIGNS.map((sign) => JSON.stringify(bounds(cookie(open, sign))));
      expect(new Set(boxes).size).toBe(3);
    }
  });

  it.each(COOKIE_SIGNS)('with icing has more shapes than a plain one, not other colors: %s', (sign) => {
    const [plain, iced] = [cookie(false, sign), cookie(true, sign)];
    expect(points(iced)).not.toBe(points(plain));
    expect(iced.slice(0, plain.length)).toEqual(plain);
    const added = iced.slice(plain.length).map(({ fill }) => fill);
    expect(added).toContain(0xfff1dc);
    // The icing and three sweets.
    expect(new Set(added).size).toBe(4);
    expect(plain.map(({ fill }) => fill)).not.toContain(0xfff1dc);
  });

  it.each(COOKIE_SIGNS)('has a dark edge under its dough, or it would be lost on the floor: %s', (sign) => {
    const plain = cookie(false, sign);
    const dough = plain.at(-1);
    const edges = plain.slice(0, -1);
    expect(dough?.fill).toBe(0x9c5a2c);
    expect(edges.length).toBeGreaterThan(0);
    for (const edge of edges) {
      expect(luminance(edge.fill)).toBeLessThan(luminance(dough?.fill ?? 0) / 2);
    }
    const [inside, outside] = [bounds(dough ? [dough] : []), bounds(edges)];
    expect(outside.left).toBeLessThan(inside.left);
    expect(outside.right).toBeGreaterThan(inside.right);
    expect(outside.bottom).toBeGreaterThan(inside.bottom);
  });
});

describe('the cookies of the Gingerbread Kitchen', () => {
  const { projection, furniture } = sceneOf(parseRoom('gingerbread-kitchen', gingerbreadKitchen));
  const cookies = furniture.filter(({ look }) => look === 'cookie');
  const isIn = (x: number, y: number, shapes: readonly Shape[]): boolean =>
    shapes.some((shape) => isInside(x, y, shape));

  it('are twelve', () => {
    expect(cookies).toHaveLength(12);
  });

  describe('and the bands under their rows', () => {
    const trays = furniture.filter(({ look }) => look === 'tray');
    const bands = trays.map((one) => flatShapes([one], projection));
    /** The bands that have this point of the floor, in tiles. */
    const bandsAt = (at: Tile): number[] => {
      const { x, y } = project(projection, at.x, at.y);
      return bands.flatMap((band, i) => (isIn(x, y, band) ? [i] : []));
    };
    const middle = ({ x, y }: Tile): Tile => ({ x: x + 0.5, y: y + 0.5 });
    const middleOf = (id: string): Tile => {
      const [tile] = cookies.find((cookie) => cookie.id === id)?.tiles ?? [];
      if (tile === undefined) throw new Error(`no cookie ${id}`);
      return middle(tile);
    };

    it('are one band for every row, with the middle of every tile from the star to the moon', () => {
      expect(bands).toHaveLength(4);
      bands.forEach((_band, i) => {
        const [from, to] = [middleOf(`star${i + 1}`), middleOf(`moon${i + 1}`)];
        for (let { x } = from; x <= to.x; x++) expect(bandsAt({ x, y: from.y }), `${x}`).toEqual([i]);
      });
    });

    it('have bare floor between them', () => {
      for (let y = 1; y < 10; y += 0.05) {
        for (let x = 4; x < 11; x += 0.05) expect(bandsAt({ x, y }).length).toBeLessThan(2);
      }
      // Half of the way between two rows, and well to both sides of it.
      for (const y of [4, 6, 8]) {
        for (const off of [-0.3, 0, 0.3]) {
          for (let x = 4; x < 11; x += 0.5) expect(bandsAt({ x, y: y - 0.5 + off })).toEqual([]);
        }
      }
    });

    it.each([
      ['star3', 'heart2'],
      ['heart2', 'moon1'],
      ['star4', 'heart3'],
      ['heart3', 'moon2'],
    ])('do not join the cookies that only look like a row: %s and %s', (one, other) => {
      const [from, to] = [middleOf(one), middleOf(other)];
      const bare = Array.from({ length: 101 }, (_, i) => i / 100).filter(
        (part) =>
          bandsAt({ x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part }).length === 0,
      );
      expect(bare.length).toBeGreaterThan(20);
    });

    it('are drawn before all cookies', () => {
      const drawn = (some: readonly TvObject[]) => flatShapes(some, projection);
      const flat = furniture.filter(({ look }) => look === 'tray' || look === 'cookie');
      expect(drawn(flat)).toEqual([...drawn(trays), ...drawn(cookies)]);
    });
  });

  it.each(cookies.map((cookie) => [cookie.id, cookie] as const))(
    'are not hidden by the furniture, plain and with icing: %s',
    (_id, cookie) => {
      for (const isHot of [false, true]) {
        // Everything that stands is drawn over everything flat.
        const standing = standingPieces(
          furniture.map((object) => ({ ...object, open: isHot && object.look === 'boiler' })),
          projection,
        ).flatMap(({ shapes }) => shapes);
        for (const open of [false, true]) {
          const shapes = flatShapes([{ ...cookie, open }], projection);
          const { left, right, top, bottom } = bounds(shapes);
          const pixels = Array.from({ length: Math.ceil(bottom - top) }, (_, y) =>
            Array.from({ length: Math.ceil(right - left) }, (_, x) => ({
              ...{ x: left + x + 0.5, y: top + y + 0.5 },
            })),
          )
            .flat()
            .filter(({ x, y }) => isIn(x, y, shapes));
          expect(pixels.length).toBeGreaterThan(600);
          const seen = pixels.filter(({ x, y }) => !isIn(x, y, standing));
          expect(seen.length / pixels.length).toBeGreaterThanOrEqual(0.75);
        }
      }
    },
  );
});

/** Above the elf of `elfBox` while its player looks at a close-up, see `drawMagnifier`. */
function bubbleBox(tile: Tile, projection = packing.projection): Box {
  const { x, y } = tileCentre(projection, tile);
  return { left: x - 17, right: x + 17, top: y - 114, bottom: y - 86 };
}
const RUNE_INK = 0x1b2130;
const inInk = (shapes: readonly Shape[]): Shape[] => shapes.filter(({ fill }) => fill === RUNE_INK);

describe('a book', () => {
  const big = roomProjection({ id: 'big', cols: 14, rows: 10, tileWidth: 72 });
  const tile = { x: 5, y: 4 };
  const pieces = (sign?: ObjectSign): ObjectPiece[] => {
    const object = { id: 'book', look: 'book', tiles: [tile], open: false } as const;
    return standingPieces([sign === undefined ? object : { ...object, sign }], big);
  };
  const book = (sign?: ObjectSign): Shape[] => pieces(sign).flatMap(({ shapes }) => shapes);
  const points = (shapes: readonly Shape[]): string => JSON.stringify(shapes.map((shape) => shape.points));

  it.each([undefined, ...BOOK_SIGNS])('is one piece in the columns of its tile: %s', (sign) => {
    expect(pieces(sign).map((piece) => piece.tile)).toEqual([tile]);
    const all = book(sign).flatMap((shape) => shape.points);
    expect(all.filter(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y))).toEqual([]);
    const { left, right, top, bottom } = bounds(book(sign));
    expect(left).toBeGreaterThanOrEqual(project(big, tile.x, tile.y + 1).x);
    expect(right).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y).x);
    expect(bottom).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y + 1).y);
    expect(top).toBeGreaterThanOrEqual(tileCentre(big, tile).y - 128);
  });

  it('has five different pictures when all colors are left out, and the runes differ by themselves', () => {
    expect(new Set([undefined, ...BOOK_SIGNS].map((sign) => points(book(sign)))).size).toBe(5);
    expect(new Set(BOOK_SIGNS.map((sign) => points(inInk(book(sign))))).size).toBe(4);
    // Not only in small parts: also their outlines differ.
    const boxes = BOOK_SIGNS.map((sign) => JSON.stringify(bounds(inInk(book(sign)))));
    expect(new Set(boxes).size).toBe(4);
    // Open it is much wider than closed: seen from the sofa, before anybody reads the rune.
    const width = (shapes: readonly Shape[]): number => {
      const high = shapes.filter((shape) => bounds([shape]).bottom < tileCentre(big, tile).y - 70);
      return bounds(high).right - bounds(high).left;
    };
    expect(width(book('star'))).toBeGreaterThan(width(book()) * 1.5);
  });

  it.each(BOOK_SIGNS)('has a big rune in ink on its two pages: %s', (sign) => {
    const rune = inInk(book(sign));
    const { left, right, top, bottom } = bounds(rune);
    expect(right - left).toBeGreaterThanOrEqual(24);
    expect(bottom - top).toBeGreaterThanOrEqual(24);
    const pages = book(sign).filter(({ fill }) => fill === 0xfff1dc);
    expect(pages).toHaveLength(2);
    const outside = rune
      .flatMap((shape) => shape.points)
      .filter(({ x, y }) => !pages.some((page) => isInside(x, y, page)));
    // On the fold between the pages a point may be in neither of them.
    expect(outside.filter(({ x }) => Math.abs(x - tileCentre(big, tile).x) > 0.01)).toEqual([]);
  });

  it('has no ink when it is closed', () => {
    expect(inInk(book())).toEqual([]);
  });

  it.each(BOOK_SIGNS)('has a rune that no elf around it covers, also with a bubble: %s', (sign) => {
    const rune = bounds(inInk(book(sign)));
    const around = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ dx, dy })));
    let inFront = 0;
    for (const { dx, dy } of around.filter((side) => side.dx !== 0 || side.dy !== 0)) {
      const elf = { tile: { x: tile.x + dx, y: tile.y + dy } };
      const [own] = pieces(sign);
      const drawn = inDrawingOrder<{ tile: Tile }>([elf, ...pieces(sign)]);
      if (own === undefined || drawn[1] !== elf) continue;
      inFront++;
      expect(overlap(elfBox(elf.tile, big), rune), `elf ${dx},${dy}`).toBe(false);
      expect(overlap(bubbleBox(elf.tile, big), rune), `bubble ${dx},${dy}`).toBe(false);
    }
    expect(inFront).toBe(4);
  });
});

/** The middle of every pixel that one of the shapes fills. */
function pixelsOf(shapes: readonly Shape[]): { x: number; y: number }[] {
  const { left, right, top, bottom } = bounds(shapes);
  return Array.from({ length: Math.ceil(bottom - top) }, (_, y) =>
    Array.from({ length: Math.ceil(right - left) }, (_, x) => ({ x: left + x + 0.5, y: top + y + 0.5 })),
  )
    .flat()
    .filter(({ x, y }) => shapes.some((shape) => isInside(x, y, shape)));
}
const isIn = (x: number, y: number, box: Box): boolean =>
  x > box.left && x < box.right && y > box.top && y < box.bottom;

/** How much is drawn after this piece, with an elf on every free tile, and the tiles of all that covers one of the pixels. */
function covering(
  { room, projection, tiles }: ReturnType<typeof sceneOf>,
  { pieces, own, pixels }: { pieces: ObjectPiece[]; own: ObjectPiece; pixels: { x: number; y: number }[] },
): { inFront: number; covered: Tile[] } {
  const free = tiles.filter((tile) => isFree({}, roomNow(room, AT_START), tile));
  const elves = free.map((tile) => ({ tile, isElf: true as const }));
  const drawn = inDrawingOrder<ObjectPiece | (typeof elves)[number]>([...pieces, ...elves]);
  const inFront = drawn.slice(drawn.indexOf(own) + 1);
  const covered = inFront
    .filter((one) =>
      'isElf' in one
        ? [elfBox(one.tile, projection), bubbleBox(one.tile, projection)].some((box) =>
            pixels.some(({ x, y }) => isIn(x, y, box)),
          )
        : one.shapes.some((shape) => pixels.some(({ x, y }) => isInside(x, y, shape))),
    )
    .map(({ tile }) => tile);
  return { inFront: inFront.length, covered };
}

describe('the books of the Rune Library', () => {
  const scene = sceneOf(parseRoom('rune-library', runeLibrary));
  const { projection, furniture } = scene;
  const books = furniture.filter(({ look }) => look === 'book');

  it('are four', () => {
    expect(books).toHaveLength(4);
  });

  it.each(books.flatMap(({ id }) => BOOK_SIGNS.map((sign) => [id, sign] as const)))(
    'are not hidden by the furniture or by an elf on any free tile, also with a bubble: %s at the %s',
    (id, sign) => {
      // The other books are open, too, because then they are wider.
      const seen = furniture.map((object): TvObject => {
        if (object.look !== 'book') return object;
        return { ...object, sign: object.id === id ? sign : 'heart' };
      });
      const pieces = standingPieces(seen, projection);
      const own = pieces.find((piece) => piece.id === id);
      if (own === undefined) throw new Error(`no ${id}`);
      const rune = inInk(own.shapes);
      const pixels = pixelsOf(rune);
      expect(pixels.length).toBeGreaterThan(300);

      const { inFront, covered } = covering(scene, { pieces, own, pixels });
      expect(inFront).toBeGreaterThan(20);
      expect(covered).toEqual([]);
    },
  );
});

describe('the clocks of the tower', () => {
  const big = roomProjection({ id: 'big', cols: 14, rows: 10, tileWidth: 72 });
  const tile = { x: 5, y: 4 };
  const middle = tileCentre(big, tile);
  type ClockLook = 'bigClock' | 'smallClock';
  const TIMES = [undefined, ...CLOCK_SIGNS];
  const pieces = (look: ClockLook, sign?: ObjectSign): ObjectPiece[] => {
    const object = { id: 'clock', look, tiles: [tile], open: false } as const;
    return standingPieces([sign === undefined ? object : { ...object, sign }], big);
  };
  const clock = (look: ClockLook, sign?: ObjectSign): Shape[] =>
    pieces(look, sign).flatMap(({ shapes }) => shapes);
  const points = (shapes: readonly Shape[]): string => JSON.stringify(shapes.map((shape) => shape.points));
  /** What is there only because of the time, without the picture: the pointer of the big clock. */
  const pointer = (look: ClockLook, sign: ObjectSign): Shape[] => {
    const stopped = clock(look).map((shape) => JSON.stringify(shape));
    return clock(look, sign).filter(
      (shape) => shape.fill !== RUNE_INK && !stopped.includes(JSON.stringify(shape)),
    );
  };
  /** The round part, without the foot and what holds it up. */
  const head = (look: ClockLook): Box =>
    bounds(clock(look).filter((shape) => bounds([shape]).bottom < middle.y - 70));

  describe.each(['bigClock', 'smallClock'] as const)('a %s', (look) => {
    it.each(TIMES)('is one piece in the columns of its tile: %s', (sign) => {
      expect(pieces(look, sign).map((piece) => piece.tile)).toEqual([tile]);
      const all = clock(look, sign).flatMap((shape) => shape.points);
      expect(all.filter(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y))).toEqual([]);
      const { left, right, bottom } = bounds(clock(look, sign));
      expect(left).toBeGreaterThanOrEqual(project(big, tile.x, tile.y + 1).x);
      expect(right).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y).x);
      expect(bottom).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y + 1).y);
    });

    it('has five different pictures when all colors are left out, and the signs differ by themselves', () => {
      expect(new Set(TIMES.map((sign) => points(clock(look, sign)))).size).toBe(5);
      const inks = TIMES.map((sign) => inInk(clock(look, sign)));
      expect(inks.map(({ length }) => length > 0)).toEqual(TIMES.map(() => true));
      expect(new Set(inks.map(points)).size).toBe(5);
      // Not only in small parts: also their outlines differ.
      expect(new Set(inks.map((ink) => JSON.stringify(bounds(ink)))).size).toBe(5);
    });

    it.each(CLOCK_SIGNS)('has a big sign in ink inside its face: %s', (sign) => {
      const ink = inInk(clock(look, sign));
      const { top, bottom } = bounds(ink);
      expect(bottom - top).toBeGreaterThanOrEqual(24);
      const [face, ...more] = clock(look, sign).filter(({ fill }) => fill === 0xfff1dc);
      if (face === undefined || more.length > 0) throw new Error('not one face');
      expect(ink.flatMap((shape) => shape.points).filter(({ x, y }) => !isInside(x, y, face))).toEqual([]);
    });

    it.each(TIMES)('is not covered by an elf around it, also with a bubble: %s', (sign) => {
      const pixels = pixelsOf([
        ...inInk(clock(look, sign)),
        ...(sign === undefined ? [] : pointer(look, sign)),
      ]);
      expect(pixels.length).toBeGreaterThan(60);
      const around = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ dx, dy })));
      let inFront = 0;
      for (const { dx, dy } of around.filter((side) => side.dx !== 0 || side.dy !== 0)) {
        const elf = { tile: { x: tile.x + dx, y: tile.y + dy } };
        const drawn = inDrawingOrder<{ tile: Tile }>([elf, ...pieces(look, sign)]);
        if (drawn[1] !== elf) continue;
        inFront++;
        const covered = [elfBox(elf.tile, big), bubbleBox(elf.tile, big)].map(
          (box) => pixels.filter(({ x, y }) => isIn(x, y, box)).length,
        );
        expect(covered, `elf ${dx},${dy}`).toEqual([0, 0]);
      }
      expect(inFront).toBe(4);
    });
  });

  it('has a pointer that goes around the big clock with the time, and none on a stopped or a small one', () => {
    const side = (sign: ObjectSign): string => {
      const face = clock('bigClock', sign).filter(({ fill }) => fill === 0xfff1dc);
      const [around, at] = [bounds(face), bounds(pointer('bigClock', sign))];
      const dx = (at.left + at.right - around.left - around.right) / 2;
      const dy = (at.top + at.bottom - around.top - around.bottom) / 2;
      // Straight to one side, and far from the middle.
      expect(Math.min(Math.abs(dx), Math.abs(dy))).toBeLessThan(0.5);
      expect(Math.max(Math.abs(dx), Math.abs(dy))).toBeGreaterThan(24);
      if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
      return dy > 0 ? 'down' : 'up';
    };
    expect(CLOCK_SIGNS.map(side)).toEqual(['up', 'right', 'down', 'left']);
    for (const sign of CLOCK_SIGNS) expect(pointer('smallClock', sign)).toEqual([]);
  });

  it('is much wider and higher when it is the big one', () => {
    const [large, small] = [head('bigClock'), head('smallClock')];
    expect(large.right - large.left).toBeGreaterThanOrEqual((small.right - small.left) * 1.5);
    expect(large.top).toBeLessThan(small.top - 30);
  });
});

describe('the clocks of the Clock Tower', () => {
  const scene = sceneOf(parseRoom('clock-tower', clockTower));
  const { projection, furniture } = scene;
  const clocks = furniture.filter(({ look }) => look === 'bigClock' || look === 'smallClock');
  const TIMES = [undefined, ...CLOCK_SIGNS];
  /** With the crank turned; the other clocks show some time, too. */
  const pieceAt = (id: string, time?: ObjectSign) => {
    const seen = furniture.map(({ signWhen, ...object }): TvObject => {
      const sign = object.id === id ? time : signWhen && 'sun';
      return { ...object, open: object.openWhen !== null, ...(sign && { sign }) };
    });
    const pieces = standingPieces(seen, projection);
    const own = pieces.find((piece) => piece.id === id);
    if (own === undefined) throw new Error(`no ${id}`);
    return { pieces, own };
  };

  it('are one big and three small ones', () => {
    expect(clocks.map(({ look }) => look)).toEqual(['bigClock', 'smallClock', 'smallClock', 'smallClock']);
  });

  it.each(clocks.flatMap(({ id }) => TIMES.map((time) => [id, time] as const)))(
    'are not hidden by the furniture or by an elf on any free tile, also with a bubble: %s at the %s',
    (id, time) => {
      const { pieces, own } = pieceAt(id, time);
      const ink = inInk(own.shapes);
      if (time !== undefined) {
        const { top, bottom } = bounds(ink);
        expect(bottom - top).toBeGreaterThanOrEqual(24);
      }
      // With the pointer, which is there only with a time.
      const stopped = pieceAt(id).own.shapes.map((shape) => JSON.stringify(shape));
      const pointer = own.shapes.filter(
        (shape) => shape.fill !== RUNE_INK && !stopped.includes(JSON.stringify(shape)),
      );
      expect(pointer.length > 0).toBe(id === 'bigClock' && time !== undefined);
      const pixels = pixelsOf([...ink, ...pointer]);
      expect(pixels.length).toBeGreaterThan(60);
      const { inFront, covered } = covering(scene, { pieces, own, pixels });
      expect(inFront).toBeGreaterThan(10);
      expect(covered).toEqual([]);
    },
  );
});

describe.each([1, 2])('a boiler on %i tiles', (count) => {
  const big = roomProjection({ id: 'big', cols: 14, rows: 10, tileWidth: 72 });
  const tiles = [5, 6].slice(0, count).map((x) => ({ x, y: 0 }));
  const boiler = (open: boolean): ObjectPiece[] =>
    standingPieces([{ id: 'boiler', look: 'boiler', tiles, open }], big);

  it.each([false, true])('has one piece in the columns of each of its tiles, hot: %s', (open) => {
    expect(boiler(open).map(({ tile }) => tile)).toEqual(tiles);
    for (const { tile, shapes } of boiler(open)) {
      const { left, right, top, bottom } = bounds(shapes);
      expect(left).toBeGreaterThanOrEqual(project(big, tile.x, tile.y + 1).x);
      expect(right).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y).x);
      expect(bottom).toBeLessThanOrEqual(project(big, tile.x + 1, tile.y + 1).y);
      expect(top).toBeGreaterThanOrEqual(tileCentre(big, tile).y - 140);
    }
  });

  it('has two clouds of steam and another lever when it is hot', () => {
    const steam = (open: boolean): Shape[] =>
      boiler(open).flatMap(({ shapes }) => shapes.filter(({ alpha }) => alpha !== undefined));
    expect(steam(false)).toEqual([]);
    expect(steam(true)).toHaveLength(6);
    const points = (open: boolean) =>
      JSON.stringify(boiler(open).map(({ shapes }) => shapes.map((s) => s.points)));
    expect(points(true)).not.toBe(points(false));
  });
});

describe('the tile of a piece', () => {
  const pieces = standingPieces(
    [{ id: 'bench', look: 'table', tiles: [5, 6].map((x) => ({ x, y: 2 })), open: false }],
    projection,
  );

  it('is its own one while the object stands where it was drawn', () => {
    expect(pieces.map(({ id }) => id)).toEqual(['bench', 'bench']);
    expect(pieces.map((piece) => pieceTile(piece, { x: 5, y: 2 }))).toEqual([
      { x: 5, y: 2 },
      { x: 6, y: 2 },
    ]);
  });

  it('moves together with the first tile of the object, also in the middle of a slide', () => {
    expect(pieces.map((piece) => pieceTile(piece, { x: 5, y: 3.5 }))).toEqual([
      { x: 5, y: 3.5 },
      { x: 6, y: 3.5 },
    ]);
  });
});

describe('a crate on its way', () => {
  const [crate] = piecesOf('crate');
  if (!crate) throw new Error('no crate');
  const objects = room.objects.filter(({ look }) => look !== 'crate');
  const others = standingPieces(
    furniture.filter(({ look }) => look !== 'crate'),
    projection,
  );
  const free = roomTiles.filter((tile) => isFree({}, roomNow({ ...room, objects }, AT_START), tile));
  const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;

  it('covers what is behind it and is covered by what is in front of it', () => {
    let compared = 0;
    for (const from of free) {
      for (const to of DIRECTIONS.map((dir) => neighbour(from, dir))) {
        if (!free.some((tile) => same(tile, to))) continue;
        const elves = free.filter((tile) => !same(tile, from) && !same(tile, to)).map((tile) => ({ tile }));
        for (let i = 0; i < 10; i++) {
          const tile = pieceTile(crate, {
            x: from.x + ((to.x - from.x) * i) / 10,
            y: from.y + ((to.y - from.y) * i) / 10,
          });
          const sliding = { tile };
          const shift = project(projection, tile.x - crate.tile.x, tile.y - crate.tile.y);
          const own = moved(
            bounds(crate.shapes),
            shift.x - projection.origin.x,
            shift.y - projection.origin.y,
          );
          const drawn = inDrawingOrder<{ tile: Tile }>([...others, ...elves, sliding]);
          const place = drawn.indexOf(sliding);
          const compare = (other: { tile: Tile }, box: Box): void => {
            const isInFront = isBehind(other.tile, tile);
            // Apart on the screen, or side by side, diagonally: neither covers the other.
            if (!overlap(own, box) || isInFront === isBehind(tile, other.tile)) return;
            const name = `crate ${JSON.stringify(tile)}, other ${JSON.stringify(other.tile)}`;
            if (place > drawn.indexOf(other) !== isInFront) throw new Error(name);
            compared++;
          };
          for (const piece of others) compare(piece, bounds(piece.shapes));
          for (const elf of elves) compare(elf, elfBox(elf.tile));
        }
      }
    }
    expect(compared).toBeGreaterThan(5000);
  });
});
