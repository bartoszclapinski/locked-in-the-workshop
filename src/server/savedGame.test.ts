import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DOUBLE_TAP_MS } from '../shared/game/doubleTap';
import type { ElfId } from '../shared/lobby/elves';
import type { Level } from '../shared/lobby/level';
import { SEAT_LIMITS } from '../shared/lobby/lobby';
import { chooseRoomCode } from '../shared/lobby/roomCode';
import type { ServerMessage } from '../shared/protocol';
import { roomOf, type Adventure, type Adventures } from '../shared/rooms/adventure';
import { MAX_SEED } from '../shared/rooms/drawnCodes';
import type { Room } from '../shared/rooms/room';
import { onEveryLevel, onOneFloor } from '../shared/rooms/testAdventure';
import { TEST_SEED, codeIn } from '../shared/rooms/testCodes';
import { loadAdventures } from './adventureFile';
import type { GameServer, GameServerOptions } from './gameServer';
import { Hub, type PhonePeer } from './hub';
import { openSaves, type Saves } from './saves';
import {
  SILENCE_MS,
  openPhone,
  openTv,
  pressAction,
  rawFrames,
  readyPlayer,
  receive,
  receiveMap,
  returning,
  send,
  start,
  tokenOf,
  watchingTv,
} from './testPlayers';
import { TEST_ADVENTURE_DIR, TEST_ROOM, closeAll, familyRooms, startTestServer } from './testServer';
import type { TestClient } from './wsTestClient';

// A game that is saved between rooms and played on, over real connections.

const running: GameServer[] = [];
const folders: string[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  await closeAll(running);
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true });
});

const testAdventures = loadAdventures(TEST_ADVENTURE_DIR);
const [CELLAR, HALL, ATTIC] = ['test-cellar', 'test-hall', 'test-attic'] as const;
const nameOf = (id: string) =>
  testAdventures.normal.floors.flatMap(({ rooms }) => rooms).find((room) => room.id === id)?.name;
const offered = (id: string, playOn = true): object => ({ nextRoom: nameOf(id), playOn });

/** One laptop with its folder of saves; the server can be stopped and started again. */
class Laptop {
  readonly dir = mkdtempSync(join(tmpdir(), 'saves-'));
  readonly file = join(this.dir, 'game.json');
  readonly printed: string[] = [];
  private server: GameServer | null = null;

  constructor(
    readonly adventures: Adventures = testAdventures,
    private readonly options: Partial<GameServerOptions> = {},
  ) {
    folders.push(this.dir);
  }

  openSaves(): Saves {
    return openSaves(this.dir, this.adventures.normal, { print: (line) => this.printed.push(line) });
  }

  /** Stops the server, if there is one, and starts a new one, as `main.ts` does. */
  async restart(options: Partial<GameServerOptions> = {}): Promise<GameServer> {
    await this.server?.close();
    const saves = this.openSaves();
    const room = chooseRoomCode([TEST_ROOM], saves.atStart?.room ?? null, () => 0);
    const { adventures } = this;
    this.server = await startTestServer(running, {
      ...{ adventures, room, saves, walkMs: 100, ...this.options, ...options },
    });
    return this.server;
  }

  saved(): string | null {
    return existsSync(this.file) ? readFileSync(this.file, 'utf8') : null;
  }
}

interface Group {
  readonly server: GameServer;
  readonly tv: TestClient;
  /** The host, who stands next to the safe and the door as the Strongman. */
  readonly host: TestClient;
  readonly phones: readonly TestClient[];
}

type Player = readonly [name: string, elf: ElfId];
const PAIR: readonly Player[] = [
  ['Ola', 'strongman'],
  ['Kuba', 'tiny'],
];

