import type { TvObject, TvRoom } from '../../shared/game/tvView';
import { project, type Projection, type ScreenPoint } from '../../shared/iso/iso';
import { VALVE_SIGN_HEIGHT } from './boilerShapes';
import { BULBS, WINDOW, WIRE } from './decorColors';
import { drawersPlate } from './drawersShapes';
import { circle, line } from './isoBox';
import { DOOR_LAMP, RUNE_BOARD_FRAME } from './objectShapes';
import { REINDEER_SIGN } from './reindeerShapes';
import { roomProjection, type Shape } from './roomShapes';
import { distance, type Polygon } from './screenGeometry';
import { SIGN_RADIUS } from './signShapes';

// The garland on both walls and the window with the winter night on the left one, from `scene()` of file 01. They are
// drawn with the walls, so they are as dark as the walls in a dark room and lie under everything else.

/** Along a wall in tiles from the corner, and in pixels above the floor. */
type OnWall = (along: number, z: number) => ScreenPoint;

const WIRE_PIECE = 0.25;
const WIRE_WIDTH = 1.5;
const BULB = { first: 0.35, step: 0.42, radius: 4, corners: 10 };
const SNOWFLAKE_CORNERS = 8;
/** Nothing of the garland or the window comes nearer than this to a lamp, a board or a sign. */
export const KEEP_AWAY = 2;

/** The parts of the walls that mean something: the lamp of every door, the frame of the board and the round signs. */
export function wallSigns(objects: readonly TvObject[], projection: Projection): Polygon[] {
  return objects.flatMap(({ look, tiles, sign }) => {
    const [first] = tiles;
    if (first === undefined) return [];
    const at = (x: number, y: number, z = 0): ScreenPoint => project(projection, first.x + x, first.y + y, z);
    switch (look) {
      case 'door':
        return [circleArea(at(DOOR_LAMP.along, 0, DOOR_LAMP.height), DOOR_LAMP.radius)];
      case 'runeBoard': {
        const { from, to, bottom, top } = RUNE_BOARD_FRAME;
        return [[at(0, from, bottom), at(0, to, bottom), at(0, to, top), at(0, from, top)]];
      }
      case 'reindeer':
        return sign === undefined ? [] : [hangingSignArea(at(REINDEER_SIGN.along, 0, REINDEER_SIGN.height))];
      case 'valve':
        return sign === undefined ? [] : [circleArea(at(0.5, 0.5, VALVE_SIGN_HEIGHT), SIGN_RADIUS)];
      case 'drawers': {
        const { centre, radius } = drawersPlate(projection, first);
        return sign === undefined ? [] : [circleArea(centre, radius)];
      }
      default:
        return [];
    }
  });
}

/** A little outside the circle, so that a polygon around it covers all of it. */
function circleArea({ x, y }: ScreenPoint, radius: number): Polygon {
  const outer = radius / Math.cos(Math.PI / 16);
  return Array.from({ length: 16 }, (_, i) => {
    const angle = (2 * Math.PI * i) / 16;
    return { x: x + outer * Math.cos(angle), y: y + outer * Math.sin(angle) };
  });
}

/** The plate and its chains up to the wall. */
function hangingSignArea({ x, y }: ScreenPoint): Polygon {
  const r = SIGN_RADIUS / Math.cos(Math.PI / 16);
  const top = y - REINDEER_SIGN.chainTop;
  return [
    { x: x - r, y: top },
    { x: x + r, y: top },
    { x: x + r, y: y + r },
    { x: x - r, y: y + r },
  ];
}

/** Everything in drawing order: the window first, the garland over it. */
export function wallDecorShapes(room: TvRoom, objects: readonly TvObject[]): Shape[] {
  const projection = roomProjection(room);
  const signs = wallSigns(objects, projection);
  const left: OnWall = (along, z) => project(projection, 0, along, z);
  const right: OnWall = (along, z) => project(projection, along, 0, z);
  return [
    ...windowShapes(room, objects, projection),
    ...garland(left, room.rows, signs),
    ...garland(right, room.cols, signs),
  ];
}

