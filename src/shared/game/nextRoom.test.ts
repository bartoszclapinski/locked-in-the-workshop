import { describe, expect, it } from 'vitest';
import { ELF_IDS, type ElfId } from '../lobby/elves';
import { createLobby, hostOf, joinLobby, markAbsent, type LobbyState } from '../lobby/lobby';
import type { Adventure } from '../rooms/adventure';
import { parseRoom, type Room } from '../rooms/room';
import { gameAfterLobbyChange, type GameState } from './gameState';
import { nextRoom } from './nextRoom';
import { reduceGame, type GameAction } from './reduceGame';

const text = { pl: 'Tekst', en: 'Text' };

/**
 * A row of elves at `y`, the Strongman first; next to him is a lamp with a close-up, a keypad and the way out, and next
 * to Tiny, who is the last one, a crate. Every room has the same ids and flags.
 */
function room(id: string, cols: number, y: number): Room {
  const row: ElfId[] = ['strongman', 'handyman', 'uvTorch', 'runeReader', 'keenEar', 'tiny'];
  return parseRoom(id, {
    ...{ cols, rows: 6, tileWidth: 72 },
    startTiles: Object.fromEntries(row.map((elf, i) => [elf, { x: i + 1, y }])),
    objects: [
      {
        ...{ id: 'safe', look: 'safe', tiles: [{ x: 0, y }], blocks: true, openWhen: 'open' },
        rules: [
          {
            conditions: [{ type: 'flag', flag: 'open' }],
            effects: [{ type: 'completeRoom', title: { pl: `Koniec ${id}`, en: `The end of ${id}` } }],
          },
          { conditions: [], effects: [{ type: 'showCloseUp' }] },
        ],
        name: text,
        closeUps: [
          {
            ...{ conditions: [], title: text, lines: [{ text }] },
            keypad: { code: '12', flag: 'open', message: text },
          },
        ],
      },
      {
        ...{ id: 'crate', look: 'crate', tiles: [{ x: 6, y: y + 1 }], blocks: true },
        rules: [
          {
            conditions: [],
            effects: [
              { type: 'push', blockedText: text },
              { type: 'message', text },
            ],
          },
        ],
      },
    ],
  });
}

const [first, second, third] = [room('first', 8, 1), room('second', 9, 3), room('third', 10, 2)];
const adventure: Adventure = { rooms: [first, second, third] };
const refused = { ok: false, code: 'notAllowed' };

/** Players p1, p2, … after Start. */
function playing(...elves: ElfId[]): LobbyState {
  const players = elves.map((elf, i) => ({
    ...{ id: `p${i + 1}`, name: `Elf ${i + 1}`, elf, ready: true, absentSince: null },
  }));
  return { ...createLobby('MRÓZ'), players, started: true };
}
const pair = playing('strongman', 'tiny');

function started(lobby: LobbyState, now = 0): GameState {
  const game = gameAfterLobbyChange(null, lobby, first, now);
  if (game === null) throw new Error('the game has not started');
  return game;
}

function act(
  game: GameState,
  lobby: LobbyState,
  id: string,
  action: GameAction,
  inRoom: Room,
  now = 0,
): GameState {
  const result = reduceGame(game, lobby, id, action, inRoom, now);
  if (!result.ok) throw new Error(`${action.t} refused`);
  return result.state;
}

/** p1 opens the safe and completes the room at `now`. */
function finished(game: GameState, lobby: LobbyState, inRoom: Room, now: number): GameState {
  const actions: GameAction[] = [{ t: 'action' }, { t: 'keypad', digits: '12' }, { t: 'action' }];
  const end = actions.reduce((state, action) => act(state, lobby, 'p1', action, inRoom, now), game);
  if (end.completed === null) throw new Error('the room is not completed');
  return end;
}

function opened(game: GameState, lobby: LobbyState, now: number, id = 'p1'): GameState {
  const result = nextRoom(game, lobby, id, adventure, now);
  if (!result.ok) throw new Error('refused');
  return result.state;
}

const over = finished(started(pair), pair, first, 5000);

