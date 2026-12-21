import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { GameServer } from './gameServer';
import { openBrowser as openRealBrowser } from './openBrowser';
import { startGame } from './startGame';
import { closeAll } from './testServer';

let rootDir: string;
let distDir: string;
let printed: string[];
let warned: string[];
let opened: string[];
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
  opened = [];
});
afterEach(() => closeAll(running));
afterAll(() => rm(rootDir, { recursive: true, force: true }));

/** Never with the port or the saved game of the family. */
async function start(
  argv: readonly string[],
  env: Record<string, string> = {},
  { folder = distDir, openBrowser = (url: string): void => void opened.push(url) } = {},
): Promise<GameServer> {
  const server = await startGame(
    argv,
    { PORT: '0', SAVES_DIR: join(rootDir, 'saves'), ...env },
    {
      distDir: folder,
      print: (text) => printed.push(text),
      warn: (text) => warned.push(text),
      openBrowser,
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
    await expect(start(['--prod'], {}, { folder: missing })).rejects.toThrow(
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
    expect(opened).toEqual([]);
  });

  it('with a wrong variable explains it', async () => {
    await expect(start([], { OPEN_BROWSER: 'yes' })).rejects.toThrow('OPEN_BROWSER must be 0 or 1');
  });

  it('opens the TV page once, when it can already be read and all lines are printed', async () => {
    let answer: Promise<Response> | undefined;
    let printedBefore = 0;
    const openBrowser = (url: string): void => {
      opened.push(url);
      printedBefore = printed.length;
      answer = fetch(url.replace('localhost', '127.0.0.1'));
    };
    const { port } = await start(['--prod'], {}, { openBrowser });
    expect(opened).toEqual([`http://localhost:${port}/tv/`]);
    expect((await answer)?.status).toBe(200);
    expect(printedBefore).toBe(printed.length);
    expect(printed.join('\n')).toContain('The TV page is opening');
  });

  it.each([
    ['without --prod', [], {}],
    ['without --prod, also with OPEN_BROWSER=1', [], { OPEN_BROWSER: '1' }],
    ['with OPEN_BROWSER=0', ['--prod'], { OPEN_BROWSER: '0' }],
  ])('opens nothing %s', async (_name, argv, env) => {
    await start(argv, env);
    expect(opened).toEqual([]);
    expect(printed.join('\n')).not.toContain('The TV page is opening');
    expect(printed.join('\n')).toContain('F11');
  });

  it('goes on when the browser cannot be opened', async () => {
    const openBrowser = (url: string): void =>
      openRealBrowser(url, (line) => warned.push(line), { command: 'no-such-command-033', args: [url] });
    const server = await start(['--prod'], {}, { openBrowser });
    await expect
      .poll(() => warned)
      .toEqual([
        `The browser could not be opened. Open http://localhost:${server.port}/tv/ on this laptop yourself.`,
      ]);
    expect((await fetch(`http://127.0.0.1:${server.port}/tv/`)).status).toBe(200);
  });
});
