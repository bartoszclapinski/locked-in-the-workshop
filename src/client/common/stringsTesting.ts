import { expect } from 'vitest';

/** A text or a function that puts its argument (a number or a name) into a text. */
type Entry = string | ((value: never) => string);
type StringTable = Readonly<Record<string, Entry>>;

const SAMPLE = '42';

/** Shared checks for every `strings.ts`: same keys in both languages, no empty texts, arguments shown. */
export function expectCompleteTranslations(strings: { pl: StringTable; en: StringTable }): void {
  expect(Object.keys(strings.en).sort()).toEqual(Object.keys(strings.pl).sort());
  for (const table of [strings.pl, strings.en]) {
    for (const [key, value] of Object.entries(table)) {
      const text = typeof value === 'function' ? value(SAMPLE as never) : value;
      expect(text.trim(), key).not.toBe('');
      if (typeof value === 'function') expect(text, key).toContain(SAMPLE);
    }
  }
  expect(strings.en.title).not.toEqual(strings.pl.title);
}
