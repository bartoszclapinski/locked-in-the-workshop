import { afterEach, describe, expect, it } from 'vitest';
import type { Tile } from '../shared/grid/tile';
import { ELF_IDS, type ElfId } from '../shared/lobby/elves';
import type { ServerMessage } from '../shared/protocol';
import type { GameServer } from './gameServer';
import { closeAll, startTestServer } from './testServer';
import { connect, type TestClient } from './wsTestClient';

const running: GameServer[] = [];
afterEach(() => closeAll(running));

/** Long enough for a loopback message that should not come. */
const SILENCE_MS = 150;

type Message<T extends ServerMessage['t']> = Extract<ServerMessage, { t: T }>;

const ROOM = { id: 'packing-room-v1', cols: 8, rows: 7, tileWidth: 96 };
const START_TILES: Record<ElfId, Tile> = {
  strongman: { x: 4, y: 4 },
  handyman: { x: 6, y: 4 },
  tiny: { x: 5, y: 5 },
  uvTorch: { x: 1, y: 3 },
  runeReader: { x: 1, y: 1 },
  keenEar: { x: 6, y: 1 },
};

/** Skips messages until one of type `t` fits; fails after 1 second. */
async function receive<T extends ServerMessage['t']>(
  client: TestClient,
  t: T,
  fits: (msg: Message<T>) => boolean = () => true,
): Promise<Message<T>> {
  return (await client.until((msg) => msg.t === t && fits(msg as Message<T>))) as Message<T>;
}

const send = (phone: TestClient, fields: object): void =>
  phone.socket.send(JSON.stringify({ v: 0, ...fields }));
const choose = (phone: TestClient, elf: string): void => send(phone, { t: 'chooseElf', elf });
const ready = (phone: TestClient, value = true): void => send(phone, { t: 'ready', ready: value });
const start = (phone: TestClient): void => send(phone, { t: 'start' });
const joinRoom = (phone: TestClient, name: string): void => send(phone, { t: 'join', room: 'MROZ', name });

const openPhone = (server: GameServer): Promise<TestClient> => connect(server.port, '/ws?role=phone');
const openTv = (server: GameServer): Promise<TestClient> => connect(server.port, '/ws?role=tv');

async function joined(server: GameServer, name: string): Promise<TestClient> {
  const phone = await openPhone(server);
  joinRoom(phone, name);
  expect(await phone.next()).toMatchObject({ t: 'welcome', name });
  return phone;
}

/** Joined, with the elf, and ready. */
async function readyPlayer(server: GameServer, name: string, elf: string): Promise<TestClient> {
  const phone = await joined(server, name);
  choose(phone, elf);
  ready(phone);
  await receive(phone, 'phoneView', (view) => view.screen === 'lobby');
  return phone;
}

async function startedPair(server: GameServer): Promise<{ ola: TestClient; kuba: TestClient }> {
  const ola = await readyPlayer(server, 'Ola', 'strongman');
  const kuba = await readyPlayer(server, 'Kuba', 'tiny');
  start(ola);
  for (const phone of [ola, kuba]) await receive(phone, 'phoneView', (view) => view.screen === 'pad');
  return { ola, kuba };
}

/** A TV that has already read what it gets on connect. */
async function watchingTv(server: GameServer): Promise<TestClient> {
  const tv = await openTv(server);
  await tv.next();
  return tv;
}

