import type { LocalizedText } from '../i18n/localizedText';
import type { Level } from '../lobby/level';
import { isFields, readFields, readItems, readLocalized, refuseUnknown } from './fields';
import type { Room } from './room';

/** The map of the factory on the TV has place for this many. */
export const MAX_FLOORS = 4;
export const MAX_ROOMS_ON_FLOOR = 3;

/** A floor of the factory as the list has it: names for the map, and rooms by their ids. */
export interface AdventureFloor {
  readonly name: LocalizedText;
  /** In the order of play. */
  readonly rooms: readonly { readonly id: string; readonly name: LocalizedText }[];
}

/** The rooms that the players go through, see `content/adventure.json`. */
export interface Adventure {
  /** In the order of play; at least one, and every id once. */
  readonly rooms: readonly [Room, ...Room[]];
  /** From the lowest one. Their rooms, one after another, are `rooms`. */
  readonly floors: readonly AdventureFloor[];
}

/** The same rooms and floors on every level; only what the objects say and do is different. */
export type Adventures = Readonly<Record<Level, Adventure>>;

/** It becomes the name of a file, so it must not lead out of the folder or differ only by the case of a letter. */
const ROOM_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** The floors from the file with the list. Throws an `Error` that names the place and the problem. */
export function readFloors(data: unknown): readonly AdventureFloor[] {
  if (!isFields(data)) throw new Error('an adventure must be a JSON object');
  refuseUnknown(data, '', ['floors']);
  const floors = readItems(data.floors, 'floors', readFloor);
  refuseTooMany(floors, 'floors', MAX_FLOORS);
  refuseSameRooms(floors);
  return floors;
}

function readFloor(value: unknown, place: string): AdventureFloor {
  const fields = readFields(value, place, ['name', 'rooms']);
  const name = readLocalized(fields.name, `${place}.name`);
  const rooms = readItems(fields.rooms, `${place}.rooms`, readFloorRoom);
  refuseTooMany(rooms, `${place}.rooms`, MAX_ROOMS_ON_FLOOR);
  return { name, rooms };
}

function readFloorRoom(value: unknown, place: string): AdventureFloor['rooms'][number] {
  const { id, name } = readFields(value, place, ['id', 'name']);
  return { id: readRoomId(id, `${place}.id`), name: readLocalized(name, `${place}.name`) };
}

function refuseTooMany(items: readonly unknown[], place: string, max: number): void {
  if (items.length > max) {
    throw new Error(`${place} has ${items.length} items, and the map has place for ${max}`);
  }
}

function refuseSameRooms(floors: readonly AdventureFloor[]): void {
  const places = new Map<string, string>();
  floors.forEach(({ rooms }, f) => {
    rooms.forEach(({ id }, r) => {
      const place = `floors[${f}].rooms[${r}]`;
      const first = places.get(id);
      if (first !== undefined) throw new Error(`${first} and ${place} are the same room "${id}"`);
      places.set(id, place);
    });
  });
}

function readRoomId(value: unknown, place: string): string {
  if (typeof value === 'string' && ROOM_ID.test(value)) return value;
  throw new Error(
    `${place} must be the id of a room (lowercase letters, digits and hyphens): ${JSON.stringify(value)}`,
  );
}

/** Whether some rule completes the room; not whether the players can get to it. */
export function canBeCompleted({ objects }: Room): boolean {
  return objects.some(({ rules }) =>
    rules.some(({ effects }) => effects.some(({ type }) => type === 'completeRoom')),
  );
}

/** `null` = there is no game, so it is the first room. Throws for a room that is not in the adventure. */
export function roomOf({ rooms }: Adventure, id: string | null): Room {
  if (id === null) return rooms[0];
  const room = rooms.find((one) => one.id === id);
  if (room === undefined) throw new Error(`no room "${id}" in the adventure`);
  return room;
}

/** The place of a room on the list, from 1, and its name for the TV. Throws for a room that is not in the adventure. */
export function placeOf({ floors }: Adventure, id: string): { number: number; name: LocalizedText } {
  const rooms = floors.flatMap((floor) => floor.rooms);
  const i = rooms.findIndex((room) => room.id === id);
  const room = rooms[i];
  if (room === undefined) throw new Error(`no room "${id}" in the adventure`);
  return { number: i + 1, name: room.name };
}

/** `null` = it is the last one. Throws for a room that is not in the adventure. */
export function roomAfter(adventure: Adventure, id: string): Room | null {
  const { rooms } = adventure;
  return rooms[rooms.indexOf(roomOf(adventure, id)) + 1] ?? null;
}
