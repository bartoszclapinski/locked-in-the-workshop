import { afterEach, describe, expect, it } from 'vitest';
import { ELF_IDS, type ElfId } from '../shared/lobby/elves';
import { LEVELS, type Level } from '../shared/lobby/level';
import type { Adventure } from '../shared/rooms/adventure';
import { parseRoom } from '../shared/rooms/room';
import { onOneFloor } from '../shared/rooms/testAdventure';
import type { GameServer } from './gameServer';
import {
  openTv,
  rawFrames,
  readyPlayer,
  receive,
  returning,
  send,
  start,
  startedPlayers,
  watchingTv,
} from './testPlayers';
import { closeAll, startTestServer } from './testServer';
import type { TestClient } from './wsTestClient';

// Plates over real connections: time passes without any request.

const running: GameServer[] = [];
afterEach(() => closeAll(running));

const HOLD_MS = 2000;
/** The server looks at the clock every 250 ms; the rest is for a slow machine. */
const LATE_MS = 750;
/** A view that comes when the time has passed. */
const PATIENCE_MS = HOLD_MS + 1500;

const message = { pl: 'Tajny prąd!', en: 'Secret power!' };
/** Every elf starts one step below a tile of the row of plates; the door is above the plate of the Strongman. */
const data = {
  ...{ cols: 8, rows: 5, tileWidth: 96 },
  startTiles: Object.fromEntries(ELF_IDS.map((elf, x) => [elf, { x, y: 4 }])),
  objects: [
    {
      ...{ id: 'door', look: 'door', tiles: [{ x: 0, y: 1 }], blocks: false, openWhen: 'lightOn' },
      rules: [
        {
          conditions: [{ type: 'flag', flag: 'lightOn' }],
          effects: [{ type: 'completeRoom', title: { pl: 'Koniec', en: 'The end' } }],
        },
      ],
    },
  ],
  plates: [
    {
      ...{ id: 'secretGroup', tiles: [0, 1, 2].map((x) => ({ x, y: 3 })), message, flag: 'lightOn' },
      ...{ needed: { 2: 2, 3: 2, 4: 3, 5: 3, 6: 3 }, way: { holdSeconds: HOLD_MS / 1000 } },
    },
  ],
  levels: {
    easy: { plates: { secretGroup: { way: { holdSeconds: 1 } } } },
    hard: { plates: { secretGroup: { way: { sameTime: true } } } },
  },
};
const on = (level: Level): Adventure => onOneFloor(parseRoom('yard', data, level));
const adventures = { easy: on('easy'), normal: on('normal'), hard: on('hard') };

const newServer = (): Promise<GameServer> => startTestServer(running, { adventures });
const stepOn = (phone: TestClient): void => send(phone, { t: 'move', dir: 'ne' });
const stepOff = (phone: TestClient): void => send(phone, { t: 'move', dir: 'sw' });
const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function started<E extends ElfId[]>(server: GameServer, ...elves: E) {
  const phones = await startedPlayers(server, ...elves);
  return { tv: await watchingTv(server), phones: phones as { [K in keyof E]: TestClient } };
}

/** The states of the plates and how holding goes, as soon as they fit. */
async function group(tv: TestClient, fits: (states: string, secondsLeft: number | null) => boolean) {
  const read = (view: Awaited<ReturnType<typeof receive<'tvView'>>>) => {
    const [first] = view.plates;
    const states = first?.plates.map(({ state }) => state).join(' ') ?? '';
    return { states, progress: first?.progress ?? null };
  };
  const view = await receive(
    tv,
    'tvView',
    (one) => fits(read(one).states, read(one).progress?.secondsLeft ?? null),
    PATIENCE_MS,
  );
  return read(view);
}
const isDone = (states: string): boolean => states === 'done done done';
const hasMessage = ({ toast }: { toast: { text: unknown } | null }): boolean =>
  JSON.stringify(toast?.text) === JSON.stringify(message);

const pair = ['strongman', 'handyman'] as const;

describe('plates that are held', () => {
  it('are done by themselves after the whole time, and then nothing more is sent', async () => {
    const { tv, phones } = await started(await newServer(), ...pair);
    const [ola, kuba] = phones;
    stepOn(ola);
    const waiting = await group(tv, (states) => states === 'occupied shining dark');
    expect(waiting.progress).toEqual({ occupied: 1, needed: 2, sameTime: false, secondsLeft: null });
    expect(await receive(ola, 'phoneView')).toMatchObject({
      plate: { occupied: 1, needed: 2, goneOut: false },
    });

    const since = performance.now();
    stepOn(kuba);
    const seconds: (number | null)[] = [];
    await group(tv, (states, secondsLeft) => {
      if (!isDone(states)) seconds.push(secondsLeft);
      return isDone(states);
    });
    expect(performance.now() - since).toBeGreaterThanOrEqual(HOLD_MS);
    expect(performance.now() - since).toBeLessThan(HOLD_MS + LATE_MS);
    expect(seconds).toEqual([2, 1]);
    for (const phone of phones) expect(await receive(phone, 'phoneView', hasMessage)).toBeDefined();
    await Promise.all([tv, ...phones].map((client) => client.silence(1000)));
  });

  it('are done without the fourth player, after the whole time from the loss', async () => {
    const { tv, phones } = await started(await newServer(), 'strongman', 'handyman', 'uvTorch', 'tiny');
    const [ola, kuba, zosia] = phones;
    stepOn(ola);
    stepOn(kuba);
    await group(tv, (states) => states === 'occupied occupied shining');
    await pause(500);
    const since = performance.now();
    zosia.socket.close();
    const held = await group(tv, (states) => states === 'occupied occupied dark');
    expect(held.progress).toEqual({ occupied: 2, needed: 2, sameTime: false, secondsLeft: 2 });
    await group(tv, isDone);
    expect(performance.now() - since).toBeGreaterThanOrEqual(HOLD_MS);
  });
});

