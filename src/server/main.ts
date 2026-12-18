import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { pickRoomCode } from '../shared/lobby/roomCode';
import { parseConfig, type ServerConfig } from './config';
import { createGameServer, type GameServer } from './gameServer';
import { rankLanAddresses, startupBanner } from './lanAddresses';
import { describeListenError } from './listenError';
import { loadRoomCodes } from './roomCodesFile';

const DIST_DIR = fileURLToPath(new URL('../../dist', import.meta.url));

async function main(): Promise<void> {
  let config: ServerConfig;
  try {
    config = parseConfig(process.argv.slice(2), process.env);
  } catch (err) {
    fail((err as Error).message);
  }

  if (config.prod && !existsSync(DIST_DIR)) {
    fail(`No built clients in ${DIST_DIR}. Run "npm run start" (it builds first) or "npm run build".`);
  }

  const addresses = rankLanAddresses(networkInterfaces());
  const qrAddress = config.lanIp ?? addresses[0] ?? null;

  let server: GameServer;
  try {
    server = await createGameServer({
      port: config.port,
      host: config.host,
      room: pickRoomCode(loadRoomCodes(), Math.random),
      lanAddress: qrAddress,
      ...(config.prod ? { distDir: DIST_DIR } : {}),
    });
  } catch (err) {
    fail(describeListenError(err as NodeJS.ErrnoException, config.port));
  }

  console.log(`Server listening on port ${server.port}.`);
  if (config.prod) {
    console.log(startupBanner(server.port, addresses, qrAddress));
  } else {
    console.log('Dev mode: open the pages through Vite at http://localhost:5173/tv/ and /phone/.');
  }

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
