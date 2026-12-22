import type { ScreenPoint } from '../../shared/iso/iso';
import { palette } from '../common/palette';
import { circle, line, oval, path, polygon } from './isoBox';
import type { Shape } from './roomShapes';

// Santa, his sack, the sleigh and the reindeer: the figures of the ending film. Not from the design, which has none.

/** The box of the sleigh with Santa and the reindeer. */
export const SLEIGH = { width: 300, height: 90 };
/** The box of Santa on his feet. */
export const SANTA = { width: 44, height: 84 };
/** The sleigh in front of the big moon. */
const SILHOUETTE = 0x141a29;

const GOLD = palette.gold.hex;

const RED = { light: 0xc74b47, dark: 0x942a2c };
const SACK = { light: 0xa47641, dark: 0x8b5e29 };
const DEER = { body: 0x9a6a42, far: 0x7a5231, belly: 0xb98a5e, antler: 0xd8bc93 };
const SANTA_COLORS = { skin: palette.skin.hex, white: 0xffffff };
const DARK = 0x1b2130;

/** Flying to the right, in a box from (0, 0) to the size of `SLEIGH`. */
export function sleighShapes(): Shape[] {
  return [...sackShapes(), ...sittingSantaShapes(), ...emptySleighShapes()];
}

/** The same in one dark color. */
export function darkSleighShapes(): Shape[] {
  return sleighShapes().map(({ points }) => ({ points, fill: SILHOUETTE }));
}

/** Without Santa and the sack, which sit behind its edge. */
export function emptySleighShapes(): Shape[] {
  return [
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

/** In its place on the sleigh. */
export function sackShapes(): Shape[] {
  return [
    polygon(0x0080d1, [8, 14], [22, 10], [26, 24], [12, 28]),
    polygon(GOLD, [30, 8], [44, 12], [40, 26], [26, 22]),
    oval(28, 40, 48, 42, SACK.dark),
    oval(26, 38, 43, 38, SACK.light),
  ];
}

/** In his place on the sleigh. */
export function sittingSantaShapes(): Shape[] {
  return [
    oval(66, 46, 34, 40, RED.light),
    line({ x: 66, y: 38 }, { x: 87, y: 45 }, 9, RED.light),
    circle({ x: 88, y: 46 }, 4.5, DARK),
    ...santaHead(),
  ];
}

/** The hat, the face and the beard, in their place on the sleigh. */
function santaHead(): Shape[] {
  return [
    circle({ x: 68, y: 21 }, 10, SANTA_COLORS.skin),
    oval(70, 29, 20, 16, SANTA_COLORS.white),
    // Round over the whole head, with the tip hanging down behind.
    polygon(
      RED.light,
      ...([
        [58, 15],
        [78, 15],
        [77, 9],
        [73, 4],
        [67, 1],
        [60, 1.5],
        [54, 5],
        [50, 11],
        [54, 13],
        [58, 10],
      ] as const),
    ),
    circle({ x: 51, y: 13 }, 4, SANTA_COLORS.white),
    line({ x: 57, y: 14 }, { x: 78, y: 15 }, 5, SANTA_COLORS.white),
    circle({ x: 73, y: 20 }, 1.6, DARK),
  ];
}

/** How far the head of Santa on his feet is from the one on the sleigh. */
export const STANDING_HEAD = { x: -42, y: 0 };

/** Walking to the right, one hand over his shoulder for the sack; in a box from (0, 0) to the size of `SANTA`. */
export function standingSantaShapes(): Shape[] {
  const { white } = SANTA_COLORS;
  const head = santaHead().map((shape) => ({
    ...shape,
    points: shape.points.map(({ x, y }) => ({ x: x + STANDING_HEAD.x, y: y + STANDING_HEAD.y })),
  }));
  return [
    // The legs, one in front of the other.
    line({ x: 18, y: 58 }, { x: 13, y: 77 }, 9, RED.dark),
    line({ x: 28, y: 58 }, { x: 33, y: 77 }, 9, RED.light),
    polygon(DARK, [7, 74], [18, 74], [21, 82], [7, 82]),
    polygon(DARK, [28, 74], [38, 74], [42, 82], [28, 82]),
    // The coat with its hem and the belt.
    polygon(RED.light, [15, 32], [31, 32], [39, 63], [7, 63]),
    oval(23, 48, 32, 30, RED.light),
    line({ x: 7, y: 63 }, { x: 39, y: 63 }, 6, white),
    line({ x: 8, y: 53 }, { x: 38, y: 53 }, 5, DARK),
    polygon(GOLD, [22, 49.5], [29, 49.5], [29, 56.5], [22, 56.5]),
    ...head,
    line({ x: 25, y: 42 }, { x: 9, y: 40 }, 8, RED.dark),
    circle({ x: 7, y: 40 }, 4.5, DARK),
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
    circle(at(4, 40), 3.5, SANTA_COLORS.white),
    circle(at(72, 28), 3, nose),
    circle(at(62, 25), 1.5, DARK),
    line(at(36, 37), at(40, 55), 3.5, harness),
    line(at(44, 33), at(54, 42), 3.5, harness),
  ];
}
