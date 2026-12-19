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
const list = (...rooms: unknown[]): void => writeList(JSON.stringify({ rooms }));
const writeRoom = (id: string, text: string): void => writeFileSync(join(dir, 'rooms', `${id}.json`), text);
const packingRoom = (): object =>
  JSON.parse(readFileSync(join(dir, 'rooms', 'packing-room-v1.json'), 'utf8')) as object;

describe('loadAdventure', () => {
  it('is the Packing Room for the family', () => {
    expect(loadAdventure().rooms.map(({ id }) => id)).toEqual(['packing-room-v1']);
  });

  it('plays a second room as soon as it is on the list', () => {
    writeRoom('second-room', JSON.stringify({ ...packingRoom(), tileWidth: 72 }));
    list('packing-room-v1');
    expect(loadAdventure(dir).rooms).toHaveLength(1);
    list('packing-room-v1', 'second-room');
    expect(loadAdventure(dir).rooms).toMatchObject([
      { id: 'packing-room-v1', tileWidth: 96 },
      { id: 'second-room', tileWidth: 72 },
    ]);
  });

  it('does not look at a room file that is not on the list', () => {
    writeRoom('draft', '{');
    list('packing-room-v1');
    expect(loadAdventure(dir).rooms).toHaveLength(1);
  });

  it('names a missing list', () => {
    expect(() => loadAdventure(dir)).toThrow(/^Cannot load the adventure from .*adventure\.json: ENOENT/);
  });

  it.each([
    ['not JSON', '{"rooms": [', 'JSON'],
    ['an unknown field', '{"rooms": ["packing-room-v1"], "floors": 2}', 'floors is not a known field'],
    ['an empty list', '{"rooms": []}', 'rooms must be a list that is not empty'],
    ['not the id of a room', '{"rooms": ["Room 2"]}', 'rooms[0] must be the id of a room'],
    [
      'the same room twice',
      '{"rooms": ["packing-room-v1", "packing-room-v1"]}',
      'rooms[0] and rooms[1] are the same room "packing-room-v1"',
    ],
  ])('names the list and the problem: %s', (_case, text, problem) => {
    writeList(text);
    expect(() => loadAdventure(dir)).toThrow(/^Cannot load the adventure from .*adventure\.json: /);
    expect(() => loadAdventure(dir)).toThrow(problem);
  });

  it('names the file of a room that is missing or invalid', () => {
    list('packing-room-v1', 'second-room');
    expect(() => loadAdventure(dir)).toThrow(/^Cannot load the room from .*second-room\.json: ENOENT/);
    writeRoom('second-room', '{"cols": 8}');
    expect(() => loadAdventure(dir)).toThrow(/^Cannot load the room from .*second-room\.json: rows must be/);
  });

  it('refuses a room that can never be completed', () => {
    list('packing-room-v1', 'endless-room');
    writeRoom('endless-room', JSON.stringify({ ...packingRoom(), objects: [] }));
    expect(() => loadAdventure(dir)).toThrow(
      /^Cannot play the room from .*endless-room\.json: no rule completes the room$/,
    );
  });
});

describe('the test adventure', () => {
  const { rooms } = loadAdventure(TEST_ADVENTURE_DIR);

  it('has three rooms of different sizes', () => {
    expect(rooms.map(({ id, cols, rows }) => [id, cols, rows])).toEqual([
      ['test-cellar', 8, 6],
      ['test-hall', 5, 5],
      ['test-attic', 10, 7],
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
