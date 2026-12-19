import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseRoom, type Room } from '../shared/rooms/room';

/** The room that opens after Start. */
export const FIRST_ROOM = 'packing-room-v1';
export const ROOMS_DIR = fileURLToPath(new URL('../../content/rooms', import.meta.url));

/** Throws an `Error` naming the file and the problem when it is missing or invalid. */
export function loadRoom(id: string, dir = ROOMS_DIR): Room {
  const file = join(dir, `${id}.json`);
  try {
    return parseRoom(id, JSON.parse(readFileSync(file, 'utf8')));
  } catch (err) {
    throw new Error(`Cannot load the room from ${file}: ${(err as Error).message}`, { cause: err });
  }
}
