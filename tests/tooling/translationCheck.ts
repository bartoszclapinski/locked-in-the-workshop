import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Language } from '../../src/shared/i18n/language';
import { localizedTextProblem, type LocalizedText } from '../../src/shared/i18n/localizedText';

/**
 * Texts that are meant to be identical in Polish and English, e.g. "Start".
 * For a text with values, write it with the samples: `7001` for the first value, `7002` for the second.
 */
export const SAME_IN_BOTH: readonly string[] = ['Start', 'C', 'OK'];

const LANGUAGES = ['pl', 'en'] as const satisfies readonly Language[];

export interface CheckResult {
  /** Relative to the checked folder, with `/`. */
  files: string[];
  /** Each one starts with the file and the key or place. */
  problems: string[];
}

type Table = Readonly<Record<string, unknown>>;
type TextFunction = (...values: string[]) => unknown;

export function isTable(value: unknown): value is Table {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isTextFunction(value: unknown): value is TextFunction {
  return typeof value === 'function';
}

/** A different value for every argument, so a lost one is noticed. */
export function samples(count: number): string[] {
  return Array.from({ length: count }, (_, i) => String(7001 + i));
}

/** The text shown for an entry, or the reason why there is none. */
export function shownText(entry: unknown, values: string[]): { text: string } | { problem: string } {
  let text = entry;
  if (isTextFunction(entry)) {
    if (entry.length === 0) return { problem: 'is a function with no value, write it as a text' };
    try {
      text = entry(...values);
    } catch (err) {
      return { problem: `throws ${String(err)}` };
    }
  }
  if (typeof text !== 'string') return { problem: 'is not a text' };
  if (text.trim() === '') return { problem: 'is empty' };
  const lost = values.findIndex((value) => !text.includes(value));
  return lost === -1 ? { text } : { problem: `does not show value ${lost + 1}` };
}

function identicalProblem(pl: string, en: string, sameInBoth: readonly string[]): string | null {
  if (pl.trim() !== en.trim() || sameInBoth.includes(pl)) return null;
  return `"${pl}" is identical in both languages (if intended, add it to SAME_IN_BOTH)`;
}

/** Checks the `strings` export of one `strings.ts`. */
export function stringsProblems(file: string, strings: unknown, sameInBoth: readonly string[]): string[] {
  const tables = isTable(strings) ? strings : {};
  const { pl, en } = tables;
  if (!isTable(pl) || !isTable(en)) {
    return LANGUAGES.filter((language) => !isTable(tables[language])).map(
      (language) => `${file}: strings.${language} is missing`,
    );
  }

  const problems: string[] = [];
  for (const key of new Set([...Object.keys(pl), ...Object.keys(en)])) {
    const entries = { pl: pl[key], en: en[key] };
    const counts = Object.values(entries).map((entry) => (isTextFunction(entry) ? entry.length : 0));
    const values = samples(Math.max(...counts));
    const texts: string[] = [];
    for (const language of LANGUAGES) {
      const place = `${file}: ${language}.${key}`;
      if (entries[language] === undefined) {
        problems.push(`${place} is missing`);
        continue;
      }
      const shown = shownText(entries[language], values);
      if ('problem' in shown) problems.push(`${place} ${shown.problem}`);
      else texts.push(shown.text);
    }
    const [plText, enText] = texts;
    if (plText === undefined || enText === undefined) continue;
    const identical = identicalProblem(plText, enText, sameInBoth);
    if (identical !== null) problems.push(`${file}: ${key}: ${identical}`);
  }
  return problems;
}

/** Checks every object with a `pl` or `en` key, at any depth of one content file. */
export function contentProblems(file: string, data: unknown, sameInBoth: readonly string[]): string[] {
  const problems: string[] = [];
  const visit = (value: unknown, place: string): void => {
    if (Array.isArray(value)) {
      value.forEach((item, i) => visit(item, `${place}[${i}]`));
    } else if (isTable(value) && ('pl' in value || 'en' in value)) {
      const problem = localizedTextProblem(value) ?? identicalText(value as unknown as LocalizedText);
      if (problem !== null) problems.push(`${file}: ${place === '' ? '(root)' : place}: ${problem}`);
    } else if (isTable(value)) {
      for (const [key, item] of Object.entries(value)) visit(item, place === '' ? key : `${place}.${key}`);
    }
  };
  const identicalText = ({ pl, en }: LocalizedText): string | null => identicalProblem(pl, en, sameInBoth);
  visit(data, '');
  return problems;
}

export function findFiles(root: string, matches: (name: string) => boolean): string[] {
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && matches(entry.name))
    .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
    .sort();
}

/** Checks every `strings.ts` below `root`. */
export async function checkStringsFiles(root: string): Promise<CheckResult> {
  const files = findFiles(root, (name) => name === 'strings.ts');
  const problems: string[] = [];
  for (const file of files) {
    try {
      const url = pathToFileURL(path.join(root, file)).href;
      const module = (await import(/* @vite-ignore */ url)) as { strings?: unknown };
      problems.push(...stringsProblems(file, module.strings, SAME_IN_BOTH));
    } catch (err) {
      problems.push(`${file}: cannot be loaded: ${String(err)}`);
    }
  }
  return { files, problems };
}

/** Checks every `*.json` below `root`. */
export function checkContentFiles(root: string): CheckResult {
  const files = findFiles(root, (name) => name.endsWith('.json'));
  const problems = files.flatMap((file) => {
    try {
      const data: unknown = JSON.parse(readFileSync(path.join(root, file), 'utf8'));
      return contentProblems(file, data, SAME_IN_BOTH);
    } catch (err) {
      return [`${file}: is not valid JSON: ${String(err)}`];
    }
  });
  return { files, problems };
}
