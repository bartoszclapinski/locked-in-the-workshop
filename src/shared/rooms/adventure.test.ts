import { describe, expect, it } from 'vitest';
import { canBeCompleted, readRoomList, roomAfter, roomOf, type Adventure } from './adventure';
import type { RoomObject } from './objects';
import type { Room } from './room';
import type { Effect } from './rules';

const corner = { x: 0, y: 0 };
const room = (id: string, objects: readonly RoomObject[] = []): Room => ({
  ...{ id, cols: 8, rows: 7, tileWidth: 96, objects },
  startTiles: {
    ...{ strongman: corner, tiny: corner, handyman: corner },
    ...{ uvTorch: corner, runeReader: corner, keenEar: corner },
  },
});

describe('readRoomList', () => {
  it.each([[['packing-room-v1']], [['b', 'a', 'room-2']]])('keeps the order: %j', (rooms) => {
    expect(readRoomList({ rooms })).toEqual(rooms);
  });

  it.each<[string, unknown, string]>([
    ['a list without the object', ['a'], 'an adventure must be a JSON object'],
    ['null', null, 'an adventure must be a JSON object'],
    ['an unknown field', { rooms: ['a'], floors: [] }, 'floors is not a known field'],
    ['no list', {}, 'rooms must be a list that is not empty'],
    ['a text instead of a list', { rooms: 'a' }, 'rooms must be a list that is not empty'],
    ['an empty list', { rooms: [] }, 'rooms must be a list that is not empty'],
    ['the same room twice', { rooms: ['a', 'b', 'a'] }, 'rooms[0] and rooms[2] are the same room "a"'],
  ])('refuses %s', (_case, data, problem) => {
    expect(() => readRoomList(data)).toThrow(new Error(problem));
  });

  it.each([2, null, '', 'Room-2', 'room 2', '../x', 'a.json', 'a-', 'a--b', 'a\n'])(
    'refuses %j, because it is not the id of a room',
    (id) => {
      expect(() => readRoomList({ rooms: ['a', id] })).toThrow(
        new Error(
          `rooms[1] must be the id of a room (lowercase letters, digits and hyphens): ${JSON.stringify(id)}`,
        ),
      );
    },
  );
});

describe('canBeCompleted', () => {
  const text = { pl: 'Otwarte!', en: 'It is open!' };
  const door = (...effects: Effect[]): RoomObject => ({
    ...{ id: 'door', look: 'door', tiles: [corner], blocks: false, useFrom: [corner] },
    ...{ name: null, closeUps: [], openWhen: null, lastWhen: null },
    rules: [
      { conditions: [], effects: [{ type: 'message', text }] },
      { conditions: [], effects },
    ],
  });

  it('looks for a rule that completes the room', () => {
    const end: Effect = { type: 'completeRoom', title: text };
    expect(canBeCompleted(room('a', [door({ type: 'setFlag', flag: 'open' }, end)]))).toBe(true);
    expect(canBeCompleted(room('a', [door({ type: 'setFlag', flag: 'open' })]))).toBe(false);
    expect(canBeCompleted(room('a'))).toBe(false);
  });
});

describe('the rooms of an adventure', () => {
  const [first, second, third] = [room('a'), room('b'), room('c')];
  const adventure: Adventure = { rooms: [first, second, third] };

  it('are found by their id, and without a game it is the first one', () => {
    expect(roomOf(adventure, null)).toBe(first);
    expect(roomOf(adventure, 'a')).toBe(first);
    expect(roomOf(adventure, 'c')).toBe(third);
    expect(() => roomOf(adventure, 'd')).toThrow('no room "d" in the adventure');
  });

  it('follow one another until the last one', () => {
    expect(roomAfter(adventure, 'a')).toBe(second);
    expect(roomAfter(adventure, 'b')).toBe(third);
    expect(roomAfter(adventure, 'c')).toBeNull();
    expect(roomAfter({ rooms: [first] }, 'a')).toBeNull();
    expect(() => roomAfter(adventure, 'd')).toThrow('no room "d" in the adventure');
  });
});