/** Everybody is ready and has read it. */
async function inLobby(server: GameServer, players = PAIR): Promise<Group> {
  const tv = await watchingTv(server);
  const phones: TestClient[] = [];
  for (const [name, elf] of players) phones.push(await readyPlayer(server, name, elf));
  const [host] = phones;
  if (!host) throw new Error('no players');
  const allReady = ({ canStart }: { canStart: boolean }): boolean => canStart;
  // The last one has read it in `readyPlayer`.
  for (const phone of phones.slice(0, -1)) await receive(phone, 'phoneView', allReady);
  await receive(tv, 'lobbyInfo', allReady);
  return { server, tv, host, phones };
}

/** The room that opens after Start, as the TV shows it. */
async function begin({ tv, host, phones }: Group) {
  start(host);
  const view = await receive(tv, 'tvView');
  for (const phone of phones) await receive(phone, 'phoneView', ({ screen }) => screen === 'pad');
  return view;
}

/** The host opens the safe and the door; gives back the result on the TV. */
async function finish({ tv, host, phones }: Group, code: string) {
  await pressAction(host);
  await receive(host, 'phoneView', ({ closeUp }) => closeUp?.keypad != null);
  send(host, { t: 'keypad', digits: code });
  await receive(host, 'phoneView', ({ closeUp }) => closeUp?.open === true);
  await pressAction(host);
  for (const phone of phones) await receive(phone, 'phoneView', ({ screen }) => screen === 'done');
  const view = await receive(tv, 'tvView', ({ scene }) => scene === 'roomDone');
  if (view.scene !== 'roomDone') throw new Error('not the end');
  return view;
}

async function goOn({ tv, host, phones }: Group) {
  send(host, { t: 'nextRoom' });
  for (const phone of phones) await receive(phone, 'phoneView', ({ screen }) => screen === 'pad');
  return receive(tv, 'tvView', ({ scene }) => scene === 'room');
}

const codeOf = (id: string, level: Level = 'normal', { [level]: on }: Adventures = testAdventures): string =>
  codeIn(roomOf(on, id));
const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** A laptop on which the first room has just been completed. */
async function afterCellar(options: Partial<GameServerOptions> = {}) {
  const laptop = new Laptop(testAdventures, options);
  const group = await inLobby(await laptop.restart());
  await begin(group);
  const result = await finish(group, codeOf(CELLAR));
  return { laptop, group, result };
}

async function refused(phone: TestClient, playOn: unknown, code: string): Promise<void> {
  send(phone, { t: 'chooseGame', playOn });
  expect(await phone.next()).toMatchObject({ t: 'error', code });
}

const roomOnTv = (id: string): object => ({
  ...{ scene: 'room', room: { id } },
  players: [
    { name: 'Ola', tile: roomOf(testAdventures.normal, id).startTiles.strongman },
    { name: 'Kuba', tile: roomOf(testAdventures.normal, id).startTiles.tiny },
  ],
});

