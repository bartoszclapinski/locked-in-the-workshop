import { fileURLToPath } from 'node:url';
import { test } from '@playwright/test';
import { createGameServer, type GameServer } from '../../src/server/gameServer';
import { TEST_LAN_ADDRESS, TEST_ROOM } from '../../src/server/testServer';
import type { Adventures } from '../../src/shared/rooms/adventure';
import { TEST_SEED } from '../../src/shared/rooms/testCodes';

const DIST_DIR = fileURLToPath(new URL('../../dist', import.meta.url));
/** As in `playwright.config.ts`: every test waits until the seats of the previous one end. */
const SEAT_MS = 4000;

/**
 * All tests of this file play another adventure than the family, on their own server. It serves the pages that the
 * server of the other tests has just built. Every file needs its own port; the list is in `README.md`.
 */
export function playOnOwnServer(port: number, adventures: Adventures): void {
  test.use({ baseURL: `http://localhost:${port}` });
  let server: GameServer;
  test.beforeAll(async () => {
    server = await createGameServer({
      ...{ port, host: '0.0.0.0', room: TEST_ROOM, lanAddress: TEST_LAN_ADDRESS, distDir: DIST_DIR },
      adventures,
      seatLimits: { lobbyMs: SEAT_MS, gameMs: SEAT_MS },
      newSeed: () => TEST_SEED,
    });
  });
  test.afterAll(() => server.close());
}
