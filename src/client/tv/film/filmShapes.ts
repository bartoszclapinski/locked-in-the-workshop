import type { ScreenPoint } from '../../../shared/iso/iso';
import { palette } from '../../common/palette';
import { CHIMNEY, CRATER, NIGHT_ROOF, SNOW, starShapes } from '../endingShapes';
import type { Box } from '../hudLayout';
import { circle, line, oval, polygon, rect } from '../isoBox';
import type { Shape } from '../roomShapes';
import { HEIGHT, WIDTH } from '../screen';

// The still pictures of the ending film, and its small things that move. Not from the design; its colors are.

const GOLD = palette.gold.hex;
const CREAM = palette.cream.hex;
/** Snow at night, from the far one to the near one; the last one is behind the line about the sound. */
const NIGHT_SNOW = { far: 0x33456b, middle: 0x9fb0cf, near: 0x24304c };
const FIR = { tree: 0x1d3a38, trunk: 0x2a2330 };
const WALL = { brick: 0x7e2f31, plank: 0x73292a, wood: 0x482a1d, board: 0xcbbba1 };
const DARK_WINDOW = 0x0c1322;
const LAMPS = [0xeb881f, 0x4ac06c, 0x36acff, GOLD, 0xf97770];

/** The open door of the factory, down to its step. */
export const DOOR: Box = { x: 345, y: 392, width: 90, height: 134 };

/** Shots 1 and 2: Santa's Factory on the left, snow in front of it, and place for the sleigh on the right. */
export function yardShapes(): Shape[] {
  return [
    ...starShapes(() => true),
    hill(NIGHT_SNOW.far, [420, 400, 430, 445, 415, 390, 425]),
    ...[540, 625, 1010, 1105, 1205].flatMap((x, i) => fir(x, 470 + (i % 2) * 14, 0.8 + (i % 3) * 0.15)),
    hill(NIGHT_SNOW.middle, [512, 506, 510, 500, 508, 502, 510]),
    ...factory(),
    // The light of the door on the snow.
    { ...polygon(GOLD, [345, 526], [435, 526], [500, 552], [300, 552]), alpha: 0.4 },
    hill(NIGHT_SNOW.near, [694, 688, 684, 686, 684, 688, 694]),
  ];
}

function factory(): Shape[] {
  const { x, y, width, height } = DOOR;
  return [
    ...[0, 1, 2].map((i) => ({
      ...circle({ x: 152 + i * 16, y: 112 - i * 34 }, 13 + i * 6, CREAM),
      alpha: 0.22,
    })),
    rect(125, 135, 46, 110, CHIMNEY),
    rect(119, 128, 58, 12, SNOW),
    rect(80, 270, 370, 256, WALL.brick),
    ...[0, 1, 2, 3].map((i) => rect(80, 300 + i * 56, 370, 28, WALL.plank)),
    polygon(WALL.brick, [80, 272], [265, 152], [450, 272]),
    rect(80, 514, 265, 12, WALL.wood),
    ...[80, 438].map((left) => rect(left, 272, 12, 254, WALL.board)),
    // The snow on the roof hangs over its edge.
    polygon(
      SNOW,
      ...([
        [265, 126],
        [492, 274],
        [480, 292],
        [440, 270],
        [400, 252],
        [360, 220],
        [315, 196],
        [265, 158],
        [215, 196],
        [170, 220],
        [130, 252],
        [90, 270],
        [50, 292],
        [38, 274],
      ] as const),
    ),
    circle({ x: 265, y: 226 }, 27, WALL.wood, 20),
    circle({ x: 265, y: 226 }, 21, GOLD, 20),
    line({ x: 265, y: 204 }, { x: 265, y: 248 }, 4, WALL.wood),
    line({ x: 243, y: 226 }, { x: 287, y: 226 }, 4, WALL.wood),
    ...[
      [110, 312],
      [215, 312],
      [110, 412],
      [215, 412],
      [357, 306],
    ].flatMap(([left = 0, top = 0]) => litWindow(left, top)),
    ...LAMPS.concat(LAMPS).map((color, i) => circle({ x: 104 + i * 36, y: 283 + (i % 2) * 7 }, 5, color, 10)),
    rect(x - 9, y - 9, width + 18, height + 9, WALL.board),
    rect(x, y, width, height, GOLD),
    rect(x + 8, y + 10, width - 16, height - 10, 0xf7dc9a),
    // The leaf of the door stands open.
    polygon(WALL.wood, [435, 392], [472, 404], [472, 542], [435, 526]),
    circle({ x: 465, y: 474 }, 3.5, GOLD, 10),
    rect(x - 14, y + height - 4, width + 28, 8, SNOW),
  ];
}

