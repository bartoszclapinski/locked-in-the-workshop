import type { ScreenPoint } from '../../shared/iso/iso';

/** After this time nothing moves any more. */
export const FLIGHT_MS = 8000;
/** The box of the sleigh with Santa and the reindeer. */
export const SLEIGH = { width: 300, height: 90 };

// The top left corner of the box flies along a curve: from the first point to the last one, towards the middle one.
const FROM = { x: -340, y: 220 };
const OVER = { x: 330, y: 40 };
const TO = { x: 500, y: 140 };

/** Where the top left corner of the sleigh is, so long after the ending came on the screen. */
export function sleighAt(elapsedMs: number): ScreenPoint {
  const left = 1 - Math.min(Math.max(elapsedMs / FLIGHT_MS, 0), 1);
  // Slower and slower.
  const t = 1 - left * left;
  const on = (axis: 'x' | 'y'): number =>
    (1 - t) ** 2 * FROM[axis] + 2 * t * (1 - t) * OVER[axis] + t ** 2 * TO[axis];
  return { x: on('x'), y: on('y') };
}
