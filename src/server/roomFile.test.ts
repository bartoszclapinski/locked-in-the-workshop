import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROOMS_DIR, loadRoom } from './roomFile';

let dir: string;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'rooms-'));
});
afterAll(() => rmSync(dir, { recursive: true }));

describe('loadRoom', () => {
  it('loads a room by its id', () => {
    expect(loadRoom('packing-room-v1')).toMatchObject({ id: 'packing-room-v1', cols: 8, rows: 7 });
  });

  it('names a missing file', () => {
    expect(() => loadRoom('missing', dir)).toThrow(/Cannot load the room from .*missing\.json: ENOENT/);
  });

  it.each([
    ['broken', '{"cols": 8,', 'JSON'],
    ['no-rows', '{"cols": 8}', 'rows must be a positive whole number'],
  ])('names the file and the problem: %s', (id, content, problem) => {
    writeFileSync(join(dir, `${id}.json`), content);
    expect(() => loadRoom(id, dir)).toThrow(`${id}.json: `);
    expect(() => loadRoom(id, dir)).toThrow(problem);
  });

  it('names the file, the place and the problem of an object in one error', () => {
    const room = JSON.parse(readFileSync(join(ROOMS_DIR, 'packing-room-v1.json'), 'utf8')) as object;
    const objects = [{ id: 'tree', look: 'oak', tiles: [{ x: 0, y: 0 }], blocks: true }];
    writeFileSync(join(dir, 'bad-object.json'), JSON.stringify({ ...room, objects }));
    expect(() => loadRoom('bad-object', dir)).toThrow(
      /bad-object\.json: objects\[0\]\.look is not a known look: "oak"$/,
    );
  });

  it('names the file, the place and the problem of a pushed object in one error', () => {
    const room = JSON.parse(readFileSync(join(ROOMS_DIR, 'packing-room-v1.json'), 'utf8')) as object;
    const rules = [{ conditions: [], effects: [{ type: 'push', blockedText: { pl: 'Nie.', en: 'No.' } }] }];
    const objects = [{ id: 'tree', look: 'tree', tiles: [{ x: 0, y: 0 }], blocks: false, rules }];
    writeFileSync(join(dir, 'bad-push.json'), JSON.stringify({ ...room, objects }));
    expect(() => loadRoom('bad-push', dir)).toThrow(
      /bad-push\.json: objects\[0\]\.blocks must be true, because rules\[0\]\.effects\[0\] pushes the object$/,
    );
  });

  it('names the file, the place and the problem of a close-up in one error', () => {
    const room = JSON.parse(readFileSync(join(ROOMS_DIR, 'packing-room-v1.json'), 'utf8')) as object;
    const name = { pl: 'Choinka', en: 'Tree' };
    const closeUps = [{ conditions: [], title: name, lines: [{ text: name }], helper: 'santa' }];
    const objects = [{ id: 'tree', look: 'tree', tiles: [{ x: 0, y: 0 }], blocks: true, name, closeUps }];
    writeFileSync(join(dir, 'bad-close-up.json'), JSON.stringify({ ...room, objects }));
    expect(() => loadRoom('bad-close-up', dir)).toThrow(
      /bad-close-up\.json: objects\[0\]\.closeUps\[0\]\.helper is not a known elf: "santa"$/,
    );
  });

  it('names the file, the place and the problem of a keypad in one error', () => {
    const room = JSON.parse(readFileSync(join(ROOMS_DIR, 'packing-room-v1.json'), 'utf8')) as object;
    const name = { pl: 'Sejf', en: 'Safe' };
    const keypad = { code: 4719, flag: 'safeOpen', message: name };
    const closeUps = [{ conditions: [], title: name, lines: [{ text: name }], keypad }];
    const objects = [{ id: 'safe', look: 'safe', tiles: [{ x: 7, y: 0 }], blocks: true, name, closeUps }];
    writeFileSync(join(dir, 'bad-keypad.json'), JSON.stringify({ ...room, objects }));
    expect(() => loadRoom('bad-keypad', dir)).toThrow(
      /bad-keypad\.json: objects\[0\]\.closeUps\[0\]\.keypad\.code must be a text of 1 to 6 digits$/,
    );
  });

  it('names the file, the place and the problem of a drawn code in one error', () => {
    const room = JSON.parse(readFileSync(join(ROOMS_DIR, 'packing-room-v1.json'), 'utf8')) as object;
    writeFileSync(
      join(dir, 'bad-code.json'),
      JSON.stringify({ ...room, drawnCodes: { safe: { length: 7 } } }),
    );
    expect(() => loadRoom('bad-code', dir)).toThrow(
      /^Cannot load the room from .*bad-code\.json: drawnCodes\.safe\.length must be a whole number from 1 to 6$/,
    );
  });

  it('names the file, the place and the problem of a plate in one error, also on a level', () => {
    const { cols, rows, tileWidth, startTiles } = loadRoom('packing-room-v1');
    const plates = [
      {
        ...{ id: 'power', flag: 'lightOn', message: { pl: 'Jest prąd!', en: 'The power is on!' } },
        ...{ needed: { 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 }, way: { holdSeconds: 3 } },
        tiles: [
          { x: 0, y: 2 },
          { x: 8, y: 2 },
        ],
      },
    ];
    const room = { cols, rows, tileWidth, startTiles, objects: [], plates };
    writeFileSync(join(dir, 'bad-plate.json'), JSON.stringify(room));
    expect(() => loadRoom('bad-plate', dir)).toThrow(
      /^Cannot load the room from .*bad-plate\.json: plates\[0\]\.tiles\[1\] \(8, 2\) is outside the room$/,
    );
    const levels = { hard: { plates: { power: { way: { holdSeconds: 11 } } } } };
    writeFileSync(join(dir, 'bad-way.json'), JSON.stringify({ ...room, cols: 9, levels }));
    expect(() => loadRoom('bad-way', dir, 'hard')).toThrow(
      /^Cannot load the room from .*bad-way\.json: levels\.hard: plates\[0\]\.way\.holdSeconds must be a whole number from 1 to 10$/,
    );
  });

  it('names the file, the place and the problem of an item in one error, also on a level', () => {
    const { cols, rows, tileWidth, startTiles } = loadRoom('packing-room-v1');
    const name = { pl: 'Paczka', en: 'Parcel' };
    const items = [{ id: 'parcelA', look: 'parcel', tile: { x: 8, y: 2 }, name }];
    const room = { cols, rows, tileWidth, startTiles, objects: [], items };
    writeFileSync(join(dir, 'bad-item.json'), JSON.stringify(room));
    expect(() => loadRoom('bad-item', dir)).toThrow(
      /^Cannot load the room from .*bad-item\.json: items\[0\]\.tile \(8, 2\) is outside the room$/,
    );
    const levels = { hard: { items: { parcelA: { label: { pl: 'Nalepka' } } } } };
    writeFileSync(join(dir, 'bad-label.json'), JSON.stringify({ ...room, cols: 9, levels }));
    expect(() => loadRoom('bad-label', dir, 'hard')).toThrow(
      /^Cannot load the room from .*bad-label\.json: levels\.hard: items\[0\]\.label: "en" is missing$/,
    );
  });

  describe('a room with levels', () => {
    const name = { pl: 'Choinka', en: 'Tree' };
    const closeUps = [{ conditions: [], title: name, lines: [{ text: name }] }];
    const tree = { id: 'tree', look: 'tree', tiles: [{ x: 0, y: 0 }], blocks: true, name, closeUps };
    const write = (id: string, levels: object): void => {
      const { cols, rows, tileWidth, startTiles } = loadRoom('packing-room-v1');
      const room = { cols, rows, tileWidth, startTiles, objects: [tree], levels };
      writeFileSync(join(dir, `${id}.json`), JSON.stringify(room));
    };

    it('is loaded on the asked level', () => {
      write('levels', { hard: { tree: { useFrom: [{ x: 1, y: 0 }] } } });
      expect(loadRoom('levels', dir).objects[0]?.useFrom).toHaveLength(2);
      expect(loadRoom('levels', dir, 'easy').objects[0]?.useFrom).toHaveLength(2);
      expect(loadRoom('levels', dir, 'hard').objects[0]?.useFrom).toEqual([{ x: 1, y: 0 }]);
    });

    it('names the file, the level, the place and the problem in one error', () => {
      write('bad-place', { hard: { sofa: {} } });
      expect(() => loadRoom('bad-place', dir)).toThrow(
        /^Cannot load the room from .*bad-place\.json: levels\.hard\.sofa is not an object of the room$/,
      );
      write('bad-level', { hard: { tree: { closeUps: [{ ...closeUps[0], helper: 'santa' }] } } });
      expect(() => loadRoom('bad-level', dir, 'hard')).toThrow(
        /^Cannot load the room from .*bad-level\.json: levels\.hard: objects\[0\]\.closeUps\[0\]\.helper is not a known elf: "santa"$/,
      );
    });
  });
});
