import { describe, expect, it } from 'vitest';
import { otherLanguage, parseLanguage } from './language';

describe('parseLanguage', () => {
  it.each(['pl', 'en'])('keeps %s', (language) => {
    expect(parseLanguage(language)).toBe(language);
  });

  it.each([null, undefined, '', 'de', 'EN', 5])('gives Polish for %j', (value) => {
    expect(parseLanguage(value)).toBe('pl');
  });
});

describe('otherLanguage', () => {
  it('is the one that is not shown', () => {
    expect(otherLanguage('pl')).toBe('en');
    expect(otherLanguage('en')).toBe('pl');
  });
});
