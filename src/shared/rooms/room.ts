import { isInside, isPositiveInteger, readTile, type GridSize, type Tile } from '../grid/tile';
import { ELF_IDS, type ElfId } from '../lobby/elves';

/** A checked room file from `content/rooms/`. */
export interface Room extends GridSize {
  /** The name of the file without `.json`. */
  readonly id: string;
  /** In pixels of the 1280×720 TV screen. */
  readonly tileWidth: number;
  /** Where every elf stands at Start; all different. */
  readonly startTiles: Readonly<Record<ElfId, Tile>>;
}

type Fields = Record<string, unknown>;

/** Throws an `Error` that says what is wrong; unknown fields are ignored. */
export function parseRoom(id: string, data: unknown): Room {
  if (!isObject(data)) throw new Error('a room must be a JSON object');
  const size = { cols: readSize(data, 'cols'), rows: readSize(data, 'rows') };
  const tileWidth = readSize(data, 'tileWidth');
  return { id, ...size, tileWidth, startTiles: readStartTiles(data.startTiles, size) };
}

function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readSize(data: Fields, field: string): number {
  const value = data[field];
  if (!isPositiveInteger(value)) throw new Error(`${field} must be a positive whole number`);
  return value;
}

function readStartTiles(value: unknown, size: GridSize): Record<ElfId, Tile> {
  if (!isObject(value)) throw new Error('startTiles must be an object');
  const elfOnTile = new Map<string, ElfId>();
  const entries = ELF_IDS.map((elf): [ElfId, Tile] => {
    const name = `startTiles.${elf}`;
    if (value[elf] === undefined) throw new Error(`${name} is missing`);
    const tile = readTile(value[elf]);
    if (tile === null) throw new Error(`${name} must have whole numbers x and y`);
    const place = `(${tile.x}, ${tile.y})`;
    if (!isInside(tile, size)) throw new Error(`${name} ${place} is outside the room`);
    const other = elfOnTile.get(place);
    if (other !== undefined) throw new Error(`startTiles.${other} and ${name} are both ${place}`);
    elfOnTile.set(place, elf);
    return [elf, tile];
  });
  return Object.fromEntries(entries) as Record<ElfId, Tile>;
}
