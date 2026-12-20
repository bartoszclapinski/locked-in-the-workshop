import { describe, expect, it } from 'vitest';
import boilerRoom from '../../../content/rooms/boiler-room.json';
import packingRoom from '../../../content/rooms/packing-room-v1.json';
import warehouse from '../../../content/rooms/parcel-warehouse.json';
import stable from '../../../content/rooms/reindeer-stable.json';
import bedroom from '../../../content/rooms/santas-bedroom.json';
import { isFree } from '../../shared/game/floor';
import { allTiles } from '../../shared/game/testFloor';
import type { TvItem, TvObject } from '../../shared/game/tvView';
import { DIRECTIONS, neighbour } from '../../shared/grid/direction';
import type { Tile } from '../../shared/grid/tile';
import { inDrawingOrder, project, tileCentre } from '../../shared/iso/iso';
import { BUCKET_LOOKS, type BucketLook } from '../../shared/rooms/items';
import {
  OBJECT_LOOKS,
  OPENING_LOOKS,
  REINDEER_SIGNS,
  VALVE_SIGNS,
  type ObjectSign,
} from '../../shared/rooms/objects';
import { roomNow } from '../../shared/rooms/placedRoom';
import { parseRoom, type Room } from '../../shared/rooms/room';
import { bucket } from './bucketShapes';
import { flatShapes, pieceTile, standingPieces, type ObjectPiece } from './objectShapes';
import { roomProjection, type Shape } from './roomShapes';

const AT_START = { movedTiles: {}, flags: [], seed: 0 };

/** Everything about one room that the tests below need. */
function sceneOf(room: Room) {
  const projection = roomProjection(room);
  /** As the TV gets it at Start. */
  const furniture = room.objects.map((object) => ({ ...object, open: false }));
  const opened = furniture.map((object) => ({ ...object, open: object.openWhen !== null }));
  return { room, projection, furniture, opened, tiles: allTiles(roomNow(room, AT_START)) };
}
const packing = sceneOf(parseRoom('packing-room-v1', packingRoom));
const SCENES = [
  packing,
  sceneOf(parseRoom('parcel-warehouse', warehouse)),
  sceneOf(parseRoom('reindeer-stable', stable)),
  sceneOf(parseRoom('boiler-room', boilerRoom)),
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
    expect(flat.length > 0).toBe(['runeBoard', 'shaft', 'door'].includes(look));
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
