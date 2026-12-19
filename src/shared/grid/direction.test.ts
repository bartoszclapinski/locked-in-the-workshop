import { describe, expect, it } from 'vitest';
import { DIRECTIONS, isDirection, neighbour } from './direction';

describe('neighbour', () => {
  it.each([
    ['ne', { x: 4, y: 3 }],
    ['se', { x: 5, y: 4 }],
    ['sw', { x: 4, y: 5 }],
    ['nw', { x: 3, y: 4 }],
  ] as const)('is one tile away in the direction %s', (dir, expected) => {
    const tile = Object.freeze({ x: 4, y: 4 });
    expect(neighbour(tile, dir)).toEqual(expected);
    expect(tile).toEqual({ x: 4, y: 4 });
  });

  it('may be outside the room', () => {
    expect(neighbour({ x: 0, y: 0 }, 'ne')).toEqual({ x: 0, y: -1 });
    expect(neighbour({ x: 0, y: 0 }, 'nw')).toEqual({ x: -1, y: 0 });
  });
});

describe('isDirection', () => {
  it('accepts the four directions', () => {
    expect(DIRECTIONS).toEqual(['ne', 'se', 'sw', 'nw']);
    for (const dir of DIRECTIONS) expect(isDirection(dir)).toBe(true);
  });

  it.each([['up'], ['NE'], [''], [null], [undefined], [0], [['ne']]])('refuses %j', (value) => {
    expect(isDirection(value)).toBe(false);
  });
});
