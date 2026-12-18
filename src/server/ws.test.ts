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
