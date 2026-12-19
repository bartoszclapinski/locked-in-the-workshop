import { describe, expect, it } from 'vitest';
import { secondLine } from './secondLine';

describe('secondLine', () => {
  it.each([
    ['pl', 'strongman', true, 'Siłacz'],
    ['en', 'strongman', true, 'Strongman'],
    ['pl', 'strongman', false, 'Drzemie…'],
    ['en', 'strongman', false, 'Napping…'],
    ['pl', null, false, 'Drzemie…'],
    ['pl', null, true, ''],
  ] as const)('in %s for the elf %s, connected: %s, is "%s"', (language, elf, connected, expected) => {
    expect(secondLine(language, { elf, connected })).toBe(expected);
  });
});
