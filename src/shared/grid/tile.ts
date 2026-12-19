/** A place on the floor; `x` grows to the right and down on the screen, `y` to the left and down. */
export interface Tile {
  readonly x: number;
  readonly y: number;
}

export interface GridSize {
  readonly cols: number;
  readonly rows: number;
}

export function isPositiveInteger(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) > 0;
}

/** Two whole numbers; extra fields are dropped. The tile may be outside a room, see `isInside`. */
export function readTile(value: unknown): Tile | null {
  if (typeof value !== 'object' || value === null) return null;
  const { x, y } = value as Record<string, unknown>;
  return Number.isInteger(x) && Number.isInteger(y) ? { x: x as number, y: y as number } : null;
}

export function isInside({ x, y }: Tile, { cols, rows }: GridSize): boolean {
  return x >= 0 && x < cols && y >= 0 && y < rows;
}
