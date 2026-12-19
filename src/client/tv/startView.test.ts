import { describe, expect, it } from 'vitest';
import type { LobbyPlayer } from '../../shared/lobby/lobby';
import type { TvPlayer } from '../../shared/lobby/views';
import { lobbyView } from './lobbyView';
import { tvScreen } from './startView';
import { applyMessage, applyStatus, initialTvModel } from './tvModel';

const players: TvPlayer[] = [
  { id: 'p1', name: 'Ola', elf: 'strongman' },
  { id: 'p2', name: 'Kuba', elf: 'tiny' },
];
const lobbyPlayers: LobbyPlayer[] = players.map((player) => ({ ...player, ready: true }));

const inLobby = applyMessage(applyStatus(initialTvModel, 'connected'), {
  v: 0,
  t: 'lobbyInfo',
  room: 'MRÓZ',
  joinUrl: null,
  players: lobbyPlayers,
  hostId: 'p1',
  canStart: true,
});
const playing = applyMessage(inLobby, { v: 0, t: 'tvView', scene: 'room', players });

describe('tvScreen', () => {
  it('is the lobby before start and before the first message', () => {
    expect(tvScreen(inLobby, 'pl')).toEqual(lobbyView(inLobby, 'pl'));
    expect(tvScreen(initialTvModel, 'en')).toEqual(lobbyView(initialTvModel, 'en'));
  });

  it('is the start screen with the players after start', () => {
    expect(tvScreen(playing, 'en')).toEqual({ scene: 'start', language: 'en', status: '', players });
  });

  it('keeps the players under the status message while disconnected', () => {
    expect(tvScreen(applyStatus(playing, 'disconnected'), 'pl')).toEqual({
      scene: 'start',
      language: 'pl',
      status: 'Brak połączenia z serwerem – ponowne łączenie…',
      players,
    });
  });
});
