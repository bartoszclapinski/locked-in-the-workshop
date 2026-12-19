import { describe, expect, it } from 'vitest';
import { isDigits } from './keypad';

describe('isDigits', () => {
  it.each(['0', '0719', '123456'])('accepts %o', (value) => {
    expect(isDigits(value)).toBe(true);
  });

  it.each([
    ['an empty text', ''],
    ['7 digits', '1234567'],
    ['a letter', '47a9'],
    ['a space', '47 9'],
    ['a new line at the end', '4719\n'],
    ['a minus', '-719'],
    ['a number', 4719],
    ['digits of another script', '٤٧١٩'],
    ['nothing', undefined],
    ['a list', ['4', '7']],
  ])('refuses %s', (_case, value) => {
    expect(isDigits(value)).toBe(false);
  });
});
