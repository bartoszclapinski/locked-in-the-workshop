import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain JavaScript, so that the website needs no build tools
import * as pages from '../../site/pages.mjs';
// @ts-expect-error -- as above
import en from '../../site/texts/en.mjs';
// @ts-expect-error -- as above
import pl from '../../site/texts/pl.mjs';

type Texts = Record<string, unknown>;
const { home, manual } = pages as {
  home: (t: Texts, version: string) => string;
  manual: (t: Texts) => string;
};

/** Everything but the words: the keys and the lengths of the lists. */
const shape = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(shape);
  if (typeof value !== 'object' || value === null) return typeof value;
  return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)]));
};

describe('the website', () => {
  it('says the same things in both languages', () => {
    expect(shape(en)).toEqual(shape(pl));
  });

  it.each([
    ['English', en as Texts],
    ['Polish', pl as Texts],
  ])('has every picture, film and chapter it points to in %s', (_, texts) => {
    for (const html of [home(texts, '1.2.3'), manual(texts)]) {
      expect(html).not.toMatch(/undefined|\[object/);
      const media = [...html.matchAll(/(?:src|poster)="(?:\.\.\/)?(media\/[^"]+)"/g)].flatMap(
        ([, file]) => file ?? [],
      );
      expect(media.length).toBeGreaterThan(0);
      expect(media.filter((file) => !existsSync(new URL(`../../site/${file}`, import.meta.url)))).toEqual([]);
      const chapters = [...html.matchAll(/href="#([^"]+)"/g)].flatMap(([, id]) => id ?? []);
      expect(chapters.filter((id) => !html.includes(`id="${id}"`))).toEqual([]);
    }
    expect(home(texts, '1.2.3')).toContain(
      '/releases/download/v1.2.3/locked-in-the-workshop-1.2.3-windows.zip',
    );
  });
});
