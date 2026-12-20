import { describe, expect, it } from 'vitest';
import type { Direction } from '../grid/direction';
import type { Tile } from '../grid/tile';
import { ELF_IDS, type ElfId } from '../lobby/elves';
import { createLobby, joinLobby, markAbsent, type LobbyState } from '../lobby/lobby';
import { roomNow } from '../rooms/placedRoom';
import { parseRoom } from '../rooms/room';
import { gameAfterLobbyChange, type GameState } from './gameState';
import { SAME_TIME_MS, plateUnder, platesForTv, settlePlates } from './plates';
import { reduceGame, type GameAction } from './reduceGame';

const both = (text: string) => ({ pl: `${text} (pl)`, en: `${text} (en)` });
const onTheLight = both('The light is on');
const onTheBell = both('Ding!');
const blocked = both('It does not move');

/** The held group; the fourth plate is never needed. */
const [A, B, C, D] = [
  { x: 1, y: 1 },
  { x: 3, y: 1 },
  { x: 5, y: 1 },
  { x: 7, y: 1 },
] as const;
/** The group "same time". */
const [E, F, G] = [
  { x: 1, y: 3 },
  { x: 3, y: 3 },
  { x: 5, y: 3 },
] as const;
const needed = { 2: 2, 3: 2, 4: 3, 5: 3, 6: 3 };

const exit = { conditions: [], effects: [{ type: 'completeRoom', title: both('Out!') }] };
const room = parseRoom('yard', {
  ...{ cols: 8, rows: 7, tileWidth: 96 },
  startTiles: Object.fromEntries(ELF_IDS.map((elf, i) => [elf, { x: i, y: 6 }])),
  objects: [
    {
      ...{ id: 'door', look: 'door', tiles: [{ x: 4, y: 5 }], blocks: false, openWhen: 'lightOn' },
      rules: [{ ...exit, conditions: [{ type: 'flag', flag: 'lightOn' }] }],
    },
    {
      ...{ id: 'table', look: 'table', tiles: [{ x: 0, y: 1 }], blocks: true, name: both('Table') },
      closeUps: [
        {
          ...{ conditions: [], title: both('Drawer'), lines: [{ text: both('Closed') }] },
          keypad: { code: '12', flag: 'drawerOpen', message: both('Click') },
        },
      ],
    },
    {
      ...{ id: 'crate', look: 'crate', tiles: [{ x: 6, y: 1 }], blocks: true },
      rules: [{ conditions: [], effects: [{ type: 'push', blockedText: blocked }] }],
    },
  ],
  plates: [
    {
      ...{ id: 'power', tiles: [A, B, C, D], needed, way: { holdSeconds: 3 } },
      ...{ flag: 'lightOn', message: onTheLight },
    },
    {
      ...{ id: 'bell', tiles: [E, F, G], needed, way: { sameTime: true } },
      ...{ flag: 'bellRang', message: onTheBell },
    },
  ],
});

/** Players p1, p2, … after Start, with the elves in the order of `ELF_IDS`. */
function playing(count: number): LobbyState {
  const players = ELF_IDS.slice(0, count).map((elf, i) => ({
    ...{ id: `p${i + 1}`, name: `Elf ${i + 1}`, elf, ready: true, absentSince: null },
  }));
  return { ...createLobby('MRÓZ'), players, started: true };
}

function afterLobby(game: GameState | null, lobby: LobbyState, now: number): GameState {
  const next = gameAfterLobbyChange(game, lobby, room, now, 0);
  if (next === null) throw new Error('there is no game');
  return next;
}

/** The game of `playing(count)`, looked at at `now`, with the first elves on the given tiles. */
function onTiles(lobby: LobbyState, now: number, ...tiles: Tile[]): GameState {
  return put(afterLobby(null, lobby, 0), lobby, now, ...tiles);
}
function put(game: GameState, lobby: LobbyState, now: number, ...tiles: Tile[]): GameState {
  const moved = Object.fromEntries(tiles.map((tile, i) => [ELF_IDS[i], tile]));
  return settlePlates({ ...game, tiles: { ...game.tiles, ...moved } }, lobby, room, now);
}

function act(game: GameState, lobby: LobbyState, id: string, action: GameAction, now: number): GameState {
  const result = reduceGame(game, lobby, id, action, room, now);
  if (!result.ok) throw new Error(`${action.t} of ${id} refused`);
  return result.state;
}
const step = (game: GameState, lobby: LobbyState, id: string, dir: Direction, now: number): GameState =>
  act(game, lobby, id, { t: 'move', dir }, now);

