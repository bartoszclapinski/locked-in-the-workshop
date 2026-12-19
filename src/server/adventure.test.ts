import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { Room } from '../shared/rooms/room';
import { onOneFloor } from '../shared/rooms/testAdventure';
import { loadAdventure } from './adventureFile';
import type { GameServer, GameServerOptions } from './gameServer';
import {
  SILENCE_MS,
  choose,
  joinRoom,
  openPhone,
  openTv,
  rawFrames,
  ready,
  readyPlayer,
  receive,
  returning,
  send,
  start,
  startedPair,
  watchingTv,
} from './testPlayers';
import { TEST_ADVENTURE_DIR, closeAll, startTestServer } from './testServer';
import type { TestClient } from './wsTestClient';

// From room to room over real connections, with the test adventure.

const running: GameServer[] = [];
afterEach(() => closeAll(running));

const adventure = loadAdventure(TEST_ADVENTURE_DIR);
const [cellar, hall, attic] = adventure.rooms as [Room, Room, Room];
const CODES = new Map([
  [cellar, '38'],
  [hall, '57'],
  [attic, '92'],
]);
const startAdventure = (options: Partial<GameServerOptions> = {}): Promise<GameServer> =>
  startTestServer(running, { adventure, ...options });

const action = (phone: TestClient): void => send(phone, { t: 'action' });
const type = (phone: TestClient, digits: string): void => send(phone, { t: 'keypad', digits });
const nextRoom = (phone: TestClient): void => send(phone, { t: 'nextRoom' });
const playAgain = (phone: TestClient): void => send(phone, { t: 'playAgain' });
const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

interface Pair {
  /** The Strongman, the host. He starts next to the safe and the door. */
  ola: TestClient;
  /** Tiny. Starts next to the crate. */
  kuba: TestClient;
}

/** Ola opens the safe and the door of the room. Both phones have read everything. */
async function finish({ ola, kuba }: Pair, room: Room): Promise<void> {
  action(ola);
  await receive(ola, 'phoneView', ({ closeUp }) => closeUp?.keypad != null);
  type(ola, CODES.get(room) ?? '');
  await receive(ola, 'phoneView', ({ closeUp }) => closeUp?.open === true);
  action(ola);
  for (const phone of [ola, kuba]) await receive(phone, 'phoneView', ({ screen }) => screen === 'done');
}

/** Ola goes on; both phones have read the first view of the next room. */
async function goOn({ ola, kuba }: Pair): Promise<void> {
  nextRoom(ola);
  for (const phone of [ola, kuba]) await receive(phone, 'phoneView', ({ screen }) => screen === 'pad');
}

/** The result on the TV. */
async function result(tv: TestClient) {
  const view = await receive(tv, 'tvView', ({ scene }) => scene === 'roomDone');
  if (view.scene !== 'roomDone') throw new Error('not the end');
  return view;
}

async function expectRefused(phone: TestClient, ask: (phone: TestClient) => void): Promise<void> {
  ask(phone);
  expect(await phone.next()).toMatchObject({ t: 'error', code: 'notAllowed' });
}

/** What the TV shows when Ola and Kuba have just entered this room. */
const opened = (room: Room): object => ({
  scene: 'room',
  room: { id: room.id, cols: room.cols, rows: room.rows, tileWidth: room.tileWidth },
  players: [
    { name: 'Ola', elf: 'strongman', tile: room.startTiles.strongman, connected: true, looking: false },
    { name: 'Kuba', elf: 'tiny', tile: room.startTiles.tiny, connected: true, looking: false },
  ],
  objects: room.objects.map(({ id, look, tiles }) => ({ id, look, tiles, open: false })),
});

