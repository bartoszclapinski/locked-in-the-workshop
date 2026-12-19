import { describe, expect, it } from 'vitest';
import { isInside, isPositiveInteger, readTile } from './tile';

describe('isPositiveInteger', () => {
  it('accepts whole numbers from 1', () => {
    expect([1, 96].every(isPositiveInteger)).toBe(true);
  });

  it.each([0, -1, 1.5, '8', NaN, Infinity, null, undefined])('refuses %o', (value) => {
    expect(isPositiveInteger(value)).toBe(false);
  });
});

describe('readTile', () => {
  it('keeps the coordinates and drops extra fields', () => {
    expect(readTile({ x: 4, y: 0, z: 1 })).toEqual({ x: 4, y: 0 });
  });

  it('does not know the size of the room', () => {
    expect(readTile({ x: -1, y: 99 })).toEqual({ x: -1, y: 99 });
  });

  it.each([
    null,
    undefined,
    5,
    '4,4',
    [],
    [4, 4],
    {},
    { x: 4 },
    { y: 4 },
    { x: 1.5, y: 4 },
    { x: 4, y: '4' },
  ])('refuses %o', (value) => {
    expect(readTile(value)).toBeNull();
  });
});

describe('isInside', () => {
  const size = { cols: 8, rows: 7 };

  it.each([
    [0, 0],
    [7, 0],
    [0, 6],
    [7, 6],
  ])('accepts the corner (%i, %i)', (x, y) => {
    expect(isInside({ x, y }, size)).toBe(true);
  });

  it.each([
    [-1, 3],
    [8, 3],
    [3, -1],
    [3, 7],
  ])('refuses (%i, %i) behind an edge', (x, y) => {
    expect(isInside({ x, y }, size)).toBe(false);
  });
});
