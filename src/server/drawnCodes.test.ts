import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseRoom, type Room } from '../shared/rooms/room';
import { onEveryLevel, onOneFloor } from '../shared/rooms/testAdventure';
import { codeIn } from '../shared/rooms/testCodes';
import { loadAdventure, loadAdventures } from './adventureFile';
import { createGameServer, type GameServer, type GameServerOptions } from './gameServer';
import { ROOMS_DIR, loadRoom } from './roomFile';
import {
  openTv,
  pressAction,
  ready,
  receive,
  returning,
  send,
  start,
  startedPair,
  startedPlayers,
} from './testPlayers';
import {
  TEST_ADVENTURE_DIR,
  TEST_LAN_ADDRESS,
  TEST_ROOM,
  closeAll,
  packingRoomOnly,
  startTestServer,
} from './testServer';
import type { TestClient } from './wsTestClient';

// Codes that are different in every game, over real connections.

const running: GameServer[] = [];
afterEach(() => closeAll(running));

/** The host, who stands next to the safe, opens it and then completes the room. */
async function finish(host: TestClient, code: string): Promise<void> {
  await openKeypad(host);
  await typeRight(host, code);
  await pressAction(host);
  await receive(host, 'phoneView', ({ screen }) => screen === 'done');
}

async function openKeypad(phone: TestClient): Promise<void> {
  await pressAction(phone);
  await receive(phone, 'phoneView', ({ closeUp }) => closeUp?.keypad != null);
}

async function typeRight(phone: TestClient, digits: string): Promise<void> {
  send(phone, { t: 'keypad', digits });
  await receive(phone, 'phoneView', ({ closeUp }) => closeUp?.open === true);
}

async function typeWrong(phone: TestClient, digits: string): Promise<void> {
  send(phone, { t: 'keypad', digits });
  const { closeUp } = await receive(phone, 'phoneView');
  expect(closeUp).toMatchObject({ open: false, keypad: { wrongCodes: 1 } });
}

const packingRoom = loadRoom('packing-room-v1');

/** Every Start takes the next seed, so drawing again in the middle of a game would change the code. */
function inTurn(...seeds: number[]): () => number {
  return () => {
    const seed = seeds.shift();
    if (seed === undefined) throw new Error('no more seeds');
    return seed;
  };
}

/** Ola, the host, is the Keen Ear, one step from the tile of both the safe and the door. Kuba is the Handyman. */
async function startedEvening(options: Partial<GameServerOptions>) {
  const server = await startTestServer(running, { adventures: packingRoomOnly(), ...options });
  const [ola, kuba] = await startedPlayers(server, 'keenEar', 'handyman');
  if (!ola || !kuba) throw new Error('a player is missing');
  return { server, ola, kuba };
}

const toTheSafe = (ola: TestClient): void => send(ola, { t: 'move', dir: 'ne' });

/** Both are in the lobby before they are ready: messages of two phones can come to the server in any order. */
async function readyAgain(ola: TestClient, kuba: TestClient): Promise<void> {
  send(ola, { t: 'playAgain' });
  for (const phone of [ola, kuba]) {
    await receive(phone, 'phoneView', ({ screen }) => screen === 'chooseElf');
    ready(phone);
  }
  await receive(ola, 'phoneView', ({ canStart }) => canStart);
}

async function playAgain(ola: TestClient, kuba: TestClient): Promise<void> {
  await readyAgain(ola, kuba);
  start(ola);
  await receive(ola, 'phoneView', ({ screen }) => screen === 'pad');
}

/** The digit in the close-up that the Magnifier opens here. */
async function digitOf(phone: TestClient) {
  send(phone, { t: 'inspect' });
  const { closeUp } = await receive(phone, 'phoneView', (view) => view.closeUp !== null);
  return closeUp?.digit;
}

