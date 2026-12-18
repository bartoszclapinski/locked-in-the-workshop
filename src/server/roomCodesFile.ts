import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseRoomCodes } from '../shared/lobby/roomCode';

const ROOM_CODES_FILE = fileURLToPath(new URL('../../content/room-codes.json', import.meta.url));

/** Throws an `Error` naming the file when it is missing or invalid. */
export function loadRoomCodes(file = ROOM_CODES_FILE): string[] {
  try {
    return parseRoomCodes(JSON.parse(readFileSync(file, 'utf8')));
  } catch (err) {
    throw new Error(`Cannot load the room codes from ${file}: ${(err as Error).message}`, { cause: err });
  }
}
