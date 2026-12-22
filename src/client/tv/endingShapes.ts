import type { ScreenPoint } from '../../shared/iso/iso';
import { palette } from '../common/palette';
import { PICTURE_BOTTOM } from './endingLayout';
import { circle, rect, round } from './isoBox';
import type { Shape } from './roomShapes';
import { HEIGHT, WIDTH } from './screen';

// The picture of the ending. Not from the design, which has none; its colors are.

export const MOON = { x: 900, y: 140, radius: 50 };
/** The roofs; also behind the texts, so that cream and gold can be read. */
export const NIGHT_ROOF = 0x0b1120;

const GOLD = palette.gold.hex;
const CREAM = palette.cream.hex;
export const SNOW = 0xdde4ee;
export const CHIMNEY = 0x2a2330;
const WINDOW = { frame: 0x3b2a24, light: GOLD };
export const CRATER = 0xe3dccb;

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
    ...starShapes(({ x, y }) => Math.hypot(x - MOON.x, y - MOON.y) > MOON.radius + 25),
    round((dx, dy) => ({ x: MOON.x + dx * MOON.radius, y: MOON.y + dy * MOON.radius }), CREAM, 48),
    circle({ x: MOON.x - 18, y: MOON.y - 12 }, 9, CRATER),
    circle({ x: MOON.x + 14, y: MOON.y + 16 }, 12, CRATER),
    circle({ x: MOON.x + 18, y: MOON.y - 20 }, 6, CRATER),
    ...ROOFS.flatMap(roof),
    rect(0, PICTURE_BOTTOM - 1, WIDTH, HEIGHT - PICTURE_BOTTOM + 1, NIGHT_ROOF),
  ];
}

/** Scattered over the sky, but always in the same places and only where the sky `isFree`; `depth` is its height. */
export function starShapes(isFree: (star: ScreenPoint) => boolean, depth = 236): Shape[] {
  return Array.from({ length: STARS }, (_, i) => ({
    ...{ x: (i * 397 + 61) % WIDTH, y: 14 + ((i * 131 + (i % 7) * 23) % depth) },
    radius: 1.2 + (i % 4) * 0.5,
    alpha: 0.45 + (i % 3) * 0.2,
  }))
    .filter(isFree)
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
    rect(chimney.x, chimney.y, 22, 46, CHIMNEY),
    rect(chimney.x - 3, chimney.y - 6, 28, 7, SNOW),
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
