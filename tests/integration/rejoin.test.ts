import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { canAct, screenOf, type PhoneModel } from '../../src/client/phone/phoneModel';
import { createPhoneSession, type PhoneSession } from '../../src/client/phone/phoneSession';
import { createSeatStorage } from '../../src/client/phone/seatStorage';
import { createGameServer, type GameServer } from '../../src/server/gameServer';
import { FIRST_ROOM, loadRoom } from '../../src/server/roomFile';
import { connect, type TestClient } from '../../src/server/wsTestClient';
import { SEAT_LIMITS } from '../../src/shared/lobby/lobby';
import { waitFor } from './waitFor';

let server: GameServer | undefined;
let session: PhoneSession | undefined;
/** The current socket of `session`. */
let socket: WebSocket | undefined;
/** The storage of the browser, shared by all its pages. */
const saved = new Map<string, string>();
const storage = {
  getItem: (key: string) => saved.get(key) ?? null,
  setItem: (key: string, value: string) => void saved.set(key, value),
  removeItem: (key: string) => void saved.delete(key),
};

afterEach(async () => {
  session?.close();
  saved.clear();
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
    seats: createSeatStorage(() => storage, 'page of Ola'),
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
    expect([...saved]).toEqual([]);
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

/** A page of the one browser; its network can be switched off. */
class BrowserPage {
  readonly models: PhoneModel[] = [];
  readonly session: PhoneSession;
  private online = true;
  private socket: WebSocket | undefined;

  constructor(port: number, id: string) {
    this.session = createPhoneSession({
      url: `ws://127.0.0.1:${port}/ws?role=phone`,
      createSocket: (url) => {
        // Nothing listens on port 1.
        this.socket = new WebSocket(this.online ? url : 'ws://127.0.0.1:1');
        this.socket.on('error', () => {});
        return this.socket;
      },
      search: '?room=MROZ',
      seats: createSeatStorage(() => storage, id),
      onChange: (model) => this.models.push(model),
    });
    pages.push(this);
  }

  get model(): PhoneModel {
    const model = this.models.at(-1);
    if (!model) throw new Error('no model yet');
    return model;
  }

  async plays(): Promise<void> {
    await waitFor(() => screenOf(this.model) === 'chooseElf' && canAct(this.model), 2000);
  }

  async join(name: string): Promise<void> {
    await waitFor(() => this.model.status === 'connected', 2000);
    this.session.typeName(name);
    this.session.submit();
    await this.plays();
  }

  async goOffline(): Promise<void> {
    this.online = false;
    this.socket?.terminate();
    await waitFor(() => this.model.status === 'disconnected', 1000);
  }

  /** Waits for the connection; returns the models from that moment on. */
  async goOnline(): Promise<PhoneModel[]> {
    const before = this.models.length;
    this.online = true;
    this.session.networkBack();
    await waitFor(() => this.model.status === 'connected', 2000);
    return this.models.slice(before);
  }
}

const pages: BrowserPage[] = [];

describe('two pages of one browser', () => {
  afterEach(() => {
    for (const page of pages.splice(0)) page.session.close();
  });

  it('a page that was offline when a newer one took the seat takes it back only after a tap', async () => {
    server = await startServer(0, 'MRÓZ');
    const first = new BrowserPage(server.port, 'first');
    await first.join('Ola');
    await first.goOffline();
    const second = new BrowserPage(server.port, 'second');
    await second.plays();

    const models = await first.goOnline();
    expect(models.filter(({ joining }) => joining)).toEqual([]);
    expect(screenOf(first.model)).toBe('replaced');
    expect(canAct(second.model)).toBe(true);

    first.session.playHere();
    await first.plays();
    await waitFor(() => screenOf(second.model) === 'replaced', 1000);
    // Now the first one is the newest, also after another loss.
    await first.goOffline();
    await first.goOnline();
    await first.plays();
    expect(first.model.joinedName).toBe('Ola');
  }, 15_000);

  it('a page whose seat ended while a newer one joined again makes no second player', async () => {
    server = await startServer(0, 'MRÓZ', { lobbyMs: 50, gameMs: 50 });
    const first = new BrowserPage(server.port, 'first');
    await first.join('Ola');
    await first.goOffline();
    const tv = await connect(server.port, '/ws?role=tv');
    await tv.until((msg) => msg.t === 'lobbyInfo' && msg.players.length === 0);
    const second = new BrowserPage(server.port, 'second');
    await waitFor(() => screenOf(second.model) === 'form', 2000);
    await second.join('Ola');

    await first.goOnline();
    expect(screenOf(first.model)).toBe('replaced');
    first.session.playHere();
    await first.plays();
    expect(first.model).toMatchObject({ joinedName: 'Ola', token: second.model.token });
    await waitFor(() => screenOf(second.model) === 'replaced', 1000);
    tv.socket.close();
  }, 15_000);
});