describe('the save', () => {
  it('is on the disk before anybody gets the result, and gone before the result of the last room', () => {
    const laptop = new Laptop();
    const { adventures } = laptop;
    const files: [string, string | null][] = [];
    const note = (msg: ServerMessage): void => {
      const isEnd =
        (msg.t === 'tvView' && msg.scene === 'roomDone') || (msg.t === 'phoneView' && msg.screen === 'done');
      if (isEnd) files.push([msg.t, laptop.saved()]);
    };
    const hub = new Hub(TEST_ROOM, null, adventures, SEAT_LIMITS, 0, () => TEST_SEED, laptop.openSaves());
    hub.addTv({ send: note });
    const phones: PhonePeer[] = PAIR.map(() => ({ send: note }));
    const ask = (phone: PhonePeer, fields: object): void =>
      hub.onPhoneMessage(phone, JSON.stringify({ v: 0, ...fields }));
    phones.forEach((phone, i) => {
      const [name, elf] = PAIR[i] ?? [];
      ask(phone, { t: 'join', room: 'MROZ', name });
      ask(phone, { t: 'chooseElf', elf });
      ask(phone, { t: 'ready', ready: true });
    });
    const [host] = phones;
    if (!host) throw new Error('no host');
    ask(host, { t: 'start' });
    let clock = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    for (const id of [CELLAR, HALL, ATTIC]) {
      files.length = 0;
      ask(host, { t: 'action' });
      ask(host, { t: 'keypad', digits: codeOf(id) });
      expect(files).toEqual([]);
      clock += DOUBLE_TAP_MS;
      ask(host, { t: 'action' });
      expect(files.map(([t]) => t).sort()).toEqual(['phoneView', 'phoneView', 'tvView']);
      for (const [, file] of files) {
        if (id === ATTIC) expect(file).toBeNull();
        else expect(JSON.parse(file ?? '')).toMatchObject({ lastRoomId: id });
      }
      ask(host, { t: 'nextRoom' });
      hub.tick();
    }
  });

  it('has nothing about the players', async () => {
    const { laptop, group } = await afterCellar();
    const file = laptop.saved() ?? '';
    expect(Object.keys(JSON.parse(file) as object)).toEqual([
      ...['version', 'room', 'level', 'seed', 'lastRoomId', 'seconds'],
    ]);
    const personal = ['Ola', 'Kuba', 'strongman', 'tiny', 'p1', 'p2', ...group.phones.map(tokenOf)];
    for (const text of personal) expect(file).not.toContain(text);
  });

  it('is gone after the last room: no choice after "play again" and after a restart', async () => {
    const laptop = new Laptop();
    const group = await inLobby(await laptop.restart());
    send(group.host, { t: 'chooseLevel', level: 'hard' });
    await begin(group);
    for (const id of [CELLAR, HALL]) {
      expect(await finish(group, codeOf(id, 'hard'))).toMatchObject({ saved: true });
      await goOn(group);
    }
    expect(laptop.saved()).not.toBeNull();
    expect(await finish(group, codeOf(ATTIC, 'hard'))).not.toHaveProperty('saved');
    expect(laptop.saved()).toBeNull();

    send(group.host, { t: 'playAgain' });
    const lobby = await receive(group.tv, 'lobbyInfo');
    expect(lobby).toMatchObject({ level: 'hard', players: [{ name: 'Ola' }, { name: 'Kuba' }] });
    expect(lobby).not.toHaveProperty('savedGame');
    const view = await receive(group.host, 'phoneView');
    expect(view).toMatchObject({ screen: 'chooseElf', level: 'hard' });
    expect(view).not.toHaveProperty('savedGame');

    const fresh = await (await openTv(await laptop.restart())).next();
    expect(fresh).toMatchObject({ t: 'lobbyInfo', level: 'normal' });
    expect(fresh).not.toHaveProperty('savedGame');
    expect(laptop.printed).toEqual([]);
  });

  it('is never there in an adventure of one room', async () => {
    const laptop = new Laptop(onEveryLevel(onOneFloor(roomOf(testAdventures.normal, CELLAR))));
    const group = await inLobby(await laptop.restart());
    await begin(group);
    expect(await finish(group, codeOf(CELLAR))).not.toHaveProperty('saved');
    expect(laptop.saved()).toBeNull();
  });

  it('that cannot be written changes nothing for the players, but the tv does not say that it is there', async () => {
    const laptop = new Laptop();
    const rename = (): never => {
      throw Object.assign(new Error('busy'), { code: 'EPERM' });
    };
    const print = (line: string) => laptop.printed.push(line);
    const saves = openSaves(laptop.dir, testAdventures.normal, { print, rename });
    const group = await inLobby(await laptop.restart({ saves }));
    await begin(group);
    const result = await finish(group, codeOf(CELLAR));
    expect(result).toMatchObject({ hasNextRoom: true });
    expect(result).not.toHaveProperty('saved');
    expect(await goOn(group)).toMatchObject(roomOnTv(HALL));
    expect(laptop.printed).toHaveLength(1);
    expect(laptop.printed[0]).toContain('could not be saved');
  });
});

