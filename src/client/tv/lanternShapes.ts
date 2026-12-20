import type { ScreenPoint } from '../../shared/iso/iso';
import { line, round } from './isoBox';
import type { Shape } from './roomShapes';

// Not from the design. All sizes are in widths of the lantern, heights from its lowest point.

const METAL = { dark: 0x2f3a47, light: 0x5d6b7b };
const GLASS = 0xffefb4;
const FLAME = { outside: 0xf59a23, inside: 0xfff2a0 };

const BASE = { x: 0.5, y: 0.17 };

/** As wide as a parcel and with its lowest point at the same height. `middle` is the middle of its bottom. */
export function lantern(middle: ScreenPoint, width: number): Shape[] {
  // The lowest corner of a parcel is a quarter of the width below its middle.
  const at = (x: number, height: number): ScreenPoint => ({
    x: middle.x + x * width,
    y: middle.y + (0.25 - height) * width,
  });
  const base = (height: number, size: number, fill: number): Shape =>
    round((cos, sin) => at(cos * BASE.x * size, height - sin * BASE.y * size), fill, 20);
  const flame = (size: number, fill: number): Shape => ({
    points: [
      ...[at(0, 0.36 + 0.42 * size), at(0.12 * size, 0.36 + 0.18 * size), at(0.08 * size, 0.36)],
      ...[at(-0.08 * size, 0.36), at(-0.12 * size, 0.36 + 0.18 * size)],
    ],
    fill,
  });
  const bar = (side: -1 | 1): Shape =>
    line(at(side * 0.31, 0.24), at(side * 0.27, 0.84), 0.06 * width, METAL.dark);
  return [
    ...handle(at, width),
    base(BASE.y, 1, METAL.dark),
    base(BASE.y + 0.07, 0.86, METAL.light),
    { points: [at(-0.31, 0.24), at(0.31, 0.24), at(0.27, 0.84), at(-0.27, 0.84)], fill: GLASS },
    flame(1.1, FLAME.outside),
    flame(0.65, FLAME.inside),
    ...[bar(-1), bar(1)],
    { points: [at(-0.38, 0.82), at(0.38, 0.82), at(0.14, 1.02), at(-0.14, 1.02)], fill: METAL.dark },
    { points: [at(-0.38, 0.82), at(0.02, 0.82), at(-0.02, 1.02), at(-0.14, 1.02)], fill: METAL.light },
  ];
}

/** An arch of straight pieces over the roof. */
function handle(at: (x: number, height: number) => ScreenPoint, width: number): Shape[] {
  const points = Array.from({ length: 9 }, (_, i) => {
    const angle = (i / 8) * Math.PI;
    return at(Math.cos(angle) * 0.24, 0.96 + Math.sin(angle) * 0.28);
  });
  return points.slice(1).flatMap((to, i) => {
    const from = points[i];
    return from ? [line(from, to, 0.06 * width, METAL.dark)] : [];
  });
}
