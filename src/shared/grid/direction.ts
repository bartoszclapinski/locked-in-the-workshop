import type { Tile } from './tile';

/** The four arrows of the D-pad, clockwise from the upper right, as seen on the TV. */
export const DIRECTIONS = ['ne', 'se', 'sw', 'nw'] as const;
export type Direction = (typeof DIRECTIONS)[number];

const STEPS: Readonly<Record<Direction, Tile>> = {
  ne: { x: 0, y: -1 },
  se: { x: 1, y: 0 },
  sw: { x: 0, y: 1 },
  nw: { x: -1, y: 0 },
};

export function isDirection(value: unknown): value is Direction {
  return (DIRECTIONS as readonly unknown[]).includes(value);
}

/** The next tile in this direction; it may be outside the room. */
export function neighbour({ x, y }: Tile, dir: Direction): Tile {
  const step = STEPS[dir];
  return { x: x + step.x, y: y + step.y };
}
