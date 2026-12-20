import { describe, expect, it } from 'vitest';
import {
  MAX_PLAYERS,
  SEAT_LIMITS,
  canStart,
  createLobby,
  dropExpiredSeats,
  hostOf,
  joinLobby,
  leaveLobby,
  markAbsent,
  reopenLobby,
  withSavedGame,
  type LobbyState,
  type SavedGameOffer,
} from './lobby';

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
    expect(createLobby(room)).toEqual({
      ...{ room, players: [], nextPlayerNumber: 1, started: false, level: 'normal', savedGame: null },
    });
  });

  it('keeps the joining order and gives ids', () => {
    const first = joinLobby(createLobby(room), { room: 'mroz', name: ' Ola ' });
    expect(first).toMatchObject({ ok: true, player: { id: 'p1', name: 'Ola' } });
    expect(lobbyOf('Ola', 'Kuba').players).toEqual([
      { id: 'p1', name: 'Ola', elf: null, ready: false, absentSince: null },
      { id: 'p2', name: 'Kuba', elf: null, ready: false, absentSince: null },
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
    expect(empty).toEqual({
      ...{ room, players: [], nextPlayerNumber: 3, started: false, level: 'normal', savedGame: null },
    });
    expect(names(join(empty, 'Ala'))).toEqual(['Ala']);
  });
});

const LOST_AT = 5000;
const MINUTE = 60_000;
const absent = (state: LobbyState, id: string, now = LOST_AT): LobbyState => markAbsent(state, id, now);

/** The player comes back to their seat; a page that was just loaded does not know the name. */
function back(state: LobbyState, seat: string, name = ''): LobbyState {
  const result = joinLobby(state, { room, name, seat });
  if (!result.ok) throw new Error(`return refused: ${result.code}`);
  return result.state;
}

/** Ola with an elf and ready, then Kuba and Ala. */
function withReadyOla(): LobbyState {
  const state = lobbyOf('Ola', 'Kuba', 'Ala');
  const players = state.players.map((player) =>
    player.id === 'p1' ? { ...player, elf: 'tiny' as const, ready: true } : player,
  );
  return { ...state, players };
}

describe('markAbsent', () => {
  it('only writes down the time of the loss', () => {
    const state = withReadyOla();
    const [ola, ...others] = state.players;
    expect(absent(state, 'p1')).toEqual({ ...state, players: [{ ...ola, absentSince: LOST_AT }, ...others] });
    expect(ola?.absentSince).toBeNull();
  });

  it('keeps the first time, and ignores an unknown id', () => {
    const once = absent(lobbyOf('Ola'), 'p1');
    expect(absent(once, 'p1', LOST_AT + 1)).toBe(once);
    expect(absent(once, 'p9')).toBe(once);
  });
});

describe('a return', () => {
  it.each([
    ['in the lobby', withReadyOla()],
    ['after start', started(withReadyOla())],
  ])('%s gives back the same seat, whatever name is sent', (_case, state) => {
    for (const name of ['', 'Ktoś inny']) {
      const result = joinLobby(absent(state, 'p1'), { room, name, seat: 'p1' });
      expect(result).toEqual({ ok: true, state, player: state.players[0] });
    }
  });

  it('works in a full lobby', () => {
    expect(back(absent(full(), 'p3'), 'p3')).toEqual(full());
  });

  it('gives the same state object when the loss was not noticed', () => {
    const state = withReadyOla();
    expect(back(state, 'p1')).toBe(state);
  });

  it('is refused in a wrong room', () => {
    const state = absent(lobbyOf('Ola'), 'p1');
    expect(joinLobby(state, { room: 'ZIMA', name: 'Ola', seat: 'p1' })).toEqual({
      ok: false,
      code: 'wrongRoom',
    });
  });

  it('to an unknown seat is an ordinary join', () => {
    expect(joinLobby(lobbyOf('Ola'), { room, name: 'Ola', seat: 'p9' })).toMatchObject({
      ok: true,
      player: { id: 'p2', name: 'Ola 2' },
    });
    const cases = [
      [started(full()), 'gameStarted'],
      [full(), 'badName'],
    ] as const;
    for (const [state, code] of cases) {
      expect(joinLobby(state, { room, name: '', seat: 'p9' })).toEqual({ ok: false, code });
    }
    expect(joinLobby(full(), { room, name: 'Ola', seat: 'p9' })).toEqual({ ok: false, code: 'roomFull' });
  });
});