const lose = (lobby: LobbyState, id: string): LobbyState => markAbsent(lobby, id, 0);
function comeBack(lobby: LobbyState, id: string): LobbyState {
  const result = joinLobby(lobby, { room: 'MRÓZ', name: 'Ola', seat: id });
  if (!result.ok) throw new Error(result.code);
  return result.state;
}

const two = playing(2);
const four = playing(4);
const tick = (game: GameState, lobby: LobbyState, now: number): GameState =>
  settlePlates(game, lobby, room, now);

describe('a group that is held', () => {
  it('is done after the whole time, not before', () => {
    const game = onTiles(two, 10_000, A, B);
    expect(tick(game, two, 12_900).flags).toEqual([]);
    expect(tick(game, two, 13_000).flags).toEqual(['lightOn']);
  });

  it('needs the whole time again after an elf has stepped off and on', () => {
    let game = onTiles(two, 0, A, B);
    game = tick(game, two, 2000);
    game = step(game, two, 'p2', 'sw', 2000);
    game = step(game, two, 'p2', 'ne', 2100);
    expect(tick(game, two, 5099).flags).toEqual([]);
    expect(tick(game, two, 5100).flags).toEqual(['lightOn']);
  });

  it('counts from the last plate that got its elf', () => {
    const game = put(onTiles(two, 0, A), two, 2500, A, B);
    expect(tick(game, two, 5499).flags).toEqual([]);
    expect(tick(game, two, 5500).flags).toEqual(['lightOn']);
  });

  it('is never done with only one of two', () => {
    const game = tick(onTiles(two, 0, A), two, 1000);
    expect(tick(game, two, 1_000_000).flags).toEqual([]);
  });

  it('is not held from a dark plate', () => {
    expect(tick(onTiles(two, 0, A, C), two, 10_000).flags).toEqual([]);
  });

  it('stays done whoever steps off, is lost or returns', () => {
    const done = tick(onTiles(four, 0, A, B, C), four, 3000);
    const isOpen = (game: GameState): boolean | undefined => roomNow(room, game).objects[0]?.isOpen;
    expect(isOpen(done)).toBe(true);
    let game = done;
    for (const id of ['p1', 'p2', 'p3']) game = step(game, four, id, 'sw', 3100);
    const without = lose(four, 'p4');
    game = afterLobby(game, without, 3200);
    expect(isOpen(game)).toBe(true);
    game = tick(afterLobby(game, comeBack(without, 'p4'), 3300), four, 9000);
    expect(game.flags).toEqual(['lightOn']);
    expect(game.plates).toEqual({});
  });

  it('shows the whole seconds that are left, only while all plates are occupied', () => {
    const secondsAt = (game: GameState, now: number) => tick(game, two, now).plates.power?.secondsLeft;
    expect(secondsAt(onTiles(two, 0, A), 500)).toBeNull();
    const game = onTiles(two, 0, A, B);
    expect([0, 1, 1000, 1001, 2000, 2999].map((now) => secondsAt(game, now))).toEqual([3, 3, 2, 2, 1, 1]);
  });

  it('never shows more seconds than the file has, whatever fractions the clock has', () => {
    for (let i = 0; i < 2000; i++) {
      const now = 1000 + i * 1234.5678901;
      expect(onTiles(two, now, A, B).plates.power?.secondsLeft).toBe(3);
    }
  });
});

describe('a group of the kind "same time"', () => {
  it('is done at once with the last step, at most a second after the first one', () => {
    const game = onTiles(two, 500, E, { x: 3, y: 4 });
    expect(step(game, two, 'p2', 'ne', 500 + SAME_TIME_MS).flags).toEqual(['bellRang']);
  });

  it('is not done a moment later, and the first plate goes out', () => {
    const game = step(onTiles(two, 500, E, { x: 3, y: 4 }), two, 'p2', 'ne', 501 + SAME_TIME_MS);
    expect(game.flags).toEqual([]);
    expect(game.plates.bell).toEqual({ steps: ['out', 1501], secondsLeft: null });
  });

  it('goes out also when nobody does anything, and stays out', () => {
    let game = tick(onTiles(two, 0, E), two, 1000);
    expect(game.plates.bell?.steps).toEqual([0, null]);
    game = tick(game, two, 1001);
    expect(game.plates.bell?.steps).toEqual(['out', null]);
    expect(tick(game, two, 1_000_000)).toBe(game);
  });

  it('is done after everybody has stepped off and on again', () => {
    let game = step(onTiles(two, 0, E, { x: 3, y: 4 }), two, 'p2', 'ne', 1001);
    for (const id of ['p1', 'p2']) game = step(game, two, id, 'sw', 3000);
    game = step(game, two, 'p1', 'ne', 4000);
    expect(game.flags).toEqual([]);
    expect(step(game, two, 'p2', 'ne', 4900).flags).toEqual(['bellRang']);
  });

  it('is not done by a chain of steps that is too long', () => {
    let game = put(onTiles(four, 0, E), four, 700, E, F);
    game = put(game, four, 1100, E, F, G);
    expect(game.flags).toEqual([]);
    expect(game.plates.bell?.steps).toEqual(['out', 700, 1100]);
  });
});

