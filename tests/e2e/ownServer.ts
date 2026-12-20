import { fileURLToPath } from 'node:url';
import { test } from '@playwright/test';
import { createGameServer, type GameServer } from '../../src/server/gameServer';
import { loadRoomCodes } from '../../src/server/roomCodesFile';
import type { Saves } from '../../src/server/saves';
import { TEST_LAN_ADDRESS, TEST_ROOM } from '../../src/server/testServer';
import { chooseRoomCode } from '../../src/shared/lobby/roomCode';
import type { Adventures } from '../../src/shared/rooms/adventure';
import { TEST_SEED } from '../../src/shared/rooms/testCodes';

const DIST_DIR = fileURLToPath(new URL('../../dist', import.meta.url));
/** As in `playwright.config.ts`: every test waits until the seats of the previous one end. */
const SEAT_MS = 4000;

/** With `saves` the room code is drawn, or the one of the saved game, as in `main.ts`. */
export function startOwnServer(port: number, adventures: Adventures, saves?: Saves): Promise<GameServer> {
  const room = saves && chooseRoomCode(loadRoomCodes(), saves.atStart?.room ?? null, Math.random);
  return createGameServer({
    ...{ port, host: '0.0.0.0', room: room ?? TEST_ROOM, lanAddress: TEST_LAN_ADDRESS, distDir: DIST_DIR },
    adventures,
    seatLimits: { lobbyMs: SEAT_MS, gameMs: SEAT_MS },
    newSeed: () => TEST_SEED,
    ...(saves && { saves }),
  });
}

/**
 * All tests of this file play another adventure than the family, on their own server. It serves the pages that the
 * server of the other tests has just built. Every file needs its own port; the list is in `README.md`.
 */
export function playOnOwnServer(port: number, adventures: Adventures): void {
  test.use({ baseURL: `http://localhost:${port}` });
  let server: GameServer;
  test.beforeAll(async () => {
    server = await startOwnServer(port, adventures);
  });
  test.afterAll(() => server.close());
}