describe('dropExpiredSeats', () => {
  const drop = (state: LobbyState, now: number): LobbyState => dropExpiredSeats(state, now, SEAT_LIMITS);

  it('waits 60 seconds in the lobby and 10 minutes in the game', () => {
    expect(SEAT_LIMITS).toEqual({ lobbyMs: MINUTE, gameMs: 10 * MINUTE });
  });

  it('ends a seat in the lobby after exactly 60 seconds', () => {
    const state = absent(absent(lobbyOf('Ola', 'Kuba', 'Ala'), 'p1'), 'p3', LOST_AT + 10);
    expect(drop(state, LOST_AT + MINUTE - 1)).toBe(state);
    expect(names(drop(state, LOST_AT + MINUTE))).toEqual(['Kuba', 'Ala']);
    expect(names(drop(state, LOST_AT + MINUTE + 10))).toEqual(['Kuba']);
  });

  it('ends no seat of a connected player', () => {
    const state = lobbyOf('Ola', 'Kuba');
    expect(drop(state, 1000 * MINUTE)).toBe(state);
    expect(drop(createLobby(room), 1000 * MINUTE)).toEqual(createLobby(room));
  });

  it('ends no seat after start while one player is connected', () => {
    const state = absent(absent(started(lobbyOf('Ola', 'Kuba', 'Ala')), 'p1'), 'p3');
    expect(drop(state, LOST_AT + 60 * MINUTE)).toBe(state);
  });

  it('ends the game 10 minutes after the last loss, not the first', () => {
    const lastLoss = LOST_AT + 5 * MINUTE;
    const state = absent(absent(started(lobbyOf('Ola', 'Kuba')), 'p2', lastLoss), 'p1');
    expect(drop(state, lastLoss + 10 * MINUTE - 1)).toBe(state);
    expect(drop(state, lastLoss + 10 * MINUTE)).toEqual({
      room,
      players: [],
      nextPlayerNumber: 3,
      started: false,
      level: 'normal',
      savedGame: null,
    });
  });
});

describe('reopenLobby', () => {
  const NOW = LOST_AT + 50_000;
  const played = (): LobbyState => {
    const state = started(lobbyOf('Ola', 'Kuba', 'Ala'));
    const elves = ['strongman', 'tiny', 'keenEar'] as const;
    const players = state.players.map((player, i) => ({ ...player, elf: elves[i] ?? null, ready: true }));
    return { ...state, players };
  };

  it('keeps the players with their elves in the same order, but nobody is ready', () => {
    expect(reopenLobby(played(), NOW)).toEqual({
      ...{ room, nextPlayerNumber: 4, started: false, level: 'normal', savedGame: null },
      players: [
        { id: 'p1', name: 'Ola', elf: 'strongman', ready: false, absentSince: null },
        { id: 'p2', name: 'Kuba', elf: 'tiny', ready: false, absentSince: null },
        { id: 'p3', name: 'Ala', elf: 'keenEar', ready: false, absentSince: null },
      ],
    });
  });

  it('lets new players join', () => {
    expect(names(join(reopenLobby(played(), NOW), 'Babcia'))).toEqual(['Ola', 'Kuba', 'Ala', 'Babcia']);
  });

  it('gives an absent player 60 seconds from now', () => {
    const state = reopenLobby(absent(played(), 'p2'), NOW);
    expect(dropExpiredSeats(state, NOW + MINUTE - 1, SEAT_LIMITS)).toBe(state);
    expect(names(dropExpiredSeats(state, NOW + MINUTE, SEAT_LIMITS))).toEqual(['Ola', 'Ala']);
    expect(back(state, 'p2').players[1]).toEqual({
      ...{ id: 'p2', name: 'Kuba', elf: 'tiny', ready: false, absentSince: null },
    });
  });
});