describe('the message of a group', () => {
  it('goes once to every player on a shining plate, and to nobody else', () => {
    const six = playing(6);
    // p4 stands on the dark plate.
    const done = tick(onTiles(six, 0, A, B, C, D), six, 3000);
    const toast = { number: 1, text: onTheLight };
    expect(done.toasts).toEqual({ p1: toast, p2: toast, p3: toast });
    expect(tick(done, six, 3250)).toBe(done);
    const after = step(step(done, six, 'p1', 'sw', 3300), six, 'p1', 'ne', 3400);
    expect(tick(after, six, 9000).toasts).toEqual(done.toasts);
  });
});

describe('the number of elves', () => {
  it.each([
    [2, 2],
    [3, 2],
    [4, 3],
    [5, 3],
    [6, 3],
  ])('%i: %i first plates are needed and enough', (elves, plates) => {
    const lobby = playing(elves);
    const tiles = [A, B, C].slice(0, plates);
    const tooFew = onTiles(lobby, 0, ...tiles.slice(0, -1));
    expect(tooFew.plates.power?.steps).toHaveLength(plates);
    expect(tick(tooFew, lobby, 9000).flags).toEqual([]);
    expect(tick(onTiles(lobby, 0, ...tiles), lobby, 3000).flags).toEqual(['lightOn']);
    expect(onTiles(lobby, 0, ...[E, F, G].slice(0, plates)).flags).toEqual(['bellRang']);
  });

  it('falls from 4 to 3: two plates are enough, with the whole time from then', () => {
    const game = afterLobby(onTiles(four, 0, A, B), lose(four, 'p4'), 5000);
    expect(game.plates.power).toEqual({ steps: [5000, 5000], secondsLeft: 3 });
    expect(tick(game, four, 7999).flags).toEqual([]);
    expect(tick(game, four, 8000).flags).toEqual(['lightOn']);
  });

  it('grows from 3 to 4: the third plate is needed, too', () => {
    const without = lose(four, 'p4');
    let game = tick(afterLobby(onTiles(four, 0, A, B), without, 0), without, 2900);
    game = afterLobby(game, comeBack(without, 'p4'), 2900);
    expect(tick(game, four, 60_000).flags).toEqual([]);
    game = put(game, four, 60_000, A, B, C);
    expect(tick(game, four, 62_999).flags).toEqual([]);
    expect(tick(game, four, 63_000).flags).toEqual(['lightOn']);
  });

  it('changes nothing when as many plates are needed as before', () => {
    const five = playing(5);
    const game = afterLobby(onTiles(five, 0, A, B, C), lose(five, 'p5'), 2000);
    expect(tick(game, five, 3000).flags).toEqual(['lightOn']);
  });

  it('is one: the first plate is enough', () => {
    const alone = lose(two, 'p2');
    const game = afterLobby(onTiles(two, 0, A), alone, 1000);
    expect(tick(game, alone, 3999).flags).toEqual([]);
    expect(tick(game, alone, 4000).flags).toEqual(['lightOn']);
  });

  it('falls during "same time": steps that still count stay, an old one does not come back', () => {
    const fresh = afterLobby(onTiles(four, 0, E, F), lose(four, 'p4'), 600);
    expect(fresh.flags).toEqual(['bellRang']);
    const late = afterLobby(onTiles(four, 0, E, F), lose(four, 'p4'), 1200);
    expect(late.flags).toEqual([]);
    expect(late.plates.bell?.steps).toEqual(['out', 'out']);
  });
});

