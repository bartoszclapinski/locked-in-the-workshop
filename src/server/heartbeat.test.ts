import { afterEach, describe, expect, it } from 'vitest';
import type { GameServer } from './gameServer';
import { closeAll, startTestServer } from './testServer';
import { connect } from './wsTestClient';

const running: GameServer[] = [];
afterEach(() => closeAll(running));

const HEARTBEAT_MS = 100;

describe('heartbeat', () => {
  it('drops a phone that stops answering and frees its number', async () => {
    const server = await startTestServer(running, { heartbeatMs: HEARTBEAT_MS });
    const tv = await connect(server.port, '/ws?role=tv');
    await tv.next();
    // autoPong: false = the phone keeps the socket open but no longer answers (locked screen, lost Wi-Fi).
    const silent = await connect(server.port, '/ws?role=phone', { autoPong: false });
    const healthy = await connect(server.port, '/ws?role=phone');
    expect(await silent.next()).toMatchObject({ t: 'welcome', phoneNumber: 1 });
    expect(await healthy.next()).toMatchObject({ t: 'welcome', phoneNumber: 2 });
    await tv.next();
    await tv.next();

    expect(await tv.next(5 * HEARTBEAT_MS)).toEqual({ v: 0, t: 'status', phones: 1 });
    await expect(silent.closed(5 * HEARTBEAT_MS)).resolves.toBeDefined();

    const next = await connect(server.port, '/ws?role=phone');
    expect(await next.next()).toMatchObject({ t: 'welcome', phoneNumber: 1 });
  });

  it('keeps a phone that answers', async () => {
    const server = await startTestServer(running, { heartbeatMs: HEARTBEAT_MS });
    const tv = await connect(server.port, '/ws?role=tv');
    await tv.next();
    const phone = await connect(server.port, '/ws?role=phone');
    await phone.next();
    await tv.next();

    let pings = 0;
    phone.socket.on('ping', () => pings++);
    await tv.silence(6 * HEARTBEAT_MS);
    expect(pings).toBeGreaterThanOrEqual(4);
    expect(phone.socket.readyState).toBe(phone.socket.OPEN);
  });

  it('stops pinging after close()', async () => {
    const server = await startTestServer(running, { heartbeatMs: HEARTBEAT_MS });
    const phone = await connect(server.port, '/ws?role=phone');
    let pings = 0;
    phone.socket.on('ping', () => pings++);
    await closeAll(running);
    const before = pings;
    await new Promise((resolve) => setTimeout(resolve, 3 * HEARTBEAT_MS));
    expect(pings).toBe(before);
  });
});
