import type { ElfId } from '../lobby/elves';
import { createLobby, type LobbyState } from '../lobby/lobby';
import { parseRoom, type Room } from '../rooms/room';
import type { GameState } from './gameState';
import { DOUBLE_TAP_MS } from './doubleTap';
import { reduceGame, type GameAction } from './reduceGame';

// Small rooms for tests of the way from one to another.

export const text = { pl: 'Tekst', en: 'Text' };

/**
 * A row of elves at `y`, the Strongman first; next to him is a lamp with a close-up, a keypad and the way out, and next
 * to Tiny, who is the last one, a crate. Every room has the same ids and flags.
 */
export function room(id: string, cols: number, y: number): Room {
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

/** Players p1, p2, … after Start. */
export function playing(...elves: ElfId[]): LobbyState {
  const players = elves.map((elf, i) => ({
    ...{ id: `p${i + 1}`, name: `Elf ${i + 1}`, elf, ready: true, absentSince: null },
  }));
  return { ...createLobby('MRÓZ'), players, started: true };
}

export function act(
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

/** p1 opens the safe with the code and completes the room at `now`. */
export function finished(
  game: GameState,
  lobby: LobbyState,
  inRoom: Room,
  now: number,
  digits = '12',
): GameState {
  const steps: [GameAction, number][] = [
    [{ t: 'action' }, now - DOUBLE_TAP_MS],
    [{ t: 'keypad', digits }, now],
    [{ t: 'action' }, now],
  ];
  const end = steps.reduce((state, [action, at]) => act(state, lobby, 'p1', action, inRoom, at), game);
  if (end.completed === null) throw new Error('the room is not completed');
  return end;
}