describe('playing on', () => {
  it('after a restart opens the next room on the saved level with its codes, again and again', async () => {
    const laptop = new Laptop();
    let group = await inLobby(await laptop.restart());
    send(group.host, { t: 'chooseLevel', level: 'hard' });
    await begin(group);
    // So that the times are not 0.
    await pause(1100);
    const first = await finish(group, codeOf(CELLAR, 'hard'));

    const newSeed = vi.fn(() => 7);
    group = await inLobby(await laptop.restart({ newSeed }));
    expect(await (await openTv(group.server)).next()).toMatchObject({
      ...{ t: 'lobbyInfo', room: TEST_ROOM, level: 'hard', savedGame: offered(HALL) },
    });
    expect(await begin(group)).toMatchObject(roomOnTv(HALL));
    expect(newSeed).not.toHaveBeenCalled();
    expect(codeOf(HALL, 'hard')).toBe('846');
    await pause(1100);
    const second = await finish(group, '846');
    expect(first.seconds).toBeGreaterThanOrEqual(1);
    expect(second.seconds).toBeGreaterThanOrEqual(1);
    expect(second).toMatchObject({ saved: true, totalSeconds: first.seconds + second.seconds });
    expect(JSON.parse(laptop.saved() ?? '')).toMatchObject({ seed: TEST_SEED, lastRoomId: HALL });

    group = await inLobby(await laptop.restart());
    expect(await begin(group)).toMatchObject(roomOnTv(ATTIC));
    const third = await finish(group, codeOf(ATTIC, 'hard'));
    expect(third.totalSeconds).toBe(first.seconds + second.seconds + third.seconds);
    expect(laptop.saved()).toBeNull();
  });

  it('played on after a restart starts with no mistakes, whatever happened before', async () => {
    const laptop = new Laptop();
    const group = await inLobby(await laptop.restart());
    await begin(group);
    await pressAction(group.host);
    await receive(group.host, 'phoneView', ({ closeUp }) => closeUp?.keypad != null);
    send(group.host, { t: 'keypad', digits: '0' });
    const counted = await receive(group.tv, 'tvView', (view) => view.scene === 'room' && view.mistakes === 1);
    expect(counted).toMatchObject({ mistakes: 1 });
    send(group.host, { t: 'closePanel' });
    await finish(group, codeOf(CELLAR));
    expect(laptop.saved()).not.toContain('mistakes');

    const again = await inLobby(await laptop.restart());
    expect(await begin(again)).toMatchObject({ ...roomOnTv(HALL), mistakes: 0 });
  });

  it('after a restart in the middle of a room starts it anew, and the first attempt is not counted', async () => {
    const { laptop, group, result } = await afterCellar();
    await goOn(group);
    send(group.host, { t: 'action' });
    send(group.host, { t: 'keypad', digits: codeOf(HALL) });
    await receive(group.host, 'phoneView', ({ closeUp }) => closeUp?.open === true);
    await pause(2100);

    const again = await inLobby(await laptop.restart());
    const room = await begin(again);
    expect(room).toMatchObject(roomOnTv(HALL));
    expect(room.objects.every(({ open }) => !open)).toBe(true);
    const second = await finish(again, codeOf(HALL));
    expect(second.seconds).toBeLessThan(2);
    expect(second.totalSeconds).toBe(result.seconds + second.seconds);
  });

  it.each(['the result', 'the walk'])('after a restart during %s opens the next room', async (moment) => {
    const { laptop, group, result } = await afterCellar({ walkMs: 60_000 });
    if (moment === 'the walk') {
      send(group.host, { t: 'nextRoom' });
      await receiveMap(group.tv);
    }
    const again = await inLobby(await laptop.restart());
    expect(await begin(again)).toMatchObject(roomOnTv(HALL));
    const second = await finish(again, codeOf(HALL));
    expect(second.totalSeconds).toBe(result.seconds + second.seconds);
  });

  it('is offered by the same server when everybody has been away for too long, also to other people', async () => {
    const { group } = await afterCellar({ seatLimits: { lobbyMs: 60_000, gameMs: 300 } });
    await goOn(group);
    for (const { socket } of group.phones) socket.close();
    expect(await receive(group.tv, 'lobbyInfo')).toMatchObject({ players: [], savedGame: offered(HALL) });

    const others = await inLobby(group.server, [
      ['Babcia', 'strongman'],
      ['Dziadek', 'uvTorch'],
      ['Zosia', 'keenEar'],
    ]);
    const { startTiles } = roomOf(testAdventures.normal, HALL);
    expect(await begin(others)).toMatchObject({
      room: { id: HALL },
      players: [
        { name: 'Babcia', tile: startTiles.strongman },
        { name: 'Dziadek', tile: startTiles.uvTorch },
        { name: 'Zosia', tile: startTiles.keenEar },
      ],
    });
    expect(await finish(others, codeOf(HALL))).toMatchObject({ saved: true });
  });
});

