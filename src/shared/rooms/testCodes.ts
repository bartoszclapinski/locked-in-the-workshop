import { roomNow } from './placedRoom';
import type { Room } from './room';

/** The seed of the servers that tests start. */
export const TEST_SEED = 2026;

/** What opens the keypad of the room in a game with this seed; also works for a fixed code. */
export function codeIn(room: Room, seed = TEST_SEED): string {
  const { objects } = roomNow(room, { movedTiles: {}, flags: [], seed });
  const [keypad] = objects.flatMap(({ closeUps }) => closeUps.flatMap((closeUp) => closeUp.keypad ?? []));
  if (keypad === undefined) throw new Error(`no keypad in ${room.id}`);
  return keypad.code;
}
