import { connect as tcpConnect } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import type { GameServer } from './gameServer';
import { closeAll, startTestServer } from './testServer';
import { connect } from './wsTestClient';

const running: GameServer[] = [];
afterEach(() => closeAll(running));

describe('websocket roles', () => {
  it.each(['/ws', '/ws?role=admin'])('closes %s with code 1008 and keeps running', async (query) => {
    const server = await startTestServer(running);
    const bad = await connect(server.port, query);
    expect(await bad.closed()).toEqual({ code: 1008, reason: 'role must be tv or phone' });
    const tv = await connect(server.port, '/ws?role=tv');
    expect(await tv.next()).toMatchObject({ t: 'lobbyInfo', players: [] });
  });

  it('refuses an upgrade request with a malformed target and keeps running', async () => {
    const server = await startTestServer(running);
    const ended = await new Promise<boolean>((resolve) => {
      const socket = tcpConnect(server.port, '127.0.0.1', () => {
        const lines = [
          'GET http://[/ws HTTP/1.1',
          'Host: x',
          'Connection: Upgrade',
          'Upgrade: websocket',
          'Sec-WebSocket-Version: 13',
          'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==',
        ];
        socket.write(`${lines.join('\r\n')}\r\n\r\n`);
      });
      socket.on('close', () => resolve(true));
      socket.on('error', () => resolve(true));
    });
    expect(ended).toBe(true);
    const tv = await connect(server.port, '/ws?role=tv');
    expect(await tv.next()).toMatchObject({ t: 'lobbyInfo', players: [] });
  });

  it('rejects other paths', async () => {
    const server = await startTestServer(running);
    await expect(connect(server.port, '/other?role=tv')).rejects.toThrow();
  });
});

describe('closing the server', () => {
  it('close() disconnects clients', async () => {
    const server = await startTestServer(running);
    const phone = await connect(server.port, '/ws?role=phone');
    await closeAll(running);
    await expect(phone.closed()).resolves.toBeDefined();
  });
});

describe('bad messages', () => {
  it.each([
    'not json',
    '{"t":"dance","v":0}',
    '{"t":"join"}',
    '{"t":"join","v":0,"room":"MROZ","name":5}',
    '{"t":"ping","v":0,"id":1}',
    Buffer.from([1, 2, 3]),
  ])('answers %s with badMessage and keeps the phone connected', async (raw) => {
    const server = await startTestServer(running);
    const phone = await connect(server.port, '/ws?role=phone');
    for (let i = 0; i < 2; i++) {
      phone.socket.send(raw);
      expect(await phone.next()).toMatchObject({ v: 0, t: 'error', code: 'badMessage' });
    }
  });

  it('closes a phone that sends more than 4 KiB and keeps running', async () => {
    const server = await startTestServer(running);
    const phone = await connect(server.port, '/ws?role=phone');
    phone.socket.send(JSON.stringify({ v: 0, t: 'join', room: 'MROZ', name: 'Ola' }));
    await phone.next();
    const tv = await connect(server.port, '/ws?role=tv');
    await tv.next();

    phone.socket.send('x'.repeat(5000));
    expect((await phone.closed()).code).toBe(1009);
    expect(await tv.next()).toMatchObject({ t: 'lobbyInfo', players: [{ name: 'Ola', connected: false }] });
  });

  it('answers anything a tv sends with badMessage', async () => {
    const server = await startTestServer(running);
    const tv = await connect(server.port, '/ws?role=tv');
    await tv.next();
    tv.socket.send(JSON.stringify({ v: 0, t: 'join', room: 'MROZ', name: 'TV' }));
    expect(await tv.next()).toMatchObject({ v: 0, t: 'error', code: 'badMessage' });
  });
});
