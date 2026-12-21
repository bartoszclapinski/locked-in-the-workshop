import { afterEach, describe, expect, it } from 'vitest';
import { isFree } from '../shared/game/floor';
import { DIRECTIONS, neighbour, type Direction } from '../shared/grid/direction';
import type { Tile } from '../shared/grid/tile';
import { ELF_IDS, type ElfId } from '../shared/lobby/elves';
import { LEVELS, type Level } from '../shared/lobby/level';
import { objectToInspect, roomNow } from '../shared/rooms/placedRoom';
import type { Room } from '../shared/rooms/room';
import { MAX_SEED } from '../shared/rooms/drawnCodes';
import { codeIn } from '../shared/rooms/testCodes';
import { loadAdventures } from './adventureFile';
import type { GameServer } from './gameServer';
import {
  SILENCE_MS,
  START_TILES,
  choose,
  joinRoom,
  openPhone,
  openTv,
  pressAction,
  rawFrames,
  ready,
  readyPlayer,
  receive,
  returning,
  send,
  start,
  watchingTv,
  withoutTime,
} from './testPlayers';
import { TEST_ADVENTURE_DIR, closeAll, packingRoomOnly, startTestServer } from './testServer';
import type { TestClient } from './wsTestClient';

// The level chosen by the host, over real connections.

const running: GameServer[] = [];
afterEach(() => closeAll(running));

/** The Packing Room. */
const rooms = Object.fromEntries(
  Object.entries(loadAdventures()).map(([level, { rooms: all }]) => [level, all[0]]),
) as Record<Level, Room>;
const CODES: Record<Level, string> = {
  easy: codeIn(rooms.easy),
  normal: codeIn(rooms.normal),
  hard: codeIn(rooms.hard),
};
const chooseLevel = (phone: TestClient, level: unknown): void => send(phone, { t: 'chooseLevel', level });
const action = (phone: TestClient): void => send(phone, { t: 'action' });
const type = (phone: TestClient, digits: string): void => send(phone, { t: 'keypad', digits });

/** Ola (the host) and Kuba, both ready, and a TV; everybody has read everything. */
async function readyPair(server: GameServer, elves: [ElfId, ElfId] = ['strongman', 'tiny']) {
  const ola = await readyPlayer(server, 'Ola', elves[0]);
  const kuba = await readyPlayer(server, 'Kuba', elves[1]);
  await receive(ola, 'phoneView', ({ canStart }) => canStart);
  return { ola, kuba, tv: await watchingTv(server) };
}

/** The pair after the host has chosen Hard; everybody has read it. */
async function pairOnHard(server: GameServer, elves?: [ElfId, ElfId]) {
  const pair = await readyPair(server, elves);
  chooseLevel(pair.ola, 'hard');
  for (const phone of [pair.ola, pair.kuba])
    await receive(phone, 'phoneView', (view) => view.level === 'hard');
  await receive(pair.tv, 'lobbyInfo', (info) => info.level === 'hard');
  return pair;
}

async function silent(...clients: TestClient[]): Promise<void> {
  await clients[0]?.silence(SILENCE_MS);
  for (const client of clients) await client.silence(0);
}

