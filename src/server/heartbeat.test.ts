import { afterEach, describe, expect, it } from 'vitest';
import type { GameServer } from './gameServer';
import { closeAll, startTestServer } from './testServer';
import { connect, type TestClient } from './wsTestClient';

const running: GameServer[] = [];
afterEach(() => closeAll(running));

const HEARTBEAT_MS = 100;

function join(phone: TestClient, name: string): void {
  phone.socket.send(JSON.stringify({ v: 0, t: 'join', room: 'MROZ', name }));
}

describe('heartbeat', () => {
  it('shows a joined phone that stops answering as absent and keeps the healthy one', async () => {
    const server = await startTestServer(running, { heartbeatMs: HEARTBEAT_MS });
    // autoPong: false = the phone keeps the socket open but no longer answers (locked screen, lost Wi-Fi).
    const silent = await connect(server.port, '/ws?role=phone', { autoPong: false });
    const healthy = await connect(server.port, '/ws?role=phone');
    join(silent, 'Ola');
    await silent.next();
    join(healthy, 'Kuba');
    await healthy.next();
    const tv = await connect(server.port, '/ws?role=tv');
    expect(await tv.next()).toMatchObject({ players: [{ name: 'Ola' }, { name: 'Kuba' }] });

    expect(await tv.next(5 * HEARTBEAT_MS)).toMatchObject({
      t: 'lobbyInfo',
      players: [
        { name: 'Ola', connected: false },
        { name: 'Kuba', connected: true },
      ],
    });
    await expect(silent.closed(5 * HEARTBEAT_MS)).resolves.toBeDefined();
    expect(healthy.socket.readyState).toBe(healthy.socket.OPEN);
  });

  it('keeps a phone that answers', async () => {
    const server = await startTestServer(running, { heartbeatMs: HEARTBEAT_MS });
    const phone = await connect(server.port, '/ws?role=phone');
    join(phone, 'Ola');
    await phone.next();
    const tv = await connect(server.port, '/ws?role=tv');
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
