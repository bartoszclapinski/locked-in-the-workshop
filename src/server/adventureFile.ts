import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { canBeCompleted, readFloors, type Adventure, type AdventureFloor } from '../shared/rooms/adventure';
import type { Room } from '../shared/rooms/room';
import { loadRoom } from './roomFile';

/** The adventure of the family. */
export const CONTENT_DIR = fileURLToPath(new URL('../../content', import.meta.url));

/**
 * Reads `adventure.json` and the rooms on its list from `rooms/`. Throws an `Error` naming the file and the problem when
 * one of them is missing or invalid.
 */
export function loadAdventure(dir = CONTENT_DIR): Adventure {
  const roomsDir = join(dir, 'rooms');
  const floors = readList(join(dir, 'adventure.json'));
  const rooms = floors.flatMap((floor) => floor.rooms.map(({ id }) => loadPlayableRoom(id, roomsDir)));
  // `readFloors` refuses a list without rooms.
  return { rooms: rooms as [Room, ...Room[]], floors };
}

function readList(file: string): readonly AdventureFloor[] {
  try {
    return readFloors(JSON.parse(readFileSync(file, 'utf8')));
  } catch (err) {
    throw new Error(`Cannot load the adventure from ${file}: ${(err as Error).message}`, { cause: err });
  }
}

/** Without an end the players would be stuck in the room. */
function loadPlayableRoom(id: string, roomsDir: string): Room {
  const room = loadRoom(id, roomsDir);
  if (canBeCompleted(room)) return room;
  throw new Error(`Cannot play the room from ${join(roomsDir, `${id}.json`)}: no rule completes the room`);
}