function litWindow(left: number, top: number): Shape[] {
  return [
    rect(left - 6, top - 6, 72, 68, WALL.wood),
    rect(left, top, 60, 56, GOLD),
    rect(left + 28, top, 4, 56, WALL.wood),
    rect(left, top + 26, 60, 4, WALL.wood),
    rect(left - 9, top + 58, 78, 7, SNOW),
  ];
}

/** `bottom` is the foot of the tree. */
function fir(x: number, bottom: number, size: number): Shape[] {
  const at = (dx: number, dy: number): readonly [number, number] => [x + dx * size, bottom - dy * size];
  return [
    polygon(FIR.trunk, at(-6, 0), at(6, 0), at(6, 22), at(-6, 22)),
    polygon(FIR.tree, at(-44, 18), at(44, 18), at(0, 78)),
    polygon(FIR.tree, at(-34, 50), at(34, 50), at(0, 104)),
    polygon(FIR.tree, at(-24, 82), at(24, 82), at(0, 128)),
    polygon(SNOW, at(-10, 109), at(0, 128), at(10, 109), at(3, 113), at(-3, 107)),
  ];
}

/** Ground over the whole width: the heights of its edge from left to right. */
function hill(fill: number, heights: readonly number[]): Shape {
  const step = WIDTH / (heights.length - 1);
  // A few points between two heights, along a wave.
  const edge = heights.slice(1).flatMap((to, i): (readonly [number, number])[] => {
    const from = heights[i] ?? to;
    return [0, 1, 2, 3, 4, 5].map((part) => {
      const t = part / 6;
      return [(i + t) * step, from + ((to - from) * (1 - Math.cos(Math.PI * t))) / 2];
    });
  });
  return polygon(fill, ...edge, [WIDTH, heights.at(-1) ?? 0], [WIDTH, HEIGHT], [0, HEIGHT]);
}

export const BIG_MOON = { x: 880, y: 335, radius: 170 };

/** Shot 3: the big moon over the snow. */
export function bigMoonShapes(): Shape[] {
  const { x, y, radius } = BIG_MOON;
  const crater = (dx: number, dy: number, size: number): Shape =>
    circle({ x: x + dx, y: y + dy }, size, CRATER, 24);
  return [
    ...starShapes((star) => Math.hypot(star.x - x, star.y - y) > radius + 40, 480),
    { ...circle({ x, y }, radius + 34, CREAM, 64), alpha: 0.07 },
    { ...circle({ x, y }, radius + 16, CREAM, 64), alpha: 0.1 },
    circle({ x, y }, radius, CREAM, 64),
    ...[
      crater(-70, -60, 30),
      crater(52, 74, 38),
      crater(66, -78, 20),
      crater(-48, 82, 18),
      crater(-108, 20, 14),
    ],
    hill(NIGHT_SNOW.far, [560, 585, 560, 590, 570, 592, 556]),
    ...[52, 150, 575, 1010, 1120, 1218].flatMap((left, i) =>
      fir(left, 634 + (i % 2) * 10, 0.75 + (i % 3) * 0.15),
    ),
    hill(NIGHT_SNOW.middle, [618, 612, 622, 630, 620, 632, 622]),
    hill(NIGHT_SNOW.near, [694, 690, 684, 686, 684, 690, 694]),
  ];
}

export interface House {
  /** The middle of the house. */
  readonly x: number;
  /** The top of the roof. */
  readonly ridge: number;
  readonly wall: number;
}

export const HOUSES: readonly House[] = [
  { x: 180, ridge: 408, wall: 0x2c3552 },
  { x: 490, ridge: 386, wall: 0x3a2f4a },
  { x: 800, ridge: 414, wall: 0x27405a },
  { x: 1110, ridge: 392, wall: 0x43303f },
];
const ROOF = { half: 142, height: 126 };
/** From the middle of the house to the middle of its chimney. */
const CHIMNEY_FROM_MIDDLE = 60;

/** The dark opening of the chimney; a present falls into its middle. */
export function openingOf({ x, ridge }: House): Box {
  return { x: x + CHIMNEY_FROM_MIDDLE - 21, y: ridge - 24, width: 42, height: 16 };
}

/** Shot 4: four snowy houses with dark windows. */
export function roofsShapes(): Shape[] {
  return [
    ...starShapes(() => true, 330),
    polygon(
      NIGHT_ROOF,
      ...([
        [0, 520],
        [60, 470],
        [330, 560],
        [345, 462],
        [440, 540],
        [640, 455],
        [760, 560],
        [955, 460],
        [1060, 545],
        [1280, 465],
        [1280, 720],
        [0, 720],
      ] as const),
    ),
    ...HOUSES.flatMap(house),
    hill(NIGHT_SNOW.near, [690, 684, 688, 682, 688, 684, 690]),
  ];
}

