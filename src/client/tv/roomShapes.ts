import type { TvRoom } from '../../shared/game/tvView';
import { project, type Projection, type ScreenPoint } from '../../shared/iso/iso';
import { WIDTH } from './screen';

/** A filled polygon. */
export interface Shape {
  readonly points: readonly ScreenPoint[];
  readonly fill: number;
  /** Color of a 1 px outline: the joints of the floor. */
  readonly stroke?: number;
  /** From 0 to 1; without it nothing is seen through. */
  readonly alpha?: number;
}

/** The lowest point of the floor edge; the player strip is under it. */
const ROOM_BOTTOM = 614;
/** Height of the visible front edge of the floor, in pixels. */
const FLOOR_EDGE = 18;
/** Heights in pixels, thickness in tiles. */
const WALL = { height: 150, thickness: 0.16, bottomBoard: 14, topBoard: 10 };

/** The design colors of `scene()` in file 01, converted once from oklch. */
const LEFT_WALL = {
  wall: 0x7e2f31,
  plank: 0x73292a,
  bottomBoard: 0x482a1d,
  topBoard: 0xcbbba1,
  end: 0x47211e,
};
const RIGHT_WALL = {
  wall: 0x9c4340,
  plank: 0x903c3a,
  bottomBoard: 0x593a2c,
  topBoard: 0xe4d6be,
  end: 0x3c1715,
};
const WALL_TOP = 0xefe3cf;
export const FLOOR = {
  odd: 0xa57449,
  even: 0x9b6941,
  joint: 0x82583b,
  leftEdge: 0x623e29,
  rightEdge: 0x4a2d1d,
};

/** A corner of a tile, `z` pixels above the floor. */
type At = (x: number, y: number, z?: number) => ScreenPoint;
/** A part of a wall: from `from` to `to` along it, between two heights. */
type WallPart = (from: number, to: number, bottom: number, top: number) => ScreenPoint[];

/** The room in the middle of the screen; the thickness of the walls is the same on both sides. */
export function roomProjection({ cols, rows, tileWidth }: TvRoom): Projection {
  return {
    origin: {
      x: WIDTH / 2 - ((cols - rows) * tileWidth) / 4,
      y: ROOM_BOTTOM - FLOOR_EDGE - ((cols + rows) * tileWidth) / 4,
    },
    tileWidth,
  };
}

/** The empty room in drawing order: walls, floor, front edge. */
export function roomShapes(room: TvRoom): Shape[] {
  const { cols, rows } = room;
  const projection = roomProjection(room);
  const at: At = (x, y, z) => project(projection, x, y, z);
  const onLeft: WallPart = (from, to, bottom, top) => [
    at(0, from, bottom),
    at(0, to, bottom),
    at(0, to, top),
    at(0, from, top),
  ];
  const onRight: WallPart = (from, to, bottom, top) => [
    at(from, 0, bottom),
    at(to, 0, bottom),
    at(to, 0, top),
    at(from, 0, top),
  ];
  return [
    ...wall(onLeft, rows, LEFT_WALL),
    ...wall(onRight, cols, RIGHT_WALL),
    ...wallThickness(room, at),
    ...floor(room, at),
  ];
}

function wall(part: WallPart, length: number, colors: typeof LEFT_WALL): Shape[] {
  const { height, bottomBoard, topBoard } = WALL;
  // Every second half of a tile is darker.
  const planks = Array.from({ length }, (_, i) => ({
    points: part(i + 0.5, i + 1, bottomBoard, height - topBoard),
    fill: colors.plank,
  }));
  return [
    { points: part(0, length, 0, height), fill: colors.wall },
    ...planks,
    { points: part(0, length, 0, bottomBoard), fill: colors.bottomBoard },
    { points: part(0, length, height - topBoard, height), fill: colors.topBoard },
  ];
}

/** The top of both walls and their ends. */
function wallThickness({ cols, rows }: TvRoom, at: At): Shape[] {
  const { height, thickness: t } = WALL;
  const top = [at(-t, -t, height), at(cols, -t, height), at(cols, 0, height)];
  return [
    { points: [...top, at(0, 0, height), at(0, rows, height), at(-t, rows, height)], fill: WALL_TOP },
    { points: [at(-t, rows), at(0, rows), at(0, rows, height), at(-t, rows, height)], fill: LEFT_WALL.end },
    { points: [at(cols, -t), at(cols, 0), at(cols, 0, height), at(cols, -t, height)], fill: RIGHT_WALL.end },
  ];
}

function floor({ cols, rows }: TvRoom, at: At): Shape[] {
  const tiles = Array.from({ length: cols * rows }, (_, i) => {
    const x = i % cols;
    const y = Math.floor(i / cols);
    return {
      points: [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)],
      fill: (x + y) % 2 === 1 ? FLOOR.odd : FLOOR.even,
      stroke: FLOOR.joint,
    };
  });
  const [left, front, right] = [at(0, rows), at(cols, rows), at(cols, 0)];
  const below = ({ x, y }: ScreenPoint): ScreenPoint => ({ x, y: y + FLOOR_EDGE });
  return [
    ...tiles,
    { points: [left, front, below(front), below(left)], fill: FLOOR.leftEdge },
    { points: [right, front, below(front), below(right)], fill: FLOOR.rightEdge },
  ];
}