describe('the choice of the host', () => {
  it('of a new game reaches everybody at once, and the save stays until its first room ends', async () => {
    const { laptop } = await afterCellar();
    const before = laptop.saved();
    const newSeed = vi.fn(() => 7);
    const group = await inLobby(await laptop.restart({ newSeed }));
    const { tv, host, phones } = group;
    send(host, { t: 'chooseGame', playOn: false });
    const chosen = { level: 'normal', canStart: true, savedGame: offered(HALL, false) };
    expect(await tv.next()).toMatchObject({ ...chosen, players: [{ ready: true }, { ready: true }] });
    for (const phone of phones) expect(await phone.next()).toMatchObject({ ...chosen, screen: 'lobby' });
    send(host, { t: 'chooseLevel', level: 'easy' });
    for (const client of [tv, ...phones]) expect(await client.next()).toMatchObject({ level: 'easy' });

    expect(await begin(group)).toMatchObject(roomOnTv(CELLAR));
    expect(newSeed).toHaveBeenCalledTimes(1);
    expect(laptop.saved()).toBe(before);
    expect(await finish(group, codeOf(CELLAR, 'easy'))).toMatchObject({ saved: true, totalSeconds: null });
    expect(JSON.parse(laptop.saved() ?? '')).toMatchObject({ level: 'easy', seed: 7, lastRoomId: CELLAR });

    const tvAfter = await openTv(await laptop.restart());
    expect(await tvAfter.next()).toMatchObject({ level: 'easy', savedGame: offered(HALL) });
  });

  it('that was wrong is undone by a restart before the first room ends', async () => {
    const { laptop, group } = await afterCellar();
    await goOn(group);
    await finish(group, codeOf(HALL));
    const again = await inLobby(await laptop.restart());
    send(again.host, { t: 'chooseGame', playOn: false });
    expect(await begin(again)).toMatchObject(roomOnTv(CELLAR));
    const tv = await openTv(await laptop.restart());
    expect(await tv.next()).toMatchObject({ savedGame: offered(ATTIC) });
  });

  it('is not changed by a request that is refused', async () => {
    const { laptop } = await afterCellar();
    const group = await inLobby(await laptop.restart());
    const [host, kuba] = group.phones as [TestClient, TestClient];
    const stranger = await openPhone(group.server);
    for (const phone of [stranger, kuba]) await refused(phone, false, 'notAllowed');
    for (const phone of [stranger, kuba, host]) await refused(phone, 'no', 'badMessage');
    send(host, { t: 'chooseLevel', level: 'easy' });
    expect(await host.next()).toMatchObject({ t: 'error', code: 'notAllowed' });
    await group.tv.silence(SILENCE_MS);
    for (const phone of group.phones) await phone.silence(0);

    await begin(group);
    for (const phone of group.phones) await refused(phone, false, 'gameStarted');
    await refused(stranger, false, 'notAllowed');
    await group.tv.silence(SILENCE_MS);
  });

  it('is refused without a saved game', async () => {
    const { host, tv } = await inLobby(await new Laptop().restart());
    for (const playOn of [true, false]) await refused(host, playOn, 'notAllowed');
    await tv.silence(SILENCE_MS);
  });

  it('is there for a new tv, for a phone that comes back and for the next host', async () => {
    const { laptop } = await afterCellar();
    const { server, tv, host, phones } = await inLobby(await laptop.restart());
    send(host, { t: 'chooseGame', playOn: false });
    const chosen = { level: 'normal', savedGame: offered(HALL, false) };
    await receive(tv, 'lobbyInfo', ({ level }) => level === 'normal');
    expect(await (await openTv(server)).next()).toMatchObject(chosen);
    const back = await returning(server, host);
    expect(await receive(back, 'phoneView')).toMatchObject({ ...chosen, isHost: true });
    back.socket.close();
    const kuba = phones[1] as TestClient;
    expect(await receive(kuba, 'phoneView', ({ isHost }) => isHost)).toMatchObject(chosen);
  });
});