/** How high the garland hangs: lower in the middle of every two tiles. */
const sag = (along: number): number => 10 * Math.sin((Math.PI * (along % 2)) / 2);

/** Pieces of wire and bulbs along one wall; those that would touch a sign are left out. */
export function garland(on: OnWall, length: number, signs: readonly Polygon[]): Shape[] {
  const isFree = (shape: Shape): boolean => signs.every((sign) => distance(shape.points, sign) >= KEEP_AWAY);
  const pieces: (Shape | null)[] = [];
  for (let from = 0.15; from + WIRE_PIECE <= length - 0.05 + 1e-9; from += WIRE_PIECE) {
    const to = from + WIRE_PIECE;
    const piece = line(on(from, 128 - sag(from)), on(to, 128 - sag(to)), WIRE_WIDTH, WIRE);
    pieces.push(isFree(piece) ? piece : null);
  }
  // A single piece between two gaps looks like a mistake.
  const wire = pieces.filter(
    (piece, i): piece is Shape => piece !== null && (pieces[i - 1] !== null || pieces[i + 1] !== null),
  );
  const bulbs: Shape[] = [];
  for (let along = BULB.first, j = 0; along < length - 0.1; along += BULB.step, j++) {
    const color = BULBS[j % BULBS.length] ?? WIRE;
    const bulb = circle(on(along, 125 - sag(along)), BULB.radius, color, BULB.corners);
    if (isFree(bulb)) bulbs.push(bulb);
  }
  return [...wire, ...bulbs];
}

/**
 * Beside the rune board, on the side away from the corner; only when the wall is long enough and no cabinet of drawers
 * stands in front of it, because the snowflakes on the glass could be taken for its sign. Other things do not count: a
 * crate can be pushed there, and the window must not vanish during the game.
 */
function windowShapes(room: TvRoom, objects: readonly TvObject[], projection: Projection): Shape[] {
  const board = objects.find(({ look }) => look === 'runeBoard')?.tiles[0];
  if (board === undefined || board.y + 4 > room.rows) return [];
  const b = board.y;
  const isHidden = objects.some(
    ({ look, tiles }) => look === 'drawers' && tiles.some(({ x, y }) => x === 0 && y >= b + 2 && y <= b + 3),
  );
  if (isHidden) return [];
  const at = (x: number, along: number, z: number): ScreenPoint => project(projection, x, b + along, z);
  const part = (from: number, to: number, bottom: number, top: number, fill: number): Shape => ({
    points: [at(0, from, bottom), at(0, to, bottom), at(0, to, top), at(0, from, top)],
    fill,
  });
  const flakes = [
    [2.5, 110, 3],
    [3.3, 98, 2.5],
    [2.8, 80, 2],
    [3.55, 70, 3],
    [2.4, 66, 2],
    [3.1, 114, 2],
  ] as const;
  const snow = (
    [
      [2.22, 52],
      [3.78, 52],
      [3.78, 58],
      [3.2, 62],
      [2.6, 58],
      [2.22, 61],
    ] as const
  ).map(([along, z]) => at(0, along, z));
  return [
    part(2.1, 3.9, 44, 132, WINDOW.frame),
    part(2.22, 3.78, 52, 124, WINDOW.glass),
    ...flakes.map(([along, z, radius]) => ({
      ...circle(at(0, along, z), radius, WINDOW.snow, SNOWFLAKE_CORNERS),
      alpha: 0.85,
    })),
    { points: snow, fill: WINDOW.snow },
    part(2.97, 3.03, 52, 124, WINDOW.frame),
    part(2.22, 3.78, 86, 90, WINDOW.frame),
    { points: [at(0, 2, 44), at(0, 4, 44), at(0.14, 4, 44), at(0.14, 2, 44)], fill: WINDOW.sillTop },
    { points: [at(0.14, 2, 44), at(0.14, 4, 44), at(0.14, 4, 38), at(0.14, 2, 38)], fill: WINDOW.sillFront },
  ];
}
