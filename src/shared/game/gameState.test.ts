import { describe, expect, it } from 'vitest';
import type { ElfId } from '../lobby/elves';
import { createLobby, leaveLobby, type LobbyState } from '../lobby/lobby';
import type { Room } from '../rooms/room';
import { gameAfterLobbyChange, type GameState } from './gameState';

const room: Room = {
  id: 'test-room',
  cols: 8,
  rows: 7,
  tileWidth: 96,
  startTiles: {
    strongman: { x: 4, y: 4 },
    handyman: { x: 6, y: 4 },
    tiny: { x: 5, y: 5 },
    uvTorch: { x: 1, y: 3 },
    runeReader: { x: 1, y: 1 },
    keenEar: { x: 6, y: 1 },
  },
};

/** Ready players p1, p2, … after Start. */
function playing(...elves: ElfId[]): LobbyState {
  const players = elves.map((elf, i) => ({
    id: `p${i + 1}`,
    name: `Elf ${i + 1}`,
    elf,
    ready: true,
    absentSince: null,
  }));
  return { ...createLobby('MRÓZ'), players, started: true };
}

function started(lobby: LobbyState): GameState {
  const game = gameAfterLobbyChange(null, lobby, room);
  if (game === null) throw new Error('the game has not started');
  return game;
}

describe('gameAfterLobbyChange', () => {
  it('has no game before start', () => {
    const lobby = { ...playing('strongman', 'tiny'), started: false };
    expect(gameAfterLobbyChange(null, lobby, room)).toBeNull();
  });

  it('puts only the chosen elves on their starting tiles', () => {
    expect(started(playing('tiny', 'keenEar'))).toEqual({
      roomId: 'test-room',
      tiles: { tiny: { x: 5, y: 5 }, keenEar: { x: 6, y: 1 } },
    });
  });

  it('does not depend on the joining order', () => {
    const elves: ElfId[] = ['strongman', 'handyman', 'tiny', 'uvTorch', 'runeReader', 'keenEar'];
    const game = started(playing(...elves));
    expect(game.tiles).toEqual(room.startTiles);
    expect(started(playing(...elves.reverse()))).toEqual(game);
  });

  it('removes the elf of a player who leaves, and the others stay where they are', () => {
    const lobby = playing('strongman', 'tiny', 'keenEar');
    const moved: GameState = {
      roomId: 'test-room',
      tiles: { strongman: { x: 2, y: 2 }, tiny: { x: 0, y: 6 }, keenEar: { x: 6, y: 1 } },
    };
    expect(gameAfterLobbyChange(moved, leaveLobby(lobby, 'p1'), room)).toEqual({
      roomId: 'test-room',
      tiles: { tiny: { x: 0, y: 6 }, keenEar: { x: 6, y: 1 } },
    });
  });

  it('ends with the last player, and the next game begins on the starting tiles', () => {
    const lobby = playing('tiny');
    const moved: GameState = { roomId: 'test-room', tiles: { tiny: { x: 0, y: 0 } } };
    const ended = gameAfterLobbyChange(moved, leaveLobby(lobby, 'p1'), room);
    expect(ended).toBeNull();
    expect(gameAfterLobbyChange(ended, playing('keenEar', 'tiny'), room)?.tiles).toEqual({
      keenEar: { x: 6, y: 1 },
      tiny: { x: 5, y: 5 },
    });
  });

  it('gives back the same object when nothing changed', () => {
    const lobby = playing('strongman', 'tiny');
    const game = started(lobby);
    expect(gameAfterLobbyChange(game, lobby, room)).toBe(game);
  });

  it('does not change its input', () => {
    const lobby = playing('strongman', 'tiny');
    const game = started(lobby);
    Object.freeze(game);
    Object.freeze(game.tiles);
    gameAfterLobbyChange(game, leaveLobby(lobby, 'p1'), room);
    expect(Object.keys(game.tiles)).toHaveLength(2);
  });
});
