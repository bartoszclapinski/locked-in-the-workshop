import { DIRECTIONS, neighbour } from '../grid/direction';
import { isInside, type GridSize, type Tile } from '../grid/tile';
import type { LocalizedText } from '../i18n/localizedText';
import { readCloseUps, type CloseUp } from './closeUps';
import type { Condition } from './conditions';
import {
  readFields,
  readItems,
  readLocalized,
  readRoomTile,
  readText,
  tileName,
  type Fields,
} from './fields';
import { readRules, type Rule } from './rules';

/** What the TV can draw. */
export const OBJECT_LOOKS = [
  'tree',
  'conveyor',
  'table',
  'runeBoard',
  'present',
  'shaft',
  'safe',
  'door',
  'crate',
] as const;
export type ObjectLook = (typeof OBJECT_LOOKS)[number];

export interface RoomObject {
  /** Unique in the room. */
  readonly id: string;
  readonly look: ObjectLook;
  /** At least one; for something on a wall the floor in front of it. The shape is drawn from the first one. */
  readonly tiles: readonly Tile[];
  /** Whether it keeps the elves away from its `tiles`. */
  readonly blocks: boolean;
  /** The tiles from which an elf can use it. */
  readonly useFrom: readonly Tile[];
  /** What Action does; empty = nothing to use. */
  readonly rules: readonly Rule[];
  /** For "Next to you" on the phone; `null` exactly when there are no close-ups. */
  readonly name: LocalizedText | null;
  /** What the Magnifier shows; empty = nothing to look at. */
  readonly closeUps: readonly CloseUp[];
}

export function isObjectLook(value: unknown): value is ObjectLook {
  return (OBJECT_LOOKS as readonly unknown[]).includes(value);
}

/** Throws an `Error` that names the place and the problem. */
export function readObjects(value: unknown, size: GridSize): RoomObject[] {
  if (!Array.isArray(value)) throw new Error('objects must be a list');
  const objects = value.map((item: unknown, i) => readObject(item, `objects[${i}]`, size));
  refuseSameIds(objects);
  refuseSharedBlockedTiles(objects);
  refuseFlagsNobodySets(objects);
  return objects;
}

export function isBlocked(objects: readonly RoomObject[], tile: Tile): boolean {
  return objects.some(({ blocks, tiles }) => blocks && hasTile(tiles, tile));
}

/** The first object with rules that can be used from the tile. */
export function objectInReach(objects: readonly RoomObject[], tile: Tile): RoomObject | null {
  return objects.find(({ rules, useFrom }) => rules.length > 0 && hasTile(useFrom, tile)) ?? null;
}

/** The first object with close-ups that can be used from the tile. */
export function objectToInspect(objects: readonly RoomObject[], tile: Tile): RoomObject | null {
  return objects.find(({ closeUps, useFrom }) => closeUps.length > 0 && hasTile(useFrom, tile)) ?? null;
}

const FIELDS = ['id', 'look', 'tiles', 'blocks', 'useFrom', 'rules', 'name', 'closeUps'];

function readObject(value: unknown, place: string, size: GridSize): RoomObject {
  const fields = readFields(value, place, FIELDS);
  const { look, blocks } = fields;
  const id = readText(fields.id, `${place}.id`);
  if (!isObjectLook(look)) throw new Error(`${place}.look is not a known look: ${JSON.stringify(look)}`);
  if (typeof blocks !== 'boolean') throw new Error(`${place}.blocks must be true or false`);
  const readTiles = (list: unknown, name: string): Tile[] =>
    readItems(list, `${place}.${name}`, (item, itemPlace) => readRoomTile(item, itemPlace, size));
  const tiles = readTiles(fields.tiles, 'tiles');
  const useFrom =
    fields.useFrom === undefined ? tilesNextTo(tiles, size) : readTiles(fields.useFrom, 'useFrom');
  const rules = fields.rules === undefined ? [] : readRules(fields.rules, `${place}.rules`);
  return { id, look, tiles, blocks, useFrom, rules, ...readLookingAt(fields, place) };
}

/** The name and the close-ups: both or neither. */
function readLookingAt({ name, closeUps }: Fields, place: string): Pick<RoomObject, 'name' | 'closeUps'> {
  if (name === undefined && closeUps === undefined) return { name: null, closeUps: [] };
  if (closeUps === undefined) throw new Error(`${place}.closeUps is missing, but the object has a name`);
  if (name === undefined) throw new Error(`${place}.name is missing, but the object has close-ups`);
  return {
    name: readLocalized(name, `${place}.name`),
    closeUps: readCloseUps(closeUps, `${place}.closeUps`),
  };
}

/** One step away, not diagonally, inside the room. */
function tilesNextTo(tiles: readonly Tile[], size: GridSize): Tile[] {
  const around = tiles.flatMap((tile) => DIRECTIONS.map((dir) => neighbour(tile, dir)));
  return around.filter(
    (tile, i) => isInside(tile, size) && !hasTile(tiles, tile) && !hasTile(around.slice(0, i), tile),
  );
}

function hasTile(tiles: readonly Tile[], { x, y }: Tile): boolean {
  return tiles.some((tile) => tile.x === x && tile.y === y);
}

function refuseSameIds(objects: readonly RoomObject[]): void {
  objects.forEach(({ id }, i) => {
    const first = objects.findIndex((other) => other.id === id);
    if (first !== i) throw new Error(`objects[${first}] and objects[${i}] have the same id "${id}"`);
  });
}

function refuseSharedBlockedTiles(objects: readonly RoomObject[]): void {
  const owners = new Map<string, number>();
  objects.forEach(({ blocks, tiles }, i) => {
    if (!blocks) return;
    for (const tile of tiles) {
      const name = tileName(tile);
      const owner = owners.get(name) ?? i;
      if (owner !== i) throw new Error(`objects[${owner}] and objects[${i}] both block ${name}`);
      owners.set(name, i);
    }
  });
}

function refuseFlagsNobodySets(objects: readonly RoomObject[]): void {
  const effects = objects.flatMap(({ rules }) => rules.flatMap((rule) => rule.effects));
  const set = new Set(effects.flatMap((effect) => (effect.type === 'setFlag' ? [effect.flag] : [])));
  const check = (items: readonly { readonly conditions: readonly Condition[] }[], place: string): void =>
    items.forEach(({ conditions }, j) =>
      conditions.forEach((condition, k) => {
        if (condition.type !== 'flag' || set.has(condition.flag)) return;
        throw new Error(
          `${place}[${j}].conditions[${k}]: no effect in the room sets the flag "${condition.flag}"`,
        );
      }),
    );
  objects.forEach(({ rules, closeUps }, i) => {
    check(rules, `objects[${i}].rules`);
    check(closeUps, `objects[${i}].closeUps`);
  });
}
