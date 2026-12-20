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

/** The adventure of the family with only these rooms, on their real floors, so that other rooms do not change a test. */
export function familyRooms(...ids: string[]): Adventures {
  const all = loadAdventures();
  const only = ({ rooms, floors }: Adventure): Adventure => {
    const [first, ...others] = rooms.filter(({ id }) => ids.includes(id));
    if (first === undefined || others.length + 1 !== ids.length) {
      throw new Error(`not all of these rooms are in the adventure: ${ids.join()}`);
    }
    return {
      rooms: [first, ...others],
      floors: floors
        .map((floor) => ({ ...floor, rooms: floor.rooms.filter(({ id }) => ids.includes(id)) }))
        .filter((floor) => floor.rooms.length > 0),
    };
  };
  return { easy: only(all.easy), normal: only(all.normal), hard: only(all.hard) };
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