describe('nextRoom', () => {
  it('leaves nothing of the finished room, although the ids of objects and flags are the same', () => {
    let game = started(pair);
    game = act(game, pair, 'p2', { t: 'action' }, first);
    for (const id of ['p1', 'p2']) game = act(game, pair, id, { t: 'inspect' }, first);
    game = act(game, pair, 'p1', { t: 'keypad', digits: '99' }, first);
    expect(game).toMatchObject({
      movedTiles: { crate: { x: 6, y: 3 } },
      inspecting: { p1: 'safe' },
      wrongCodes: { p1: 1 },
    });
    expect(Object.keys(game.toasts)).toContain('p2');
    const end = finished(game, pair, first, 5000);
    expect(end.flags).toEqual(['open']);

    expect(opened(end, pair, 9000)).toEqual({
      ...{ roomId: 'second', startedAt: 9000, completed: null, earlierSeconds: [5] },
      tiles: { strongman: { x: 1, y: 3 }, tiny: { x: 6, y: 3 } },
      ...{ absentTiles: {}, movedTiles: {}, flags: [], toasts: {}, inspecting: {}, wrongCodes: {} },
    });
  });

  it('puts all six elves on their starting tiles', () => {
    const six = playing(...ELF_IDS);
    const next = opened(finished(started(six), six, first, 5000), six, 9000);
    expect(next.tiles).toEqual(second.startTiles);
  });

  it('opens every room in its order, and nothing after the last one', () => {
    const inSecond = opened(over, pair, 6000);
    const inThird = opened(finished(inSecond, pair, second, 8000), pair, 9000);
    expect(inThird).toMatchObject({ roomId: 'third', earlierSeconds: [5, 2] });
    expect(nextRoom(finished(inThird, pair, third, 9500), pair, 'p1', adventure, 9999)).toEqual(refused);
  });

  it.each<[string, GameState | null, string | undefined]>([
    ['another player', over, 'p2'],
    ['an unknown player', over, 'p9'],
    ['a phone that has not joined', over, undefined],
    ['the host during a room', started(pair), 'p1'],
    ['the host without a game', null, 'p1'],
  ])('is refused for %s', (_case, game, id) => {
    expect(nextRoom(game, pair, id, adventure, 9000)).toEqual(refused);
  });

  it('is refused the second time, because the room is already open', () => {
    expect(nextRoom(opened(over, pair, 9000), pair, 'p1', adventure, 9001)).toEqual(refused);
  });

  it('belongs to the next player when the host is gone, and to nobody when all are', () => {
    const without = markAbsent(pair, 'p1', 0);
    expect(nextRoom(over, without, 'p1', adventure, 9000)).toEqual(refused);
    expect(nextRoom(over, without, 'p2', adventure, 9000).ok).toBe(true);
    expect(nextRoom(over, markAbsent(without, 'p2', 0), undefined, adventure, 9000)).toEqual(refused);
  });
});

describe('a player who is away when the next room opens', () => {
  const without = markAbsent(pair, 'p2', 6000);
  const away = gameAfterLobbyChange(over, without, first, 6000);
  if (away === null) throw new Error('the game has ended');
  const next = opened(away, without, 9000);
  const back = joinLobby(without, { room: 'MROZ', name: '', seat: 'p2' });
  if (!back.ok) throw new Error('the seat is gone');

  it('has no elf on the floor, and returns with it to its starting tile there', () => {
    expect(next.tiles).toEqual({ strongman: second.startTiles.strongman });
    expect(next.absentTiles).toEqual({ tiny: second.startTiles.tiny });
    const game = gameAfterLobbyChange(next, back.state, second, 10_000);
    expect(game?.tiles.tiny).toEqual(second.startTiles.tiny);
    expect(game?.earlierSeconds).toEqual([5]);
    expect(hostOf(back.state)?.id).toBe('p1');
  });

  it('returns next to that tile when somebody stands on it', () => {
    const taken: GameState = { ...next, tiles: { strongman: second.startTiles.tiny } };
    const { tiny } = gameAfterLobbyChange(taken, back.state, second, 10_000)?.tiles ?? {};
    expect(tiny).toEqual({ x: 6, y: 2 });
  });
});

describe('the times of the finished rooms', () => {
  it('are rounded down one by one, and a break between rooms is in none of them', () => {
    const end = finished(started(pair, 1000), pair, first, 1000 + 161_999);
    const opening = 1000 + 161_999 + 5 * 60_000;
    const inSecond = opened(end, pair, opening);
    expect(inSecond).toMatchObject({ startedAt: opening, earlierSeconds: [161] });
    const secondEnd = finished(inSecond, pair, second, opening + 200_999);
    expect(secondEnd).toMatchObject({ completed: { durationMs: 200_999 }, earlierSeconds: [161] });
    expect(opened(secondEnd, pair, 999_999).earlierSeconds).toEqual([161, 200]);
  });

  it('have a room of 0 seconds, too', () => {
    expect(opened(finished(started(pair), pair, first, 999), pair, 2000).earlierSeconds).toEqual([0]);
  });
});
