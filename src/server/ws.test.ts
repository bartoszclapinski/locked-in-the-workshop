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
  it('numbers phones and tells the tv how many are connected', async () => {
    const server = await startTestServer(running);
    const tv = await connect(server.port, '/ws?role=tv');
    expect(await tv.next()).toEqual({ v: 0, t: 'status', phones: 0 });

    const phone1 = await connect(server.port, '/ws?role=phone');
    expect(await phone1.next()).toEqual({ v: 0, t: 'welcome', phoneNumber: 1 });
    expect(await tv.next()).toEqual({ v: 0, t: 'status', phones: 1 });

    const phone2 = await connect(server.port, '/ws?role=phone');
    expect(await phone2.next()).toEqual({ v: 0, t: 'welcome', phoneNumber: 2 });
    expect(await tv.next()).toEqual({ v: 0, t: 'status', phones: 2 });

    phone1.socket.close();
    expect(await tv.next()).toEqual({ v: 0, t: 'status', phones: 1 });

    const phone3 = await connect(server.port, '/ws?role=phone');
    expect(await phone3.next()).toEqual({ v: 0, t: 'welcome', phoneNumber: 1 });
    expect(await tv.next()).toEqual({ v: 0, t: 'status', phones: 2 });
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

describe('ping', () => {
  it('answers the phone and tells every tv, other phones hear nothing', async () => {
    const server = await startTestServer(running);
    const tv = await connect(server.port, '/ws?role=tv');
    await tv.next();
    const phone1 = await connect(server.port, '/ws?role=phone');
    const phone2 = await connect(server.port, '/ws?role=phone');
    await phone1.next();
    await phone2.next();
    await tv.next();
    await tv.next();

    phone1.socket.send(JSON.stringify({ v: 0, t: 'ping', id: 7 }));
    expect(await phone1.next()).toEqual({ v: 0, t: 'pong', id: 7 });
    expect(await tv.next()).toEqual({ v: 0, t: 'pinged', phoneNumber: 1 });
    await phone2.silence(150);
  });

  it('works without a tv', async () => {
    const server = await startTestServer(running);
    const phone = await connect(server.port, '/ws?role=phone');
    await phone.next();
    phone.socket.send(JSON.stringify({ v: 0, t: 'ping', id: 1 }));
    expect(await phone.next()).toEqual({ v: 0, t: 'pong', id: 1 });
  });

  it('handles six phones pinging at once', async () => {
    const server = await startTestServer(running);
    const tv = await connect(server.port, '/ws?role=tv');
    await tv.next();
    const phones = await Promise.all(Array.from({ length: 6 }, () => connect(server.port, '/ws?role=phone')));
    const numbers = await Promise.all(
      phones.map(async (p) => {
        const welcome = await p.next();
        return welcome.t === 'welcome' ? welcome.phoneNumber : 0;
      }),
    );
    for (let i = 0; i < 6; i++) await tv.next();

    phones.forEach((p, i) => p.socket.send(JSON.stringify({ v: 0, t: 'ping', id: 100 + i })));
    const pongs = await Promise.all(phones.map((p) => p.next()));
    expect(pongs).toEqual(phones.map((_, i) => ({ v: 0, t: 'pong', id: 100 + i })));
    const pinged = await Promise.all(Array.from({ length: 6 }, () => tv.next()));
    expect(pinged.map((m) => (m.t === 'pinged' ? m.phoneNumber : 0)).sort()).toEqual([...numbers].sort());
  });
});

describe('bad messages', () => {
  it.each([
    'not json',
    '{"t":"dance","v":0}',
    '{"t":"ping"}',
    '{"t":"ping","v":0,"id":"x"}',
    Buffer.from([1, 2, 3]),
  ])('answers %s with badMessage and keeps the phone connected', async (raw) => {
    const server = await startTestServer(running);
    const phone = await connect(server.port, '/ws?role=phone');
    await phone.next();
    phone.socket.send(raw);
    const error = await phone.next();
    expect(error).toMatchObject({ v: 0, t: 'error', code: 'badMessage' });
    phone.socket.send(JSON.stringify({ v: 0, t: 'ping', id: 2 }));
    expect(await phone.next()).toEqual({ v: 0, t: 'pong', id: 2 });
    const other = await connect(server.port, '/ws?role=phone');
    expect(await other.next()).toMatchObject({ t: 'welcome' });
  });

  it('closes a phone that sends more than 4 KiB and keeps running', async () => {
    const server = await startTestServer(running);
    const tv = await connect(server.port, '/ws?role=tv');
    await tv.next();
    const phone = await connect(server.port, '/ws?role=phone');
    await phone.next();
    await tv.next();

    phone.socket.send('x'.repeat(5000));
    expect((await phone.closed()).code).toBe(1009);
    expect(await tv.next()).toEqual({ v: 0, t: 'status', phones: 0 });
    const other = await connect(server.port, '/ws?role=phone');
    expect(await other.next()).toMatchObject({ t: 'welcome', phoneNumber: 1 });
  });

  it('answers anything a tv sends with badMessage', async () => {
    const server = await startTestServer(running);
    const tv = await connect(server.port, '/ws?role=tv');
    await tv.next();
    tv.socket.send(JSON.stringify({ v: 0, t: 'ping', id: 1 }));
    expect(await tv.next()).toMatchObject({ v: 0, t: 'error', code: 'badMessage' });
  });
});
