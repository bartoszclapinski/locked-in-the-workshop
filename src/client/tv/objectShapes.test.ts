import { describe, expect, it } from 'vitest';
import data from '../../../content/rooms/packing-room-v1.json';
import { isFree } from '../../shared/game/floor';
import type { TvObject } from '../../shared/game/tvView';
import { DIRECTIONS, neighbour } from '../../shared/grid/direction';
import type { Tile } from '../../shared/grid/tile';
import { inDrawingOrder, project, tileCentre } from '../../shared/iso/iso';
import { OBJECT_LOOKS } from '../../shared/rooms/objects';
import { roomNow } from '../../shared/rooms/placedRoom';
import { parseRoom } from '../../shared/rooms/room';
import { flatShapes, standingPieces, type ObjectPiece } from './objectShapes';
import { roomProjection, type Shape } from './roomShapes';

const room = parseRoom('packing-room-v1', data);
const projection = roomProjection(room);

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
    room.objects.filter((object) => object.look === look),
    projection,
  );

describe('the shapes of the furniture', () => {
  it.each(OBJECT_LOOKS)('%s is either flat or standing', (look) => {
    const object: TvObject = { id: 'thing', look, tiles: [{ x: 2, y: 3 }] };
    const flat = flatShapes([object], projection);
    const standing = standingPieces([object], projection);
    expect(flat.length > 0).toBe(['runeBoard', 'shaft', 'door'].includes(look));
    expect(standing.length > 0).toBe(flat.length === 0);
    for (const { shapes } of standing) expect(shapes.length).toBeGreaterThan(0);
  });

  it('are cut into one piece for every tile of a blocking object', () => {
    const tiles = room.objects.filter(({ blocks }) => blocks).flatMap((object) => object.tiles);
    expect(standingPieces(room.objects, projection).map(({ tile }) => tile)).toEqual(tiles);
  });

  it('stay in the columns of their tile', () => {
    for (const { tile, shapes } of standingPieces(room.objects, projection)) {
      const { left, right } = bounds(shapes);
      const name = JSON.stringify(tile);
      expect(left, name).toBeGreaterThanOrEqual(project(projection, tile.x, tile.y + 1).x);
      expect(right, name).toBeLessThanOrEqual(project(projection, tile.x + 1, tile.y).x);
    }
  });

  it('stay on the screen', () => {
    const all = standingPieces(room.objects, projection).flatMap(({ shapes }) => shapes);
    const { left, right, top, bottom } = bounds([...all, ...flatShapes(room.objects, projection)]);
    expect(left).toBeGreaterThan(0);
    expect(right).toBeLessThan(1280);
    expect(top).toBeGreaterThan(0);
    expect(bottom).toBeLessThan(720);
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

describe('an elf among the furniture', () => {
  const pieces = standingPieces(room.objects, projection);

  /** Where an elf standing here is on the screen. */
  function elfBox(tile: Tile): Box {
    const { x, y } = tileCentre(projection, tile);
    return { left: x - 20, right: x + 20, top: y - 70, bottom: y };
  }
  const overlap = (a: Box, b: Box): boolean =>
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

  /** All free tiles and ten places on the way between every two neighbours. */
  function places(): Tile[] {
    const tiles = Array.from({ length: room.cols * room.rows }, (_, i) => ({
      x: i % room.cols,
      y: Math.floor(i / room.cols),
    }));
    const free = tiles.filter((tile) => isFree({}, roomNow(room, {}), tile));
    const ways = free.flatMap((from) =>
      DIRECTIONS.map((dir) => neighbour(from, dir))
        .filter((to) => isFree({}, roomNow(room, {}), to))
        .flatMap((to) =>
          Array.from({ length: 10 }, (_, i) => ({
            x: from.x + ((to.x - from.x) * i) / 10,
            y: from.y + ((to.y - from.y) * i) / 10,
          })),
        ),
    );
    return [...free, ...ways];
  }

  /** The whole tile of `a` is farther from the viewer than the one of `b`, along one of the axes. */
  const isBehind = (a: Tile, b: Tile): boolean => a.x + 1 <= b.x || a.y + 1 <= b.y;

  it('covers what is behind it and is covered by what is in front of it, also in the middle of a step', () => {
    const order = { inFront: 0, behind: 0 };
    for (const tile of places()) {
      const elf = { tile };
      const drawn = inDrawingOrder<{ tile: Tile }>([...pieces, elf]);
      for (const piece of pieces) {
        if (!overlap(elfBox(tile), bounds(piece.shapes))) continue;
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