describe('the way through three rooms', () => {
  it('opens every room as new, sums up the times, and starts again in the first one', async () => {
    const server = await startAdventure();
    const pair = await startedPair(server);
    const { ola, kuba } = pair;
    const tv = await openTv(server);
    expect(await tv.next()).toMatchObject(opened(cellar));

    // A pushed crate, a message, an open close-up and a wrong code.
    action(kuba);
    const pushed = await receive(kuba, 'phoneView');
    expect(pushed.toast).toMatchObject({ number: 1 });
    expect((await receive(tv, 'tvView')).objects[2]?.tiles).toEqual([{ x: 3, y: 2 }]);
    action(ola);
    type(ola, '99');
    await receive(ola, 'phoneView', ({ closeUp }) => closeUp?.keypad?.wrongCodes === 1);
    send(ola, { t: 'closePanel' });
    // So that the times are not 0.
    await pause(1100);
    await finish(pair, cellar);
    const first = await result(tv);
    expect(first).toMatchObject({
      title: { pl: 'Piwnica otwarta!' },
      hostId: 'p1',
      hasNextRoom: true,
      totalSeconds: null,
    });
    expect(first.seconds).toBeGreaterThanOrEqual(1);

    nextRoom(ola);
    expect(await tv.next()).toMatchObject(opened(hall));
    const fresh = { screen: 'pad', toast: null, closeUp: null, hasNextRoom: false };
    expect(await ola.next()).toMatchObject({
      ...fresh,
      ...{ elf: 'strongman', isHost: true, nearby: { pl: 'Sejf w korytarzu' } },
    });
    expect(await kuba.next()).toMatchObject({ ...fresh, elf: 'tiny', isHost: false, nearby: null });
    action(ola);
    expect(await ola.next()).toMatchObject({ closeUp: { open: false, keypad: { wrongCodes: 0 } } });
    send(ola, { t: 'closePanel' });

    await pause(1100);
    await finish(pair, hall);
    const second = await result(tv);
    expect(second).toMatchObject({ title: { pl: 'Korytarz otwarty!' }, hasNextRoom: true });
    expect(second.seconds).toBeGreaterThanOrEqual(1);
    expect(second.totalSeconds).toBe(first.seconds + second.seconds);

    nextRoom(ola);
    expect(await tv.next()).toMatchObject(opened(attic));
    for (const phone of [ola, kuba]) expect(await phone.next()).toMatchObject(fresh);
    await finish(pair, attic);
    const third = await result(tv);
    expect(third).toMatchObject({ title: { pl: 'Strych otwarty!' }, hasNextRoom: false });
    expect(third.totalSeconds).toBe(first.seconds + second.seconds + third.seconds);

    playAgain(ola);
    expect(await tv.next()).toMatchObject({ t: 'lobbyInfo', players: [{ name: 'Ola' }, { name: 'Kuba' }] });
    for (const phone of [ola, kuba]) ready(phone);
    await receive(ola, 'phoneView', ({ canStart }) => canStart);
    start(ola);
    expect(await receive(tv, 'tvView')).toMatchObject(opened(cellar));
    for (const phone of [ola, kuba]) await receive(phone, 'phoneView', ({ screen }) => screen === 'pad');
    await finish(pair, cellar);
    expect(await result(tv)).toMatchObject({ hasNextRoom: true, totalSeconds: null });
  });

  it('tells the phones at the end of a room whether there is a next one', async () => {
    const server = await startAdventure({ adventure: onOneFloor(cellar, hall) });
    const pair = await startedPair(server);
    await finish(pair, cellar);
    const views = async (): Promise<boolean[]> => {
      const back = await returning(server, pair.kuba);
      pair.kuba = back;
      return [(await receive(back, 'phoneView')).hasNextRoom];
    };
    expect(await views()).toEqual([true]);
    await goOn(pair);
    await finish(pair, hall);
    expect(await views()).toEqual([false]);
  });
});

describe('a request that is not allowed', () => {
  it('to go on changes nothing for anybody', async () => {
    const server = await startAdventure({ adventure: onOneFloor(cellar, hall) });
    const stranger = await openPhone(server);
    await expectRefused(stranger, nextRoom);
    const early = await readyPlayer(server, 'Ola', 'strongman');
    await expectRefused(early, nextRoom);
    const kuba = await readyPlayer(server, 'Kuba', 'tiny');
    await receive(early, 'phoneView', ({ canStart }) => canStart);
    start(early);
    const pair: Pair = { ola: early, kuba };
    for (const phone of [early, kuba]) await receive(phone, 'phoneView', ({ screen }) => screen === 'pad');
    await expectRefused(early, nextRoom);

    await finish(pair, cellar);
    const tv = await watchingTv(server);
    for (const phone of [kuba, stranger]) await expectRefused(phone, nextRoom);
    await expectRefused(early, playAgain);
    await tv.silence(SILENCE_MS);
    for (const phone of [early, kuba]) await phone.silence(0);

    await goOn(pair);
    await receive(tv, 'tvView', ({ scene }) => scene === 'room');
    await finish(pair, hall);
    await result(tv);
    await expectRefused(early, nextRoom);
    await tv.silence(SILENCE_MS);
    await kuba.silence(0);
  });

  it('is the second of two quick ones: exactly one room opens', async () => {
    const server = await startAdventure();
    const pair = await startedPair(server);
    await finish(pair, cellar);
    const tv = await watchingTv(server);
    nextRoom(pair.ola);
    nextRoom(pair.ola);
    expect(await pair.ola.next()).toMatchObject({ t: 'phoneView', screen: 'pad' });
    expect(await pair.ola.next()).toMatchObject({ t: 'error', code: 'notAllowed' });
    expect(await tv.next()).toMatchObject(opened(hall));
    await tv.silence(SILENCE_MS);
    for (const phone of [pair.ola, pair.kuba]) {
      if (phone === pair.kuba) await phone.next();
      await phone.silence(0);
    }
  });
});

