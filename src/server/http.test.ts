import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { GameServer } from './gameServer';
import { closeAll, startTestServer } from './testServer';

let rootDir: string;
let distDir: string;
const running: GameServer[] = [];

beforeAll(async () => {
  // rootDir/secret.txt sits next to rootDir/dist, so a traversal bug would actually reach a file.
  rootDir = await mkdtemp(join(tmpdir(), 'workshop-'));
  await writeFile(join(rootDir, 'secret.txt'), 'secret');
  distDir = join(rootDir, 'dist');
  await mkdir(distDir);
  await mkdir(join(distDir, 'tv'));
  await mkdir(join(distDir, 'żółw'));
  await writeFile(join(distDir, 'żółw', 'index.html'), '<p>turtle</p>');
  await mkdir(join(distDir, 'phone'));
  await mkdir(join(distDir, 'assets'));
  await writeFile(join(distDir, 'tv', 'index.html'), '<p>tv</p>');
  await writeFile(join(distDir, 'phone', 'index.html'), '<p>phone</p>');
  await writeFile(join(distDir, 'assets', 'a.js'), 'export {};');
});

afterEach(() => closeAll(running));
afterAll(() => rm(rootDir, { recursive: true, force: true }));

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

  it.each([
    ['/tv?picture=720', '/tv/?picture=720'],
    ['/tv?a=1?b=2', '/tv/?a=1?b=2'],
    ['/tv?next=//example.com', '/tv/?next=//example.com'],
    ['//tv?a=1', '/tv/?a=1'],
    ['/tv%2f..?a=1', '/?a=1'],
  ])('keeps the query of %s in the redirect, on this host', async (path, location) => {
    const server = await startTestServer(running, { distDir });
    const res = await get(server, path);
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe(location);
  });

  it('serves assets with their content type', async () => {
    const server = await startTestServer(running, { distDir });
    const res = await get(server, '/assets/a.js?v=1');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/javascript');
  });

  it('keeps the trailing-slash redirect on this host', async () => {
    const server = await startTestServer(running, { distDir });
    const res = await get(server, '//tv');
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('/tv/');
  });

  it('redirects a non-ASCII directory with an encoded location', async () => {
    const server = await startTestServer(running, { distDir });
    const res = await get(server, '/%C5%BC%C3%B3%C5%82w');
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('/%C5%BC%C3%B3%C5%82w/');
  });

  it('redirects a path that resolves to the root to /', async () => {
    const server = await startTestServer(running, { distDir });
    const res = await get(server, '/tv%2f..');
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('/');
  });

  // fetch normalizes a literal `..` or `%2e%2e` before sending, so only encoded separators reach the guard.
  it.each(['/nope', '/..%2fsecret.txt', '/..%5csecret.txt', '/%zz'])('answers 404 for %s', async (path) => {
    const server = await startTestServer(running, { distDir });
    expect((await get(server, path)).status).toBe(404);
  });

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
