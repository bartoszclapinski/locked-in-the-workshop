import { describe, expect, it } from 'vitest';
import { MAX_SEED } from '../shared/rooms/drawnCodes';
import { randomSeed } from './seed';

describe('randomSeed', () => {
  it('gives whole numbers from 0 to the highest seed, and not always the same one', () => {
    const seeds = Array.from({ length: 100 }, randomSeed);
    for (const seed of seeds) {
      expect(Number.isInteger(seed)).toBe(true);
      expect(seed).toBeGreaterThanOrEqual(0);
      expect(seed).toBeLessThanOrEqual(MAX_SEED);
    }
    expect(new Set(seeds).size).toBeGreaterThan(90);
  });
});
