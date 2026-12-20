import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { chooseRoomCode } from '../shared/lobby/roomCode';
import type { Adventures } from '../shared/rooms/adventure';
import { CONTENT_DIR, loadAdventures } from './adventureFile';
import { parseConfig, type ServerConfig } from './config';
import { DEV_CLIENT_PORT } from './devClientPort';
import { createGameServer, type GameServer } from './gameServer';
import { foreignLanIpWarning, rankLanAddresses, startupBanner } from './lanAddresses';
import { describeListenError } from './listenError';
import { loadRoomCodes } from './roomCodesFile';
import { NO_SAVES, openSaves, type Saves } from './saves';

const DIST_DIR = fileURLToPath(new URL('../../dist', import.meta.url));

async function main(): Promise<void> {
  let config: ServerConfig;
  let room: string;
  let adventures: Adventures;
  let saves: Saves;
  try {
    config = parseConfig(process.argv.slice(2), process.env);
    adventures = loadAdventures(config.adventureDir ?? CONTENT_DIR);
    saves = config.savesDir === null ? NO_SAVES : openSaves(config.savesDir, adventures.normal);
    // The same code lets the pages that stayed open on the phones join again by themselves.
    room = chooseRoomCode(loadRoomCodes(), saves.atStart?.room ?? null, Math.random);
  } catch (err) {
    fail((err as Error).message);
  }

  if (config.prod && !existsSync(DIST_DIR)) {
    fail(`No built clients in ${DIST_DIR}. Run "npm run start" (it builds first) or "npm run build".`);
  }

  const interfaces = networkInterfaces();
  const addresses = rankLanAddresses(interfaces);
  const qrAddress = config.lanIp ?? addresses[0] ?? null;

  const { seed } = config;
  let server: GameServer;
  try {
    server = await createGameServer({
      port: config.port,
      host: config.host,
      room,
      adventures,
      lanAddress: qrAddress,
      seatLimits: config.seatLimits,
      walkMs: config.walkMs,
      saves,
      ...(seed === null ? {} : { newSeed: () => seed }),
      ...(config.prod ? { distDir: DIST_DIR } : { clientPort: DEV_CLIENT_PORT }),
    });
  } catch (err) {
    fail(describeListenError(err as NodeJS.ErrnoException, config.port));
  }

  console.log(`Server listening on port ${server.port}.`);
  // A variable forgotten in the terminal would give the family the wrong rooms.
  if (config.adventureDir !== null) console.log(`Test adventure: ${config.adventureDir}`);
  // The same for the codes. The seed itself would give them away.
  if (seed !== null) console.log('Test codes: GAME_SEED is set, so every game has the same codes.');
  const warning = foreignLanIpWarning(config.lanIp, interfaces);
  if (warning !== null) console.error(warning);
  // In dev the pages come from Vite, so its port goes into the addresses.
  console.log(startupBanner(config.prod ? server.port : DEV_CLIENT_PORT, addresses, qrAddress));
  console.log(`  Room code:           ${room}`);

  const shutdown = (): void => {
    void server.close().then(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

void main();
