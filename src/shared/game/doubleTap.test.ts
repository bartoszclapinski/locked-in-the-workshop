import { describe, expect, it } from 'vitest';
import { joinLobby, markAbsent } from '../lobby/lobby';
import { onOneFloor } from '../rooms/testAdventure';
import { DOUBLE_TAP_MS } from './doubleTap';
import { gameAfterLobbyChange, withoutPrivate, type GameState } from './gameState';
import { openAfterWalk, openRoomAfter, startWalk } from './nextRoom';
import { act, gameWith, itemRoom, playing } from './testItemRoom';
import { finished, room as keypadRoom } from './testKeypadRoom';

// p1 is Tiny, p2 the Strongman.
const lobby = playing('tiny', 'strongman');
const OPEN_FLOOR = { x: 8, y: 3 };
/** Both next to the door, which only says that it is locked. */
const atTheDoor = gameWith(lobby, { tiles: { tiny: { x: 5, y: 1 }, strongman: { x: 6, y: 0 } } });
const press = (game: GameState, now: number, id = 'p1'): GameState =>
  act(game, lobby, id, { t: 'action' }, now);
const numberOf = (game: GameState, id = 'p1') => game.toasts[id]?.number;

describe('a second tap of Action', () => {
  const once = press(atTheDoor, 1000);

  it('is ignored within half a second: the state is the same object', () => {
    expect(DOUBLE_TAP_MS).toBe(500);
    expect(once.lastActionAt).toEqual({ p1: 1000 });
    for (const now of [1000, 1001, 1499, 1499.9]) expect(press(once, now)).toBe(once);
  });

  it('is carried out after exactly half a second', () => {
    const twice = press(once, 1500);
    expect(numberOf(twice)).toBe(2);
    expect(twice.lastActionAt).toEqual({ p1: 1500 });
  });

  it('does not start the time again when it is ignored', () => {
    const start = press(atTheDoor, 0);
    const tapped = press(press(start, 300), 499);
    expect(tapped).toBe(start);
    expect(numberOf(press(tapped, 500))).toBe(2);
  });

  it('of a child who taps without a pause works about every half a second', () => {
    let game = atTheDoor;
    for (let now = 0; now < 2000; now += 100) game = press(game, now);
    expect(numberOf(game)).toBe(4);
  });

  it('of another player is a first one, also at the same object', () => {
    const both = press(once, 1001, 'p2');
    expect([numberOf(both), numberOf(both, 'p2')]).toEqual([1, 1]);
    expect(both.lastActionAt).toEqual({ p1: 1000, p2: 1001 });
    // Each of them has an own time.
    expect(press(both, 1500, 'p2')).toBe(both);
    expect(numberOf(press(both, 1500))).toBe(2);
  });
});

describe('the time of the last Action', () => {
  const onTheFloor = gameWith(lobby, { tiles: { tiny: OPEN_FLOOR, strongman: { x: 6, y: 0 } } });

  it('ends with a step of this player', () => {
    const walked = act(press(onTheFloor, 1000), lobby, 'p1', { t: 'move', dir: 'sw' }, 1001);
    expect(walked.tiles.tiny).toEqual({ x: 8, y: 4 });
    expect(walked.lastActionAt).toEqual({});
    expect(numberOf(press(walked, 1002))).toBe(2);
  });

  it('does not end with a step of another player', () => {
    const walked = act(press(onTheFloor, 1000), lobby, 'p2', { t: 'move', dir: 'sw' }, 1001);
    expect(walked.tiles.strongman).toEqual({ x: 6, y: 1 });
    expect(press(walked, 1002)).toBe(walked);
  });

  it('does not end with a blocked step', () => {
    const once = press(atTheDoor, 1000);
    const blocked = act(once, lobby, 'p1', { t: 'move', dir: 'ne' }, 1001);
    expect(blocked).toBe(once);
    expect(press(blocked, 1002)).toBe(once);
  });

  it('does not slow down the Magnifier or closing, and does not end with them', () => {
    const atTheSafe = gameWith(lobby, { tiles: { tiny: { x: 8, y: 1 }, strongman: { x: 6, y: 0 } } });
    const looking = act(press(atTheSafe, 1000), lobby, 'p1', { t: 'inspect' }, 1001);
    expect(looking.inspecting).toEqual({ p1: 'safe' });
    expect(press(looking, 1002)).toBe(looking);
    const typed = act(looking, lobby, 'p1', { t: 'keypad', digits: '99' }, 1003);
    expect(typed.wrongCodes).toEqual({ p1: 1 });
    const closed = act(typed, lobby, 'p1', { t: 'closePanel' }, 1004);
    expect(closed.inspecting).toEqual({});
    expect(press(closed, 1499)).toBe(closed);
    expect(numberOf(press(closed, 1500))).toBe(2);
  });

  it('ends when the connection is lost, so the first Action after the return works at once', () => {
    const once = press(press(atTheDoor, 1000), 1000, 'p2');
    const without = markAbsent(lobby, 'p1', 1001);
    const lost = gameAfterLobbyChange(once, without, itemRoom, 1001, 0);
    expect(lost?.lastActionAt).toEqual({ p2: 1000 });
    const back = joinLobby(without, { room: 'MRÓZ', name: '', seat: 'p1' });
    if (!back.ok) throw new Error(back.code);
    const returned = gameAfterLobbyChange(lost, back.state, itemRoom, 1002, 0);
    if (returned === null) throw new Error('the game has ended');
    expect(numberOf(press(returned, 1003))).toBe(1);
  });

  it('ends also when nobody has noticed the loss', () => {
    const returned = withoutPrivate(press(atTheDoor, 1000), lobby, 'p1', itemRoom);
    if (returned === null) throw new Error('the game has ended');
    expect(numberOf(press(returned, 1001))).toBe(1);
  });

  it('is not kept in the next room, in a new game or when a saved game goes on', () => {
    const pair = playing('strongman', 'tiny');
    const [first, second] = [keypadRoom('first', 8, 1), keypadRoom('second', 9, 3)];
    const rooms = onOneFloor(first, second);
    const start = gameAfterLobbyChange(null, pair, first, 0, 0);
    if (start === null) throw new Error('the game has not started');
    const over = finished(start, pair, first, 5000);
    expect(over.lastActionAt).toEqual({ p1: 5000 });
    const walk = startWalk(over, pair, 'p1', rooms, 5001);
    const opened = walk.ok ? openAfterWalk(walk.state, pair, rooms, 5001, 0) : null;
    const newGame = gameAfterLobbyChange(null, pair, second, 5001, 0);
    const playedOn = openRoomAfter({ lastRoomId: 'first', seed: 0, seconds: [5] }, pair, rooms, 5001);
    for (const game of [opened, newGame, playedOn]) {
      if (game === null) throw new Error('no room');
      expect(game.roomId).toBe('second');
      const pressed = act(game, pair, 'p1', { t: 'action' }, 5002, second);
      expect(pressed.inspecting).toEqual({ p1: 'safe' });
    }
  });
});
