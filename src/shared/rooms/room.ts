import { isPositiveInteger, type GridSize, type Tile } from '../grid/tile';
import { ELF_IDS, type ElfId } from '../lobby/elves';
import type { Level } from '../lobby/level';
import { refuseWrongClearFlags } from './clearedFlags';
import { refuseWrongDark } from './dark';
import { readDrawnCodes, refuseWrongUses, type DrawnCode } from './drawnCodes';
import { isFields, readFields, readRoomTile, readText, refuseUnknown, tileName, type Fields } from './fields';
import {
  itemsInRoom,
  readRoomItems,
  refuseCoveredItems,
  refuseWrongPlaces,
  type ItemInFile,
  type RoomItem,
} from './items';
import { readLevels, withChanges } from './levels';
import { hasTile, readObjects, type RoomObject } from './objects';
import { readPlates, refuseCoveredPlates, type PlateGroup } from './plates';
import { refuseEndlessWaiting } from './waiting';

/** A checked room file from `content/rooms/`. */
export interface Room extends GridSize {
  /** The name of the file without `.json`. */
  readonly id: string;
  /** In pixels of the 1280×720 TV screen. */
  readonly tileWidth: number;
  /** Where every elf stands at Start; all different and none under a blocking object. */
  readonly startTiles: Readonly<Record<ElfId, Tile>>;
  /** On their starting tiles (see `roomNow`), in the order in which Action looks for one to use. */
  readonly objects: readonly RoomObject[];
  /** The codes that are different in every game; `roomNow` draws them. */
  readonly drawnCodes: readonly DrawnCode[];
  /** Groups of pressure plates; no object that blocks and no starting tile is on any of them. */
  readonly plates: readonly PlateGroup[];
  /** In the room on this level, on their starting tiles. */
  readonly items: readonly RoomItem[];
  /** The flag until which the room is dark, so that elves need the light of the lantern; left out = it never is. */
  readonly darkUntil?: string;
}

/**
 * The room on the asked level. Throws an `Error` that says where and what is wrong; an unknown field is wrong too. The
 * room itself, which is Normal, is always checked first, so its mistakes are not blamed on a level.
 */
export function parseRoom(id: string, data: unknown, level: Level = 'normal'): Room {
  if (!isFields(data)) throw new Error('a room must be a JSON object');
  refuseUnknown(data, '', [
    ...[
      'cols',
      'rows',
      'tileWidth',
      'startTiles',
      'objects',
      'drawnCodes',
      'plates',
      'items',
      'levels',
      'darkUntil',
    ],
  ]);
  const normal = readRoom(id, data);
  const idsOf = (all: readonly { readonly id: string }[]): string[] => all.map((one) => one.id);
  const changes = readLevels(data.levels, {
    objects: idsOf(normal.objects),
    plates: idsOf(normal.plates),
    // Already checked, and `normal` has only those that are in the room.
    items: idsOf((data.items ?? []) as ItemInFile[]),
    lantern: normal.items.find(({ look }) => look === 'lantern')?.id,
  });
  if (level === 'normal') return normal;
  try {
    return readRoom(id, withChanges(data, changes[level]));
  } catch (err) {
    throw new Error(`levels.${level}: ${(err as Error).message}`, { cause: err });
  }
}

function readRoom(id: string, data: Fields): Room {
  const size = { cols: readSize(data, 'cols'), rows: readSize(data, 'rows') };
  const tileWidth = readSize(data, 'tileWidth');
  const startTiles = readStartTiles(data.startTiles, size);
  const drawnCodes = readDrawnCodes(data.drawnCodes);
  const plates = readPlates(data.plates, size);
  const flagsOfPlates = plates.map(({ flag }) => flag);
  const objects = readObjects(data.objects, size, flagsOfPlates);
  const items = readRoomItems(data.items, size);
  refuseBlockedStart(startTiles, objects);
  refuseEndlessWaiting(plates, objects);
  const darkUntil = data.darkUntil === undefined ? undefined : readText(data.darkUntil, 'darkUntil');
  refuseWrongDark({ darkUntil, objects, plates, items });
  refuseWrongClearFlags(objects, plates, darkUntil);
  refuseCoveredPlates(plates, objects, startTiles);
  refuseCoveredItems(items, objects, plates, startTiles);
  refuseWrongPlaces(objects, items);
  refuseWrongUses(drawnCodes, objects);
  return {
    ...{ id, ...size, tileWidth, startTiles, objects, drawnCodes, plates },
    items: itemsInRoom(items),
    ...(darkUntil === undefined ? {} : { darkUntil }),
  };
}

function readSize(data: Fields, field: string): number {
  const value = data[field];
  if (!isPositiveInteger(value)) throw new Error(`${field} must be a positive whole number`);
  return value;
}

function readStartTiles(value: unknown, size: GridSize): Record<ElfId, Tile> {
  const fields = readFields(value, 'startTiles', ELF_IDS);
  const elfOnTile = new Map<string, ElfId>();
  const entries = ELF_IDS.map((elf): [ElfId, Tile] => {
    const name = `startTiles.${elf}`;
    if (fields[elf] === undefined) throw new Error(`${name} is missing`);
    const tile = readRoomTile(fields[elf], name, size);
    const place = tileName(tile);
    const other = elfOnTile.get(place);
    if (other !== undefined) throw new Error(`startTiles.${other} and ${name} are both ${place}`);
    elfOnTile.set(place, elf);
    return [elf, tile];
  });
  return Object.fromEntries(entries) as Record<ElfId, Tile>;
}

function refuseBlockedStart(startTiles: Room['startTiles'], objects: readonly RoomObject[]): void {
  for (const elf of ELF_IDS) {
    const tile = startTiles[elf];
    const i = objects.findIndex(({ blocks, tiles }) => blocks && hasTile(tiles, tile));
    if (i !== -1) throw new Error(`objects[${i}] blocks startTiles.${elf} ${tileName(tile)}`);
  }
}
