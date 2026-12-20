import type { ScreenPoint } from '../../shared/iso/iso';
import { palette } from '../common/palette';
import { PICTURE_BOTTOM } from './endingLayout';
import { circle, line, round } from './isoBox';
import type { Shape } from './roomShapes';
import { HEIGHT, WIDTH } from './screen';

// The picture of the ending. Not from the design, which has none; its colors are.

export const MOON = { x: 900, y: 140, radius: 50 };
/** The roofs; also behind the texts, so that cream and gold can be read. */
export const NIGHT_ROOF = 0x0b1120;

const GOLD = palette.gold.hex;
const CREAM = palette.cream.hex;
const SNOW = 0xdde4ee;
const CHIMNEY = 0x2a2330;
const WINDOW = { frame: 0x3b2a24, light: GOLD };
const CRATER = 0xe3dccb;

/** From left to right: the middle and the height of the ridge, and half of the width at the lower edge. */
const ROOFS = [
  { x: 70, ridge: 262, half: 150 },
  { x: 330, ridge: 284, half: 130 },
  { x: 560, ridge: 270, half: 140 },
  { x: 800, ridge: 290, half: 130 },
  { x: 1010, ridge: 264, half: 150 },
  { x: 1230, ridge: 280, half: 130 },
];
const SNOW_DEPTH = 13;
const STARS = 46;

/** The moon, the stars and the snowy roofs, in drawing order. */
export function skyShapes(): Shape[] {
  return [
    ...stars(),
    round((dx, dy) => ({ x: MOON.x + dx * MOON.radius, y: MOON.y + dy * MOON.radius }), CREAM, 48),
    circle({ x: MOON.x - 18, y: MOON.y - 12 }, 9, CRATER),
    circle({ x: MOON.x + 14, y: MOON.y + 16 }, 12, CRATER),
    circle({ x: MOON.x + 18, y: MOON.y - 20 }, 6, CRATER),
    ...ROOFS.flatMap(roof),
    { points: rect(0, PICTURE_BOTTOM - 1, WIDTH, HEIGHT - PICTURE_BOTTOM + 1), fill: NIGHT_ROOF },
  ];
}

function rect(x: number, y: number, width: number, height: number): ScreenPoint[] {
  const [right, bottom] = [x + width, y + height];
  return [
    { x, y },
    { x: right, y },
    { x: right, y: bottom },
    { x, y: bottom },
  ];
}

/** Scattered over the sky, but always in the same places and away from the moon. */
function stars(): Shape[] {
  return Array.from({ length: STARS }, (_, i) => ({
    ...{ x: (i * 397 + 61) % WIDTH, y: 14 + ((i * 131 + (i % 7) * 23) % 236) },
    radius: 1.2 + (i % 4) * 0.5,
    alpha: 0.45 + (i % 3) * 0.2,
  }))
    .filter(({ x, y }) => Math.hypot(x - MOON.x, y - MOON.y) > MOON.radius + 25)
    .map(({ x, y, radius, alpha }) => ({ ...circle({ x, y }, radius, CREAM), alpha }));
}

/** A dark gable with snow on both sides, a chimney and a small window with a light. */
function roof({ x, ridge, half }: (typeof ROOFS)[number]): Shape[] {
  const low = PICTURE_BOTTOM;
  /** The edge of the gable at this part of the way down. */
  const edge = (side: -1 | 1, part: number, lower = 0): ScreenPoint => ({
    x: x + side * half * part,
    y: Math.min(low, ridge + (low - ridge) * part + lower),
  });
  const chimney = { x: x + half * 0.34, y: ridge - 12 };
  return [
    { points: rect(chimney.x, chimney.y, 22, 46), fill: CHIMNEY },
    { points: rect(chimney.x - 3, chimney.y - 6, 28, 7), fill: SNOW },
    { points: [{ x, y: ridge }, edge(1, 1), edge(-1, 1)], fill: NIGHT_ROOF },
    ...([-1, 1] as const).map((side) => ({
      points: [
        { x, y: ridge - 5 },
        edge(side, 0.5, -4),
        edge(side, 1, 0),
        edge(side, 0.82, SNOW_DEPTH - 5),
        edge(side, 0.62, SNOW_DEPTH),
        edge(side, 0.4, SNOW_DEPTH - 4),
        edge(side, 0.2, SNOW_DEPTH + 1),
        { x, y: ridge + SNOW_DEPTH },
      ],
      fill: SNOW,
    })),
    circle({ x, y: ridge + 29 }, 8, WINDOW.frame),
    circle({ x, y: ridge + 29 }, 6, WINDOW.light),
  ];
}

const RED = { light: 0xc74b47, dark: 0x942a2c };
const SACK = { light: 0xa47641, dark: 0x8b5e29 };
const DEER = { body: 0x9a6a42, far: 0x7a5231, belly: 0xb98a5e, antler: 0xd8bc93 };
const SANTA = { skin: palette.skin.hex, white: 0xffffff };
const DARK = 0x1b2130;

