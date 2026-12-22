import { describe, expect, it } from 'vitest';
import { isMusicKey } from './musicKey';

const press = { key: 'm', repeat: false, ctrlKey: false, altKey: false, metaKey: false };

describe('isMusicKey', () => {
  it.each(['m', 'M'])('is %s', (key) => {
    expect(isMusicKey({ ...press, key })).toBe(true);
  });

  it.each(['n', 'Enter', 'l', ''])('is not "%s"', (key) => {
    expect(isMusicKey({ ...press, key })).toBe(false);
  });

  it.each(['repeat', 'ctrlKey', 'altKey', 'metaKey'])('is not M with %s', (field) => {
    expect(isMusicKey({ ...press, [field]: true })).toBe(false);
  });
});
