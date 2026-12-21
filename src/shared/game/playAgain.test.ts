import { describe, expect, it } from 'vitest';
import { createLobby, markAbsent, type LobbyState } from '../lobby/lobby';
import type { Room } from '../rooms/room';
import { onOneFloor } from '../rooms/testAdventure';
import { gameAfterLobbyChange, type GameState } from './gameState';
import { startWalk } from './nextRoom';
import { playAgain } from './playAgain';
import { gameWith, itemRoom } from './testItemRoom';

const corner = { x: 0, y: 0 };
const room: Room = {
  ...{ id: 'test-room', cols: 8, rows: 7, tileWidth: 96, objects: [], drawnCodes: [], plates: [], items: [] },
  startTiles: {
    ...{ strongman: { x: 4, y: 4 }, tiny: { x: 5, y: 5 } },
    ...{ handyman: corner, uvTorch: corner, runeReader: corner, keenEar: corner },
  },
};
const lobby: LobbyState = {
  ...createLobby('MRÓZ'),
  players: [
    { id: 'p1', name: 'Ola', elf: 'strongman', ready: true, absentSince: null },
    { id: 'p2', name: 'Kuba', elf: 'tiny', ready: true, absentSince: null },
  ],
  started: true,
};
const playing = gameAfterLobbyChange(null, lobby, room, 1000, 0);
if (playing === null) throw new Error('the game has not started');
const over: GameState = {
  ...playing,
  earlierSeconds: [161],
  flags: ['safeOpen'],
  movedTiles: { crate: { x: 1, y: 1 } },
  wrongCodes: { p1: 2 },
  plates: { bell: { steps: [4000, null], secondsLeft: null } },
  items: {},
  lastActionAt: {},
  completed: { durationMs: 5000, title: { pl: 'Otwarte!', en: 'It is open!' }, walkingSince: null },
};
const adventure = onOneFloor(room);
const refused = { ok: false, code: 'notAllowed' };

describe('playAgain', () => {
  it('of the host brings everybody back to the choice of an elf', () => {
    expect(playAgain(over, lobby, 'p1', adventure, 9000)).toEqual({
      ok: true,
      state: { ...lobby, started: false, players: lobby.players.map((one) => ({ ...one, ready: false })) },
    });
  });

  it.each<[string, GameState | null, string | undefined]>([
    ['another player', over, 'p2'],
    ['an unknown player', over, 'p9'],
    ['a phone that has not joined', over, undefined],
    ['the host before the end', playing, 'p1'],
    ['the host without a game', null, 'p1'],
  ])('is refused for %s', (_case, game, id) => {
    expect(playAgain(game, lobby, id, adventure, 9000)).toEqual(refused);
  });

  it('is possible only after the last room', () => {
    const other: Room = { ...room, id: 'other-room' };
    expect(playAgain(over, lobby, 'p1', onOneFloor(room, other), 9000)).toEqual(refused);
    expect(playAgain(over, lobby, 'p1', onOneFloor(other, room), 9000).ok).toBe(true);
  });

  it('is refused on the way to the next room', () => {
    const two = onOneFloor(room, { ...room, id: 'other-room' });
    const walk = startWalk(over, lobby, 'p1', two, 9000);
    if (!walk.ok) throw new Error('refused');
    expect(playAgain(walk.state, lobby, 'p1', two, 9100)).toEqual(refused);
  });

  it('belongs to the next player when the host is gone, and to nobody when all are', () => {
    const without = markAbsent(lobby, 'p1', 0);
    expect(playAgain(over, without, 'p1', adventure, 9000)).toEqual(refused);
    expect(playAgain(over, without, 'p2', adventure, 9000).ok).toBe(true);
    expect(playAgain(over, markAbsent(without, 'p2', 0), undefined, adventure, 9000)).toEqual(refused);
  });

  it('leaves nothing of the items', () => {
    const start = gameWith(lobby);
    const used = {
      ...{ ...over, ...gameWith(lobby, { items: { parcelA: { elf: 'tiny' } } }), lastActionAt: { p2: 1 } },
      completed: over.completed,
    };
    const result = playAgain(used, lobby, 'p1', onOneFloor(itemRoom), 9000);
    if (!result.ok) throw new Error('refused');
    const ended = gameAfterLobbyChange(used, result.state, itemRoom, 9000, 0);
    expect(gameAfterLobbyChange(ended, { ...result.state, started: true }, itemRoom, 0, 0)).toEqual(start);
  });

  it('ends the game, and the next one has nothing from it', () => {
    const result = playAgain(over, lobby, 'p1', adventure, 9000);
    if (!result.ok) throw new Error('refused');
    const ended = gameAfterLobbyChange(over, result.state, room, 9000, 0);
    expect(ended).toBeNull();
    expect(gameAfterLobbyChange(ended, { ...result.state, started: true }, room, 12_000, 0)).toEqual({
      ...playing,
      startedAt: 12_000,
    });
  });
});
