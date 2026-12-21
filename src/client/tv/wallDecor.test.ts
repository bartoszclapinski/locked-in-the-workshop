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
import type { TvObject } from '../../shared/game/tvView';
import { project, type ScreenPoint } from '../../shared/iso/iso';
import { parseRoom, type Room } from '../../shared/rooms/room';
import { WINDOW, WIRE } from './decorColors';
import { decorShapes } from './objectDecor';
import { DOOR_LAMP, flatShapes, standingPieces } from './objectShapes';
import { roomProjection, type Shape } from './roomShapes';
import { distance, type Polygon } from './screenGeometry';
import { KEEP_AWAY, wallDecorShapes, wallSigns } from './wallDecor';

/**
 * With the bulbs that are left after those at a lamp, a board or a sign, so that a garland cannot vanish unnoticed, and
 * whether the room has a window.
 */
const ROOMS: readonly [Room, number, boolean][] = [
  [parseRoom('packing-room-v1', packingRoom), 28, true],
  [parseRoom('parcel-warehouse', warehouse), 51, true],
  [parseRoom('reindeer-stable', stable), 36, true],
  [parseRoom('boiler-room', boilerRoom), 51, true],
  [parseRoom('letter-sorting-room', letterSortingRoom), 51, false],
  [parseRoom('toy-workshop', toyWorkshop), 51, true],
  [parseRoom('gingerbread-kitchen', gingerbreadKitchen), 51, true],
  [parseRoom('rune-library', runeLibrary), 51, true],
  [parseRoom('clock-tower', clockTower), 51, true],
  [parseRoom('santas-bedroom', bedroom), 46, true],
];
const WALL_HEIGHT = 150;
const WINDOW_COLORS: readonly number[] = Object.values(WINDOW);

const furnitureOf = (room: Room, open = false): TvObject[] =>
  room.objects.map((object) => ({ ...object, open: open && object.openWhen !== null }));

const kindOf = ({ fill }: Shape): 'wire' | 'window' | 'bulb' =>
  fill === WIRE ? 'wire' : WINDOW_COLORS.includes(fill) ? 'window' : 'bulb';

/** Its corner, or 1 px from it: what is drawn on the edge of a polygon is still on it. */
const isOn = (point: ScreenPoint, polygon: Polygon): boolean => distance([point], polygon) <= 1;

describe.each(ROOMS.map(([room, bulbs, hasWindow]) => [room.id, room, bulbs, hasWindow] as const))(
  'the decorations of the walls of %s',
  (_id, room, bulbs, hasWindow) => {
    const projection = roomProjection(room);
    const at = (x: number, y: number, z = 0): ScreenPoint => project(projection, x, y, z);

    it('touch no lamp of a door, no rune board and no sign, closed or open', () => {
      for (const open of [false, true]) {
        const objects = furnitureOf(room, open);
        const signs = wallSigns(objects, projection);
        for (const shape of wallDecorShapes(room, objects)) {
          for (const sign of signs) {
            expect(distance(shape.points, sign), kindOf(shape)).toBeGreaterThanOrEqual(KEEP_AWAY);
          }
        }
      }
    });

    it('are on the walls, between their top and the floor', () => {
      const walls: Polygon[] = [
        [at(0, 0), at(0, room.rows), at(0, room.rows, WALL_HEIGHT), at(0, 0, WALL_HEIGHT)],
        [at(0, 0), at(room.cols, 0), at(room.cols, 0, WALL_HEIGHT), at(0, 0, WALL_HEIGHT)],
      ];
      for (const shape of wallDecorShapes(room, furnitureOf(room))) {
        for (const point of shape.points) {
          expect(
            walls.some((wall) => isOn(point, wall)),
            `${kindOf(shape)} at ${JSON.stringify(point)}`,
          ).toBe(true);
        }
      }
    });

    it(`have ${bulbs} bulbs and ${hasWindow ? 'a window of two tiles' : 'no window'}`, () => {
      const shapes = wallDecorShapes(room, furnitureOf(room));
      expect(shapes.filter((shape) => kindOf(shape) === 'bulb')).toHaveLength(bulbs);
      expect(shapes.filter((shape) => kindOf(shape) === 'window')).toHaveLength(hasWindow ? 13 : 0);
    });

    it('have at most 1200 corners together with the decorations of the furniture', () => {
      const objects = furnitureOf(room);
      const corners = (shapes: readonly Shape[]): number =>
        shapes.reduce((sum, { points }) => sum + points.length, 0);
      const ofFurniture = objects.flatMap(({ look, decor, tiles }) =>
        tiles.flatMap((_tile, i) => decorShapes(look, decor, at, i, tiles.length)),
      );
      expect(corners(wallDecorShapes(room, objects)) + corners(ofFurniture)).toBeLessThanOrEqual(1200);
    });
  },
);

