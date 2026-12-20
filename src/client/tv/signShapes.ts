import type { ScreenPoint } from '../../shared/iso/iso';
import type { ObjectSign } from '../../shared/rooms/objects';
import { palette } from '../common/palette';
import { circle, line, round } from './isoBox';
import type { Shape } from './roomShapes';

// Signs instead of names, so that players with two languages can talk about the same thing. Round on the screen, so that
// they can be read from the sofa. Each has its own shape, not only its own color.

const PLATE = { rim: 0x3c2111, inside: 0x1c2440 };
const COLORS = { nose: 0xe64343, noseLight: 0xffd9cf, heart: 0xf2565b, sun: 0xffa928, drop: 0x58b7ff };

export const SIGN_RADIUS = 22;

export function signPlate(centre: ScreenPoint, sign: ObjectSign): Shape[] {
  const disc = (radius: number, fill: number): Shape =>
    round((dx, dy) => ({ x: centre.x + dx * radius, y: centre.y + dy * radius }), fill, 28);
  return [disc(SIGN_RADIUS, PLATE.rim), disc(SIGN_RADIUS - 2.5, PLATE.inside), ...SIGNS[sign](centre)];
}

const SIGNS: Record<ObjectSign, (centre: ScreenPoint) => Shape[]> = {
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
};
