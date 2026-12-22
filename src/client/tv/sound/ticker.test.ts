import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTicker } from './ticker';

describe('the ticker', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('ticks at once and then every second, tick and tock by turns', () => {
    const ticks: boolean[] = [];
    const ticker = createTicker((isTock) => ticks.push(isTock));
    ticker.update(true);
    expect(ticks).toEqual([false]);
    vi.advanceTimersByTime(999);
    expect(ticks).toEqual([false]);
    vi.advanceTimersByTime(2001);
    expect(ticks).toEqual([false, true, false, true]);
  });

  it('stops at once', () => {
    const tick = vi.fn();
    const ticker = createTicker(tick);
    ticker.update(true);
    vi.advanceTimersByTime(1000);
    ticker.update(false);
    vi.advanceTimersByTime(5000);
    expect(tick).toHaveBeenCalledTimes(2);
  });

  it('does not tick twice as often when told twice', () => {
    const tick = vi.fn();
    const ticker = createTicker(tick);
    ticker.update(true);
    ticker.update(true);
    vi.advanceTimersByTime(3000);
    expect(tick).toHaveBeenCalledTimes(4);
  });

  it('does nothing while not ticking', () => {
    const tick = vi.fn();
    createTicker(tick).update(false);
    vi.advanceTimersByTime(3000);
    expect(tick).not.toHaveBeenCalled();
  });
});
