import WebSocket from 'ws';
import type { ServerMessage } from '../shared/protocol';

export interface TestClient {
  socket: WebSocket;
  /** Next message not yet consumed; fails after `timeoutMs`. */
  next(timeoutMs?: number): Promise<ServerMessage>;
  /** Resolves when no message arrives for `ms`; fails if one does. */
  silence(ms: number): Promise<void>;
  closed(timeoutMs?: number): Promise<{ code: number; reason: string }>;
}

export async function connect(
  port: number,
  path: string,
  options: WebSocket.ClientOptions = {},
): Promise<TestClient> {
  const socket = new WebSocket(`ws://127.0.0.1:${port}${path}`, options);
  const queue: ServerMessage[] = [];
  const waiters: ((msg: ServerMessage) => void)[] = [];
  socket.on('message', (data) => {
    const msg = JSON.parse(String(data)) as ServerMessage;
    const waiter = waiters.shift();
    if (waiter) waiter(msg);
    else queue.push(msg);
  });
  const closedPromise = new Promise<{ code: number; reason: string }>((resolve) => {
    socket.on('close', (code, reason) => resolve({ code, reason: String(reason) }));
  });
  await new Promise<void>((resolve, reject) => {
    socket.once('open', () => resolve());
    socket.once('error', reject);
  });

  return {
    socket,
    next(timeoutMs = 1000) {
      const queued = queue.shift();
      if (queued) return Promise.resolve(queued);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`no message within ${timeoutMs} ms`)), timeoutMs);
        waiters.push((msg) => {
          clearTimeout(timer);
          resolve(msg);
        });
      });
    },
    async silence(ms) {
      await new Promise((resolve) => setTimeout(resolve, ms));
      if (queue.length > 0) throw new Error(`unexpected message ${JSON.stringify(queue[0])}`);
    },
    closed(timeoutMs = 1000) {
      return Promise.race([
        closedPromise,
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('socket not closed')), timeoutMs),
        ),
      ]);
    },
  };
}
