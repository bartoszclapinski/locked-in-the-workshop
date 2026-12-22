import type { ScreenPoint } from '../../shared/iso/iso';
import type { Shape } from './roomShapes';

/** A point of an object: in tiles from its first tile, `z` in pixels above the floor. */
export type At = (x: number, y: number, z?: number) => ScreenPoint;

export interface BoxColors {
  /** The face towards the lower left of the screen. */
  readonly left: number;
  /** The face towards the lower right. */
  readonly right: number;
  readonly top: number;
  /** Outline; not for a box that is cut into pieces, because the cuts would be seen. */
  readonly edge?: number;
}

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  /** Height of its bottom above the floor. */
  readonly from: number;
}

const CIRCLE_CORNERS = 14;

/** The three visible faces. */
export function box(at: At, { x, y, width, depth, height, from }: Box, colors: BoxColors): Shape[] {
  const [right, front, to] = [x + width, y + depth, from + height];
  const face = (fill: number, points: ScreenPoint[]): Shape =>
    colors.edge === undefined ? { points, fill } : { points, fill, stroke: colors.edge };
  return [
    face(colors.left, [at(x, front, to), at(right, front, to), at(right, front, from), at(x, front, from)]),
    face(colors.right, [at(right, y, to), at(right, front, to), at(right, front, from), at(right, y, from)]),
    face(colors.top, [at(x, y, to), at(right, y, to), at(right, front, to), at(x, front, to)]),
  ];
}

export function sized(x: number, y: number, width: number, depth: number, height: number, from: number): Box {
  return { x, y, width, depth, height, from };
}

/** The part of a long box that is on the tile number `i`. Only the last part shows the face on its end. */
export function cut(at: At, whole: Box, i: number, count: number, colors: BoxColors): Shape[] {
  const x = Math.max(whole.x, i);
  const faces = box(at, { ...whole, x, width: Math.min(whole.x + whole.width, i + 1) - x }, colors);
  return i === count - 1 ? faces : faces.filter(({ fill }) => fill !== colors.right);
}

/** A straight line as a thin polygon. */
export function line(a: ScreenPoint, b: ScreenPoint, width: number, fill: number): Shape {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const dx = (-(b.y - a.y) / length) * (width / 2);
  const dy = ((b.x - a.x) / length) * (width / 2);
  const points = [
    { x: a.x + dx, y: a.y + dy },
    { x: b.x + dx, y: b.y + dy },
    { x: b.x - dx, y: b.y - dy },
    { x: a.x - dx, y: a.y - dy },
  ];
  return { points, fill };
}

/** `place` turns the directions from the centre into points, e.g. on a wall. A big one needs more `corners`. */
export function round(
  place: (dx: number, dy: number) => ScreenPoint,
  fill: number,
  corners = CIRCLE_CORNERS,
): Shape {
  const points = Array.from({ length: corners }, (_, i) => {
    const angle = (i / corners) * 2 * Math.PI;
    return place(Math.cos(angle), Math.sin(angle));
  });
  return { points, fill };
}

/** Round on the screen, whatever it is on. A small one far away needs fewer `corners`. */
export function circle(centre: ScreenPoint, radius: number, fill: number, corners = CIRCLE_CORNERS): Shape {
  return round((dx, dy) => ({ x: centre.x + dx * radius, y: centre.y + dy * radius }), fill, corners);
}

// Flat shapes, straight on the screen.

export function rect(x: number, y: number, width: number, height: number, fill: number): Shape {
  const [right, bottom] = [x + width, y + height];
  const points = [
    { x, y },
    { x: right, y },
    { x: right, y: bottom },
    { x, y: bottom },
  ];
  return { points, fill };
}

/** `x` and `y` are its middle. */
export function oval(x: number, y: number, width: number, height: number, fill: number): Shape {
  return round((dx, dy) => ({ x: x + (dx * width) / 2, y: y + (dy * height) / 2 }), fill, 20);
}

/** A line through all the points. */
export function path(points: readonly (readonly [number, number])[], width: number, fill: number): Shape[] {
  return points.slice(1).map(([x, y], i) => {
    const [fromX, fromY] = points[i] ?? [x, y];
    return line({ x: fromX, y: fromY }, { x, y }, width, fill);
  });
}

export function polygon(fill: number, ...points: (readonly [number, number])[]): Shape {
  return { points: points.map(([x, y]) => ({ x, y })), fill };
}