const oval = (x: number, y: number, width: number, height: number, fill: number): Shape =>
  round((dx, dy) => ({ x: x + (dx * width) / 2, y: y + (dy * height) / 2 }), fill, 20);
/** A line through all the points. */
const path = (points: readonly [number, number][], width: number, fill: number): Shape[] =>
  points.slice(1).map(([x, y], i) => {
    const [fromX, fromY] = points[i] ?? [x, y];
    return line({ x: fromX, y: fromY }, { x, y }, width, fill);
  });
const polygon = (fill: number, ...points: [number, number][]): Shape => ({
  points: points.map(([x, y]) => ({ x, y })),
  fill,
});

/** Flying to the right, in a box from (0, 0) to the size of `SLEIGH`. */
export function sleighShapes(): Shape[] {
  return [
    ...sack(),
    ...santa(),
    ...sleigh(),
    // The reins go under the necks of both.
    ...path(
      [
        [86, 46],
        [150, 50],
        [238, 44],
      ],
      2,
      GOLD,
    ),
    ...reindeer(142, 5, GOLD, DARK),
    ...reindeer(222, 0, GOLD, 0xe64343),
  ];
}

function sack(): Shape[] {
  return [
    polygon(0x0080d1, [8, 14], [22, 10], [26, 24], [12, 28]),
    polygon(GOLD, [30, 8], [44, 12], [40, 26], [26, 22]),
    oval(28, 40, 48, 42, SACK.dark),
    oval(26, 38, 43, 38, SACK.light),
  ];
}

function santa(): Shape[] {
  return [
    oval(66, 46, 34, 40, RED.light),
    line({ x: 66, y: 38 }, { x: 87, y: 45 }, 9, RED.light),
    circle({ x: 88, y: 46 }, 4.5, DARK),
    polygon(RED.light, [57, 13], [76, 14], [52, 2]),
    circle({ x: 51.5, y: 4.5 }, 4, SANTA.white),
    circle({ x: 68, y: 21 }, 10, SANTA.skin),
    oval(70, 29, 20, 16, SANTA.white),
    line({ x: 57, y: 14 }, { x: 78, y: 15 }, 5, SANTA.white),
    circle({ x: 73, y: 20 }, 1.6, DARK),
  ];
}

function sleigh(): Shape[] {
  return [
    ...path(
      [
        [4, 88],
        [92, 88],
        [106, 84],
        [113, 74],
        [108, 67],
      ],
      3.5,
      GOLD,
    ),
    ...[24, 80].flatMap((x) =>
      path(
        [
          [x, 74],
          [x - 3, 87],
        ],
        3,
        GOLD,
      ),
    ),
    polygon(
      RED.dark,
      [3, 36],
      [14, 52],
      [80, 54],
      [100, 42],
      [106, 46],
      [96, 72],
      [84, 78],
      [20, 78],
      [8, 66],
    ),
    polygon(RED.light, [5, 44], [14, 56], [80, 58], [98, 48], [91, 68], [82, 73], [22, 73], [11, 63]),
    ...path(
      [
        [3, 36],
        [14, 52],
        [80, 54],
        [100, 42],
        [106, 46],
      ],
      4,
      GOLD,
    ),
  ];
}

/** In the middle of a leap. `x` is the end of its tail; `up` moves it down a little. */
function reindeer(x: number, up: number, harness: number, nose: number): Shape[] {
  const p = (dx: number, dy: number): [number, number] => [x + dx, up + dy];
  const at = (dx: number, dy: number): ScreenPoint => ({ x: x + dx, y: up + dy });
  const leg = (fill: number, ...points: [number, number][]): Shape[] =>
    path(
      points.map(([dx, dy]) => p(dx, dy)),
      4,
      fill,
    );
  return [
    ...leg(DEER.far, [12, 52], [5, 62], [-4, 66]),
    ...leg(DEER.far, [42, 52], [54, 58], [60, 67]),
    ...[-1, 1].flatMap((side) => [
      ...path([p(58, 22), p(56 + side * 5, 12), p(57 + side * 9, 3)], 2.2, DEER.antler),
      ...path([p(56 + side * 5, 12), p(60 + side * 8, 10)], 2, DEER.antler),
    ]),
    oval(x + 27, up + 45, 46, 20, DEER.body),
    oval(x + 29, up + 50, 32, 9, DEER.belly),
    polygon(DEER.body, p(38, 40), p(52, 24), p(62, 30), p(49, 52)),
    oval(x + 62, up + 27, 21, 12, DEER.body),
    polygon(DEER.far, p(54, 24), p(47, 19), p(52, 17)),
    ...leg(DEER.body, [10, 50], [10, 62], [2, 72]),
    ...leg(DEER.body, [44, 50], [58, 52], [66, 59]),
    circle(at(4, 40), 3.5, SANTA.white),
    circle(at(72, 28), 3, nose),
    circle(at(62, 25), 1.5, DARK),
    line(at(36, 37), at(40, 55), 3.5, harness),
    line(at(44, 33), at(54, 42), 3.5, harness),
  ];
}