describe('a player on a plate', () => {
  it('who is lost frees it, and who returns to it starts anew', () => {
    const three = playing(3);
    const without = lose(three, 'p2');
    let game = afterLobby(onTiles(three, 0, A, B), without, 2000);
    expect(game.plates.power?.steps).toEqual([0, null]);
    game = afterLobby(game, comeBack(without, 'p2'), 2500);
    expect(game.tiles.handyman).toEqual(B);
    expect(tick(game, three, 5499).flags).toEqual([]);
    expect(tick(game, three, 5500).flags).toEqual(['lightOn']);
  });

  it('counts as stepped on when the plate starts to shine under the elf', () => {
    const without = lose(four, 'p4');
    // Only A and B are needed, and the elf of p3 waits on the third plate of the bell.
    let game = afterLobby(onTiles(four, 0, { x: 2, y: 4 }, { x: 4, y: 4 }, G), without, 0);
    expect(game.plates).toEqual({});
    game = afterLobby(game, comeBack(without, 'p4'), 7000);
    expect(game.plates.bell?.steps).toEqual([null, null, 7000]);
  });

  it('can look at things and type a code without letting go', () => {
    let game = onTiles(two, 0, A, B);
    game = act(game, two, 'p1', { t: 'inspect' }, 500);
    expect(game.inspecting).toEqual({ p1: 'table' });
    game = act(game, two, 'p1', { t: 'keypad', digits: '99' }, 1000);
    game = act(game, two, 'p1', { t: 'keypad', digits: '12' }, 1500);
    game = act(game, two, 'p1', { t: 'closePanel' }, 2000);
    expect(tick(game, two, 2999).flags).toEqual(['drawerOpen']);
    expect(tick(game, two, 3000).flags).toEqual(['drawerOpen', 'lightOn']);
  });
});

describe('a crate', () => {
  it.each([
    ['a shining', four, D, C],
    ['a dark', two, C, D],
  ])('cannot be pushed onto %s plate', (_case, lobby, from, to) => {
    const start = onTiles(lobby, 0, from);
    const shining = put(start, lobby, 0, to).plates.power !== undefined;
    expect(shining).toBe(lobby === four);
    const game = act(start, lobby, 'p1', { t: 'action' }, 100);
    expect(game.movedTiles).toEqual({});
    expect(game.toasts).toEqual({ p1: { number: 1, text: blocked } });
  });

  it('can be pushed past the plates', () => {
    const game = act(onTiles(two, 0, { x: 6, y: 2 }), two, 'p1', { t: 'action' }, 100);
    expect(game.movedTiles).toEqual({ crate: { x: 6, y: 0 } });
  });
});

describe('two groups', () => {
  it('are done one by one, each with its own flag', () => {
    const bell = onTiles(four, 0, E, F, G);
    expect(bell.flags).toEqual(['bellRang']);
    const power = tick(onTiles(four, 0, A, B, C), four, 3000);
    expect(power.flags).toEqual(['lightOn']);
    expect(tick(put(power, four, 4000, E, F, G), four, 4000).flags).toEqual(['lightOn', 'bellRang']);
  });

  it('can be in progress together', () => {
    const game = onTiles(four, 0, A, B, E, F);
    expect(game.plates).toEqual({
      power: { steps: [0, 0, null], secondsLeft: null },
      bell: { steps: [0, 0, null], secondsLeft: null },
    });
  });
});

describe('what the TV gets', () => {
  const tv = (game: GameState) =>
    platesForTv(game, room).map(({ plates, progress }) => ({
      states: plates.map(({ state }) => state),
      progress,
    }));
  const unused = { states: ['shining', 'shining', 'shining'], progress: null };

  it('has all plates in the order of the file with their tiles, and nothing else of the groups', () => {
    const [power, bell] = platesForTv(onTiles(two, 0), room);
    expect(power).toEqual({
      plates: [
        { tile: A, state: 'shining' },
        { tile: B, state: 'shining' },
        { tile: C, state: 'dark' },
        { tile: D, state: 'dark' },
      ],
      progress: null,
    });
    expect(bell?.plates.map(({ tile }) => tile)).toEqual([E, F, G]);
  });

  it('says how holding goes', () => {
    const waiting = { occupied: 2, needed: 3, sameTime: false, secondsLeft: null };
    expect(tv(onTiles(four, 0, A, B))).toEqual([
      { states: ['occupied', 'occupied', 'shining', 'dark'], progress: waiting },
      unused,
    ]);
    const held = tick(onTiles(four, 0, A, B, C), four, 1500);
    expect(tv(held)[0]).toEqual({
      states: ['occupied', 'occupied', 'occupied', 'dark'],
      progress: { ...waiting, occupied: 3, secondsLeft: 2 },
    });
  });

  it('does not count a plate that has gone out as occupied', () => {
    const game = put(tick(onTiles(four, 0, E), four, 1001), four, 1100, E, F);
    expect(tv(game)[1]).toEqual({
      states: ['out', 'occupied', 'shining'],
      progress: { occupied: 1, needed: 3, sameTime: true, secondsLeft: null },
    });
  });

  it('has all plates of a done group as done, also those that were not needed', () => {
    const done = tick(onTiles(two, 0, A, B), two, 3000);
    expect(tv(done)[0]).toEqual({ states: ['done', 'done', 'done', 'done'], progress: null });
    expect(tv(done)[1]?.states).toEqual(['shining', 'shining', 'dark']);
  });

  it('has no progress in a completed room', () => {
    const completed = { durationMs: 1, title: both('Out!'), walkingSince: null };
    const [power] = tv({ ...onTiles(two, 0, A, B), completed });
    expect(power).toEqual({ states: ['occupied', 'occupied', 'dark', 'dark'], progress: null });
  });
});

