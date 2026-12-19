import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FIRST_ROOM, loadRoom } from './roomFile';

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
});
