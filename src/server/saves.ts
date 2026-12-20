import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readSavedGame, type SavedGame } from '../shared/game/savedGame';
import type { Adventure } from '../shared/rooms/adventure';

/** The one saved game. Its seed gives away the codes, so nothing of the file is ever printed. */
export interface Saves {
  /** What could be played on when the server started. */
  readonly atStart: SavedGame | null;
  /** Never throws. `false` = not written, and the previous save is as it was. */
  write(saved: SavedGame): boolean;
  /** Never throws; a file that is not there is fine. */
  remove(): void;
}

/** For every server that is not given a folder: nothing is read and nothing is saved. */
export const NO_SAVES: Saves = { atStart: null, write: () => false, remove: () => {} };

/** The folder of the family. */
export const SAVES_DIR = fileURLToPath(new URL('../../saves', import.meta.url));

export interface SavesOptions {
  readonly print: (line: string) => void;
  readonly rename: (from: string, to: string) => void;
}

/** An antivirus or a backup may hold the file for a moment, and then it can be neither replaced nor removed. */
const TRIES = 5;
const BETWEEN_TRIES_MS = 50;

/** The options are for tests. */
export function openSaves(dir: string, adventure: Adventure, options: Partial<SavesOptions> = {}): Saves {
  const { print = console.error, rename = renameSync } = options;
  const file = join(dir, 'game.json');
  const temporary = `${file}.tmp`;
  return {
    atStart: readSave(file, adventure, print),
    write(saved) {
      try {
        mkdirSync(dir, { recursive: true });
        // On the disk before it takes the place of the old one, so a power cut leaves one of the two whole.
        writeFileSync(temporary, `${JSON.stringify(saved, null, 2)}\n`, { flush: true });
        insist(() => rename(temporary, file));
        return true;
      } catch (err) {
        print(`The game could not be saved in ${file}: ${codeOf(err)}. It goes on without it.`);
        removeQuietly(temporary);
        return false;
      }
    },
    remove() {
      try {
        insist(() => rmSync(file, { force: true }));
      } catch (err) {
        print(`The saved game in ${file} could not be removed: ${codeOf(err)}.`);
      }
    },
  };
}

function readSave(file: string, adventure: Adventure, print: SavesOptions['print']): SavedGame | null {
  const refuse = (reason: string): null => {
    print(`The saved game in ${file} cannot be played on: ${reason}. The lobby opens without it.`);
    return null;
  };
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch (err) {
    const code = codeOf(err);
    return code === 'ENOENT' ? null : refuse(code);
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    // The message of `JSON.parse` quotes the file, so it may have the seed.
    return refuse('it is not JSON');
  }
  try {
    return readSavedGame(data, adventure);
  } catch (err) {
    return refuse((err as Error).message);
  }
}

/** The server stands still between the tries. It happens only when a room ends and something holds the file. */
function insist(change: () => void): void {
  for (let left = TRIES - 1; ; left--) {
    try {
      change();
      return;
    } catch (err) {
      if (left === 0) throw err;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, BETWEEN_TRIES_MS);
    }
  }
}

function removeQuietly(file: string): void {
  try {
    rmSync(file, { force: true });
  } catch {
    // The next write replaces it.
  }
}

function codeOf(err: unknown): string {
  return (err as NodeJS.ErrnoException).code ?? 'unknown error';
}
