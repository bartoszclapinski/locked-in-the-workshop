import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Direction } from '../../shared/grid/direction';
import { createArrowWalk, type ArrowWalk } from './arrowWalk';

let steps: [number, Direction][];
let walk: ArrowWalk;

beforeEach(() => {
  vi.useFakeTimers({ now: 0 });
  steps = [];
  walk = createArrowWalk((dir) => steps.push([Date.now(), dir]));
});
afterEach(() => vi.useRealTimers());

describe('a held arrow', () => {
  it('released within 400 ms is exactly one step, at the touch', () => {
    walk.press('ne', 'pointer 1');
    expect(steps).toEqual([[0, 'ne']]);
    vi.advanceTimersByTime(399);
    walk.release('pointer 1');
    vi.advanceTimersByTime(5000);
    expect(steps).toEqual([[0, 'ne']]);
  });

  it('pressed five times quickly is five steps', () => {
    for (let i = 0; i < 5; i += 1) {
      walk.press('sw', 'pointer 1');
      vi.advanceTimersByTime(50);
      walk.release('pointer 1');
      vi.advanceTimersByTime(50);
    }
    vi.advanceTimersByTime(5000);
    expect(steps.map(([time]) => time)).toEqual([0, 100, 200, 300, 400]);
  });

  it('steps after 0, 400 and then every 250 ms until the release', () => {
    walk.press('nw', 'key ArrowLeft');
    vi.advanceTimersByTime(1400);
    expect(steps.map(([time]) => time)).toEqual([0, 400, 650, 900, 1150, 1400]);
    expect(steps.every(([, dir]) => dir === 'nw')).toBe(true);
  });

  it('released at 651 ms stops after three steps', () => {
    walk.press('se', 'pointer 1');
    vi.advanceTimersByTime(651);
    walk.release('pointer 1');
    vi.advanceTimersByTime(5000);
    expect(steps.map(([time]) => time)).toEqual([0, 400, 650]);
  });

  it('gives way to another arrow, whose walk the first release does not stop', () => {
    walk.press('nw', 'pointer 1');
    vi.advanceTimersByTime(500);
    walk.press('se', 'pointer 2');
    vi.advanceTimersByTime(100);
    walk.release('pointer 1');
    vi.advanceTimersByTime(550);
    expect(steps).toEqual([
      [0, 'nw'],
      [400, 'nw'],
      [500, 'se'],
      [900, 'se'],
      [1150, 'se'],
    ]);
    walk.release('pointer 2');
    vi.advanceTimersByTime(5000);
    expect(steps).toHaveLength(5);
  });

  it('ignores a release of an unknown holder and an end without a walk', () => {
    walk.end();
    walk.release('pointer 9');
    expect(steps).toEqual([]);
    walk.press('ne', 'pointer 1');
    walk.release('pointer 9');
    vi.advanceTimersByTime(400);
    expect(steps).toHaveLength(2);
  });

  it('that has ended never goes on by itself', () => {
    walk.press('ne', 'pointer 1');
    vi.advanceTimersByTime(100);
    walk.end();
    walk.release('pointer 1');
    vi.advanceTimersByTime(5000);
    expect(steps).toEqual([[0, 'ne']]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('ends when its own step ends it', () => {
    const ended: number[] = [];
    const ending = createArrowWalk(() => {
      ended.push(Date.now());
      if (ended.length === 2) ending.end();
    });
    ending.press('ne', 'pointer 1');
    vi.advanceTimersByTime(5000);
    expect(ended).toEqual([0, 400]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('ends at once when its first step ends it', () => {
    const ending = createArrowWalk(() => ending.end());
    ending.press('ne', 'pointer 1');
    expect(vi.getTimerCount()).toBe(0);
  });
});
