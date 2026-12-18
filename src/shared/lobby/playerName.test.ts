import { describe, expect, it } from 'vitest';
import { MAX_NAME_LENGTH, normalizePlayerName, uniquePlayerName } from './playerName';

describe('normalizePlayerName', () => {
  it.each([
    ['  Ola  ', 'Ola'],
    ['Ola   B', 'Ola B'],
    ['a'.repeat(MAX_NAME_LENGTH), 'a'.repeat(12)],
    [`  ${'a'.repeat(12)}  `, 'a'.repeat(12)],
    ['Żółć', 'Żółć'],
    ['Zo\u0301sia', 'Zósia'],
    ['🎅', '🎅'],
  ])('%j → %j', (typed, name) => {
    expect(normalizePlayerName(typed)).toBe(name);
  });

  it.each([
    ['an empty name', ''],
    ['only spaces', '   '],
    ['13 characters', 'a'.repeat(13)],
    ['only an invisible character', '\u200b'],
    ['a newline', 'Ola\n'],
    ['a control character', 'O\u0000la'],
    ['a lone surrogate', 'Ola\ud83c'],
  ])('rejects %s', (_name, typed) => {
    expect(normalizePlayerName(typed)).toBeNull();
  });
});

describe('uniquePlayerName', () => {
  it.each([
    ['Ola', [], 'Ola'],
    ['ola', ['Ola'], 'ola 2'],
    ['ola', ['Ola', 'ola 2'], 'ola 3'],
    ['Ola', ['Ola', 'Ola 3'], 'Ola 2'],
    ['Ola', ['Ola 2'], 'Ola'],
    ['ŻÓŁW', ['żółw'], 'ŻÓŁW 2'],
  ])('%s with %j taken → %s', (name, taken, expected) => {
    expect(uniquePlayerName(name, taken)).toBe(expected);
  });
});