describe('the level', () => {
  const onHard = (state: LobbyState): LobbyState => ({ ...state, level: 'hard' });

  it('is Normal in a new lobby', () => {
    expect(createLobby(room).level).toBe('normal');
  });

  it('stays when somebody joins, is lost, comes back or leaves', () => {
    const state = onHard(lobbyOf('Ola', 'Kuba'));
    expect(join(state, 'Ala').level).toBe('hard');
    expect(absent(state, 'p1').level).toBe('hard');
    expect(back(absent(state, 'p1'), 'p1').level).toBe('hard');
    expect(leaveLobby(state, 'p1').level).toBe('hard');
    expect(leaveLobby(started(state), 'p1').level).toBe('hard');
  });

  it('stays while all players are away and their seats still wait', () => {
    const state = absent(absent(onHard(lobbyOf('Ola', 'Kuba')), 'p1'), 'p2');
    expect(dropExpiredSeats(state, LOST_AT + MINUTE - 1, SEAT_LIMITS).level).toBe('hard');
  });

  it('stays when the same players play again', () => {
    expect(reopenLobby(onHard(started(lobbyOf('Ola', 'Kuba'))), LOST_AT).level).toBe('hard');
  });

  it.each([
    ['in the lobby', lobbyOf('Ola', 'Kuba'), MINUTE],
    ['in the game', started(lobbyOf('Ola', 'Kuba')), 10 * MINUTE],
  ])('is Normal again after the last seat has ended %s', (_case, state, wait) => {
    const empty = dropExpiredSeats(absent(absent(onHard(state), 'p1'), 'p2'), LOST_AT + wait, SEAT_LIMITS);
    expect(empty).toMatchObject({ players: [], started: false, level: 'normal' });
  });
});

describe('a saved game', () => {
  const offer: SavedGameOffer = {
    nextRoom: { pl: 'Kotłownia', en: 'Boiler Room' },
    level: 'hard',
    playOn: true,
  };
  const [fromStart, opened] = [{ ...offer, playOn: false }, createLobby(room, offer)];
  const pair = ['Ola', 'Kuba'].reduce(join, opened);
  /** The host has chosen a new game on Easy. */
  const newGame: LobbyState = { ...pair, level: 'easy', savedGame: fromStart };

  it('is played on by a new lobby, on its level', () => {
    expect(opened).toEqual({ ...createLobby(room), level: 'hard', savedGame: offer });
  });

  it('keeps the choice when somebody is lost, comes back, joins or leaves, and the host is another one', () => {
    const without = absent(newGame, 'p1');
    expect(hostOf(without)?.name).toBe('Kuba');
    for (const state of [without, back(without, 'p1'), join(newGame, 'Ala'), leaveLobby(newGame, 'p1')]) {
      expect(state).toMatchObject({ level: 'easy', savedGame: fromStart });
    }
  });

  it.each([
    ['in the lobby', newGame, MINUTE],
    ['in the game', started(newGame), 10 * MINUTE],
  ])('is played on again after the last seat has ended %s', (_case, state, wait) => {
    const empty = dropExpiredSeats(absent(absent(state, 'p1'), 'p2'), LOST_AT + wait, SEAT_LIMITS);
    expect(empty).toEqual({ ...opened, nextPlayerNumber: 3 });
  });

  it('can be another one or none after a room, and the level of the game stays', () => {
    const playing = started(newGame);
    const easier: SavedGameOffer = { ...offer, level: 'easy' };
    expect(withSavedGame(playing, easier)).toEqual({ ...playing, savedGame: easier });
    expect(withSavedGame(playing, null)).toEqual({ ...playing, savedGame: null });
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

  it('goes to the first connected player and comes back with the first host', () => {
    const state = lobbyOf('Ola', 'Kuba', 'Ala');
    const without = absent(state, 'p1');
    expect(hostOf(without)?.name).toBe('Kuba');
    expect(hostOf(absent(without, 'p2'))?.name).toBe('Ala');
    expect(hostOf(absent(absent(without, 'p2'), 'p3'))).toBeNull();
    expect(hostOf(back(without, 'p1'))?.name).toBe('Ola');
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