describe('the signs on the walls', () => {
  const [packing] = ROOMS[0] ?? [];
  const [stableRoom] = ROOMS[2] ?? [];
  const [boiler] = ROOMS[3] ?? [];
  const [letters] = ROOMS[4] ?? [];
  if (!packing || !stableRoom || !boiler || !letters) throw new Error('a room is missing');

  it('cover the whole lamp of every door, closed and open, and the whole rune board', () => {
    const projection = roomProjection(packing);
    for (const open of [false, true]) {
      for (const object of furnitureOf(packing, open).filter(
        ({ look }) => look === 'door' || look === 'runeBoard',
      )) {
        const [area] = wallSigns([object], projection);
        if (area === undefined) throw new Error(`no area of ${object.id}`);
        const first = object.tiles[0] ?? { x: 0, y: 0 };
        const lamp = project(projection, first.x + DOOR_LAMP.along, first.y, DOOR_LAMP.height);
        const shapes = flatShapes([object], projection);
        const covered =
          object.look === 'runeBoard'
            ? shapes
            : shapes.filter(({ points }) =>
                points.every((point) => Math.hypot(point.x - lamp.x, point.y - lamp.y) < 10),
              );
        expect(covered.length).toBeGreaterThan(object.look === 'runeBoard' ? 5 : 1);
        for (const { points } of covered) for (const point of points) expect(isOn(point, area)).toBe(true);
      }
    }
  });

  it.each([
    ['reindeer', stableRoom],
    ['valve', boiler],
    ['drawers', letters],
  ] as const)('cover the whole sign of a %s, with its chains', (look, room) => {
    const projection = roomProjection(room);
    // A reindeer with the sign "nose" also has a red nose on its head, which is not a part of the sign.
    const objects = furnitureOf(room).filter(
      ({ look: other, sign }) => other === look && sign !== undefined && sign !== 'nose',
    );
    expect(objects.length).toBeGreaterThan(0);
    if (look === 'drawers')
      expect(new Set(objects.map(({ tiles: [first] }) => first?.x === 0))).toEqual(new Set([true, false]));
    for (const object of objects) {
      const [area] = wallSigns([object], projection);
      if (area === undefined) throw new Error(`no area of ${object.id}`);
      const unsigned = { id: object.id, look: object.look, tiles: object.tiles, open: object.open };
      const without = new Set(
        standingPieces([unsigned], projection).flatMap(({ shapes }) =>
          shapes.map((shape) => JSON.stringify(shape)),
        ),
      );
      const ofSign = standingPieces([object], projection)
        .flatMap(({ shapes }) => shapes)
        .filter((shape) => !without.has(JSON.stringify(shape)));
      // The post of a valve stands on the floor and is not a part of the sign.
      const first = object.tiles[0] ?? { x: 0, y: 0 };
      const foot = project(projection, first.x + 0.4, first.y + 0.4);
      const plates = ofSign.filter(({ points }) =>
        points.every(({ x, y }) => Math.hypot(x - foot.x, y - foot.y) > 4),
      );
      expect(plates.length).toBeGreaterThan(2);
      for (const { points } of plates) for (const point of points) expect(isOn(point, area)).toBe(true);
    }
  });
});

describe('the window', () => {
  const [packing] = ROOMS[0] ?? [];
  if (!packing) throw new Error('a room is missing');
  const windowOf = (room: Room, objects: readonly TvObject[]): Shape[] =>
    wallDecorShapes(room, objects).filter((shape) => kindOf(shape) === 'window');

  it('is not there without a rune board', () => {
    const objects = furnitureOf(packing).filter(({ look }) => look !== 'runeBoard');
    expect(windowOf(packing, objects)).toEqual([]);
  });

  it('is not there behind a cabinet of drawers, but stays behind anything else, such as a crate pushed there', () => {
    const board = furnitureOf(packing).find(({ look }) => look === 'runeBoard')?.tiles[0];
    if (board === undefined) throw new Error('no rune board');
    for (const [y, look, hasWindow] of [
      [board.y + 2, 'drawers', false],
      [board.y + 3, 'drawers', false],
      [board.y + 4, 'drawers', true],
      [board.y + 2, 'crate', true],
      [board.y + 3, 'crate', true],
      [board.y + 2, 'shaft', true],
    ] as const) {
      const thing: TvObject = { id: 'thing', look, tiles: [{ x: 0, y }], open: false };
      const objects = [
        ...furnitureOf(packing),
        look === 'drawers' ? { ...thing, sign: 'star' as const } : thing,
      ];
      expect(windowOf(packing, objects), `${look} at ${y}`).toHaveLength(hasWindow ? 13 : 0);
    }
    const inTheRoom: TvObject = {
      id: 'thing',
      look: 'drawers',
      sign: 'star',
      tiles: [{ x: 1, y: board.y + 2 }],
      open: false,
    };
    expect(windowOf(packing, [...furnitureOf(packing), inTheRoom])).toHaveLength(13);
  });

  it('is not there when the board is too near the end of the wall', () => {
    const moved = furnitureOf(packing).map((object) =>
      object.look === 'runeBoard'
        ? {
            ...object,
            tiles: [
              { x: 0, y: 4 },
              { x: 0, y: 5 },
            ],
          }
        : object,
    );
    expect(windowOf(packing, moved)).toEqual([]);
    const justEnough = { ...packing, rows: 8 };
    expect(windowOf(justEnough, moved)).toHaveLength(13);
  });
});