describe('the level in the lobby', () => {
  it('is Normal at first, and the choice of the host reaches everybody, who stay ready', async () => {
    const server = await startTestServer(running);
    expect(await (await openTv(server)).next()).toMatchObject({ t: 'lobbyInfo', level: 'normal' });
    const { ola, kuba, tv } = await readyPair(server);
    chooseLevel(ola, 'hard');
    expect(await tv.next()).toMatchObject({
      ...{ t: 'lobbyInfo', level: 'hard', canStart: true },
      players: [{ ready: true }, { ready: true }],
    });
    for (const phone of [ola, kuba]) {
      expect(await phone.next()).toMatchObject({ screen: 'lobby', level: 'hard', canStart: true });
    }
  });

  it('chosen again is sent to nobody', async () => {
    const { ola, kuba, tv } = await pairOnHard(await startTestServer(running));
    chooseLevel(ola, 'hard');
    await silent(tv, ola, kuba);
  });

  it('is not changed by a request that is refused', async () => {
    const server = await startTestServer(running);
    const { ola, kuba, tv } = await pairOnHard(server);
    const stranger = await openPhone(server);
    const refused = async (phone: TestClient, level: unknown, code: string): Promise<void> => {
      chooseLevel(phone, level);
      expect(await phone.next()).toMatchObject({ t: 'error', code });
    };
    for (const phone of [stranger, kuba]) await refused(phone, 'easy', 'notAllowed');
    for (const phone of [stranger, kuba, ola]) await refused(phone, 'medium', 'badMessage');
    await silent(tv, ola, kuba);

    start(ola);
    for (const phone of [ola, kuba]) await receive(phone, 'phoneView', ({ screen }) => screen === 'pad');
    await receive(tv, 'tvView');
    for (const phone of [ola, kuba]) await refused(phone, 'easy', 'gameStarted');
    await refused(stranger, 'easy', 'notAllowed');
    await refused(ola, 'medium', 'badMessage');
    await silent(tv, ola, kuba);
  });

  it('is there for a new TV and for a phone that comes back', async () => {
    const server = await startTestServer(running);
    const { kuba } = await pairOnHard(server);
    expect(await (await openTv(server)).next()).toMatchObject({ t: 'lobbyInfo', level: 'hard' });
    const back = await returning(server, kuba);
    expect(await receive(back, 'phoneView')).toMatchObject({ screen: 'lobby', level: 'hard' });
  });

  it.each(['in the lobby', 'in the game'])('is Normal again when everybody has left %s', async (place) => {
    const seatLimits = { lobbyMs: 300, gameMs: 300 };
    const { ola, kuba, tv } = await pairOnHard(await startTestServer(running, { seatLimits }));
    if (place === 'in the game') {
      start(ola);
      await receive(tv, 'tvView');
    }
    for (const phone of [ola, kuba]) phone.socket.close();
    const empty = await receive(tv, 'lobbyInfo', ({ players }) => players.length === 0, 2000);
    expect(empty.level).toBe('normal');
  });
});

describe('the Packing Room on the chosen level', () => {
  it.each(LEVELS)('opens on %s, also when Start comes right after the choice', async (level) => {
    const server = await startTestServer(running);
    const { ola, kuba } = await readyPair(server, ['keenEar', 'handyman']);
    chooseLevel(ola, level);
    start(ola);
    for (const phone of [ola, kuba]) await receive(phone, 'phoneView', ({ screen }) => screen === 'pad');
    send(ola, { t: 'move', dir: 'ne' });
    action(ola);
    const { closeUp } = await receive(ola, 'phoneView', (view) => view.closeUp !== null);
    expect(closeUp?.keypad?.length).toBe(CODES[level].length);
    type(ola, CODES[level]);
    await receive(ola, 'phoneView', (view) => view.closeUp?.open === true);
  });

  it('is the same for a phone and a TV that come back', async () => {
    const server = await startTestServer(running);
    const { ola, kuba, tv } = await pairOnHard(server, ['strongman', 'runeReader']);
    start(ola);
    const room = await receive(tv, 'tvView');
    const before = await receive(kuba, 'phoneView', ({ screen }) => screen === 'pad');
    // Only Hard has something to look at there.
    expect(before.nearby).toEqual({ pl: 'Taśma', en: 'Conveyor' });
    expect(withoutTime(await (await openTv(server)).next())).toEqual(withoutTime(room));
    const back = await returning(server, kuba);
    expect(await receive(back, 'phoneView')).toEqual(before);
    send(back, { t: 'inspect' });
    expect(await back.next()).toMatchObject({ closeUp: { look: 'conveyor' } });
  });

  it('is kept for the next game, and can be changed before it', async () => {
    const server = await startTestServer(running, { adventures: packingRoomOnly() });
    const { ola, kuba, tv } = await pairOnHard(server, ['keenEar', 'handyman']);
    start(ola);
    send(ola, { t: 'move', dir: 'ne' });
    action(ola);
    type(ola, CODES.hard);
    await receive(ola, 'phoneView', ({ closeUp }) => closeUp?.open === true);
    await pressAction(ola);
    await receive(ola, 'phoneView', ({ screen }) => screen === 'done');
    send(ola, { t: 'playAgain' });
    expect(await receive(tv, 'lobbyInfo')).toMatchObject({ level: 'hard' });
    expect(await receive(kuba, 'phoneView', ({ screen }) => screen === 'chooseElf')).toMatchObject({
      level: 'hard',
    });
    chooseLevel(ola, 'easy');
    expect(await receive(tv, 'lobbyInfo')).toMatchObject({ level: 'easy' });

    choose(ola, 'keenEar');
    choose(kuba, 'handyman');
    for (const phone of [ola, kuba]) ready(phone);
    await receive(ola, 'phoneView', ({ screen, canStart }) => screen === 'lobby' && canStart);
    start(ola);
    await receive(ola, 'phoneView', ({ screen }) => screen === 'pad');
    send(ola, { t: 'move', dir: 'ne' });
    action(ola);
    const { closeUp } = await receive(ola, 'phoneView', (view) => view.closeUp !== null);
    expect(closeUp?.keypad?.length).toBe(CODES.easy.length);
  });
});

