import { isFields, readItems, refuseUnknown } from './fields';
import type { Room } from './room';

/** The rooms that the players go through, see `content/adventure.json`. */
export interface Adventure {
  /** In the order of play; at least one, and every id once. */
  readonly rooms: readonly [Room, ...Room[]];
}

/** It becomes the name of a file, so it must not lead out of the folder or differ only by the case of a letter. */
const ROOM_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** The ids from the file with the list. Throws an `Error` that names the place and the problem. */
export function readRoomList(data: unknown): [string, ...string[]] {
  if (!isFields(data)) throw new Error('an adventure must be a JSON object');
  refuseUnknown(data, '', ['rooms']);
  const ids = readItems(data.rooms, 'rooms', readRoomId);
  ids.forEach((id, i) => {
    const first = ids.indexOf(id);
    if (first !== i) throw new Error(`rooms[${first}] and rooms[${i}] are the same room "${id}"`);
  });
  return ids as [string, ...string[]];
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

/** `null` = it is the last one. Throws for a room that is not in the adventure. */
export function roomAfter(adventure: Adventure, id: string): Room | null {
  const { rooms } = adventure;
  return rooms[rooms.indexOf(roomOf(adventure, id)) + 1] ?? null;
}
