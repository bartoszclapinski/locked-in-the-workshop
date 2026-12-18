import { expect } from 'vitest';

type StringTable = Readonly<Record<string, string | ((n: number) => string)>>;

/** Shared checks for every `strings.ts`: same keys in both languages, no empty texts, numbers shown. */
export function expectCompleteTranslations(strings: { pl: StringTable; en: StringTable }): void {
  expect(Object.keys(strings.en).sort()).toEqual(Object.keys(strings.pl).sort());
  for (const table of [strings.pl, strings.en]) {
    for (const [key, value] of Object.entries(table)) {
      const text = typeof value === 'function' ? value(42) : value;
      expect(text.trim(), key).not.toBe('');
      if (typeof value === 'function') expect(text, key).toContain('42');
    }
  }
  expect(strings.en.title).not.toEqual(strings.pl.title);
}
