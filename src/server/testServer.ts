import { createGameServer, type GameServer, type GameServerOptions } from './gameServer';

/** Starts a game server on a free loopback port and remembers it for cleanup. */
export async function startTestServer(
  running: GameServer[],
  options: Partial<GameServerOptions> = {},
): Promise<GameServer> {
  const server = await createGameServer({ port: 0, host: '127.0.0.1', ...options });
  running.push(server);
  return server;
}

export async function closeAll(running: GameServer[]): Promise<void> {
  await Promise.all(running.splice(0).map((server) => server.close()));
}
