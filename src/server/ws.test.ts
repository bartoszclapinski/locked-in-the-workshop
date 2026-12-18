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
    expect(await tv.next()).toEqual({ v: 0, t: 'status', phones: 0 });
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
    expect(await tv.next()).toEqual({ v: 0, t: 'status', phones: 0 });
  });

  it('rejects other paths', async () => {
    const server = await startTestServer(running);
    await expect(connect(server.port, '/other?role=tv')).rejects.toThrow();
  });
});

describe('phones and the tv', () => {
  it('tells the tv how many phones are connected', async () => {
    const server = await startTestServer(running);
    const tv = await connect(server.port, '/ws?role=tv');
    expect(await tv.next()).toEqual({ v: 0, t: 'status', phones: 0 });

    const phone1 = await connect(server.port, '/ws?role=phone');
    expect(await tv.next()).toEqual({ v: 0, t: 'status', phones: 1 });
    await connect(server.port, '/ws?role=phone');
    expect(await tv.next()).toEqual({ v: 0, t: 'status', phones: 2 });

    phone1.socket.close();
    expect(await tv.next()).toEqual({ v: 0, t: 'status', phones: 1 });
  });

  it('sends the status to every tv', async () => {
    const server = await startTestServer(running);
    const tvA = await connect(server.port, '/ws?role=tv');
    const tvB = await connect(server.port, '/ws?role=tv');
    await tvA.next();
    await tvB.next();
    await connect(server.port, '/ws?role=phone');
    expect(await tvA.next()).toEqual({ v: 0, t: 'status', phones: 1 });
    expect(await tvB.next()).toEqual({ v: 0, t: 'status', phones: 1 });
  });

  it('a tv joining later sees the current count', async () => {
    const server = await startTestServer(running);
    await connect(server.port, '/ws?role=phone');
    await connect(server.port, '/ws?role=phone');
    const tv = await connect(server.port, '/ws?role=tv');
    expect(await tv.next()).toEqual({ v: 0, t: 'status', phones: 2 });
  });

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
    const tv = await connect(server.port, '/ws?role=tv');
    await tv.next();
    const phone = await connect(server.port, '/ws?role=phone');
    await tv.next();

    phone.socket.send('x'.repeat(5000));
    expect((await phone.closed()).code).toBe(1009);
    expect(await tv.next()).toEqual({ v: 0, t: 'status', phones: 0 });
    await connect(server.port, '/ws?role=phone');
    expect(await tv.next()).toEqual({ v: 0, t: 'status', phones: 1 });
  });

  it('answers anything a tv sends with badMessage', async () => {
    const server = await startTestServer(running);
    const tv = await connect(server.port, '/ws?role=tv');
    await tv.next();
    tv.socket.send(JSON.stringify({ v: 0, t: 'join', room: 'MROZ', name: 'TV' }));
    expect(await tv.next()).toMatchObject({ v: 0, t: 'error', code: 'badMessage' });
  });
});
