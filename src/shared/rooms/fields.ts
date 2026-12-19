// Strict reading of a room file. Every error names the place, e.g. `objects[2].tiles[0]`.

import { isInside, readTile, type GridSize, type Tile } from '../grid/tile';
import { localizedTextProblem, type LocalizedText } from '../i18n/localizedText';

export type Fields = Readonly<Record<string, unknown>>;

export function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Refuses a field that is not on the list: a typo in an optional field would silently change a puzzle. */
export function readFields(value: unknown, place: string, known: readonly string[]): Fields {
  if (!isFields(value)) throw new Error(`${place} must be an object`);
  refuseUnknown(value, `${place}.`, known);
  return value;
}

/** `prefix` goes before the name of the field; it is empty for the room itself. */
export function refuseUnknown(fields: Fields, prefix: string, known: readonly string[]): void {
  const unknown = Object.keys(fields).find((field) => !known.includes(field));
  if (unknown !== undefined) throw new Error(`${prefix}${unknown} is not a known field`);
}

export function readText(value: unknown, place: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${place} must be a text that is not empty`);
  }
  return value;
}

/** The field `type`, which says what the rest of the object is. */
export function readType(value: unknown, place: string): unknown {
  if (!isFields(value)) throw new Error(`${place} must be an object`);
  return value.type;
}

export function readLocalized(value: unknown, place: string): LocalizedText {
  const problem = localizedTextProblem(value);
  if (problem !== null) throw new Error(`${place}: ${problem}`);
  return value as LocalizedText;
}

/** At least one item. */
export function readItems<T>(
  value: unknown,
  place: string,
  readItem: (item: unknown, place: string) => T,
): T[] {
  if (!Array.isArray(value) || value.length === 0)
    throw new Error(`${place} must be a list that is not empty`);
  return value.map((item: unknown, i) => readItem(item, `${place}[${i}]`));
}

export function readRoomTile(value: unknown, place: string, size: GridSize): Tile {
  const tile = readTile(value);
  if (tile === null) throw new Error(`${place} must have whole numbers x and y`);
  readFields(value, place, ['x', 'y']);
  if (!isInside(tile, size)) throw new Error(`${place} ${tileName(tile)} is outside the room`);
  return tile;
}

export function tileName({ x, y }: Tile): string {
  return `(${x}, ${y})`;
}
