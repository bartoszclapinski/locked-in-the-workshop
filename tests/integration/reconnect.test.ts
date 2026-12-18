import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createConnection, type Connection, type ConnectionStatus } from '../../src/client/common/connection';
import { createGameServer, type GameServer } from '../../src/server/gameServer';
import type { ServerMessage } from '../../src/shared/protocol';

const options = { host: '127.0.0.1', room: 'MRÓZ', lanAddress: null };
let server: GameServer | undefined;
let connection: Connection | undefined;

afterEach(async () => {
  connection?.close();
  await server?.close();
});

function waitFor(check: () => boolean, timeoutMs: number): Promise<void> {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const poll = setInterval(() => {
      if (check()) {
        clearInterval(poll);
        resolve();
      } else if (Date.now() - started > timeoutMs) {
        clearInterval(poll);
        reject(new Error(`condition not met within ${timeoutMs} ms`));
      }
    }, 20);
  });
}

describe('client reconnect against the real server', () => {
  it('shows disconnected when the server stops and reconnects when it is back', async () => {
    server = await createGameServer({ port: 0, ...options });
    const { port } = server;
    const statuses: ConnectionStatus[] = [];
    const snapshots: ServerMessage[] = [];
    connection = createConnection({
      url: `ws://127.0.0.1:${port}/ws?role=tv`,
      createSocket: (url) => new WebSocket(url),
      onStatus: (status) => statuses.push(status),
      onMessage: (msg) => {
        if (msg.t === 'lobbyInfo') snapshots.push(msg);
      },
    });

    await waitFor(() => statuses.at(-1) === 'connected' && snapshots.length === 1, 2000);

    const stoppedAt = Date.now();
    await server.close();
    await waitFor(() => statuses.at(-1) === 'disconnected', 3000);
    expect(Date.now() - stoppedAt).toBeLessThan(3000);

    server = await createGameServer({ port, ...options });
    await waitFor(() => statuses.at(-1) === 'connected', 5000);
    await waitFor(() => snapshots.length === 2, 1000);
    expect(statuses).toEqual(['connecting', 'connected', 'disconnected', 'connected']);
  }, 15_000);
});
