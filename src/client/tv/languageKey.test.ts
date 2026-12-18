import { describe, expect, it } from 'vitest';
import { isLanguageKey } from './languageKey';

const press = { key: 'l', repeat: false, ctrlKey: false, altKey: false, metaKey: false };

describe('isLanguageKey', () => {
  it.each(['l', 'L'])('is %s', (key) => {
    expect(isLanguageKey({ ...press, key })).toBe(true);
  });

  it.each(['ł', 'Ł', 'k', 'Enter', ''])('is not "%s"', (key) => {
    expect(isLanguageKey({ ...press, key })).toBe(false);
  });

  it.each(['repeat', 'ctrlKey', 'altKey', 'metaKey'])('is not L with %s', (field) => {
    expect(isLanguageKey({ ...press, [field]: true })).toBe(false);
  });
});
