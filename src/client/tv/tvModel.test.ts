import { describe, expect, it } from 'vitest';
import type { LobbyPlayer } from '../../shared/lobby/lobby';
import { applyMessage, applyStatus, initialTvModel, type LobbyInfo } from './tvModel';

const lobby = (players: LobbyPlayer[]): LobbyInfo => ({
  v: 0,
  t: 'lobbyInfo',
  room: 'MRÓZ',
  joinUrl: null,
  players,
});

describe('tv model', () => {
  it('starts connecting without a lobby', () => {
    expect(initialTvModel).toEqual({ status: 'connecting', lobby: null });
  });

  it('replaces the lobby with the latest one', () => {
    const first = applyMessage(initialTvModel, lobby([{ id: 'p1', name: 'Ola' }]));
    expect(first.lobby?.players).toHaveLength(1);
    expect(applyMessage(first, lobby([])).lobby?.players).toEqual([]);
  });

  it('keeps the last lobby while disconnected', () => {
    const model = applyMessage(applyStatus(initialTvModel, 'connected'), lobby([{ id: 'p1', name: 'Ola' }]));
    expect(applyStatus(model, 'disconnected')).toEqual({ status: 'disconnected', lobby: model.lobby });
  });

  it('ignores other messages', () => {
    const error = { v: 0, t: 'error', code: 'badMessage', message: 'x' } as const;
    expect(applyMessage(initialTvModel, error)).toBe(initialTvModel);
  });
});
