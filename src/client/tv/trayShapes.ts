import type { At } from './isoBox';
import type { Shape } from './roomShapes';

// A long light strip on the floor, like baking paper: it joins what lies on it into one row. Not from the design.

const PAPER = 0xd9cbb8;
/** How far it sticks out of its tiles, in tiles. Two trays with one row of tiles between them do not touch. */
const MARGIN = 0.15;

/** The tiles go along `x`. */
export function tray(at: At, count: number): Shape[] {
  const [near, right, front] = [-MARGIN, count + MARGIN, 1 + MARGIN];
  return [{ points: [at(near, near), at(right, near), at(right, front), at(near, front)], fill: PAPER }];
}
