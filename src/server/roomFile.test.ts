import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FIRST_ROOM, ROOMS_DIR, loadRoom } from './roomFile';

let dir: string;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'rooms-'));
});
afterAll(() => rmSync(dir, { recursive: true }));

describe('loadRoom', () => {
  it('loads the first room of the game', () => {
    expect(loadRoom(FIRST_ROOM)).toMatchObject({ id: 'packing-room-v1', cols: 8, rows: 7 });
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
    const room = JSON.parse(readFileSync(join(ROOMS_DIR, `${FIRST_ROOM}.json`), 'utf8')) as object;
    const objects = [{ id: 'tree', look: 'oak', tiles: [{ x: 0, y: 0 }], blocks: true }];
    writeFileSync(join(dir, 'bad-object.json'), JSON.stringify({ ...room, objects }));
    expect(() => loadRoom('bad-object', dir)).toThrow(
      /bad-object\.json: objects\[0\]\.look is not a known look: "oak"$/,
    );
  });

  it('names the file, the place and the problem of a pushed object in one error', () => {
    const room = JSON.parse(readFileSync(join(ROOMS_DIR, `${FIRST_ROOM}.json`), 'utf8')) as object;
    const rules = [{ conditions: [], effects: [{ type: 'push', blockedText: { pl: 'Nie.', en: 'No.' } }] }];
    const objects = [{ id: 'tree', look: 'tree', tiles: [{ x: 0, y: 0 }], blocks: false, rules }];
    writeFileSync(join(dir, 'bad-push.json'), JSON.stringify({ ...room, objects }));
    expect(() => loadRoom('bad-push', dir)).toThrow(
      /bad-push\.json: objects\[0\]\.blocks must be true, because rules\[0\]\.effects\[0\] pushes the object$/,
    );
  });

  it('names the file, the place and the problem of a close-up in one error', () => {
    const room = JSON.parse(readFileSync(join(ROOMS_DIR, `${FIRST_ROOM}.json`), 'utf8')) as object;
    const name = { pl: 'Choinka', en: 'Tree' };
    const closeUps = [{ conditions: [], title: name, lines: [{ text: name }], helper: 'santa' }];
    const objects = [{ id: 'tree', look: 'tree', tiles: [{ x: 0, y: 0 }], blocks: true, name, closeUps }];
    writeFileSync(join(dir, 'bad-close-up.json'), JSON.stringify({ ...room, objects }));
    expect(() => loadRoom('bad-close-up', dir)).toThrow(
      /bad-close-up\.json: objects\[0\]\.closeUps\[0\]\.helper is not a known elf: "santa"$/,
    );
  });

  it('names the file, the place and the problem of a keypad in one error', () => {
    const room = JSON.parse(readFileSync(join(ROOMS_DIR, `${FIRST_ROOM}.json`), 'utf8')) as object;
    const name = { pl: 'Sejf', en: 'Safe' };
    const keypad = { code: 4719, flag: 'safeOpen', message: name };
    const closeUps = [{ conditions: [], title: name, lines: [{ text: name }], keypad }];
    const objects = [{ id: 'safe', look: 'safe', tiles: [{ x: 7, y: 0 }], blocks: true, name, closeUps }];
    writeFileSync(join(dir, 'bad-keypad.json'), JSON.stringify({ ...room, objects }));
    expect(() => loadRoom('bad-keypad', dir)).toThrow(
      /bad-keypad\.json: objects\[0\]\.closeUps\[0\]\.keypad\.code must be a text of 1 to 6 digits$/,
    );
  });
});
