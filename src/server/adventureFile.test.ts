import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LEVELS } from '../shared/lobby/level';
import { CONTENT_DIR, loadAdventure, loadAdventures } from './adventureFile';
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
  it.each(LEVELS)(
    "is three rooms on the ground floor, the Boiler Room, the Letter Sorting Room and the Toy Workshop above them, the Gingerbread Kitchen, the Rune Library and the Clock Tower on the second floor, and Santa's Bedroom in the attic on %s",
    (level) => {
      const { rooms, floors } = loadAdventure(CONTENT_DIR, level);
      expect(rooms.map(({ id }) => id)).toEqual([
        'packing-room-v1',
        'parcel-warehouse',
        'reindeer-stable',
        'boiler-room',
        'letter-sorting-room',
        'toy-workshop',
        'gingerbread-kitchen',
        'rune-library',
        'clock-tower',
        'santas-bedroom',
      ]);
      expect(floors.map((floor) => floor.rooms.length)).toEqual([3, 3, 3, 1]);
    },
  );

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
    const empty = { objects: [], drawnCodes: undefined, levels: undefined };
    writeRoom('endless-room', JSON.stringify({ ...packingRoom(), ...empty }));
    expect(() => loadAdventure(dir)).toThrow(
      /^Cannot play the room from .*endless-room\.json: no rule completes the room$/,
    );
  });
});

describe('loadAdventures', () => {
  it('has the same floors and rooms on every level', () => {
    const adventures = loadAdventures(TEST_ADVENTURE_DIR);
    expect(Object.keys(adventures).sort()).toEqual([...LEVELS].sort());
    for (const level of LEVELS) {
      expect(adventures[level]).toEqual(loadAdventure(TEST_ADVENTURE_DIR, level));
      expect(adventures[level].floors).toEqual(adventures.normal.floors);
      expect(adventures[level].rooms.map(({ id }) => id)).toEqual(['test-cellar', 'test-hall', 'test-attic']);
    }
  });

  it('refuses a room that has no end only on Hard', () => {
    const message = { type: 'message', text: name };
    const door = {
      ...{ id: 'door', look: 'door', tiles: [{ x: 5, y: 0 }], blocks: false },
      rules: [{ conditions: [], effects: [{ type: 'completeRoom', title: name }] }],
    };
    const { cols, rows, tileWidth, startTiles } = loadAdventure().rooms[0];
    const levels = { hard: { door: { rules: [{ conditions: [], effects: [message] }] } } };
    writeRoom('no-way', JSON.stringify({ cols, rows, tileWidth, startTiles, objects: [door], levels }));
    list(['no-way']);
    expect(loadAdventure(dir).rooms).toHaveLength(1);
    expect(() => loadAdventures(dir)).toThrow(
      /^Cannot play the room from .*no-way\.json: levels\.hard: no rule completes the room$/,
    );
  });

  it('does not blame a level for a mistake of the room itself', () => {
    list(['second-room']);
    writeRoom('second-room', '{"cols": 8}');
    expect(() => loadAdventures(dir)).toThrow(/second-room\.json: rows must be a positive whole number$/);
  });

  it('names the file and the field of a decoration that does not fit', () => {
    const room = packingRoom() as { objects: { look: string; decor?: string }[] };
    const objects = room.objects.map((object) =>
      object.look === 'tree' ? { ...object, decor: 'presents' } : object,
    );
    list(['packing-room-v1', 'wrong-decor']);
    writeRoom('wrong-decor', JSON.stringify({ ...room, objects }));
    expect(() => loadAdventure(dir)).toThrow(
      /^Cannot load the room from .*wrong-decor\.json: objects\[0\]\.decor "presents" is only for the look conveyor$/,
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

  it('is different only on Hard, and only in the second room', () => {
    const { easy, normal, hard } = loadAdventures(TEST_ADVENTURE_DIR);
    expect(easy).toEqual(normal);
    expect(hard.rooms.map((room, i) => isDeepStrictEqual(room, normal.rooms[i]))).toEqual([
      true,
      false,
      true,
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
