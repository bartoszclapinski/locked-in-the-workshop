import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { chooseRoomCode } from '../shared/lobby/roomCode';
import { CONTENT_DIR, loadAdventures } from './adventureFile';
import { parseConfig } from './config';
import { DEV_CLIENT_PORT } from './devClientPort';
import { createGameServer, type GameServer } from './gameServer';
import { foreignLanIpWarning, hostLines, rankLanAddresses, startupBanner, tvUrl } from './lanAddresses';
import { describeListenError } from './listenError';
import { loadRoomCodes } from './roomCodesFile';
import { NO_SAVES, openSaves } from './saves';

/** What a test replaces, so that it can start the real family mode in its own process. */
export interface StartDeps {
  /** The built clients, served with `--prod`. */
  readonly distDir: string;
  readonly print: (text: string) => void;
  readonly warn: (text: string) => void;
  readonly openBrowser: (url: string) => void;
}

/** Starts the game and tells the host about it. Throws an `Error` whose message is for the host. */
export async function startGame(
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
  { distDir, print, warn, openBrowser }: StartDeps,
): Promise<GameServer> {
  const config = parseConfig(argv, env);
  const adventures = loadAdventures(config.adventureDir ?? CONTENT_DIR);
  const saves = config.savesDir === null ? NO_SAVES : openSaves(config.savesDir, adventures.normal);
  // The same code lets the pages that stayed open on the phones join again by themselves.
  const room = chooseRoomCode(loadRoomCodes(), saves.atStart?.room ?? null, Math.random);

  if (config.prod && !existsSync(distDir)) {
    throw new Error(
      `No built clients in ${distDir}. Run "npm run start" (it builds first) or "npm run build".`,
    );
  }

  const interfaces = networkInterfaces();
  const addresses = rankLanAddresses(interfaces);
  const qrAddress = config.lanIp ?? addresses[0] ?? null;

  const { seed } = config;
  const server = await createGameServer({
    port: config.port,
    host: config.host,
    room,
    adventures,
    lanAddress: qrAddress,
    seatLimits: config.seatLimits,
    walkMs: config.walkMs,
    saves,
    ...(seed === null ? {} : { newSeed: () => seed }),
    ...(config.prod ? { distDir } : { clientPort: DEV_CLIENT_PORT }),
  }).catch((err: NodeJS.ErrnoException) => {
    throw new Error(describeListenError(err, config.port), { cause: err });
  });

  print(`Server listening on port ${server.port}.`);
  // A variable forgotten in the terminal would give the family the wrong rooms.
  if (config.adventureDir !== null) print(`Test adventure: ${config.adventureDir}`);
  // The same for the codes. The seed itself would give them away.
  if (seed !== null) print('Test codes: GAME_SEED is set, so every game has the same codes.');
  const warning = foreignLanIpWarning(config.lanIp, interfaces);
  if (warning !== null) warn(warning);
  // In dev the pages come from Vite, so its port goes into the addresses.
  print(startupBanner(config.prod ? server.port : DEV_CLIENT_PORT, addresses, qrAddress));
  print(`  Room code:           ${room}`);
  print(hostLines(config.openBrowser));
  // The last thing: the server listens already, so the page can be read at once.
  if (config.openBrowser) openBrowser(tvUrl(server.port));
  return server;
}
