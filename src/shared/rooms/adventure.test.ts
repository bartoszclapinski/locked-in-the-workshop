import { describe, expect, it } from 'vitest';
import { canBeCompleted, placeOf, readFloors, roomAfter, roomOf, type Adventure } from './adventure';
import type { RoomObject } from './objects';
import type { Room } from './room';
import type { Effect } from './rules';
import { onOneFloor } from './testAdventure';

const corner = { x: 0, y: 0 };
const room = (id: string, objects: readonly RoomObject[] = []): Room => ({
  ...{ id, cols: 8, rows: 7, tileWidth: 96, objects, drawnCodes: [], plates: [], items: [] },
  startTiles: {
    ...{ strongman: corner, tiny: corner, handyman: corner },
    ...{ uvTorch: corner, runeReader: corner, keenEar: corner },
  },
});

const name = { pl: 'Nazwa', en: 'Name' };
const floorOf = (...ids: unknown[]) => ({ name, rooms: ids.map((id) => ({ id, name })) });

describe('readFloors', () => {
  it('keeps the order of floors and rooms, and their names', () => {
    const cellar = { id: 'b', name: { pl: 'Piwnica', en: 'Cellar' } };
    const one = [{ name: { pl: 'Parter', en: 'Ground floor' }, rooms: [cellar] }];
    expect(readFloors({ floors: one })).toEqual(one);
    const three = [floorOf('b', 'a'), ...one.map((floor) => ({ ...floor, rooms: [floorOf('c').rooms[0]] }))];
    const all = [...three, floorOf('room-2', 'd')];
    expect(readFloors({ floors: all })).toEqual(all);
  });

  it('has place for 4 floors with 3 rooms', () => {
    const floors = [0, 1, 2, 3].map((i) => floorOf(`a${i}`, `b${i}`, `c${i}`));
    expect(readFloors({ floors })).toEqual(floors);
  });

  const needed = 'must be a list that is not empty';
  const room0 = { id: 'a', name };
  it.each<[string, unknown, string]>([
    ['a list without the object', [floorOf('a')], 'an adventure must be a JSON object'],
    ['null', null, 'an adventure must be a JSON object'],
    ['the old list', { rooms: ['a'] }, 'rooms is not a known field'],
    [
      'an unknown field of a floor',
      { floors: [{ ...floorOf('a'), level: 1 }] },
      'floors[0].level is not a known field',
    ],
    [
      'an unknown field of a room',
      { floors: [{ name, rooms: [{ ...room0, floor: 1 }] }] },
      'floors[0].rooms[0].floor is not a known field',
    ],
    ['a floor that is a text', { floors: ['a'] }, 'floors[0] must be an object'],
    [
      'a room that is only an id',
      { floors: [{ name, rooms: ['a'] }] },
      'floors[0].rooms[0] must be an object',
    ],
    ['no floors', {}, `floors ${needed}`],
    ['a text instead of floors', { floors: 'a' }, `floors ${needed}`],
    ['an empty list of floors', { floors: [] }, `floors ${needed}`],
    ['a floor without rooms', { floors: [floorOf('a'), floorOf()] }, `floors[1].rooms ${needed}`],
    ['a floor without the list of rooms', { floors: [{ name }] }, `floors[0].rooms ${needed}`],
    [
      'a floor without a name',
      { floors: [{ rooms: [room0] }] },
      'floors[0].name: must be an object with the texts "pl" and "en"',
    ],
    [
      'a room without a name',
      { floors: [{ name, rooms: [{ id: 'a' }] }] },
      'floors[0].rooms[0].name: must be an object with the texts "pl" and "en"',
    ],
    [
      'a name of a floor in one language',
      { floors: [{ ...floorOf('a'), name: { en: 'Name' } }] },
      'floors[0].name: "pl" is missing',
    ],
    [
      'a name of a room in one language',
      { floors: [{ name, rooms: [room0, { id: 'b', name: { pl: 'Nazwa' } }] }] },
      'floors[0].rooms[1].name: "en" is missing',
    ],
    [
      'the same room twice on a floor',
      { floors: [floorOf('a', 'b', 'a')] },
      'floors[0].rooms[0] and floors[0].rooms[2] are the same room "a"',
    ],
    [
      'the same room on two floors',
      { floors: [floorOf('a', 'b'), floorOf('b')] },
      'floors[0].rooms[1] and floors[1].rooms[0] are the same room "b"',
    ],
    [
      'too many floors',
      { floors: ['a', 'b', 'c', 'd', 'e'].map((id) => floorOf(id)) },
      'floors has 5 items, and the map has place for 4',
    ],
    [
      'too many rooms on a floor',
      { floors: [floorOf('a', 'b', 'c', 'd')] },
      'floors[0].rooms has 4 items, and the map has place for 3',
    ],
  ])('refuses %s', (_case, data, problem) => {
    expect(() => readFloors(data)).toThrow(new Error(problem));
  });

  it.each([2, null, '', 'Room-2', 'room 2', '../x', 'a.json', 'a-', 'a--b', 'a\n'])(
    'refuses %j, because it is not the id of a room',
    (id) => {
      expect(() => readFloors({ floors: [floorOf('a', id)] })).toThrow(
        new Error(
          `floors[0].rooms[1].id must be the id of a room (lowercase letters, digits and hyphens): ${JSON.stringify(id)}`,
        ),
      );
    },
  );
});

describe('canBeCompleted', () => {
  const text = { pl: 'Otwarte!', en: 'It is open!' };
  const door = (...effects: Effect[]): RoomObject => ({
    ...{ id: 'door', look: 'door', tiles: [corner], blocks: false, useFrom: [corner] },
    ...{ name: null, closeUps: [], openWhen: null, lastWhen: null, place: null },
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
  const adventure = onOneFloor(first, second, third);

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
    expect(roomAfter(onOneFloor(first), 'a')).toBeNull();
    expect(() => roomAfter(adventure, 'd')).toThrow('no room "d" in the adventure');
  });

  it('have their place on the list from 1 and their names, also on a higher floor', () => {
    const name = (id: string) => ({ pl: `Pokój ${id}`, en: `Room ${id}` });
    const twoFloors: Adventure = {
      rooms: [first, second, third],
      floors: [
        {
          name: { pl: 'Parter', en: 'Ground floor' },
          rooms: [
            { id: 'a', name: name('a') },
            { id: 'b', name: name('b') },
          ],
        },
        { name: { pl: 'Strych', en: 'Attic' }, rooms: [{ id: 'c', name: name('c') }] },
      ],
    };
    expect(placeOf(twoFloors, 'a')).toEqual({ number: 1, name: name('a') });
    expect(placeOf(twoFloors, 'b')).toEqual({ number: 2, name: name('b') });
    expect(placeOf(twoFloors, 'c')).toEqual({ number: 3, name: name('c') });
    expect(() => placeOf(twoFloors, 'd')).toThrow('no room "d" in the adventure');
  });
});
