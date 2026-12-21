import { box, sized, type At } from './isoBox';
import type { Shape } from './roomShapes';
import { inkSign } from './signShapes';

// The Christmas tree, in the colors of file 01, but with pointed branches and a real star instead of its boxes.

const TRUNK = { left: 0x5c3824, right: 0x45240f, top: 0x76513c, edge: 0x250700 };
/** From the lowest: the width in tiles, and where they start and end, in pixels above the floor. */
const BRANCHES = [
  { width: 0.92, from: 12, to: 78, left: 0x0f6a31, right: 0x00531b, edge: 0x003200 },
  { width: 0.74, from: 44, to: 102, left: 0x137738, right: 0x005f21, edge: 0x003d00 },
  { width: 0.54, from: 74, to: 124, left: 0x258343, right: 0x006b2d, edge: 0x004908 },
] as const;
/** `scale` is a part of the size of the star on the signs. */
const STAR = { above: 128, scale: 0.56, fill: 0xffe271, edge: 0xaf8500 };

export function tree(at: At): Shape[] {
  const star = inkSign(at(0.5, 0.5, STAR.above), 'star', STAR.scale, STAR.fill);
  return [
    ...box(at, sized(0.4, 0.4, 0.2, 0.2, 16, 0), TRUNK),
    ...BRANCHES.flatMap((row) => branches(at, row)),
    ...star.map((shape) => ({ ...shape, stroke: STAR.edge })),
  ];
}

/** The two visible sides of a pyramid. */
function branches(at: At, { width, from, to, left, right, edge }: (typeof BRANCHES)[number]): Shape[] {
  const [back, front] = [0.5 - width / 2, 0.5 + width / 2];
  const [top, corner] = [at(0.5, 0.5, to), at(front, front, from)];
  return [
    { points: [at(back, front, from), corner, top], fill: left, stroke: edge },
    { points: [corner, at(front, back, from), top], fill: right, stroke: edge },
  ];
}