describe('the seed of a game', () => {
  it('is new at every Start and only then', async () => {
    const newSeed = vi.fn(() => 5);
    const server = await startTestServer(running, {
      adventures: onEveryLevel(loadAdventure(TEST_ADVENTURE_DIR)),
      walkMs: 100,
      newSeed,
    });
    const { ola, kuba } = await startedPair(server);
    expect(newSeed).toHaveBeenCalledTimes(1);

    const tv = await openTv(server);
    await tv.next();
    kuba.socket.close();
    await receive(tv, 'tvView', ({ players }) => players.some(({ connected }) => !connected));
    const back = await returning(server, kuba);
    await receive(back, 'phoneView', ({ screen }) => screen === 'pad');
    for (const code of ['38', '57']) {
      await finish(ola, code);
      send(ola, { t: 'nextRoom' });
      await receive(ola, 'phoneView', ({ screen }) => screen === 'pad');
    }
    await finish(ola, '92');
    await readyAgain(ola, back);
    expect(newSeed).toHaveBeenCalledTimes(1);

    start(ola);
    await receive(ola, 'phoneView', ({ screen }) => screen === 'pad');
    expect(newSeed).toHaveBeenCalledTimes(2);
  });

  it('is random when nobody gives one', async () => {
    const digits = new Set<number | undefined>();
    // Twelve random first digits are all the same once in 100 billion runs.
    for (let i = 0; i < 12; i++) {
      const server = await createGameServer({
        ...{ port: 0, host: '127.0.0.1', room: TEST_ROOM },
        ...{ adventures: loadAdventures(), lanAddress: TEST_LAN_ADDRESS },
      });
      running.push(server);
      const [ola] = await startedPlayers(server, 'keenEar', 'handyman');
      if (!ola) throw new Error('a player is missing');
      digits.add((await digitOf(ola))?.value);
    }
    expect(digits).not.toContain(undefined);
    expect(digits.size).toBeGreaterThan(1);
  });
});

describe('the drawn code of the Packing Room', () => {
  const codeWith = (seed: number): string => codeIn(packingRoom, seed);

  it('is another one after "play again", and the old one is wrong', async () => {
    const { ola, kuba } = await startedEvening({ newSeed: inTurn(1, 2) });
    expect(codeWith(2)).not.toBe(codeWith(1));
    toTheSafe(ola);
    await finish(ola, codeWith(1));
    await playAgain(ola, kuba);
    toTheSafe(ola);
    await openKeypad(ola);
    await typeWrong(ola, codeWith(1));
    await typeRight(ola, codeWith(2));
  });

  it('is the same in every game with a fixed seed', async () => {
    const { ola, kuba } = await startedEvening({ newSeed: () => 7 });
    toTheSafe(ola);
    await finish(ola, codeWith(7));
    await playAgain(ola, kuba);
    toTheSafe(ola);
    await finish(ola, codeWith(7));
  });

  it('stays the same when a phone is lost and returns, another is reloaded, and a TV comes', async () => {
    const { server, ola, kuba } = await startedEvening({ newSeed: inTurn(1, 2, 3, 4) });
    const onTheTable = { value: Number(codeWith(1)[0]), place: 1, of: 4 };
    // Both stand next to the table after this step.
    send(kuba, { t: 'move', dir: 'ne' });
    for (const phone of [ola, kuba]) expect(await digitOf(phone)).toEqual(onTheTable);

    const tv = await openTv(server);
    await tv.next();
    ola.socket.close();
    await receive(tv, 'tvView', ({ players }) => players.some(({ connected }) => !connected));
    const olaBack = await returning(server, ola);
    // The server still has the old connection of Kuba.
    const kubaBack = await returning(server, kuba);
    expect((await (await openTv(server)).next()).t).toBe('tvView');
    for (const phone of [olaBack, kubaBack]) {
      await receive(phone, 'phoneView', ({ screen }) => screen === 'pad');
      expect(await digitOf(phone)).toEqual(onTheTable);
    }
    send(olaBack, { t: 'closePanel' });
    toTheSafe(olaBack);
    await openKeypad(olaBack);
    await typeRight(olaBack, codeWith(1));
  });

  it('belongs to one room: the next one refuses it and has its own', async () => {
    const data: unknown = JSON.parse(readFileSync(join(ROOMS_DIR, 'packing-room-v1.json'), 'utf8'));
    const [first, second]: [Room, Room] = [parseRoom('first', data), parseRoom('second', data)];
    const { ola } = await startedEvening({
      adventures: onEveryLevel(onOneFloor(first, second)),
      walkMs: 100,
      newSeed: inTurn(1),
    });
    toTheSafe(ola);
    await finish(ola, codeIn(first, 1));
    send(ola, { t: 'nextRoom' });
    await receive(ola, 'phoneView', ({ screen }) => screen === 'pad');
    const digit = await digitOf(ola);
    expect(digit).toEqual({ value: Number(codeIn(second, 1)[0]), place: 1, of: 4 });
    send(ola, { t: 'closePanel' });
    toTheSafe(ola);
    await openKeypad(ola);
    await typeWrong(ola, codeIn(first, 1));
    await typeRight(ola, codeIn(second, 1));
  });
});
