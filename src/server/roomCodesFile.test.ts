import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadRoomCodes } from './roomCodesFile';

let dir: string;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'room-codes-'));
});
afterAll(() => rmSync(dir, { recursive: true }));

describe('loadRoomCodes', () => {
  it('loads the 12 codes of the game', () => {
    const codes = loadRoomCodes();
    expect(codes).toHaveLength(12);
    expect(codes).toContain('MAPA');
  });

  it('names a missing file', () => {
    expect(() => loadRoomCodes(join(dir, 'missing.json'))).toThrow(/missing\.json/);
  });

  it.each([
    ['broken.json', '["MAPA",'],
    ['bad-list.json', '["mróz"]'],
  ])('names the file with bad content: %s', (name, content) => {
    const file = join(dir, name);
    writeFileSync(file, content);
    expect(() => loadRoomCodes(file)).toThrow(name);
  });
});
