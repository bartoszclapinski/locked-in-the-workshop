import { describe, expect, it } from 'vitest';
import { backoffDelay } from './backoff';

describe('backoffDelay', () => {
  it.each([
    [0, 500],
    [1, 1000],
    [2, 2000],
    [3, 3000],
    [10, 3000],
  ])('attempt %i → %i ms', (attempt, ms) => {
    expect(backoffDelay(attempt)).toBe(ms);
  });
});
