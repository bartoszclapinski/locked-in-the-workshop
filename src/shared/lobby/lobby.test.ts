import { describe, expect, it } from 'vitest';
import { MAX_PLAYERS, canStart, createLobby, hostOf, joinLobby, leaveLobby, type LobbyState } from './lobby';

const room = 'MRÓZ';

function join(state: LobbyState, name: string): LobbyState {
  const result = joinLobby(state, { room, name });
  if (!result.ok) throw new Error(`join refused: ${result.code}`);
  return result.state;
}

function lobbyOf(...names: string[]): LobbyState {
  return names.reduce(join, createLobby(room));
}

const full = () => lobbyOf('A', 'B', 'C', 'D', 'E', 'F');
const started = (state: LobbyState): LobbyState => ({ ...state, started: true });
const names = (state: LobbyState) => state.players.map((p) => p.name);

describe('joinLobby', () => {
  it('starts empty', () => {
    expect(createLobby(room)).toEqual({ room, players: [], nextPlayerNumber: 1, started: false });
  });

  it('keeps the joining order and gives ids', () => {
    const first = joinLobby(createLobby(room), { room: 'mroz', name: ' Ola ' });
    expect(first).toMatchObject({ ok: true, player: { id: 'p1', name: 'Ola' } });
    expect(lobbyOf('Ola', 'Kuba').players).toEqual([
      { id: 'p1', name: 'Ola', elf: null, ready: false },
      { id: 'p2', name: 'Kuba', elf: null, ready: false },
    ]);
  });

  it('numbers equal names', () => {
    expect(names(lobbyOf('Ola', 'ola', 'OLA'))).toEqual(['Ola', 'ola 2', 'OLA 3']);
  });

  it.each([
    ['a wrong room', lobbyOf(), { room: 'ZIMA', name: 'Ola' }, 'wrongRoom'],
    ['a bad name', lobbyOf(), { room, name: ' ' }, 'badName'],
    ['a full lobby', full(), { room, name: 'Ola' }, 'roomFull'],
    ['a wrong room before a bad name', lobbyOf(), { room: '', name: '' }, 'wrongRoom'],
    ['a bad name before a full lobby', full(), { room, name: '' }, 'badName'],
    ['a started game', started(lobbyOf('Ola')), { room, name: 'Kuba' }, 'gameStarted'],
    ['a started game before a bad name', started(lobbyOf('Ola')), { room, name: '' }, 'gameStarted'],
    ['a started game before a full lobby', started(full()), { room, name: 'Ola' }, 'gameStarted'],
    ['a wrong room before a started game', started(full()), { room: 'ZIMA', name: 'Ola' }, 'wrongRoom'],
  ])('refuses %s', (_name, state, request, code) => {
    expect(joinLobby(state, request)).toEqual({ ok: false, code });
  });

  it('lets the seventh in after someone leaves', () => {
    const state = full();
    expect(state.players).toHaveLength(MAX_PLAYERS);
    expect(names(join(leaveLobby(state, 'p2'), 'G'))).toEqual(['A', 'C', 'D', 'E', 'F', 'G']);
  });

  it('does not change the input state', () => {
    const state: LobbyState = Object.freeze({
      ...lobbyOf('Ola'),
      players: Object.freeze(lobbyOf('Ola').players),
    });
    join(state, 'Kuba');
    leaveLobby(state, 'p1');
    expect(names(state)).toEqual(['Ola']);
  });
});

describe('leaveLobby', () => {
  it('keeps the order of the others and never reuses an id', () => {
    const left = leaveLobby(lobbyOf('A', 'B', 'C'), 'p3');
    expect(names(left)).toEqual(['A', 'B']);
    expect(join(left, 'D').players.at(-1)).toMatchObject({ id: 'p4', name: 'D' });
  });

  it('returns the same state for an unknown id', () => {
    const state = lobbyOf('A');
    expect(leaveLobby(state, 'p9')).toBe(state);
  });

  it('keeps the game going until the last player leaves, then opens the lobby again', () => {
    const one = leaveLobby(started(lobbyOf('Ola', 'Kuba')), 'p1');
    expect(one.started).toBe(true);
    const empty = leaveLobby(one, 'p2');
    expect(empty).toEqual({ room, players: [], nextPlayerNumber: 3, started: false });
    expect(names(join(empty, 'Ala'))).toEqual(['Ala']);
  });
});

describe('hostOf', () => {
  it('is the one who joined first among those present', () => {
    const state = lobbyOf('Ola', 'Kuba', 'Ala');
    expect(hostOf(state)?.name).toBe('Ola');
    expect(hostOf(leaveLobby(state, 'p2'))?.name).toBe('Ola');
    expect(hostOf(leaveLobby(state, 'p1'))?.name).toBe('Kuba');
    expect(hostOf(join(leaveLobby(state, 'p1'), 'Ola'))?.name).toBe('Kuba');
  });

  it('is nobody in an empty lobby', () => {
    expect(hostOf(createLobby(room))).toBeNull();
  });
});

describe('canStart', () => {
  const allReady = (state: LobbyState): LobbyState => ({
    ...state,
    players: state.players.map((player) => ({ ...player, ready: true })),
  });

  it.each([
    ['nobody', createLobby(room), false],
    ['one ready player', allReady(lobbyOf('A')), false],
    ['two ready players', allReady(lobbyOf('A', 'B')), true],
    ['six ready players', allReady(full()), true],
    ['one of three not ready', join(allReady(lobbyOf('A', 'B')), 'C'), false],
    ['a started game', started(allReady(lobbyOf('A', 'B'))), false],
  ])('with %s', (_case, state, expected) => {
    expect(canStart(state)).toBe(expected);
  });
});
