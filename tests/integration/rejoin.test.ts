import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import type { PhoneModel } from '../../src/client/phone/phoneModel';
import { createPhoneSession } from '../../src/client/phone/phoneSession';
import { createGameServer, type GameServer } from '../../src/server/gameServer';
import { connect } from '../../src/server/wsTestClient';
import { waitFor } from './waitFor';

let server: GameServer | undefined;
let session: ReturnType<typeof createPhoneSession> | undefined;

afterEach(async () => {
  session?.close();
  await server?.close();
});

const startServer = (port: number, room: string): Promise<GameServer> =>
  createGameServer({ port, host: '127.0.0.1', room, lanAddress: null });

/** A phone that joined the room MRÓZ as "Ola"; returns a way to read its current model. */
async function joinAsOla(port: number): Promise<() => PhoneModel> {
  let model: PhoneModel | undefined;
  const current = (): PhoneModel => {
    if (!model) throw new Error('no model yet');
    return model;
  };
  session = createPhoneSession({
    url: `ws://127.0.0.1:${port}/ws?role=phone`,
    createSocket: (url) => new WebSocket(url),
    search: '?room=MROZ',
    onChange: (next) => (model = next),
  });
  await waitFor(() => current().status === 'connected', 2000);
  session.typeName('Ola');
  session.submit();
  await waitFor(() => current().joinedName === 'Ola', 1000);
  return current;
}

describe('a joined phone when the server comes back', () => {
  it('joins the same room again without a tap', async () => {
    server = await startServer(0, 'MRÓZ');
    const { port } = server;
    const model = await joinAsOla(port);

    await server.close();
    await waitFor(() => model().status === 'disconnected', 3000);
    server = await startServer(port, 'MRÓZ');
    await waitFor(() => model().status === 'connected' && !model().joining, 5000);

    expect(model().joinedName).toBe('Ola');
    const tv = await connect(port, '/ws?role=tv');
    expect(await tv.next()).toMatchObject({ players: [{ name: 'Ola' }] });
    tv.socket.close();
  }, 15_000);

  it('asks for the code when the room has another one', async () => {
    server = await startServer(0, 'MRÓZ');
    const { port } = server;
    const model = await joinAsOla(port);

    await server.close();
    server = await startServer(port, 'ZIMA');
    await waitFor(() => model().error === 'wrongRoom', 5000);

    expect(model()).toMatchObject({ joinedName: null, askCode: true, code: '', name: 'Ola' });
  }, 15_000);
});
