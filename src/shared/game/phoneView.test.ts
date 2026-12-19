import { describe, expect, it } from 'vitest';
import { createLobby, type LobbyState } from '../lobby/lobby';
import { viewForPlayer } from '../lobby/views';
import type { GameState } from './gameState';
import { viewForPhone } from './phoneView';

const lobby: LobbyState = {
  ...createLobby('MRÓZ'),
  players: [
    { id: 'p1', name: 'Ola', elf: 'strongman', ready: true, absentSince: null },
    { id: 'p2', name: 'Kuba', elf: 'tiny', ready: true, absentSince: null },
  ],
  started: true,
};
const toast = { number: 2, text: { pl: 'Zamknięte.', en: 'Locked.' } };
const game: GameState = {
  roomId: 'test-room',
  tiles: { strongman: { x: 4, y: 4 }, tiny: { x: 5, y: 5 } },
  absentTiles: {},
  flags: ['lampOn'],
  toasts: { p1: toast },
  inspecting: {},
};

describe('viewForPhone', () => {
  it('is the view of the lobby with the own message, and nothing else', () => {
    expect(viewForPhone(game, lobby, 'p1')).toEqual({ ...viewForPlayer(lobby, 'p1'), toast });
  });

  it('never has the message of another player', () => {
    expect(viewForPhone(game, lobby, 'p2')).toEqual({ ...viewForPlayer(lobby, 'p2'), toast: null });
  });

  it('has no message before Start', () => {
    expect(viewForPhone(null, { ...lobby, started: false }, 'p1').toast).toBeNull();
  });
});
