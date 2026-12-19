import type { Tile } from '../grid/tile';

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

export interface Projection {
  /** Where the corner (0, 0) of the floor is. */
  readonly origin: ScreenPoint;
  /** In pixels; the height of a tile is half of it. */
  readonly tileWidth: number;
}

/** `x` and `y` are corners of tiles (also fractions), `z` is the height above the floor in pixels. */
export function project({ origin, tileWidth }: Projection, x: number, y: number, z = 0): ScreenPoint {
  return {
    x: origin.x + ((x - y) * tileWidth) / 2,
    y: origin.y + ((x + y) * tileWidth) / 4 - z,
  };
}

export function tileCentre(projection: Projection, { x, y }: Tile): ScreenPoint {
  return project(projection, x + 0.5, y + 0.5);
}

/** A new list, from the farthest to the closest: smaller `x + y` first, then smaller `x`. */
export function inDrawingOrder<T extends { readonly tile: Tile }>(items: readonly T[]): T[] {
  return [...items].sort(({ tile: a }, { tile: b }) => a.x + a.y - (b.x + b.y) || a.x - b.x);
}
