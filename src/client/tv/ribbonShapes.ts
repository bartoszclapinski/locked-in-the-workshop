import type { ScreenPoint } from '../../shared/iso/iso';
import type { At, Box, BoxColors } from './isoBox';
import type { Shape } from './roomShapes';

/** Half of the ribbon, as a part of the width of the present. */
const HALF = 0.08;
/** One loop of the bow and its end, to the right of the knot: in widths of the present on the screen, `y` goes down. */
const LOOP = [
  [0, 0],
  [0.1, -0.17],
  [0.24, -0.17],
  [0.25, -0.05],
] as const;
const END = [
  [0, 0],
  [0.19, 0.05],
  [0.14, 0.12],
] as const;
const KNOT = [
  [0, -0.06],
  [0.05, 0],
  [0, 0.05],
  [-0.05, 0],
] as const;

/**
 * A ribbon both ways around a present and a bow on it. Only what lies on the three visible faces: two boards through
 * the present would show their sides, too, because nothing here is hidden by what is in front of it.
 */
export function ribbon(at: At, { x, y, width, depth, height, from }: Box, colors: BoxColors): Shape[] {
  const [right, front, to] = [x + width, y + depth, from + height];
  const [middleX, middleY] = [x + width / 2, y + depth / 2];
  const [halfX, halfY] = [width * HALF, depth * HALF];
  const [x1, x2, y1, y2] = [middleX - halfX, middleX + halfX, middleY - halfY, middleY + halfY];
  const face = (fill: number, points: readonly ScreenPoint[]): Shape =>
    colors.edge === undefined ? { points, fill } : { points, fill, stroke: colors.edge };

  const knot = at(middleX, middleY, to);
  const unit = at(right, y, to).x - at(x, front, to).x;
  const onTop = (points: readonly (readonly [number, number])[], side = 1): ScreenPoint[] =>
    points.map(([dx, dy]) => ({ x: knot.x + side * dx * unit, y: knot.y + dy * unit }));
  return [
    face(colors.left, [at(x1, front, to), at(x2, front, to), at(x2, front, from), at(x1, front, from)]),
    face(colors.right, [at(right, y1, to), at(right, y2, to), at(right, y2, from), at(right, y1, from)]),
    face(colors.top, [at(x1, y, to), at(x2, y, to), at(x2, front, to), at(x1, front, to)]),
    face(colors.top, [at(x, y1, to), at(right, y1, to), at(right, y2, to), at(x, y2, to)]),
    ...[-1, 1].flatMap((side) => [
      face(colors.right, onTop(END, side)),
      face(side === 1 ? colors.left : colors.top, onTop(LOOP, side)),
    ]),
    face(colors.top, onTop(KNOT)),
  ];
}
