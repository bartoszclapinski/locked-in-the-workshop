import type { GridSize, Tile } from '../grid/tile';
import type { LocalizedText } from '../i18n/localizedText';
import { ELF_IDS, type ElfId } from '../lobby/elves';
import { readFields, readLocalized, readRoomTile, readText, tileName } from './fields';
import { hasTile, type RoomObject } from './objects';
import type { PlateGroup } from './plates';

/** Buckets of feed. Never called like the items in a room file, so that a test can see when an id is sent. */
export const BUCKET_LOOKS = [
  ...(['hayBucket', 'appleBucket', 'carrotBucket', 'acornBucket', 'sugarBucket', 'mossBucket'] as const),
  'gingerbreadBucket',
] as const;
export type BucketLook = (typeof BUCKET_LOOKS)[number];

/** What the TV can draw. */
export const ITEM_LOOKS = ['parcel', 'present', ...BUCKET_LOOKS, 'lantern'] as const;
export type ItemLook = (typeof ITEM_LOOKS)[number];

/** Of a present. */
export const ITEM_COLORS = ['red', 'green', 'blue', 'gold', 'purple'] as const;
export type ItemColor = (typeof ITEM_COLORS)[number];

/** Of a lantern, in tiles. */
export const MIN_RADIUS = 1;
export const MAX_RADIUS = 6;

/** Something that an elf can pick up and carry. */
export interface RoomItem {
  /** Unique among the items of the room. Never sent: it may say which one is a decoy. */
  readonly id: string;
  readonly look: ItemLook;
  /** Only a present has one. */
  readonly color: ItemColor | null;
  /** At Start. */
  readonly tile: Tile;
  readonly name: LocalizedText;
  /** Only for the player who carries it. */
  readonly label: LocalizedText | null;
  /** How far a lantern lights a dark room, in tiles, also with a fraction; the others have none. */
  readonly radius?: number;
}

/** As the file describes it: also one that is not in the room on this level. */
export interface ItemInFile extends RoomItem {
  readonly inRoom: boolean;
}

export function isItemLook(value: unknown): value is ItemLook {
  return (ITEM_LOOKS as readonly unknown[]).includes(value);
}

export function isItemColor(value: unknown): value is ItemColor {
  return (ITEM_COLORS as readonly unknown[]).includes(value);
}

export function isRadius(value: unknown): value is number {
  return typeof value === 'number' && value >= MIN_RADIUS && value <= MAX_RADIUS;
}

/** `undefined` = none. Throws an `Error` that names the place and the problem. */
export function readRoomItems(value: unknown, size: GridSize): ItemInFile[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error('items must be a list');
  const items = value.map((item: unknown, i) => readItem(item, `items[${i}]`, size));
  items.forEach(({ id }, i) => {
    const first = items.findIndex((other) => other.id === id);
    if (first !== i) throw new Error(`items[${first}] and items[${i}] have the same id "${id}"`);
  });
  return items;
}

/** The items that are in the room on this level. */
export function itemsInRoom(items: readonly ItemInFile[]): RoomItem[] {
  return items.flatMap(({ inRoom, ...item }) => (inRoom ? [item] : []));
}

const FIELDS = ['id', 'look', 'color', 'tile', 'name', 'label', 'inRoom', 'radius'];

function readItem(value: unknown, place: string, size: GridSize): ItemInFile {
  const { look, inRoom = true, label = null, ...fields } = readFields(value, place, FIELDS);
  const id = readText(fields.id, `${place}.id`);
  if (!isItemLook(look)) throw new Error(`${place}.look is not a known look: ${JSON.stringify(look)}`);
  const color = readColor(fields.color, look, `${place}.color`);
  const tile = readRoomTile(fields.tile, `${place}.tile`, size);
  const name = readLocalized(fields.name, `${place}.name`);
  if (typeof inRoom !== 'boolean') throw new Error(`${place}.inRoom must be true or false`);
  return {
    ...{ id, look, color, tile, name },
    label: label === null ? null : readLocalized(label, `${place}.label`),
    ...readRadius(fields.radius, look, `${place}.radius`),
    inRoom,
  };
}

function readRadius(value: unknown, look: ItemLook, place: string): Pick<RoomItem, 'radius'> {
  if (look !== 'lantern') {
    if (value !== undefined) throw new Error(`${place} is only for a lantern`);
    return {};
  }
  if (!isRadius(value)) throw new Error(`${place} must be a number from ${MIN_RADIUS} to ${MAX_RADIUS}`);
  return { radius: value };
}

function readColor(value: unknown, look: ItemLook, place: string): ItemColor | null {
  if (look !== 'present') {
    if (value !== undefined) throw new Error(`${place} is only for a present`);
    return null;
  }
  if (value === undefined) throw new Error(`${place} is missing, but the item is a present`);
  if (!isItemColor(value)) throw new Error(`${place} is not a known color: ${JSON.stringify(value)}`);
  return value;
}

/** At Start an elf must be able to walk to every item, and nothing else may be on its tile. */
export function refuseCoveredItems(
  items: readonly ItemInFile[],
  objects: readonly RoomObject[],
  plates: readonly PlateGroup[],
  startTiles: Readonly<Record<ElfId, Tile>>,
): void {
  items.forEach(({ tile, inRoom }, i) => {
    if (!inRoom) return;
    const place = `items[${i}].tile`;
    const blocking = objects.findIndex(({ blocks, tiles }) => blocks && hasTile(tiles, tile));
    if (blocking !== -1) throw new Error(`objects[${blocking}] blocks ${place} ${tileName(tile)}`);
    const elf = ELF_IDS.find((one) => hasTile([startTiles[one]], tile));
    if (elf !== undefined) throw new Error(`${place} ${tileName(tile)} is also startTiles.${elf}`);
    plates.forEach(({ tiles }, j) => {
      const k = tiles.findIndex((plate) => hasTile([plate], tile));
      if (k !== -1) throw new Error(`${place} ${tileName(tile)} is also plates[${j}].tiles[${k}]`);
    });
    const first = items.findIndex((other) => other.inRoom && hasTile([other.tile], tile));
    if (first !== i) throw new Error(`items[${first}].tile and ${place} are both ${tileName(tile)}`);
  });
}

/** Every place can be completed: its items are in the room, and no other place waits for them. */
export function refuseWrongPlaces(objects: readonly RoomObject[], items: readonly ItemInFile[]): void {
  const owners = new Map<string, string>();
  objects.forEach(({ place }, i) =>
    place?.items.forEach((id, j) => {
      const name = `objects[${i}].waitsFor[${j}]`;
      if (!items.some((item) => item.inRoom && item.id === id)) {
        throw new Error(`${name}: no item in the room has the id "${id}"`);
      }
      const owner = owners.get(id);
      if (owner !== undefined) throw new Error(`${owner} and ${name} are both "${id}"`);
      owners.set(id, name);
    }),
  );
}
