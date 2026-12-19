import { describe, expect, it } from 'vitest';
import type { TvObject, TvPlayer, TvRoom } from '../../shared/game/tvView';
import type { TvLobbyPlayer } from '../../shared/lobby/views';
import { lobbyView } from './lobbyView';
import { sameFurniture, sameTexts, tvScreen, type RoomView } from './roomView';
import { applyMessage, applyStatus, initialTvModel } from './tvModel';

const room: TvRoom = { id: 'test-room', cols: 8, rows: 7, tileWidth: 96 };
const players: TvPlayer[] = [
  { id: 'p1', name: 'Ola', elf: 'strongman', connected: true, tile: { x: 4, y: 4 }, looking: false },
  { id: 'p2', name: 'Kuba', elf: 'tiny', connected: true, tile: { x: 5, y: 5 }, looking: false },
];
const objects: TvObject[] = [{ id: 'crate', look: 'crate', tiles: [{ x: 4, y: 5 }], open: false }];
const lobbyPlayers: TvLobbyPlayer[] = players.map(({ id, name, elf }) => ({
  id,
  name,
  elf,
  ready: true,
  connected: true,
}));

const inLobby = applyMessage(applyStatus(initialTvModel, 'connected'), {
  v: 0,
  t: 'lobbyInfo',
  room: 'MRÓZ',
  joinUrl: null,
  players: lobbyPlayers,
  hostId: 'p1',
  canStart: true,
});
const playing = applyMessage(inLobby, { v: 0, t: 'tvView', scene: 'room', room, players, objects });

describe('tvScreen', () => {
  it('is the lobby before start and before the first message', () => {
    expect(tvScreen(inLobby, 'pl')).toEqual(lobbyView(inLobby, 'pl'));
    expect(tvScreen(initialTvModel, 'en')).toEqual(lobbyView(initialTvModel, 'en'));
  });

  it('is the room with the players after start', () => {
    expect(tvScreen(playing, 'en')).toEqual({
      scene: 'room',
      language: 'en',
      status: '',
      room,
      players,
      objects,
    });
  });

  it('keeps the room under the status message while disconnected', () => {
    expect(tvScreen(applyStatus(playing, 'disconnected'), 'pl')).toEqual({
      scene: 'room',
      language: 'pl',
      status: 'Brak połączenia z serwerem – ponowne łączenie…',
      room,
      players,
      objects,
    });
  });
});

describe('sameTexts', () => {
  const [ola, kuba] = players as [TvPlayer, TvPlayer];
  const view: RoomView = { scene: 'room', language: 'pl', status: '', room, players, objects };

  it('is true when the elves only stand somewhere else', () => {
    const walked = [{ ...ola, tile: { x: 0, y: 0 } }, kuba];
    expect(sameTexts(view, { ...view, room: { ...room }, players: walked })).toBe(true);
  });

  it('does not depend on who is looking at a close-up', () => {
    expect(sameTexts(view, { ...view, players: [{ ...ola, looking: true }, kuba] })).toBe(true);
  });

  it('does not depend on the objects', () => {
    expect(sameTexts(view, { ...view, objects: [] })).toBe(true);
  });

  it.each<[string, Partial<RoomView>]>([
    ['another language', { language: 'en' }],
    ['another status', { status: 'Brak połączenia' }],
    ['a missing player', { players: [ola] }],
    ['a new player', { players: [ola, kuba, { ...kuba, name: 'Ala', elf: 'keenEar' }] }],
    ['another order', { players: [kuba, ola] }],
    ['another name', { players: [{ ...ola, name: 'Ala' }, kuba] }],
    ['another elf', { players: [{ ...ola, elf: 'keenEar' }, kuba] }],
    ['a player who became absent', { players: [{ ...ola, connected: false, tile: null }, kuba] }],
  ])('is false for %s', (_case, change) => {
    expect(sameTexts(view, { ...view, ...change })).toBe(false);
  });
});

describe('sameFurniture', () => {
  const view: RoomView = { scene: 'room', language: 'pl', status: '', room, players, objects };
  const [crate] = objects as [TvObject];

  it('is true when the crate, the elves and the texts change', () => {
    const pushed = [{ ...crate, tiles: [{ x: 4, y: 6 }] }];
    const other: RoomView = { ...view, language: 'en', players: [], objects: pushed };
    expect(sameFurniture(view, other)).toBe(true);
  });

  it.each<[string, Partial<RoomView>]>([
    ['another room', { room: { ...room, id: 'other' } }],
    ['an object that opened', { objects: [{ ...crate, open: true }] }],
    ['another object', { objects: [{ ...crate, id: 'box' }] }],
    ['a missing object', { objects: [] }],
    ['a new object', { objects: [crate, { ...crate, id: 'box' }] }],
  ])('is false for %s', (_case, change) => {
    expect(sameFurniture(view, { ...view, ...change })).toBe(false);
  });
});