describe('the plate under an elf', () => {
  it('says how many are occupied and needed', () => {
    const game = onTiles(four, 0, A, B, D);
    const plate = { occupied: 2, needed: 3, goneOut: false };
    expect(plateUnder(game, room, A)).toEqual(plate);
    expect(plateUnder(game, room, B)).toEqual(plate);
  });

  it('is not there on a dark plate, on a done one and on the floor', () => {
    const game = onTiles(four, 0, A, B, D);
    expect(plateUnder(game, room, D)).toBeNull();
    expect(plateUnder(game, room, { x: 2, y: 1 })).toBeNull();
    const done = tick(onTiles(two, 0, A, B), two, 3000);
    expect(plateUnder(done, room, A)).toBeNull();
  });

  it('says when it has gone out, and only under the elf who was too early', () => {
    const game = put(tick(onTiles(four, 0, E), four, 1001), four, 1100, E, F);
    expect(plateUnder(game, room, E)).toEqual({ occupied: 1, needed: 3, goneOut: true });
    expect(plateUnder(game, room, F)).toEqual({ occupied: 1, needed: 3, goneOut: false });
  });
});

describe('the id of a group', () => {
  it.each(['constructor', 'toString', '__proto__'])('may be "%s", a name that every object knows', (id) => {
    const [held] = room.plates;
    if (held === undefined) throw new Error('the room has no plates');
    const odd = { ...room, plates: [{ ...held, id }] };
    const before = onTiles(two, 0, { x: 0, y: 4 }, { x: 1, y: 4 });
    expect(platesForTv(before, odd)[0]?.progress).toBeNull();
    expect(plateUnder(before, odd, A)).toBeNull();

    const onPlates = { ...before, tiles: onTiles(two, 0, A, B).tiles };
    const holding = settlePlates(onPlates, two, odd, 0);
    expect(platesForTv(holding, odd)[0]?.progress).toMatchObject({ occupied: 2, needed: 2 });
    expect(settlePlates(holding, two, odd, 3000).flags).toContain('lightOn');
  });
});

describe('settlePlates', () => {
  it('gives the same object back when nothing has changed', () => {
    const idle = onTiles(two, 0);
    expect(idle.plates).toEqual({});
    expect(tick(idle, two, 500)).toBe(idle);
    const held = onTiles(two, 0, A, B);
    expect(tick(held, two, 999)).toBe(held);
    expect(tick(held, two, 1000)).not.toBe(held);
  });

  it('does nothing in a completed room', () => {
    const held = onTiles(two, 0, A, B);
    const over = { ...held, completed: { durationMs: 1, title: both('Out!'), walkingSince: null } };
    expect(tick(over, two, 9000)).toBe(over);
  });

  it('does not change the game it gets', () => {
    const held = onTiles(two, 0, A, B);
    const before = JSON.stringify(held);
    tick(held, two, 3000);
    expect(JSON.stringify(held)).toBe(before);
  });

  it('knows every elf', () => {
    const elf: ElfId = 'keenEar';
    const six = playing(6);
    const game = afterLobby(null, six, 0);
    const next = settlePlates({ ...game, tiles: { ...game.tiles, [elf]: A } }, six, room, 0);
    expect(next.plates.power?.steps).toEqual([0, null, null]);
  });
});
