import type { WebSocket, WebSocketServer } from 'ws';

/**
 * Pings every client each `intervalMs`. A client that has not answered the previous ping is terminated,
 * which runs its normal `close` handler. A silently lost client is gone within 2 × `intervalMs`.
 */
export function startHeartbeat(wss: WebSocketServer, intervalMs: number): () => void {
  const alive = new WeakSet<WebSocket>();

  const markAlive = (ws: WebSocket): void => {
    alive.add(ws);
    ws.on('pong', () => alive.add(ws));
  };
  wss.on('connection', markAlive);

  const timer = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.has(ws)) {
        ws.terminate();
        continue;
      }
      alive.delete(ws);
      ws.ping();
    }
  }, intervalMs);

  return () => {
    clearInterval(timer);
    wss.off('connection', markAlive);
  };
}