describe('choosing an elf', () => {
  it('shows the choice on the own phone, the other phone and the tv', async () => {
    const server = await startTestServer(running);
    const tv = await watchingTv(server);
    const ola = await joined(server, 'Ola');
    const kuba = await joined(server, 'Kuba');

    choose(ola, 'strongman');
    const own = await receive(ola, 'phoneView', (view) => view.elf === 'strongman');
    expect(own).toMatchObject({ screen: 'chooseElf', takenElves: [] });
    const other = await receive(kuba, 'phoneView', (view) => view.takenElves.length > 0);
    expect(other).toMatchObject({ elf: null, takenElves: [{ elf: 'strongman', name: 'Ola' }] });
    const lobby = await receive(tv, 'lobbyInfo', (info) => info.players[0]?.elf === 'strongman');
    expect(lobby.players).toEqual([
      { id: 'p1', name: 'Ola', elf: 'strongman', ready: false },
      { id: 'p2', name: 'Kuba', elf: null, ready: false },
    ]);
  });

  it('frees the old elf when the player changes it', async () => {
    const server = await startTestServer(running);
    const ola = await joined(server, 'Ola');
    const kuba = await joined(server, 'Kuba');
    choose(ola, 'strongman');
    choose(ola, 'keenEar');
    await receive(kuba, 'phoneView', (view) => view.takenElves[0]?.elf === 'keenEar');
    choose(kuba, 'strongman');
    expect(await receive(kuba, 'phoneView')).toMatchObject({ elf: 'strongman' });
  });

  it('gives an elf to exactly one of two phones, the other keeps the old one', async () => {
    const server = await startTestServer(running);
    const rivals = [await joined(server, 'Ola'), await joined(server, 'Kuba')];
    const before = ['uvTorch', 'tiny'];
    for (const [i, phone] of rivals.entries()) {
      choose(phone, before[i] ?? '');
      await receive(phone, 'phoneView', (view) => view.elf === before[i]);
    }
    for (const phone of rivals) choose(phone, 'strongman');

    const results = await Promise.all(
      rivals.map((phone) =>
        phone.until((msg) => msg.t === 'error' || (msg.t === 'phoneView' && msg.elf === 'strongman')),
      ),
    );
    expect(results.map((msg) => msg.t).sort()).toEqual(['error', 'phoneView']);
    const loser = results.findIndex((msg) => msg.t === 'error');
    expect(results[loser]).toMatchObject({ code: 'elfTaken' });

    const lobby = await receive(await openTv(server), 'lobbyInfo');
    expect(lobby.players[loser]?.elf).toBe(before[loser]);
    expect(lobby.players[1 - loser]?.elf).toBe('strongman');
  });

  it('frees the elf of a player who leaves, on every phone and the tv', async () => {
    const server = await startTestServer(running);
    const ola = await joined(server, 'Ola');
    const others = [await joined(server, 'Kuba'), await joined(server, 'Ala')];
    const tv = await watchingTv(server);
    choose(ola, 'strongman');
    for (const phone of others) await receive(phone, 'phoneView', (view) => view.takenElves.length === 1);
    await receive(tv, 'lobbyInfo', (info) => info.players[0]?.elf === 'strongman');

    ola.socket.close();
    for (const phone of others) await receive(phone, 'phoneView', (view) => view.takenElves.length === 0);
    const lobby = await receive(tv, 'lobbyInfo', (info) => info.players.length === 2);
    expect(lobby.players.map(({ name }) => name)).toEqual(['Kuba', 'Ala']);
  });
});

describe('ready', () => {
  it('opens the waiting screen and marks the player; taking it back keeps the elf', async () => {
    const server = await startTestServer(running);
    const tv = await watchingTv(server);
    const ola = await readyPlayer(server, 'Ola', 'strongman');
    await receive(tv, 'lobbyInfo', (info) => info.players[0]?.ready === true);

    ready(ola, false);
    const view = await receive(ola, 'phoneView', ({ screen }) => screen === 'chooseElf');
    expect(view.elf).toBe('strongman');
    const lobby = await receive(tv, 'lobbyInfo');
    expect(lobby.players).toEqual([{ id: 'p1', name: 'Ola', elf: 'strongman', ready: false }]);
  });
});

describe('the host', () => {
  it('is replaced by the next player, who can start at once', async () => {
    const server = await startTestServer(running);
    const ola = await readyPlayer(server, 'Ola', 'strongman');
    const kuba = await readyPlayer(server, 'Kuba', 'tiny');
    await readyPlayer(server, 'Ala', 'keenEar');
    const tv = await watchingTv(server);
    ola.socket.close();
    expect(await receive(kuba, 'phoneView', (view) => view.isHost)).toMatchObject({
      screen: 'lobby',
      hostName: 'Kuba',
      canStart: true,
    });
    expect(await receive(tv, 'lobbyInfo')).toMatchObject({ hostId: 'p2', canStart: true });
  });
});

