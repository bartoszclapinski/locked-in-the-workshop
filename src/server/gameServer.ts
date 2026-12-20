import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { WebSocketServer, type WebSocket } from 'ws';
import { WALK_MS } from '../shared/game/nextRoom';
import { SEAT_LIMITS, type SeatLimits } from '../shared/lobby/lobby';
import type { ServerMessage } from '../shared/protocol';
import type { Adventures } from '../shared/rooms/adventure';
import { startHeartbeat } from './heartbeat';
import { Hub } from './hub';
import { buildJoinUrl } from './joinUrl';
import { rootRedirectTarget } from './loopback';
import { NO_SAVES, type Saves } from './saves';
import { randomSeed } from './seed';
import { notFound, serveStatic } from './staticFiles';

export interface GameServerOptions {
  port: number;
  host: string;
  /** Room code with diacritics, e.g. `MRÓZ`. */
  room: string;
  /** The rooms to play on every level; the first one opens after Start. */
  adventures: Adventures;
  /** Laptop address for the QR code; `null` = no network. */
  lanAddress: string | null;
  /** Port of the phone page in the QR code; default: the port this server listens on. */
  clientPort?: number;
  /** Built clients to serve (`--prod`). Without it the server only handles `/ws` (dev, Vite serves the pages). */
  distDir?: string;
  /** Remote address of a request; injectable so tests can pretend to be another device. */
  remoteAddressOf?: (req: IncomingMessage) => string | undefined;
  /** How often silent clients are detected; a lost phone counts as absent within 2 × this. */
  heartbeatMs?: number;
  /** How long seats wait for absent players; shorter in tests. */
  seatLimits?: SeatLimits;
  /** How long the walk to the next room takes; shorter in tests. */
  walkMs?: number;
  /** Gives the seed of every game, from which its codes are drawn; default: a random one. Known in tests. */
  newSeed?: () => number;
  /** Where the game is saved between rooms; default: nowhere, so no test can touch the saved game of the family. */
  saves?: Saves;
}

const MAX_PAYLOAD_BYTES = 4 * 1024;
const DEFAULT_HEARTBEAT_MS = 5000;
/** How often the server checks what the passing of time has changed. */
const TICK_MS = 250;
export const BAD_ROLE_CLOSE_CODE = 1008;

export interface GameServer {
  port: number;
  close(): Promise<void>;
}

export async function createGameServer(options: GameServerOptions): Promise<GameServer> {
  const remoteAddressOf = options.remoteAddressOf ?? ((req: IncomingMessage) => req.socket.remoteAddress);

  const http = createServer((req, res) => {
    handleHttp(req, res).catch(() => {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  });

  async function handleHttp(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (options.distDir === undefined || req.method !== 'GET') {
      notFound(res);
      return;
    }
    if ((req.url ?? '/').split('?')[0] === '/') {
      res.writeHead(302, { location: rootRedirectTarget(remoteAddressOf(req)) }).end();
      return;
    }
    await serveStatic(options.distDir, req, res);
  }

  await new Promise<void>((resolveListen, rejectListen) => {
    http.once('error', rejectListen);
    http.listen(options.port, options.host, () => {
      http.off('error', rejectListen);
      resolveListen();
    });
  });

  const { port } = http.address() as AddressInfo;
  // The QR address needs the real port, which is known only now (`PORT=0` in tests).
  const hub = new Hub(
    options.room,
    buildJoinUrl(options.lanAddress, options.clientPort ?? port, options.room),
    options.adventures,
    options.seatLimits ?? SEAT_LIMITS,
    options.walkMs ?? WALK_MS,
    options.newSeed ?? randomSeed,
    options.saves ?? NO_SAVES,
  );
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_PAYLOAD_BYTES });

  http.on('upgrade', (req, socket, head) => {
    const url = parseRequestUrl(req.url);
    if (url?.pathname !== '/ws') {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
      onConnection(ws, url.searchParams.get('role'));
    });
  });

  function onConnection(ws: WebSocket, role: string | null): void {
    const peer = { send: (msg: ServerMessage) => ws.send(JSON.stringify(msg)) };
    // A rejected frame (over 4 KiB, invalid UTF-8, bad opcode) is reported here; `ws` closes the socket itself
    // (1009 / 1007 / 1002) and the normal `close` handler frees the client. Without a listener the error would
    // be thrown and stop the whole server.
    ws.on('error', () => {});
    if (role === 'tv') {
      hub.addTv(peer);
      ws.on('message', () => hub.onTvMessage(peer));
      ws.on('close', () => hub.removeTv(peer));
    } else if (role === 'phone') {
      ws.on('message', (data, isBinary) => hub.onPhoneMessage(peer, isBinary ? null : String(data)));
      ws.on('close', () => hub.removePhone(peer));
    } else {
      ws.close(BAD_ROLE_CLOSE_CODE, 'role must be tv or phone');
    }
  }

  // Started only after a successful listen, so a failed start leaves no timers behind.
  const stopHeartbeat = startHeartbeat(wss, options.heartbeatMs ?? DEFAULT_HEARTBEAT_MS);
  const ticking = setInterval(() => hub.tick(), TICK_MS);

  return {
    port,
    close: () =>
      new Promise<void>((resolveClose) => {
        stopHeartbeat();
        clearInterval(ticking);
        for (const ws of wss.clients) ws.terminate();
        wss.close();
        http.closeAllConnections();
        http.close(() => resolveClose());
      }),
  };
}

/** `null` for request targets Node accepts but `URL` cannot parse (e.g. `http://[/ws`). */
function parseRequestUrl(target: string | undefined): URL | null {
  try {
    return new URL(target ?? '/', 'http://localhost');
  } catch {
    return null;
  }
}
