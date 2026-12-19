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
});