function house(one: House): Shape[] {
  const { x, ridge, wall } = one;
  const { half, height } = ROOF;
  const low = ridge + height;
  const opening = openingOf(one);
  /** The edge of the roof at this part of the way down. */
  const edge = (side: -1 | 1, part: number, lower: number): readonly [number, number] => [
    x + side * half * part,
    ridge + height * part + lower,
  ];
  return [
    rect(opening.x - 3, opening.y + 8, opening.width + 6, 90, CHIMNEY),
    oval(opening.x + 21, opening.y + 8, opening.width + 12, opening.height + 8, SNOW),
    oval(opening.x + 21, opening.y + 8, opening.width, opening.height, NIGHT_ROOF),
    rect(x - 112, low - 14, 224, HEIGHT - low + 14, wall),
    polygon(wall, [x, ridge], [x + 112, low - 14], [x - 112, low - 14]),
    ...([-1, 1] as const).map((side) =>
      polygon(
        SNOW,
        [x, ridge - 14],
        edge(side, 0.5, -13),
        edge(side, 1, -6),
        edge(side, 1.02, 6),
        edge(side, 0.84, 12),
        edge(side, 0.62, 8),
        edge(side, 0.42, 14),
        edge(side, 0.2, 9),
        [x, ridge + 16],
      ),
    ),
    ...windowsOf(one).frames,
    ...windowsOf(one).panes(DARK_WINDOW),
  ];
}

/** Two windows of four panes and a round one under the roof. */
function windowsOf({ x, ridge }: House): { frames: Shape[]; panes: (fill: number) => Shape[] } {
  const top = ridge + ROOF.height + 14;
  const attic: ScreenPoint = { x, y: ridge + 76 };
  const lefts = [x - 82, x + 22];
  return {
    frames: [
      ...lefts.map((left) => rect(left - 5, top - 5, 70, 78, CHIMNEY)),
      ...lefts.map((left) => rect(left - 8, top + 71, 76, 7, SNOW)),
      circle(attic, 21, CHIMNEY, 20),
    ],
    panes: (fill) => [
      ...lefts.flatMap((left) =>
        [0, 1, 2, 3].map((i) => rect(left + (i % 2) * 32, top + Math.floor(i / 2) * 36, 28, 32, fill)),
      ),
      circle(attic, 16, fill, 20),
    ],
  };
}

/** The same windows with a light behind them. */
export function lightShapes(one: House): Shape[] {
  return windowsOf(one).panes(GOLD);
}

/** Around all lights of the house. */
export function lightsBox({ x, ridge }: House): Box {
  return { x: x - 82, y: ridge + 60, width: 164, height: ROOF.height + 14 + 68 - 60 };
}

/** The box of a waving arm that points up; it turns around its shoulder at (0, 0). */
export const ARM: Box = { x: -5, y: -30, width: 10, height: 34 };

/** A sleeve and a mitten in the color of the elf, in pixels of the drawing of the elf. */
export function armShapes(color: number): Shape[] {
  return [
    line({ x: 0, y: 3 }, { x: 0, y: -18 }, 8, color),
    circle({ x: 0, y: -24 }, 5, color),
    line({ x: 0, y: -16 }, { x: 0, y: -20 }, 9, CREAM),
  ];
}

/** From (0, 0). */
export const PRESENT: Box = { x: 0, y: 0, width: 26, height: 28 };
const PAPERS = [
  { paper: 0xc74b47, ribbon: GOLD },
  { paper: 0x0080d1, ribbon: CREAM },
  { paper: 0x3a9d5d, ribbon: 0xf97770 },
  { paper: 0x8a5cc7, ribbon: GOLD },
];

export function presentShapes(nth: number): Shape[] {
  const { paper, ribbon } = PAPERS[nth % PAPERS.length] ?? { paper: GOLD, ribbon: CREAM };
  return [
    rect(1, 8, 24, 20, paper),
    rect(11, 8, 4, 20, ribbon),
    rect(1, 16, 24, 4, ribbon),
    polygon(ribbon, [13, 8], [4, 1], [4, 8]),
    polygon(ribbon, [13, 8], [22, 1], [22, 8]),
  ];
}

export const STAR: Box = { x: 0, y: 0, width: 20, height: 20 };

/** A sparkle with four points. */
export function starShape(): Shape[] {
  return [
    polygon(GOLD, [10, 0], [13, 7], [20, 10], [13, 13], [10, 20], [7, 13], [0, 10], [7, 7]),
    circle({ x: 10, y: 10 }, 3, CREAM, 8),
  ];
}
