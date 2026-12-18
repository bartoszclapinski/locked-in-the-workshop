import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { GameServer } from './gameServer';
import { closeAll, startTestServer } from './testServer';

let distDir: string;
const running: GameServer[] = [];

beforeAll(async () => {
  distDir = await mkdtemp(join(tmpdir(), 'workshop-dist-'));
  await mkdir(join(distDir, 'tv'));
  await mkdir(join(distDir, 'phone'));
  await mkdir(join(distDir, 'assets'));
  await writeFile(join(distDir, 'tv', 'index.html'), '<p>tv</p>');
  await writeFile(join(distDir, 'phone', 'index.html'), '<p>phone</p>');
  await writeFile(join(distDir, 'assets', 'a.js'), 'export {};');
});

afterEach(() => closeAll(running));
afterAll(() => rm(distDir, { recursive: true, force: true }));

function get(server: GameServer, path: string): Promise<Response> {
  return fetch(`http://127.0.0.1:${server.port}${path}`, { redirect: 'manual' });
}

describe('http server', () => {
  it('redirects / from the laptop to /tv/', async () => {
    const server = await startTestServer(running, { distDir });
    const res = await get(server, '/');
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/tv/');
  });

  it('redirects / from another device to /phone/', async () => {
    const server = await startTestServer(running, { distDir, remoteAddressOf: () => '192.168.1.20' });
    const res = await get(server, '/');
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/phone/');
  });

  it('serves the TV and phone pages', async () => {
    const server = await startTestServer(running, { distDir });
    const tv = await get(server, '/tv/');
    expect(tv.status).toBe(200);
    expect(tv.headers.get('content-type')).toContain('text/html');
    expect(await tv.text()).toBe('<p>tv</p>');
    expect(await (await get(server, '/phone/')).text()).toBe('<p>phone</p>');
  });

  it('adds the trailing slash to /tv', async () => {
    const server = await startTestServer(running, { distDir });
    const res = await get(server, '/tv');
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('/tv/');
  });

  it('serves assets with their content type', async () => {
    const server = await startTestServer(running, { distDir });
    const res = await get(server, '/assets/a.js?v=1');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/javascript');
  });

  it.each(['/nope', '/..%2f..%2fpackage.json', '/..%5c..%5cpackage.json', '/%2e%2e/package.json', '/%zz'])(
    'answers 404 for %s',
    async (path) => {
      const server = await startTestServer(running, { distDir });
      expect((await get(server, path)).status).toBe(404);
    },
  );

  it('serves no files in dev mode', async () => {
    const server = await startTestServer(running);
    expect((await get(server, '/')).status).toBe(404);
  });

  it('frees the port on close', async () => {
    const server = await startTestServer(running, { distDir });
    const { port } = server;
    await closeAll(running);
    const again = await startTestServer(running, { distDir, port });
    expect(again.port).toBe(port);
  });
});
