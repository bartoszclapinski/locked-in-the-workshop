import { describe, expect, it } from 'vitest';
import { lowestFreeNumber } from './phoneNumbers';

describe('lowestFreeNumber', () => {
  it.each([
    [[], 1],
    [[1, 2], 3],
    [[1, 3], 2],
    [[2], 1],
  ])('used %j → %i', (used, expected) => {
    expect(lowestFreeNumber(new Set(used))).toBe(expected);
  });
});
