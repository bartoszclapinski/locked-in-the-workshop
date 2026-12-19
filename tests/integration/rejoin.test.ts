import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import type { PhoneModel } from '../../src/client/phone/phoneModel';
import { createPhoneSession } from '../../src/client/phone/phoneSession';
import { createGameServer, type GameServer } from '../../src/server/gameServer';
import { FIRST_ROOM, loadRoom } from '../../src/server/roomFile';
import { connect, type TestClient } from '../../src/server/wsTestClient';
import { SEAT_LIMITS } from '../../src/shared/lobby/lobby';
import { waitFor } from './waitFor';

let server: GameServer | undefined;
let session: ReturnType<typeof createPhoneSession> | undefined;
/** The current socket of `session`. */
let socket: WebSocket | undefined;

afterEach(async () => {
  session?.close();
  await server?.close();
});

const startServer = (port: number, room: string, seatLimits = SEAT_LIMITS): Promise<GameServer> =>
  createGameServer({
    port,
    host: '127.0.0.1',
    room,
    gameRoom: loadRoom(FIRST_ROOM),
    lanAddress: null,
    seatLimits,
  });

/** A phone that joined the room MRÓZ as "Ola"; returns a way to read its current model. */
async function joinAsOla(port: number): Promise<() => PhoneModel> {
  let model: PhoneModel | undefined;
  const current = (): PhoneModel => {
    if (!model) throw new Error('no model yet');
    return model;
  };
  session = createPhoneSession({
    url: `ws://127.0.0.1:${port}/ws?role=phone`,
    createSocket: (url) => (socket = new WebSocket(url)),
    search: '?room=MROZ',
    seats: { read: () => null, save: () => {}, forget: () => {} },
    onChange: (next) => (model = next),
  });
  await waitFor(() => current().status === 'connected', 2000);
  session.typeName('Ola');
  session.submit();
  await waitFor(() => current().view !== null, 1000);
  return current;
}

describe('a joined phone when the server comes back', () => {
  it('joins the same room again without a tap', async () => {
    server = await startServer(0, 'MRÓZ');
    const { port } = server;
    const model = await joinAsOla(port);
    session?.chooseElf('strongman');
    await waitFor(() => model().view?.elf === 'strongman', 1000);

    await server.close();
    await waitFor(() => model().status === 'disconnected', 3000);
    server = await startServer(port, 'MRÓZ');
    await waitFor(() => model().status === 'connected' && !model().joining, 5000);

    // A restarted server knows no tokens, so the phone comes back as a new player, without the elf.
    expect(model()).toMatchObject({ joinedName: 'Ola', view: { screen: 'chooseElf', elf: null } });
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

/** Starts a game of Ola (the session, Strongman) and Kuba (Tiny). */
async function startWithKuba(port: number, model: () => PhoneModel): Promise<TestClient> {
  const kuba = await connect(port, '/ws?role=phone');
  const send = (fields: object): void => kuba.socket.send(JSON.stringify({ v: 0, ...fields }));
  send({ t: 'join', room: 'MROZ', name: 'Kuba' });
  send({ t: 'chooseElf', elf: 'tiny' });
  send({ t: 'ready', ready: true });
  session?.chooseElf('strongman');
  session?.setReady(true);
  await waitFor(() => model().view?.canStart === true, 1000);
  session?.start();
  await waitFor(() => model().view?.screen === 'pad', 1000);
  return kuba;
}

describe('a phone that lost its connection after start', () => {
  it('is back on the pad with the same elf without a tap', async () => {
    server = await startServer(0, 'MRÓZ');
    const { port } = server;
    const model = await joinAsOla(port);
    await startWithKuba(port, model);

    socket?.terminate();
    await waitFor(() => model().status === 'disconnected', 1000);
    await waitFor(() => model().status === 'connected' && !model().joining, 5000);
    expect(model()).toMatchObject({
      joinedName: 'Ola',
      error: null,
      view: { screen: 'pad', elf: 'strongman' },
    });
  }, 15_000);

  it('joins as a new player with the typed name when its seat is gone and the lobby is open', async () => {
    // Shorter than the 500 ms after which the phone connects again.
    server = await startServer(0, 'MRÓZ', { lobbyMs: 50, gameMs: 50 });
    const { port } = server;
    const model = await joinAsOla(port);
    const oldToken = model().token;
    const kuba = await startWithKuba(port, model);

    kuba.socket.close();
    socket?.terminate();
    await waitFor(() => model().status === 'disconnected', 1000);
    await waitFor(() => model().status === 'connected' && !model().joining, 5000);
    expect(model()).toMatchObject({
      joinedName: 'Ola',
      error: null,
      view: { screen: 'chooseElf', elf: null, isHost: true },
    });
    expect(model().token).not.toBe(oldToken);
  }, 15_000);
});
