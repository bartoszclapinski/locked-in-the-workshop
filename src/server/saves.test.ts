import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SavedGame } from '../shared/game/savedGame';
import { loadAdventure } from './adventureFile';
import { NO_SAVES, openSaves, type SavesOptions } from './saves';
import { TEST_ADVENTURE_DIR } from './testServer';

const adventure = loadAdventure(TEST_ADVENTURE_DIR);
/** Ten digits, so that nothing else has them by chance. */
const SEED = 4_123_456_789;
const SAVED: SavedGame = {
  ...{ version: 1, room: 'MRÓZ', level: 'hard', seed: SEED, lastRoomId: 'test-cellar', seconds: [161] },
};
const LATER: SavedGame = { ...SAVED, lastRoomId: 'test-hall', seconds: [161, 200] };

let root: string;
let dir: string;
let file: string;
const print = vi.fn<(line: string) => void>();
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'saves-'));
  // It does not exist yet.
  dir = join(root, 'a', 'saves');
  file = join(dir, 'game.json');
  print.mockClear();
});
afterEach(() => rmSync(root, { recursive: true }));

const open = (options: Partial<SavesOptions> = {}) => openSaves(dir, adventure, { print, ...options });
const atStart = (): SavedGame | null => open().atStart;

function put(content: string): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, content);
}

function expectOneLine(start: string): void {
  expect(print).toHaveBeenCalledTimes(1);
  const [line] = print.mock.calls[0] ?? [];
  expect(line).toMatch(new RegExp(`^${start}`));
  expect(line).toContain(file);
  expect(line).not.toContain('\n');
  expect(line).not.toContain(String(SEED));
}

const busy = (): never => {
  throw Object.assign(new Error('busy'), { code: 'EPERM' });
};

describe('the saved game on the disk', () => {
  it('is the same when it is read again, and the last one counts', () => {
    expect(open().write(SAVED)).toBe(true);
    expect(atStart()).toEqual(SAVED);
    expect(open().write(LATER)).toBe(true);
    expect(atStart()).toEqual(LATER);
    expect(readdirSync(dir)).toEqual(['game.json']);
    expect(print).not.toHaveBeenCalled();
  });

  it('is gone after it is removed, also twice', () => {
    const saves = open();
    saves.write(SAVED);
    saves.remove();
    expect(existsSync(file)).toBe(false);
    saves.remove();
    expect(atStart()).toBeNull();
    expect(print).not.toHaveBeenCalled();
  });

  it('is not touched by a cut-off write next to it', () => {
    open().write(SAVED);
    writeFileSync(`${file}.tmp`, '{"version":1,"ro');
    expect(atStart()).toEqual(SAVED);
    expect(open().write(LATER)).toBe(true);
    expect(atStart()).toEqual(LATER);
  });

  it('is never there without a folder for saves', () => {
    expect(NO_SAVES.atStart).toBeNull();
    expect(NO_SAVES.write(SAVED)).toBe(false);
    expect(() => NO_SAVES.remove()).not.toThrow();
  });
});

describe('a save that cannot be played on', () => {
  it('does not have to be there at all', () => {
    expect(atStart()).toBeNull();
    expect(print).not.toHaveBeenCalled();
    expect(existsSync(dir)).toBe(false);
  });

  const raw = JSON.stringify(SAVED);
  it.each([
    ['not JSON', `{"seed":${SEED}x}`, 'it is not JSON'],
    ['the seed alone', `${SEED} ${SEED}`, 'it is not JSON'],
    ['cut off', raw.slice(0, -5), 'it is not JSON'],
    ['empty', '', 'it is not JSON'],
    ['another version', JSON.stringify({ ...SAVED, version: 2 }), 'it has another version of the format'],
    ['a wrong seed', JSON.stringify({ ...SAVED, seed: `${SEED}` }), 'seed is wrong'],
    [
      'an unknown room',
      JSON.stringify({ ...SAVED, lastRoomId: 'shed' }),
      'the last finished room is not in the adventure',
    ],
    ['the last room', JSON.stringify({ ...SAVED, lastRoomId: 'test-attic' }), 'no room comes after it'],
  ])('is left where it is, and one line says why: %s', (_case, content, reason) => {
    put(content);
    expect(atStart()).toBeNull();
    expectOneLine('The saved game in ');
    expect(print.mock.calls[0]?.[0]).toMatch(
      new RegExp(` cannot be played on: ${reason}\\. The lobby opens without it\\.$`),
    );
    expect(readFileSync(file, 'utf8')).toBe(content);
  });

  it('may be a folder', () => {
    mkdirSync(file, { recursive: true });
    expect(atStart()).toBeNull();
    expectOneLine('The saved game in ');
    expect(print.mock.calls[0]?.[0]).toContain('cannot be played on: EISDIR.');
  });
});

describe('a file that is held by another program', () => {
  it('is replaced when it is free again after a moment', () => {
    open().write(SAVED);
    const rename = vi.fn(renameSync).mockImplementationOnce(busy).mockImplementationOnce(busy);
    expect(open({ rename }).write(LATER)).toBe(true);
    expect(rename).toHaveBeenCalledTimes(3);
    expect(atStart()).toEqual(LATER);
    expect(print).not.toHaveBeenCalled();
  });

  it('keeps the save before when it is never free, and one line says so', () => {
    open().write(SAVED);
    const rename = vi.fn(busy);
    expect(open({ rename }).write(LATER)).toBe(false);
    expect(rename).toHaveBeenCalledTimes(5);
    expectOneLine('The game could not be saved in ');
    expect(print.mock.calls[0]?.[0]).toMatch(/: EPERM\. It goes on without it\.$/);
    expect(readdirSync(dir)).toEqual(['game.json']);
    expect(atStart()).toEqual(SAVED);
  });

  it('may be a folder, which is neither replaced nor removed', () => {
    mkdirSync(join(file, 'inside'), { recursive: true });
    const saves = open();
    print.mockClear();
    expect(saves.write(SAVED)).toBe(false);
    expectOneLine('The game could not be saved in ');
    expect(readdirSync(dir)).toEqual(['game.json']);
    print.mockClear();
    saves.remove();
    expectOneLine('The saved game in ');
    expect(readdirSync(file)).toEqual(['inside']);
  });

  it('is not saved when the folder cannot be made', () => {
    writeFileSync(join(root, 'a'), '');
    expect(open().write(SAVED)).toBe(false);
    expect(print.mock.calls.at(-1)?.[0]).toMatch(/^The game could not be saved in /);
  });
});
