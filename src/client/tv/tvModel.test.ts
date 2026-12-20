import { describe, expect, it } from 'vitest';
import type { TvLobbyPlayer } from '../../shared/lobby/views';
import { applyMessage, applyStatus, initialTvModel, type LobbyInfo } from './tvModel';

const lobby = (players: TvLobbyPlayer[]): LobbyInfo => ({
  v: 0,
  t: 'lobbyInfo',
  room: 'MRÓZ',
  joinUrl: null,
  players,
  hostId: players[0]?.id ?? null,
  canStart: false,
  level: 'normal',
});

const ola: TvLobbyPlayer = { id: 'p1', name: 'Ola', elf: null, ready: false, connected: true };

describe('tv model', () => {
  it('starts connecting without a lobby', () => {
    expect(initialTvModel).toEqual({ status: 'connecting', lobby: null, game: null });
  });

  it('replaces the lobby with the latest one', () => {
    const first = applyMessage(initialTvModel, lobby([ola]));
    expect(first.lobby?.players).toHaveLength(1);
    expect(applyMessage(first, lobby([])).lobby?.players).toEqual([]);
  });

  it('keeps the last lobby while disconnected', () => {
    const model = applyMessage(applyStatus(initialTvModel, 'connected'), lobby([ola]));
    expect(applyStatus(model, 'disconnected')).toEqual({ ...model, status: 'disconnected' });
  });

  it('shows the game after start until the next lobby', () => {
    const tvView = {
      v: 0,
      t: 'tvView',
      scene: 'room',
      room: { id: 'test-room', cols: 8, rows: 7, tileWidth: 96 },
      players: [
        { id: 'p1', name: 'Ola', elf: 'tiny', connected: true, tile: { x: 5, y: 5 }, looking: false },
      ],
      objects: [],
      plates: [],
      items: [],
    } as const;
    const playing = applyMessage(applyMessage(initialTvModel, lobby([ola])), tvView);
    expect(playing.game?.players).toEqual(tvView.players);
    expect(applyStatus(playing, 'disconnected').game).toBe(playing.game);
    expect(applyMessage(playing, lobby([]))).toMatchObject({ game: null, lobby: { players: [] } });
  });

  it('shows the map instead of the room, also while disconnected, until the next room', () => {
    const name = { pl: 'Nazwa', en: 'Name' };
    const map = {
      v: 0,
      t: 'tvView',
      scene: 'map',
      next: 1,
      floors: [{ name, rooms: [name, name] }],
      players: [{ elf: 'tiny', connected: true }],
    } as const;
    const room = {
      v: 0,
      t: 'tvView',
      scene: 'room',
      players: [],
      objects: [],
      plates: [],
      items: [],
      room: { id: 'test-room', cols: 8, rows: 7, tileWidth: 96 },
    } as const;
    const walking = applyMessage(applyMessage(initialTvModel, room), map);
    expect(walking.game).toEqual(map);
    expect(applyStatus(walking, 'disconnected').game).toBe(walking.game);
    expect(applyMessage(walking, room).game).toEqual(room);
  });

  it('ignores other messages', () => {
    const error = { v: 0, t: 'error', code: 'badMessage', message: 'x' } as const;
    expect(applyMessage(initialTvModel, error)).toBe(initialTvModel);
  });
});
