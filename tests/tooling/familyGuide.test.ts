import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { strings } from '../../src/client/phone/strings';
import { loadAdventure } from '../../src/server/adventureFile';
import type { Language } from '../../src/shared/i18n/language';

const guide = (language: Language): string =>
  readFileSync(new URL(`../../content/family-guide/${language}.md`, import.meta.url), 'utf8');

/** The same sections in the same order, one pair in every line. */
const HEADINGS: Record<Language, string>[] = [
  { pl: '# Zamknięci w Warsztacie – jak zagrać', en: '# Locked in the Workshop – how to play' },
  { pl: '## Start', en: '## Start' },
  { pl: '## Dołączanie', en: '## Joining' },
  { pl: '## Gra', en: '## Playing' },
  { pl: '## Przerwa', en: '## A break' },
  { pl: '## Gdy coś nie działa', en: '## When something does not work' },
];

describe.each<Language>(['pl', 'en'])('the instructions for the family in %s', (language) => {
  const text = guide(language);
  const bold = [...text.matchAll(/\*\*([^*]+)\*\*/g)].map(([, words]) => words);
  const { join, ready, start, use, magnifier, playOn } = strings[language];

  it('have the sections of the other language', () => {
    expect(text.match(/^#.*$/gm)).toEqual(HEADINGS.map((pair) => pair[language]));
  });

  it('call the buttons as the phone does', () => {
    const texts: unknown[] = Object.values(strings[language]);
    const others = bold.filter((words) => !texts.includes(words));
    expect(new Set(others)).toEqual(new Set(['F11', 'family-night.cmd']));
    expect(bold).toEqual(expect.arrayContaining([join, ready, start, use, magnifier, playOn]));
  });

  it('give no room and no code away', () => {
    const names = loadAdventure().floors.flatMap(({ rooms }) => rooms.map(({ name }) => name[language]));
    for (const name of names) expect(text.toLowerCase()).not.toContain(name.toLowerCase());
    const numbers = text.match(/\d{3,}/g) ?? [];
    expect(numbers.filter((number) => !['720', '3000'].includes(number))).toEqual([]);
  });
});

it('the two versions have the same number of points in every section', () => {
  const points = (language: Language): number[] =>
    guide(language)
      .split(/^## /m)
      .map((section) => (section.match(/^(-|\d\.) /gm) ?? []).length);
  expect(points('en')).toEqual(points('pl'));
});