describe('coming back', () => {
  it('to the second room puts the elf on its starting tile there', async () => {
    // The tile of the Strongman in the attic is outside the cellar, so the first room cannot be used by mistake.
    const server = await startAdventure({ adventure: onOneFloor(cellar, attic) });
    const pair = await startedPair(server);
    await finish(pair, cellar);
    const tv = await watchingTv(server);
    pair.ola.socket.close();
    await receive(tv, 'tvView', ({ players }) => players[0]?.connected === false);
    nextRoom(pair.kuba);
    const away = { name: 'Ola', elf: 'strongman', connected: false, tile: null };
    expect(await tv.next()).toMatchObject({ room: { id: attic.id }, players: [away, { name: 'Kuba' }] });
    const back = await returning(server, pair.ola);
    expect(await receive(back, 'phoneView')).toMatchObject({ screen: 'pad', elf: 'strongman', isHost: true });
    expect(await tv.next()).toMatchObject(opened(attic));
  });

  it('shows the same as the others see, between rooms and in the second one', async () => {
    const server = await startAdventure();
    const pair = await startedPair(server);
    const tv = await watchingTv(server);
    await finish(pair, cellar);
    const card = await result(tv);
    expect(await (await openTv(server)).next()).toEqual(card);
    let kuba = await returning(server, pair.kuba);
    expect(await receive(kuba, 'phoneView')).toMatchObject({
      ...{ screen: 'done', hasNextRoom: true, isHost: false, hostName: 'Ola' },
    });

    nextRoom(pair.ola);
    const room = await receive(tv, 'tvView');
    expect(room).toMatchObject(opened(hall));
    const before = await receive(kuba, 'phoneView');
    expect(await (await openTv(server)).next()).toEqual(room);
    kuba = await returning(server, pair.kuba);
    expect(await receive(kuba, 'phoneView')).toEqual(before);
  });

  it('is not for somebody new, also between rooms', async () => {
    const server = await startAdventure();
    await finish(await startedPair(server), cellar);
    const stranger = await openPhone(server);
    joinRoom(stranger, 'Zosia');
    expect(await stranger.next()).toMatchObject({ t: 'error', code: 'gameStarted' });
  });

  it.each(['between rooms', 'in the second room'])(
    'too late %s finds an open lobby, and the new game starts in the first room',
    async (moment) => {
      const server = await startAdventure({ seatLimits: { lobbyMs: 60_000, gameMs: 200 } });
      const pair = await startedPair(server);
      await finish(pair, cellar);
      if (moment === 'in the second room') await goOn(pair);
      const tv = await watchingTv(server);
      for (const phone of [pair.ola, pair.kuba]) phone.socket.close();
      expect(await receive(tv, 'lobbyInfo')).toMatchObject({ players: [] });
      await startedPair(server);
      expect(await receive(tv, 'tvView')).toMatchObject(opened(cellar));
    },
  );
});

describe('the later rooms', () => {
  /** Every text of the file: ids, flags, codes and what the players read; and the id of the room. */
  function textsOf({ id }: Room): Set<string> {
    const texts = new Set([id]);
    const collect = (value: unknown): void => {
      if (typeof value === 'string') texts.add(value);
      else if (typeof value === 'object' && value !== null) Object.values(value).forEach(collect);
    };
    collect(JSON.parse(readFileSync(join(TEST_ADVENTURE_DIR, 'rooms', `${id}.json`), 'utf8')));
    return texts;
  }

  it('are in no message while the first one is played', async () => {
    const known = textsOf(cellar);
    const secrets = [hall, attic].flatMap((room) => [...textsOf(room)]).filter((text) => !known.has(text));
    expect(secrets).toEqual(
      expect.arrayContaining(['test-hall', 'test-attic', '57', '92', 'Sejf na strychu', 'The hall is open!']),
    );

    // Without the address, which could have the digits of a code.
    const server = await startAdventure({ lanAddress: null });
    const frames: string[][] = [];
    const tv = await openTv(server);
    frames.push(rawFrames(tv));
    const phones: TestClient[] = [];
    for (const [name, elf] of [
      ['Ola', 'strongman'],
      ['Kuba', 'tiny'],
    ] as const) {
      const phone = await openPhone(server);
      frames.push(rawFrames(phone));
      joinRoom(phone, name);
      choose(phone, elf);
      ready(phone);
      await receive(phone, 'phoneView', ({ screen }) => screen === 'lobby');
      phones.push(phone);
    }
    const [ola, kuba] = phones as [TestClient, TestClient];
    start(ola);
    for (const phone of phones) {
      await receive(phone, 'phoneView', ({ screen }) => screen === 'pad');
      send(phone, { t: 'inspect' });
      action(phone);
    }
    await finish({ ola, kuba }, cellar);
    await result(tv);

    for (const screen of frames) {
      // A random token can have any digits.
      const sent = screen.filter((raw) => !raw.includes('"welcome"'));
      expect(sent.length).toBeGreaterThan(3);
      for (const secret of secrets) expect(sent.join('\n')).not.toContain(secret);
    }
  });
});
