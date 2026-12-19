import { describe, expect, it } from 'vitest';
import { createLobby, type LobbyState } from '../lobby/lobby';
import type { Room } from '../rooms/room';
import type { GameState } from './gameState';
import { viewForTv } from './tvView';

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
const lobby: LobbyState = {
  ...createLobby('MRÓZ'),
  players: [
    { id: 'p2', name: 'Kuba', elf: 'keenEar', ready: true, absentSince: null },
    { id: 'p3', name: 'Ola', elf: 'strongman', ready: true, absentSince: null },
  ],
  started: true,
};
const game: GameState = {
  roomId: 'test-room',
  tiles: { strongman: { x: 0, y: 2 }, keenEar: { x: 6, y: 1 } },
  absentTiles: {},
};

describe('viewForTv', () => {
  it('has the size of the room and the players on their current tiles in joining order, and nothing else', () => {
    expect(viewForTv(game, lobby, room)).toEqual({
      scene: 'room',
      room: { id: 'test-room', cols: 8, rows: 7, tileWidth: 96 },
      players: [
        { id: 'p2', name: 'Kuba', elf: 'keenEar', tile: { x: 6, y: 1 } },
        { id: 'p3', name: 'Ola', elf: 'strongman', tile: { x: 0, y: 2 } },
      ],
    });
  });
});