describe('start', () => {
  it.each([2, 6])('opens the game for %i players', async (count) => {
    const server = await startTestServer(running);
    const tv = await watchingTv(server);
    const phones: TestClient[] = [];
    const players = ELF_IDS.slice(0, count).map((elf, i) => ({
      id: `p${i + 1}`,
      name: `Elf ${i + 1}`,
      elf,
      tile: START_TILES[elf],
    }));
    for (const { name, elf } of players) phones.push(await readyPlayer(server, name, elf));

    start(phones[0] as TestClient);
    expect(await receive(tv, 'tvView')).toEqual({ v: 0, t: 'tvView', scene: 'room', room: ROOM, players });
    for (const [i, phone] of phones.entries()) {
      const view = await receive(phone, 'phoneView', ({ screen }) => screen === 'pad');
      expect(view.elf).toBe(players[i]?.elf);
    }
  });

  it('is refused for a player who is not the host', async () => {
    const server = await startTestServer(running);
    await readyPlayer(server, 'Ola', 'strongman');
    const kuba = await readyPlayer(server, 'Kuba', 'tiny');
    const tv = await watchingTv(server);
    start(kuba);
    expect(await receive(kuba, 'error')).toMatchObject({ code: 'notAllowed' });
    await tv.silence(SILENCE_MS);
  });

  it.each([
    ['joins', 'Ala', (_kuba: TestClient, ala: TestClient) => joinRoom(ala, 'Ala')],
    ['stops being ready', 'Kuba', (kuba: TestClient) => ready(kuba, false)],
  ])('comes too late when somebody %s', async (_case, missing, interrupt) => {
    const server = await startTestServer(running);
    const ola = await readyPlayer(server, 'Ola', 'strongman');
    const kuba = await readyPlayer(server, 'Kuba', 'tiny');
    const ala = await openPhone(server);
    await receive(ola, 'phoneView', (view) => view.canStart);

    interrupt(kuba, ala);
    expect(await receive(ola, 'phoneView', (view) => !view.canStart)).toMatchObject({
      screen: 'lobby',
      waitingFor: [missing],
    });
    start(ola);
    expect(await ola.next()).toMatchObject({ t: 'error', code: 'cannotStart' });
    expect(await receive(await openTv(server), 'lobbyInfo')).toMatchObject({ canStart: false });
  });
});

describe('a started game', () => {
  it('refuses a new phone and the tv does not change', async () => {
    const server = await startTestServer(running);
    await startedPair(server);
    const tv = await watchingTv(server);
    const late = await openPhone(server);
    joinRoom(late, 'Ala');
    expect(await late.next()).toMatchObject({ t: 'error', code: 'gameStarted' });
    await tv.silence(SILENCE_MS);
  });

  it('goes back to the lobby with the same code when everybody has left', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    ola.socket.close();
    expect(await receive(tv, 'tvView')).toMatchObject({ players: [{ name: 'Kuba' }] });
    kuba.socket.close();
    expect(await tv.next()).toMatchObject({ t: 'lobbyInfo', room: 'MRÓZ', players: [], hostId: null });

    const ala = await joined(server, 'Ala');
    expect(await receive(ala, 'phoneView')).toMatchObject({ screen: 'chooseElf', isHost: true });
  });

  it('keeps the tiles of the others when one of three players leaves', async () => {
    const server = await startTestServer(running);
    const ola = await readyPlayer(server, 'Ola', 'strongman');
    const kuba = await readyPlayer(server, 'Kuba', 'tiny');
    await readyPlayer(server, 'Ala', 'keenEar');
    await receive(ola, 'phoneView', (view) => view.canStart);
    start(ola);
    await receive(ola, 'phoneView', ({ screen }) => screen === 'pad');
    const tv = await watchingTv(server);

    kuba.socket.close();
    expect((await receive(tv, 'tvView')).players).toEqual([
      { id: 'p1', name: 'Ola', elf: 'strongman', tile: START_TILES.strongman },
      { id: 'p3', name: 'Ala', elf: 'keenEar', tile: START_TILES.keenEar },
    ]);
  });

  it('puts the elves of the next game on their starting tiles, whatever the joining order', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    ola.socket.close();
    kuba.socket.close();
    await receive(tv, 'lobbyInfo');

    const ala = await readyPlayer(server, 'Ala', 'tiny');
    await readyPlayer(server, 'Jan', 'strongman');
    start(ala);
    const { room, players } = await receive(tv, 'tvView');
    expect(room).toEqual(ROOM);
    expect(players.map(({ name, elf, tile }) => ({ name, elf, tile }))).toEqual([
      { name: 'Ala', elf: 'tiny', tile: START_TILES.tiny },
      { name: 'Jan', elf: 'strongman', tile: START_TILES.strongman },
    ]);
  });
});