describe('the secrets of a saved game', () => {
  it('are in nothing that is sent or printed, before and after the restart', async () => {
    const adventures = familyRooms('packing-room-v1', 'parcel-warehouse');
    const [packingRoom, warehouse] = (adventures.normal as Adventure).rooms as unknown as [Room, Room];
    const secrets = [String(MAX_SEED), codeIn(packingRoom, MAX_SEED), codeIn(warehouse, MAX_SEED)];
    // Without the address, which could have the digits of a code.
    const laptop = new Laptop(adventures, { lanAddress: null, newSeed: () => MAX_SEED });
    const onConsole = (['log', 'error', 'warn'] as const).map((name) => vi.spyOn(console, name));
    const players: readonly Player[] = [
      ['Ola', 'keenEar'],
      ['Kuba', 'handyman'],
    ];
    const frames: string[][] = [];
    const watched = async (): Promise<Group> => {
      const server = await laptop.restart();
      const tv = await openTv(server);
      frames.push(rawFrames(tv));
      const group = await inLobby(server, players);
      frames.push(...group.phones.map(rawFrames));
      // What came before that is sent again to a phone that comes back.
      const kuba = await openPhone(server);
      frames.push(rawFrames(kuba));
      send(kuba, { t: 'join', room: 'MROZ', name: '', sessionToken: tokenOf(group.phones[1] as TestClient) });
      await receive(kuba, 'phoneView');
      return { ...group, phones: [group.host, kuba] };
    };

    const group = await watched();
    await begin(group);
    send(group.host, { t: 'move', dir: 'ne' });
    expect(await finish(group, codeIn(packingRoom, MAX_SEED))).toMatchObject({ saved: true });
    expect(laptop.saved()).toContain(String(MAX_SEED));

    const again = await watched();
    expect(await begin(again)).toMatchObject({ room: { id: 'parcel-warehouse' } });

    // A random token can have any digits.
    const sent = frames.flat().filter((raw) => !raw.includes('"welcome"'));
    expect(sent.length).toBeGreaterThan(10);
    const printed = [...laptop.printed, ...onConsole.flatMap(({ mock }) => mock.calls.flat().map(String))];
    for (const secret of secrets) expect([...sent, ...printed].join('\n')).not.toContain(secret);
    const offers = sent.flatMap((raw) => (JSON.parse(raw) as { savedGame?: object }).savedGame ?? []);
    expect(offers.length).toBeGreaterThan(3);
    for (const offer of offers) expect(Object.keys(offer)).toEqual(['nextRoom', 'playOn']);
    for (const spy of onConsole) spy.mockRestore();
  });
});
