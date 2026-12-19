import { describe, expect, it } from 'vitest';
import { LEVELS, isLevel } from './level';

describe('isLevel', () => {
  it('knows the three levels', () => {
    expect(LEVELS).toEqual(['easy', 'normal', 'hard']);
    for (const level of LEVELS) expect(isLevel(level)).toBe(true);
  });

  it.each(['Hard', 'medium', '', null, undefined, 1, ['hard'], 'toString'])('refuses %j', (value) => {
    expect(isLevel(value)).toBe(false);
  });
});
