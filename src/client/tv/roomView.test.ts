import { describe, expect, it } from 'vitest';
import type { TvPlayer, TvRoom } from '../../shared/game/tvView';
import type { LobbyPlayer } from '../../shared/lobby/lobby';
import { lobbyView } from './lobbyView';
import { tvScreen } from './roomView';

import { applyMessage, applyStatus, initialTvModel } from './tvModel';

const room: TvRoom = { id: 'test-room', cols: 8, rows: 7, tileWidth: 96 };
const players: TvPlayer[] = [
  { id: 'p1', name: 'Ola', elf: 'strongman', tile: { x: 4, y: 4 } },
  { id: 'p2', name: 'Kuba', elf: 'tiny', tile: { x: 5, y: 5 } },
];
const lobbyPlayers: LobbyPlayer[] = players.map(({ id, name, elf }) => ({ id, name, elf, ready: true }));

const inLobby = applyMessage(applyStatus(initialTvModel, 'connected'), {
  v: 0,
  t: 'lobbyInfo',
  room: 'MRÓZ',
  joinUrl: null,
  players: lobbyPlayers,
  hostId: 'p1',
  canStart: true,
});
const playing = applyMessage(inLobby, { v: 0, t: 'tvView', scene: 'room', room, players });

describe('tvScreen', () => {
  it('is the lobby before start and before the first message', () => {
    expect(tvScreen(inLobby, 'pl')).toEqual(lobbyView(inLobby, 'pl'));
    expect(tvScreen(initialTvModel, 'en')).toEqual(lobbyView(initialTvModel, 'en'));
  });

  it('is the room with the players after start', () => {
    expect(tvScreen(playing, 'en')).toEqual({ scene: 'room', language: 'en', status: '', room, players });
  });

  it('keeps the room under the status message while disconnected', () => {
    expect(tvScreen(applyStatus(playing, 'disconnected'), 'pl')).toEqual({
      scene: 'room',
      language: 'pl',
      status: 'Brak połączenia z serwerem – ponowne łączenie…',
      room,
      players,
    });
  });
});