describe('a tv opened later', () => {
  it('gets the elves and ready marks in the lobby', async () => {
    const server = await startTestServer(running);
    await readyPlayer(server, 'Ola', 'strongman');
    const tv = await openTv(server);
    expect(await tv.next()).toMatchObject({
      t: 'lobbyInfo',
      players: [{ name: 'Ola', elf: 'strongman', ready: true }],
    });
  });

  it('gets the game after start', async () => {
    const server = await startTestServer(running);
    await startedPair(server);
    const tv = await openTv(server);
    expect(await tv.next()).toMatchObject({
      t: 'tvView',
      room: ROOM,
      players: [
        { name: 'Ola', elf: 'strongman', tile: START_TILES.strongman },
        { name: 'Kuba', elf: 'tiny', tile: START_TILES.tiny },
      ],
    });
  });
});

describe('a wrong request', () => {
  const requests = [
    ['an unknown elf', { t: 'chooseElf', elf: 'santa' }, 'badMessage'],
    ['a missing elf', { t: 'chooseElf' }, 'badMessage'],
    ['a missing ready', { t: 'ready' }, 'badMessage'],
  ] as const;

  it.each([
    ...requests,
    ['chooseElf', { t: 'chooseElf', elf: 'tiny' }, 'notAllowed'],
    ['ready', { t: 'ready', ready: true }, 'notAllowed'],
    ['start', { t: 'start' }, 'notAllowed'],
  ] as const)('from a phone that has not joined: %s', async (_case, request, code) => {
    const server = await startTestServer(running);
    const tv = await watchingTv(server);
    const phone = await openPhone(server);
    send(phone, request);
    expect(await phone.next()).toMatchObject({ t: 'error', code });
    await tv.silence(SILENCE_MS);
    joinRoom(phone, 'Ola');
    expect(await phone.next()).toMatchObject({ t: 'welcome' });
  });

  it.each([...requests, ['ready without an elf', { t: 'ready', ready: true }, 'notAllowed']] as const)(
    'from a joined phone: %s',
    async (_case, request, code) => {
      const server = await startTestServer(running);
      const phone = await joined(server, 'Ola');
      await receive(phone, 'phoneView');
      const tv = await watchingTv(server);
      send(phone, request);
      expect(await phone.next()).toMatchObject({ t: 'error', code });
      await tv.silence(SILENCE_MS);
      choose(phone, 'tiny');
      expect(await phone.next()).toMatchObject({ t: 'phoneView', elf: 'tiny' });
    },
  );

  it('after start is refused and the game goes on', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    for (const request of [
      { t: 'chooseElf', elf: 'keenEar' },
      { t: 'ready', ready: false },
      { t: 'start' },
    ]) {
      send(ola, request);
      expect(await ola.next()).toMatchObject({ t: 'error', code: 'gameStarted' });
    }
    await tv.silence(SILENCE_MS);
    await kuba.silence(0);
  });
});

describe('a repeated request', () => {
  it('that changes nothing sends nothing', async () => {
    const server = await startTestServer(running);
    const ola = await readyPlayer(server, 'Ola', 'strongman');
    const tv = await watchingTv(server);
    ready(ola);
    await tv.silence(SILENCE_MS);
    await ola.silence(0);
    ready(ola, false);
    await ola.next();
    await tv.next();
    choose(ola, 'strongman');
    await tv.silence(SILENCE_MS);
    await ola.silence(0);
  });
});
