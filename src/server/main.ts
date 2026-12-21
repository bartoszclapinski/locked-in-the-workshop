import { fileURLToPath } from 'node:url';
import type { GameServer } from './gameServer';
import { openBrowser } from './openBrowser';
import { startGame } from './startGame';

const DIST_DIR = fileURLToPath(new URL('../../dist', import.meta.url));

async function main(): Promise<void> {
  let server: GameServer;
  try {
    const warn = (text: string): void => console.error(text);
    server = await startGame(process.argv.slice(2), process.env, {
      distDir: DIST_DIR,
      print: (text) => console.log(text),
      warn,
      openBrowser: (url) => openBrowser(url, warn),
    });
  } catch (err) {
    fail((err as Error).message);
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
