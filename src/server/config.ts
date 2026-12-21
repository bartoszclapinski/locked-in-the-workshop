import { isIPv4 } from 'node:net';
import { WALK_MS } from '../shared/game/nextRoom';
import { SEAT_LIMITS, type SeatLimits } from '../shared/lobby/lobby';
import { MAX_SEED } from '../shared/rooms/drawnCodes';
import { SAVES_DIR } from './saves';

export interface ServerConfig {
  /** Serve the built clients from `dist/` (family night). Without it only `/ws` is served (dev). */
  prod: boolean;
  port: number;
  host: string;
  /** Laptop address for the QR code, set by the host in `LAN_IP`; `null` = choose automatically. */
  lanIp: string | null;
  /**
   * The folder of another adventure, set in `ADVENTURE_DIR` for tests; `null` = the one in `content/`. A relative one
   * counts from the folder where the server is started.
   */
  adventureDir: string | null;
  /** How long seats wait for absent players; the variables that change it are meant for tests. */
  seatLimits: SeatLimits;
  /** How long the walk to the next room takes; `WALK_MS` in the environment is meant for tests. */
  walkMs: number;
  /** The seed of every game, set in `GAME_SEED` for tests and never printed; `null` = a new one at every Start. */
  seed: number | null;
  /**
   * Where the game is saved between rooms. `SAVES_DIR` in the environment, otherwise the folder of the family; `null` =
   * nowhere, when the adventure or the seed is one for tests and no folder is given. A relative one counts from the
   * folder where the server is started.
   */
  savesDir: string | null;
  /** Open the TV page in the browser of the laptop. Only with `--prod`; `OPEN_BROWSER=0` turns it off. */
  openBrowser: boolean;
}

const DEFAULT_PORT = 3000;

export function parseConfig(
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
): ServerConfig {
  const prod = argv.includes('--prod');
  const mayOpenBrowser = parseSwitch('OPEN_BROWSER', env.OPEN_BROWSER, true);
  return {
    prod,
    port: parsePort(env.PORT),
    host: '0.0.0.0',
    lanIp: parseLanIp(env.LAN_IP),
    adventureDir: parseAdventureDir(env.ADVENTURE_DIR),
    seatLimits: {
      lobbyMs: parseMs('LOBBY_SEAT_MS', env.LOBBY_SEAT_MS, SEAT_LIMITS.lobbyMs),
      gameMs: parseMs('GAME_SEATS_MS', env.GAME_SEATS_MS, SEAT_LIMITS.gameMs),
    },
    walkMs: parseMs('WALK_MS', env.WALK_MS, WALK_MS),
    seed: parseSeed(env.GAME_SEED),
    savesDir: parseSavesDir(env),
    openBrowser: prod && mayOpenBrowser,
  };
}

function parsePort(raw: string | undefined): number {
  if (raw === undefined) return DEFAULT_PORT;
  const port = Number(raw);
  if (raw.trim() === '' || !Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`PORT must be a whole number from 0 to 65535, got "${raw}".`);
  }
  return port;
}

function parseMs(name: string, raw: string | undefined, defaultMs: number): number {
  if (raw === undefined) return defaultMs;
  const ms = Number(raw);
  if (!Number.isInteger(ms) || ms <= 0) {
    throw new Error(`${name} must be a whole number of milliseconds above 0, got "${raw}".`);
  }
  return ms;
}

function parseSwitch(name: string, raw: string | undefined, byDefault: boolean): boolean {
  if (raw === undefined) return byDefault;
  if (raw !== '0' && raw !== '1') throw new Error(`${name} must be 0 or 1, got "${raw}".`);
  return raw === '1';
}

/** The error does not repeat the value, because the seed gives away the codes. */
function parseSeed(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  if (!/^[0-9]+$/.test(raw) || Number(raw) > MAX_SEED) {
    throw new Error(`GAME_SEED must be a whole number from 0 to ${MAX_SEED}.`);
  }
  return Number(raw);
}

function parseAdventureDir(raw: string | undefined): string | null {
  if (raw === undefined) return null;
  if (raw.trim() === '') throw new Error(`ADVENTURE_DIR must be a folder with adventure.json, got "${raw}".`);
  return raw;
}

function parseSavesDir(env: Readonly<Record<string, string | undefined>>): string | null {
  const raw = env.SAVES_DIR;
  if (raw === undefined) {
    return env.ADVENTURE_DIR === undefined && env.GAME_SEED === undefined ? SAVES_DIR : null;
  }
  if (raw.trim() === '') throw new Error(`SAVES_DIR must be a folder for the saved game, got "${raw}".`);
  return raw;
}

function parseLanIp(raw: string | undefined): string | null {
  if (raw === undefined) return null;
  if (!isIPv4(raw) || raw.startsWith('127.') || raw === '0.0.0.0') {
    throw new Error(`LAN_IP must be the laptop's network address such as 192.168.1.20, got "${raw}".`);
  }
  return raw;
}