describe('a page that is reloaded during a hold', () => {
  it('on the TV shows the same plates and seconds', async () => {
    const server = await newServer();
    const { tv, phones } = await started(server, ...pair);
    for (const phone of phones) stepOn(phone);
    await group(tv, (_states, secondsLeft) => secondsLeft === 2);
    tv.socket.close();
    const again = await group(await openTv(server), () => true);
    expect(again.states).toBe('occupied occupied dark');
    // The next second may have come in between.
    expect([2, 1]).toContain(again.progress?.secondsLeft);
  });

  it('on a phone frees the plate, and the time starts anew when the elf is back', async () => {
    const server = await newServer();
    const { tv, phones } = await started(server, ...pair);
    for (const phone of phones) stepOn(phone);
    await group(tv, (_states, secondsLeft) => secondsLeft === 1);
    const [ola, kuba] = phones;
    kuba.socket.close();
    // Ola is alone on the floor, so only the first plate shines, and her time starts anew, too.
    expect((await group(tv, (states) => states !== 'occupied occupied dark')).states).toBe(
      'occupied dark dark',
    );
    const since = performance.now();
    const back = await returning(server, kuba);
    expect(await receive(back, 'phoneView')).toMatchObject({ plate: { occupied: 2, needed: 2 } });
    expect((await group(tv, () => true)).progress).toMatchObject({ occupied: 2, secondsLeft: 2 });
    for (const phone of [ola, back]) await receive(phone, 'phoneView', hasMessage, PATIENCE_MS);
    expect(performance.now() - since).toBeGreaterThanOrEqual(HOLD_MS);
  });

  it('on a phone whose loss was not noticed does not stop the hold', async () => {
    const server = await newServer();
    const { tv, phones } = await started(server, ...pair);
    const [ola, kuba] = phones;
    stepOn(ola);
    stepOn(kuba);
    const since = performance.now();
    await group(tv, (_states, secondsLeft) => secondsLeft === 1);
    const back = await returning(server, kuba);
    expect(await receive(back, 'phoneView')).toMatchObject({ plate: { occupied: 2, needed: 2 } });
    await receive(back, 'phoneView', hasMessage, PATIENCE_MS);
    expect(performance.now() - since).toBeLessThan(HOLD_MS + LATE_MS);
  });
});

describe('everything that is sent in a whole game with plates', () => {
  it.each(LEVELS)('has no flag, id, rule or early message: %s', async (level) => {
    const server = await newServer();
    const ola = await readyPlayer(server, 'Ola', 'strongman');
    const kuba = await readyPlayer(server, 'Kuba', 'handyman');
    const tv = await openTv(server);
    const clients = { tv: rawFrames(tv), ola: rawFrames(ola), kuba: rawFrames(kuba) };
    send(ola, { t: 'chooseLevel', level });
    await receive(ola, 'phoneView', (view) => view.level === level);
    start(ola);
    await receive(kuba, 'phoneView', ({ screen }) => screen === 'pad');

    const sent = (): string[] => Object.values(clients).flat();
    const hasText = (frame: string): boolean => Object.values(message).some((text) => frame.includes(text));
    stepOn(ola);
    await group(tv, (states) => states === 'occupied shining dark');
    if (level === 'hard') {
      await group(tv, (states) => states === 'out shining dark');
      stepOff(ola);
      await group(tv, (states) => states === 'shining shining dark');
      stepOn(ola);
    }
    expect(sent().filter(hasText)).toEqual([]);
    stepOn(kuba);
    if (level !== 'hard') {
      await group(tv, (_states, secondsLeft) => secondsLeft === 1);
      expect(sent().filter(hasText)).toEqual([]);
    }
    for (const phone of [ola, kuba]) await receive(phone, 'phoneView', hasMessage, PATIENCE_MS);
    stepOn(ola);
    send(ola, { t: 'action' });
    await receive(tv, 'tvView', ({ scene }) => scene === 'roomDone');

    for (const secret of ['lightOn', 'secretGroup', 'holdSeconds', '"2":2', '"way"', '"steps"', '"flag"']) {
      expect(sent().filter((frame) => frame.includes(secret))).toEqual([]);
    }
    // The same search finds the message where it should be, and the TV never gets it.
    expect(clients.ola.some(hasText)).toBe(true);
    expect(clients.kuba.some(hasText)).toBe(true);
    expect(clients.tv.some(hasText)).toBe(false);
    expect(clients.tv.some((frame) => frame.includes('"needed":2'))).toBe(true);
  });
});
