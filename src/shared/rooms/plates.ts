import { isPositiveInteger, type GridSize, type Tile } from '../grid/tile';
import type { LocalizedText } from '../i18n/localizedText';
import { ELF_IDS, type ElfId } from '../lobby/elves';
import { readFields, readItems, readLocalized, readRoomTile, readText, tileName } from './fields';
import { flagsSetBy, hasTile, type RoomObject } from './objects';

/** In one group; more than elves can never be held. */
export const MAX_PLATES = 6;
export const MAX_HOLD_SECONDS = 10;

/** All shining plates are occupied without a break for some seconds, or are stepped on together. */
export type PlateWay = { readonly holdSeconds: number } | { readonly sameTime: true };

const ELF_COUNTS = [2, 3, 4, 5, 6] as const;
type ElfCount = (typeof ELF_COUNTS)[number];

/** Pressure plates that the elves hold together, as the room file describes them. */
export interface PlateGroup {
  /** Unique among the groups of the room. */
  readonly id: string;
  /** In the order of shining: only the first ones, as many as are needed now. */
  readonly tiles: readonly Tile[];
  /** How many are needed, by the number of elves on the floor. */
  readonly needed: Readonly<Record<ElfCount, number>>;
  readonly way: PlateWay;
  /** Set when the group is done; a group whose flag is set is done. */
  readonly flag: string;
  /** For every player whose elf stands on a shining plate at that moment. */
  readonly message: LocalizedText;
  /** The flag without which all its plates are dark; left out = they shine from the beginning. */
  readonly shinesWhen?: string;
}

/** With one elf, or none, it is 1, so that nobody is stuck when all the others are away. */
export function neededPlates({ needed }: PlateGroup, elves: number): number {
  const count = ELF_COUNTS.find((one) => one === elves);
  return count === undefined ? 1 : needed[count];
}

/** `undefined` = none. Throws an `Error` that names the place and the problem. */
export function readPlates(value: unknown, size: GridSize): PlateGroup[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error('plates must be a list');
  const groups = value.map((item: unknown, i) => readGroup(item, `plates[${i}]`, size));
  refuseSameIds(groups);
  refuseSharedTiles(groups);
  return groups;
}

function readGroup(value: unknown, place: string, size: GridSize): PlateGroup {
  const fields = readFields(value, place, ['id', 'tiles', 'needed', 'way', 'flag', 'message', 'shinesWhen']);
  const id = readText(fields.id, `${place}.id`);
  const tiles = readItems(fields.tiles, `${place}.tiles`, (item, itemPlace) =>
    readRoomTile(item, itemPlace, size),
  );
  if (tiles.length > MAX_PLATES) {
    throw new Error(`${place}.tiles has ${tiles.length} plates, and the most is ${MAX_PLATES}`);
  }
  return {
    ...{ id, tiles },
    needed: readNeeded(fields.needed, `${place}.needed`, tiles.length),
    way: readWay(fields.way, `${place}.way`),
    flag: readText(fields.flag, `${place}.flag`),
    message: readLocalized(fields.message, `${place}.message`),
    ...(fields.shinesWhen === undefined
      ? {}
      : { shinesWhen: readText(fields.shinesWhen, `${place}.shinesWhen`) }),
  };
}

/** Never fewer with more elves, or a player who disappears would make the room harder. */
function readNeeded(value: unknown, place: string, plates: number): PlateGroup['needed'] {
  const fields = readFields(value, place, ELF_COUNTS.map(String));
  let before = 0;
  const entries = ELF_COUNTS.map((elves) => {
    const needed = fields[elves];
    const name = `${place}.${elves}`;
    if (needed === undefined) throw new Error(`${name} is missing`);
    if (!isPositiveInteger(needed) || needed < 2 || needed > elves) {
      throw new Error(`${name} must be a whole number from 2 to ${elves}`);
    }
    if (needed > plates) throw new Error(`${name} is ${needed}, but the group has only ${plates} plates`);
    if (needed < before) throw new Error(`${name} is ${needed}, less than for ${elves - 1} elves`);
    before = needed;
    return [elves, needed];
  });
  return Object.fromEntries(entries) as PlateGroup['needed'];
}

function readWay(value: unknown, place: string): PlateWay {
  const { holdSeconds, sameTime } = readFields(value, place, ['holdSeconds', 'sameTime']);
  if ((holdSeconds === undefined) === (sameTime === undefined)) {
    throw new Error(`${place} must have either holdSeconds or sameTime`);
  }
  if (holdSeconds === undefined) {
    if (sameTime !== true) throw new Error(`${place}.sameTime must be true`);
    return { sameTime };
  }
  if (!isPositiveInteger(holdSeconds) || holdSeconds > MAX_HOLD_SECONDS) {
    throw new Error(`${place}.holdSeconds must be a whole number from 1 to ${MAX_HOLD_SECONDS}`);
  }
  return { holdSeconds };
}

function refuseSameIds(groups: readonly PlateGroup[]): void {
  groups.forEach(({ id }, i) => {
    const first = groups.findIndex((other) => other.id === id);
    if (first !== i) throw new Error(`plates[${first}] and plates[${i}] have the same id "${id}"`);
  });
}

function refuseSharedTiles(groups: readonly PlateGroup[]): void {
  const owners = new Map<string, string>();
  forEachPlate(groups, (tile, place) => {
    const name = tileName(tile);
    const owner = owners.get(name);
    if (owner !== undefined) throw new Error(`${owner} and ${place} are both ${name}`);
    owners.set(name, place);
  });
}

/** A group that waits for a flag must get it from an object or from another group, or it would stay dark. */
export function refuseNeverShining(groups: readonly PlateGroup[], objects: readonly RoomObject[]): void {
  const byObjects = flagsSetBy(objects);
  groups.forEach(({ shinesWhen }, i) => {
    if (shinesWhen === undefined || byObjects.has(shinesWhen)) return;
    if (groups.some(({ flag }, j) => j !== i && flag === shinesWhen)) return;
    throw new Error(`plates[${i}].shinesWhen: nothing else in the room sets the flag "${shinesWhen}"`);
  });
}

/** An elf must be able to step on every plate, and none may stand on one at Start. */
export function refuseCoveredPlates(
  groups: readonly PlateGroup[],
  objects: readonly RoomObject[],
  startTiles: Readonly<Record<ElfId, Tile>>,
): void {
  forEachPlate(groups, (tile, place) => {
    const i = objects.findIndex(({ blocks, tiles }) => blocks && hasTile(tiles, tile));
    if (i !== -1) throw new Error(`objects[${i}] blocks ${place} ${tileName(tile)}`);
    const elf = ELF_IDS.find((one) => hasTile([startTiles[one]], tile));
    if (elf !== undefined) throw new Error(`${place} ${tileName(tile)} is also startTiles.${elf}`);
  });
}

function forEachPlate(groups: readonly PlateGroup[], check: (tile: Tile, place: string) => void): void {
  groups.forEach(({ tiles }, i) => tiles.forEach((tile, j) => check(tile, `plates[${i}].tiles[${j}]`)));
}
