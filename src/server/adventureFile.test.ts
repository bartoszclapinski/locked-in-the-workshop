import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CONTENT_DIR, loadAdventure } from './adventureFile';
import { TEST_ADVENTURE_DIR } from './testServer';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'adventure-'));
  mkdirSync(join(dir, 'rooms'));
  cpSync(join(CONTENT_DIR, 'rooms', 'packing-room-v1.json'), join(dir, 'rooms', 'packing-room-v1.json'));
});
afterEach(() => rmSync(dir, { recursive: true }));

const writeList = (text: string): void => writeFileSync(join(dir, 'adventure.json'), text);
const name = { pl: 'Nazwa', en: 'Name' };
/** A list with one floor for every group of ids. */
const list = (...floors: string[][]): void =>
  writeList(
    JSON.stringify({ floors: floors.map((ids) => ({ name, rooms: ids.map((id) => ({ id, name })) })) }),
  );
const writeRoom = (id: string, text: string): void => writeFileSync(join(dir, 'rooms', `${id}.json`), text);
const packingRoom = (): object =>
  JSON.parse(readFileSync(join(dir, 'rooms', 'packing-room-v1.json'), 'utf8')) as object;

describe('loadAdventure', () => {
  it('is the Packing Room for the family', () => {
    expect(loadAdventure().rooms.map(({ id }) => id)).toEqual(['packing-room-v1']);
  });

  it.each([
    ['the same floor', [['packing-room-v1', 'second-room']]],
    ['a new floor', [['packing-room-v1'], ['second-room']]],
  ])('plays a second room and has it on the map as soon as it is on the list, on %s', (_case, floors) => {
    writeRoom('second-room', JSON.stringify({ ...packingRoom(), tileWidth: 72 }));
    list(['packing-room-v1']);
    expect(loadAdventure(dir).rooms).toHaveLength(1);
    list(...floors);
    const adventure = loadAdventure(dir);
    expect(adventure.rooms).toMatchObject([
      { id: 'packing-room-v1', tileWidth: 96 },
      { id: 'second-room', tileWidth: 72 },
    ]);
    expect(adventure.floors).toEqual(floors.map((ids) => ({ name, rooms: ids.map((id) => ({ id, name })) })));
  });

  it('does not look at a room file that is not on the list', () => {
    writeRoom('draft', '{');
    list(['packing-room-v1']);
    expect(loadAdventure(dir).rooms).toHaveLength(1);
  });

  it('names a missing list', () => {
    expect(() => loadAdventure(dir)).toThrow(/^Cannot load the adventure from .*adventure\.json: ENOENT/);
  });

  const first = { id: 'packing-room-v1', name };
  const json = (...floors: object[]): string => JSON.stringify({ floors });
  it.each([
    ['not JSON', '{"floors": [', 'JSON'],
    ['the old list', '{"rooms": ["packing-room-v1"]}', 'rooms is not a known field'],
    ['no floors', json(), 'floors must be a list that is not empty'],
    [
      'a name in one language',
      json({ name, rooms: [{ ...first, name: { pl: 'Pakowalnia' } }] }),
      'floors[0].rooms[0].name: "en" is missing',
    ],
    [
      'not the id of a room',
      json({ name, rooms: [{ id: 'Room 2', name }] }),
      'floors[0].rooms[0].id must be the id of a room',
    ],
    [
      'the same room twice',
      json({ name, rooms: [first] }, { name, rooms: [first] }),
      'floors[0].rooms[0] and floors[1].rooms[0] are the same room "packing-room-v1"',
    ],
    [
      'too many floors',
      json(...[1, 2, 3, 4, 5].map(() => ({ name, rooms: [first] }))),
      'floors has 5 items, and the map has place for 4',
    ],
  ])('names the list and the problem: %s', (_case, text, problem) => {
    writeList(text);
    expect(() => loadAdventure(dir)).toThrow(/^Cannot load the adventure from .*adventure\.json: /);
    expect(() => loadAdventure(dir)).toThrow(problem);
  });

  it('names the file of a room that is missing or invalid', () => {
    list(['packing-room-v1', 'second-room']);
    expect(() => loadAdventure(dir)).toThrow(/^Cannot load the room from .*second-room\.json: ENOENT/);
    writeRoom('second-room', '{"cols": 8}');
    expect(() => loadAdventure(dir)).toThrow(/^Cannot load the room from .*second-room\.json: rows must be/);
  });

  it('refuses a room that can never be completed', () => {
    list(['packing-room-v1', 'endless-room']);
    writeRoom('endless-room', JSON.stringify({ ...packingRoom(), objects: [] }));
    expect(() => loadAdventure(dir)).toThrow(
      /^Cannot play the room from .*endless-room\.json: no rule completes the room$/,
    );
  });
});

describe('the test adventure', () => {
  const { rooms, floors } = loadAdventure(TEST_ADVENTURE_DIR);

  it('has three rooms of different sizes', () => {
    expect(rooms.map(({ id, cols, rows }) => [id, cols, rows])).toEqual([
      ['test-cellar', 8, 6],
      ['test-hall', 5, 5],
      ['test-attic', 10, 7],
    ]);
  });

  it('has two of them on the lower floor and one on the upper', () => {
    expect(floors.map((floor) => floor.rooms.map(({ id }) => id))).toEqual([
      ['test-cellar', 'test-hall'],
      ['test-attic'],
    ]);
  });

  it('uses the same ids of objects and the same flag in all of them', () => {
    for (const { objects } of rooms) {
      expect(objects.map(({ id, openWhen }) => [id, openWhen])).toEqual([
        ['safe', 'open'],
        ['door', 'open'],
        ['crate', null],
      ]);
    }
  });
});
