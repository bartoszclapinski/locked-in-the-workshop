import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { GameServer } from './gameServer';
import { startGame } from './startGame';
import { closeAll } from './testServer';

let rootDir: string;
let distDir: string;
let printed: string[];
let warned: string[];
const running: GameServer[] = [];

beforeAll(async () => {
  rootDir = await mkdtemp(join(tmpdir(), 'start-'));
  distDir = join(rootDir, 'dist');
  await mkdir(join(distDir, 'tv'), { recursive: true });
  await writeFile(join(distDir, 'tv', 'index.html'), '<p>tv</p>');
});

beforeEach(() => {
  printed = [];
  warned = [];
});
afterEach(() => closeAll(running));
afterAll(() => rm(rootDir, { recursive: true, force: true }));

/** Never with the port or the saved game of the family. */
async function start(
  argv: readonly string[],
  env: Record<string, string> = {},
  folder = distDir,
): Promise<GameServer> {
  const server = await startGame(
    argv,
    { PORT: '0', SAVES_DIR: join(rootDir, 'saves'), ...env },
    {
      distDir: folder,
      print: (text) => printed.push(text),
      warn: (text) => warned.push(text),
    },
  );
  running.push(server);
  return server;
}

async function withBusyPort(use: (port: number) => Promise<void>): Promise<void> {
  const blocker = createServer();
  await new Promise<void>((resolve) => blocker.listen(0, '0.0.0.0', resolve));
  try {
    await use((blocker.address() as AddressInfo).port);
  } finally {
    blocker.close();
  }
}

describe('startGame', () => {
  it('with --prod serves the TV page and prints its address with the real port', async () => {
    const { port } = await start(['--prod']);
    const res = await fetch(`http://127.0.0.1:${port}/tv/`);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('<p>tv</p>');
    expect(printed.join('\n')).toContain(`http://localhost:${port}/tv/`);
    expect(printed.join('\n')).toContain('Room code');
  });

  it('without built pages explains what to run', async () => {
    const missing = join(rootDir, 'missing');
    await expect(start(['--prod'], {}, missing)).rejects.toThrow(
      `No built clients in ${missing}. Run "npm run start" (it builds first) or "npm run build".`,
    );
  });

  it('with a busy port explains it', async () => {
    await withBusyPort(async (port) => {
      await expect(start(['--prod'], { PORT: String(port) })).rejects.toThrow(
        `Port ${port} is already in use`,
      );
    });
    expect(printed).toEqual([]);
  });

  it('with a wrong variable explains it', async () => {
    await expect(start([], { OPEN_BROWSER: 'yes' })).rejects.toThrow('OPEN_BROWSER must be 0 or 1');
  });
});
