import type { ScreenPoint } from '../../shared/iso/iso';
import type { ObjectSign, ToySign } from '../../shared/rooms/objects';
import { palette } from '../common/palette';
import { circle, line, round } from './isoBox';
import type { Shape } from './roomShapes';
import { isToySign } from './toyShapes';

// Signs instead of names, so that players with two languages can talk about the same thing. Round on the screen, so that
// they can be read from the sofa. Each has its own shape, not only its own color.

/**
 * Dark with a colored sign on valves and reindeer; cream with a dark one on cabinets, so that they differ by shape, and a
 * little smaller, because the cabinets stand side by side.
 */
export type PlateTone = 'dark' | 'cream';
const PLATES: Record<PlateTone, { rim: number; inside: number; ink?: number; scale: number }> = {
  // Without `ink` a sign keeps its own colors and its full size.
  dark: { rim: 0x3c2111, inside: 0x1c2440, scale: 1 },
  cream: { rim: 0x513721, inside: palette.cream.hex, ink: 0x1b2130, scale: 0.85 },
};
const COLORS = {
  ...{ nose: 0xe64343, noseLight: 0xffd9cf, heart: 0xf2565b, sun: 0xffa928, drop: 0x58b7ff },
  ...{ mitten: 0xe64343, cuff: 0xffffff, snowflake: 0xbfe6ff },
};

export const SIGN_RADIUS = 22;

export function plateRadius(tone: PlateTone): number {
  return SIGN_RADIUS * PLATES[tone].scale;
}

/** Nothing for the sign of a toy: that is the toy itself. */
export function signPlate(centre: ScreenPoint, sign: ObjectSign, tone: PlateTone = 'dark'): Shape[] {
  if (isToySign(sign)) return [];
  const { rim, inside, ink, scale } = PLATES[tone];
  const disc = (radius: number, fill: number): Shape =>
    round((dx, dy) => ({ x: centre.x + dx * radius, y: centre.y + dy * radius }), fill, 28);
  return [
    disc(SIGN_RADIUS * scale, rim),
    disc((SIGN_RADIUS - 2.5) * scale, inside),
    ...(ink === undefined ? SIGNS[sign](centre) : inkSign(centre, sign, scale, ink)),
  ];
}

/** A sign without a plate, all in one color; nothing for the sign of a toy, as above. */
export function inkSign(centre: ScreenPoint, sign: ObjectSign, scale: number, ink: number): Shape[] {
  if (isToySign(sign)) return [];
  return SIGNS[sign](centre).map(({ points }) => ({
    points: points.map(({ x, y }) => ({
      x: centre.x + (x - centre.x) * scale,
      y: centre.y + (y - centre.y) * scale,
    })),
    fill: ink,
  }));
}

const SIGNS: Record<Exclude<ObjectSign, ToySign>, (centre: ScreenPoint) => Shape[]> = {
  star: ({ x, y }) => {
    const points = Array.from({ length: 10 }, (_, k) => {
      const radius = k % 2 === 0 ? 16 : 6.8;
      const angle = (k / 10) * 2 * Math.PI - Math.PI / 2;
      return { x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius };
    });
    return [{ points, fill: palette.gold.hex }];
  },
  // A crescent: along the outer edge, and back along the inner one.
  moon: ({ x, y }) => {
    const arc = (dx: number, radius: number, from: number, to: number): ScreenPoint[] =>
      Array.from({ length: 13 }, (_, k) => {
        const angle = from + ((to - from) * k) / 12;
        return { x: x + dx + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius };
      });
    const [outer, inner] = [arc(1, 15, 0.9, 2 * Math.PI - 0.9), arc(7.2, 12.2, 2 * Math.PI - 1.3, 1.3)];
    return [{ points: [...outer, ...inner], fill: palette.cream.hex }];
  },
  bell: ({ x, y }) => {
    const half = [
      [3, -12],
      [7, -8],
      [8.5, 2],
      [13, 8],
    ] as const;
    const points = [
      ...half.map(([dx, dy]) => ({ x: x + dx, y: y + dy })),
      ...[...half].reverse().map(([dx, dy]) => ({ x: x - dx, y: y + dy })),
    ];
    return [
      circle({ x, y: y - 12.5 }, 3, palette.gold.hex),
      { points, fill: palette.gold.hex },
      circle({ x, y: y + 11 }, 3.8, palette.gold.hex),
    ];
  },
  nose: ({ x, y }) => [
    circle({ x, y }, 12, COLORS.nose),
    circle({ x: x - 4, y: y - 4.5 }, 3, COLORS.noseLight),
  ],
  heart: ({ x, y }) => {
    const points = Array.from({ length: 28 }, (_, k) => {
      const t = (k / 28) * 2 * Math.PI;
      const up = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      return { x: x + 14.5 * Math.sin(t) ** 3, y: y - 0.9 * up };
    });
    return [{ points, fill: COLORS.heart }];
  },
  sun: ({ x, y }) => [
    circle({ x, y }, 7.5, COLORS.sun),
    ...Array.from({ length: 8 }, (_, k) => {
      const angle = (k / 8) * 2 * Math.PI;
      const at = (radius: number) => ({ x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius });
      return line(at(10), at(16.5), 3.4, COLORS.sun);
    }),
  ],
  // From its tip around the round part.
  drop: ({ x, y }) => {
    const around = Array.from({ length: 19 }, (_, k) => {
      const angle = -0.5 + (k / 18) * (Math.PI + 1);
      return { x: x + Math.cos(angle) * 10, y: y + 5 + Math.sin(angle) * 10 };
    });
    return [{ points: [{ x, y: y - 16.5 }, ...around], fill: COLORS.drop }];
  },
  // A hand with a thumb on the left, and a cuff below it with a gap, so that the cuff is seen also in one color.
  mitten: ({ x, y }) => {
    const oval = (dx: number, dy: number, width: number, height: number, tilt: number): Shape =>
      round(
        (cos, sin) => ({
          x: x + dx + cos * width * Math.cos(tilt) - sin * height * Math.sin(tilt),
          y: y + dy + cos * width * Math.sin(tilt) + sin * height * Math.cos(tilt),
        }),
        COLORS.mitten,
        20,
      );
    const cuff = [
      { x: x - 8.5, y: y + 8.5 },
      { x: x + 9.5, y: y + 8.5 },
      { x: x + 9.5, y: y + 15 },
      { x: x - 8.5, y: y + 15 },
    ];
    return [oval(1, -4, 8.5, 10.5, 0), oval(-8, 0.5, 4.2, 7, -0.6), { points: cuff, fill: COLORS.cuff }];
  },
  // Six arms with two short branches near each tip, and no disc in the middle, unlike the sun.
  snowflake: ({ x, y }) =>
    Array.from({ length: 6 }, (_, k) => {
      const angle = (k / 6) * 2 * Math.PI - Math.PI / 2;
      const at = (radius: number, turn = 0) => ({
        x: x + Math.cos(angle + turn) * radius,
        y: y + Math.sin(angle + turn) * radius,
      });
      const fork = at(10.5);
      const branch = (side: -1 | 1) => ({
        x: fork.x + Math.cos(angle + side * 0.8) * 5.5,
        y: fork.y + Math.sin(angle + side * 0.8) * 5.5,
      });
      return [
        line({ x, y }, at(17), 2.6, COLORS.snowflake),
        line(fork, branch(-1), 2.2, COLORS.snowflake),
        line(fork, branch(1), 2.2, COLORS.snowflake),
      ];
    }).flat(),
};
