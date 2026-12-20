import { describe, expect, it } from 'vitest';
import packingRoom from '../../../content/rooms/packing-room-v1.json';
import warehouse from '../../../content/rooms/parcel-warehouse.json';
import bedroom from '../../../content/rooms/santas-bedroom.json';
import { isFree } from '../../shared/game/floor';
import { allTiles } from '../../shared/game/testFloor';
import type { TvObject } from '../../shared/game/tvView';
import { DIRECTIONS, neighbour } from '../../shared/grid/direction';
import type { Tile } from '../../shared/grid/tile';
import { inDrawingOrder, project, tileCentre } from '../../shared/iso/iso';
import { OBJECT_LOOKS, OPENING_LOOKS } from '../../shared/rooms/objects';
import { roomNow } from '../../shared/rooms/placedRoom';
import { parseRoom, type Room } from '../../shared/rooms/room';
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
