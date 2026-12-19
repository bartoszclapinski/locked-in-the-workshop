import { describe, expect, it } from 'vitest';
import { MAX_PLAYERS, createLobby, joinLobby, leaveLobby, type LobbyState } from './lobby';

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
const names = (state: LobbyState) => state.players.map((p) => p.name);

describe('joinLobby', () => {
  it('starts empty', () => {
    expect(createLobby(room)).toEqual({ room, players: [], nextPlayerNumber: 1 });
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
});
