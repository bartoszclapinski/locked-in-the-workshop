import { fileURLToPath } from 'node:url';
import type { Level } from '../shared/lobby/level';
import type { Adventure, Adventures } from '../shared/rooms/adventure';
import { onOneFloor } from '../shared/rooms/testAdventure';
import { TEST_SEED } from '../shared/rooms/testCodes';
import { loadAdventures } from './adventureFile';
import { createGameServer, type GameServer, type GameServerOptions } from './gameServer';
import { ROOMS_DIR, loadRoom } from './roomFile';

export const TEST_ROOM = 'MRÓZ';
export const TEST_LAN_ADDRESS = '192.168.1.20';
/** Three small rooms with the same ids of objects and flags. Not a part of the game. */
export const TEST_ADVENTURE_DIR = fileURLToPath(
  new URL('../../tests/adventures/three-rooms', import.meta.url),
);
/** A room with plates that are held and one with plates stepped on together. Not a part of the game. */
export const PLATES_ADVENTURE_DIR = fileURLToPath(
  new URL('../../tests/adventures/pressure-plates', import.meta.url),
);

/** A room whose items have to be carried to their places. Not a part of the game. */
export const ITEMS_ADVENTURE_DIR = fileURLToPath(
  new URL('../../tests/adventures/carried-items', import.meta.url),
);

/** The real Packing Room as the whole adventure, for tests that play to the end. */
export function packingRoomOnly(): Adventures {
  const on = (level: Level): Adventure => onOneFloor(loadRoom('packing-room-v1', ROOMS_DIR, level));
  return { easy: on('easy'), normal: on('normal'), hard: on('hard') };
}

/** Starts a game server on a free loopback port and remembers it for cleanup. */
export async function startTestServer(
  running: GameServer[],
  options: Partial<GameServerOptions> = {},
): Promise<GameServer> {
  const server = await createGameServer({
    port: 0,
    host: '127.0.0.1',
    room: TEST_ROOM,
    adventures: loadAdventures(),
    lanAddress: TEST_LAN_ADDRESS,
    newSeed: () => TEST_SEED,
    ...options,
  });
  running.push(server);
  return server;
}

export async function closeAll(running: GameServer[]): Promise<void> {
  await Promise.all(running.splice(0).map((server) => server.close()));
}