describe('an adventure where only the second room is different on Hard', () => {
  it.each<[Level, string[]]>([
    ['normal', ['38', '57', '92']],
    ['hard', ['38', '846', '92']],
  ])('is played on %s with the codes %j', async (level, codes) => {
    const adventures = loadAdventures(TEST_ADVENTURE_DIR);
    const { ola, kuba } = await readyPair(await startTestServer(running, { adventures, walkMs: 100 }));
    chooseLevel(ola, level);
    start(ola);
    for (const [i, code] of codes.entries()) {
      if (i > 0) send(ola, { t: 'nextRoom' });
      for (const phone of [ola, kuba]) await receive(phone, 'phoneView', ({ screen }) => screen === 'pad');
      action(ola);
      const { closeUp } = await receive(ola, 'phoneView', (view) => view.closeUp !== null);
      expect(closeUp?.keypad?.length).toBe(code.length);
      type(ola, code);
      await receive(ola, 'phoneView', (view) => view.closeUp?.open === true);
      await pressAction(ola);
      for (const phone of [ola, kuba]) await receive(phone, 'phoneView', ({ screen }) => screen === 'done');
    }
  });
});

describe('what is sent', () => {
  // So long that it cannot be in a message by chance.
  const SEED = MAX_SEED;
  const codeOn = (level: Level): string => codeIn(rooms[level], SEED);

  /** Every text and digit of the room as whole JSON values, because a text can be the beginning of another one. */
  function valuesOf(room: Room): Set<string> {
    const values = new Set<string>();
    const collect = (value: unknown): void => {
      if (typeof value !== 'object' || value === null) return;
      const { pl, en, place } = value as Record<string, unknown>;
      if (typeof pl === 'string' && typeof en === 'string') {
        values.add(JSON.stringify(pl)).add(JSON.stringify(en));
      } else if (typeof place === 'number') values.add(JSON.stringify(value));
      else Object.values(value).forEach(collect);
    };
    collect(roomNow(room, { movedTiles: {}, flags: [], seed: SEED }).objects);
    return values;
  }

  /** The shortest way to one of the tiles, around everybody else. */
  function wayTo(goals: readonly Tile[], elf: ElfId, tiles: Record<ElfId, Tile>, room: Room): Direction[] {
    const now = roomNow(room, { movedTiles: { crate: { x: 4, y: 6 } }, flags: [], seed: SEED });
    const others = Object.fromEntries(Object.entries(tiles).filter(([other]) => other !== elf));
    const isGoal = ({ x, y }: Tile): boolean => goals.some((goal) => goal.x === x && goal.y === y);
    const seen = new Set([JSON.stringify(tiles[elf])]);
    const queue: { tile: Tile; way: Direction[] }[] = [{ tile: tiles[elf], way: [] }];
    for (const { tile, way } of queue) {
      if (isGoal(tile)) {
        tiles[elf] = tile;
        return way;
      }
      for (const dir of DIRECTIONS) {
        const next = neighbour(tile, dir);
        if (seen.has(JSON.stringify(next)) || !isFree(others, now, next)) continue;
        seen.add(JSON.stringify(next));
        queue.push({ tile: next, way: [...way, dir] });
      }
    }
    throw new Error(`no way for ${elf}`);
  }

  it.each(LEVELS)('on %s has no code, no seed and nothing that only the other levels have', async (level) => {
    // Without the address, which could have the digits of a code.
    const server = await startTestServer(running, {
      adventures: packingRoomOnly(),
      lanAddress: null,
      newSeed: () => SEED,
    });
    const tv = await openTv(server);
    const frames = [rawFrames(tv)];
    const phones = new Map<ElfId, TestClient>();
    for (const elf of ELF_IDS) {
      const phone = await openPhone(server);
      frames.push(rawFrames(phone));
      joinRoom(phone, elf);
      choose(phone, elf);
      ready(phone);
      await receive(phone, 'phoneView', ({ screen }) => screen === 'lobby');
      phones.set(elf, phone);
    }
    const phoneOf = (elf: ElfId): TestClient => phones.get(elf) as TestClient;
    const host = phoneOf('strongman');
    chooseLevel(host, level);
    start(host);

    // First the crate goes away, so that the shaft can be seen. Then everybody looks at everything.
    action(host);
    await receive(host, 'phoneView', ({ toast }) => toast !== null);
    const room = rooms[level];
    const now = roomNow(room, { movedTiles: { crate: { x: 4, y: 6 } }, flags: [], seed: SEED });
    const tiles = { ...START_TILES };
    for (const [elf, phone] of phones) {
      for (const { id, look, useFrom, closeUps } of now.objects) {
        if (closeUps.length === 0) continue;
        const goals = useFrom.filter((tile) => objectToInspect(now.objects, tile)?.id === id);
        for (const dir of wayTo(goals, elf, tiles, room)) send(phone, { t: 'move', dir });
        send(phone, { t: 'inspect' });
        await receive(phone, 'phoneView', ({ closeUp }) => closeUp?.look === look);
        send(phone, { t: 'closePanel' });
        await receive(phone, 'phoneView', ({ closeUp }) => closeUp === null);
        if (elf === 'strongman') continue;
        action(phone);
        send(phone, { t: 'closePanel' });
      }
      // Back, so as not to stand in the way of the others.
      for (const dir of wayTo([START_TILES[elf]], elf, tiles, room)) send(phone, { t: 'move', dir });
    }

    // One step to the tile of both the safe and the door.
    const last = phoneOf('keenEar');
    send(last, { t: 'move', dir: 'ne' });
    action(last);
    type(last, codeOn(level));
    await receive(last, 'phoneView', ({ closeUp }) => closeUp?.open === true);
    await pressAction(last);
    await receive(tv, 'tvView', ({ scene }) => scene === 'roomDone');
    send(host, { t: 'playAgain' });
    await receive(tv, 'lobbyInfo');

    // A random token can have any digits.
    const sent = frames.flat().filter((raw) => !raw.includes('"welcome"'));
    const all = sent.join('\n');
    const own = valuesOf(room);
    const foreign = LEVELS.flatMap((other) => [...valuesOf(rooms[other])]).filter((value) => !own.has(value));
    expect(new Set(foreign).size).toBeGreaterThan(30);
    expect(sent.length).toBeGreaterThan(100);
    const secrets = [...LEVELS.map(codeOn), String(SEED), '"seed"'];
    for (const secret of [...secrets, ...foreign]) expect(all).not.toContain(secret);
    // The same search finds what this level has: every digit, and what the elves without the skill see.
    const digits = [...own].filter((value) => value.startsWith('{'));
    expect(digits).toHaveLength(codeOn(level).length);
    for (const value of digits) expect(all).toContain(value);
  });
});
