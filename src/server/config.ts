export interface ServerConfig {
  /** Serve the built clients from `dist/` (family night). Without it only `/ws` is served (dev). */
  prod: boolean;
  port: number;
  host: string;
}

const DEFAULT_PORT = 3000;

export function parseConfig(
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
): ServerConfig {
  return { prod: argv.includes('--prod'), port: parsePort(env.PORT), host: '0.0.0.0' };
}

function parsePort(raw: string | undefined): number {
  if (raw === undefined) return DEFAULT_PORT;
  const port = Number(raw);
  if (raw.trim() === '' || !Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`PORT must be a whole number from 0 to 65535, got "${raw}".`);
  }
  return port;
}
