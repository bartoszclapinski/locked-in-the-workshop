import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { rootRedirectTarget } from './loopback';
import { notFound, serveStatic } from './staticFiles';

export interface GameServerOptions {
  port: number;
  host: string;
  /** Built clients to serve (`--prod`). Without it the server only handles `/ws` (dev, Vite serves the pages). */
  distDir?: string;
  /** Remote address of a request; injectable so tests can pretend to be another device. */
  remoteAddressOf?: (req: IncomingMessage) => string | undefined;
}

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

  return {
    port: (http.address() as AddressInfo).port,
    close: () =>
      new Promise<void>((resolveClose) => {
        http.closeAllConnections();
        http.close(() => resolveClose());
      }),
  };
}
