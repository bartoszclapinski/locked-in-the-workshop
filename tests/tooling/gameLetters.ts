import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { findFiles, isTable, isTextFunction, samples, shownText, type CheckResult } from './translationCheck';

const POLISH_LETTERS = 'ĄĆĘŁŃÓŚŹŻąćęłńóśźż';

/** Everything the game shows beside the basic Latin signs. `tests/e2e/fonts.spec.ts` checks that both fonts have them. */
export const CHECKED_LETTERS = `${POLISH_LETTERS}„”“–…·0123456789`;

/** Neither font has them, so they come from the device: only decoration and marks, never a part of a text. */
export const DEVICE_SIGNS = '◆○▲▼✓';

/** Line breaks and the signs from space to `~`. */
const isBasic = (letter: string): boolean => /^[\n\r\t\u0020-\u007e]$/.test(letter);

/** The characters of a text that nobody checked in the fonts. */
export function letterProblems(file: string, text: string, alsoAllowed = ''): string[] {
  const allowed = CHECKED_LETTERS + alsoAllowed;
  const unknown = new Set([...text].filter((letter) => !isBasic(letter) && !allowed.includes(letter)));
  return [...unknown].map((letter) => `${file}: "${letter}" is not in CHECKED_LETTERS`);
}

/** Every text inside the data of a content file, at any depth. */
function textsIn(data: unknown): string[] {
  if (typeof data === 'string') return [data];
  if (Array.isArray(data)) return data.flatMap(textsIn);
  return isTable(data) ? Object.values(data).flatMap(textsIn) : [];
}

/** Every text of a `strings.ts`; a function gets samples. */
function textsOf(strings: unknown): string[] {
  const tables = isTable(strings) ? Object.values(strings).filter(isTable) : [];
  return tables
    .flatMap((table) => Object.values(table))
    .map((entry) => shownText(entry, samples(isTextFunction(entry) ? entry.length : 0)))
    .flatMap((shown) => ('text' in shown ? [shown.text] : []));
}

/** Good enough for this repository: an address like `https://` is not a comment. */
export function withoutComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<!:)\/\/.*$/gm, '');
}

/** The texts of every `strings.ts` below `root`. */
export async function checkStringsLetters(root: string): Promise<CheckResult> {
  const files = findFiles(root, (name) => name === 'strings.ts');
  const problems: string[] = [];
  for (const file of files) {
    const url = pathToFileURL(path.join(root, file)).href;
    const module = (await import(/* @vite-ignore */ url)) as { strings?: unknown };
    problems.push(...letterProblems(file, textsOf(module.strings).join('\n')));
  }
  return { files, problems };
}

/** The texts of every `*.json` below `root`. */
export function checkContentLetters(root: string): CheckResult {
  const files = findFiles(root, (name) => name.endsWith('.json'));
  const problems = files.flatMap((file) => {
    const data: unknown = JSON.parse(readFileSync(path.join(root, file), 'utf8'));
    return letterProblems(file, textsIn(data).join('\n'));
  });
  return { files, problems };
}

/** The sources of the pages below `root`; only here the signs of the device are allowed. */
export function checkSourceLetters(root: string): CheckResult {
  const files = findFiles(root, (name) => /\.(ts|css|html)$/.test(name) && !name.endsWith('.test.ts'));
  const problems = files.flatMap((file) => {
    const signs = file.endsWith('strings.ts') ? '' : DEVICE_SIGNS;
    return letterProblems(file, withoutComments(readFileSync(path.join(root, file), 'utf8')), signs);
  });
  return { files, problems };
}
