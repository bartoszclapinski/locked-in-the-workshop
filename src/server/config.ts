import { isIPv4 } from 'node:net';

export interface ServerConfig {
  /** Serve the built clients from `dist/` (family night). Without it only `/ws` is served (dev). */
  prod: boolean;
  port: number;
  host: string;
  /** Laptop address for the QR code, set by the host in `LAN_IP`; `null` = choose automatically. */
  lanIp: string | null;
}

/** Vite serves the pages here in dev (see `vite.config.ts`). */
export const DEV_CLIENT_PORT = 5173;

const DEFAULT_PORT = 3000;

export function parseConfig(
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
): ServerConfig {
  return {
    prod: argv.includes('--prod'),
    port: parsePort(env.PORT),
    host: '0.0.0.0',
    lanIp: parseLanIp(env.LAN_IP),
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

function parseLanIp(raw: string | undefined): string | null {
  if (raw === undefined) return null;
  if (!isIPv4(raw) || raw.startsWith('127.') || raw === '0.0.0.0') {
    throw new Error(`LAN_IP must be the laptop's network address such as 192.168.1.20, got "${raw}".`);
  }
  return raw;
}
