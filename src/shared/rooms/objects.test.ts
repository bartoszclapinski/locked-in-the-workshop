import { describe, expect, it } from 'vitest';
import type { Tile } from '../grid/tile';
import { OBJECT_LOOKS, REINDEER_SIGNS, VALVE_SIGNS, readObjects } from './objects';

const size = { cols: 8, rows: 7 };

function useFromOf(tiles: Tile[]): string[] {
  const [object] = readObjects([{ id: 'thing', look: 'table', tiles, blocks: true }], size);
  return (object?.useFrom ?? []).map(({ x, y }) => `${x},${y}`).sort();
}

describe('an object without useFrom', () => {
  it.each([
    ['in the middle', [{ x: 2, y: 4 }], ['1,4', '2,3', '2,5', '3,4']],
    ['in a corner', [{ x: 7, y: 0 }], ['6,0', '7,1']],
    ['at an edge', [{ x: 0, y: 3 }], ['0,2', '0,4', '1,3']],
    [
      'on two tiles',
      [
        { x: 5, y: 2 },
        { x: 6, y: 2 },
      ],
      ['4,2', '5,1', '5,3', '6,1', '6,3', '7,2'],
    ],
    [
      'around a tile that is next to it twice',
      [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ],
      ['0,1', '1,0', '1,2', '2,1'],
    ],
  ])('%s is used from the tiles next to it', (_case, tiles, expected) => {
    expect(useFromOf(tiles)).toEqual(expected);
  });
});

describe('the sign of a reindeer', () => {
  const stall = { id: 'stall', look: 'reindeer', tiles: [{ x: 0, y: 0 }], blocks: true };
  const read = (change: object) => readObjects([{ ...stall, ...change }], size)[0];

  it.each(REINDEER_SIGNS)('is read as it is written: %s', (sign) => {
    expect(read({ sign })?.sign).toBe(sign);
  });

  it('may be left out, and then there is no such field', () => {
    expect(read({})).not.toHaveProperty('sign');
  });

  it.each(['sun', 'toString', '', null, 1, true])('is refused when it is %o', (sign) => {
    expect(() => read({ sign })).toThrow(
      new Error(`objects[0].sign is not a known sign: ${JSON.stringify(sign)}`),
    );
  });

  it.each(OBJECT_LOOKS.filter((look) => look !== 'reindeer' && look !== 'valve'))(
    'is refused on another look: %s',
    (look) => {
      expect(() => read({ look, sign: 'star' })).toThrow(
        new Error('objects[0].sign is only for the looks reindeer, valve'),
      );
    },
  );
});

describe('the sign of a valve', () => {
  const valve = { id: 'valve', look: 'valve', tiles: [{ x: 0, y: 0 }], blocks: true };
  const read = (change: object) => readObjects([{ ...valve, ...change }], size)[0];

  it.each(VALVE_SIGNS)('is read as it is written: %s', (sign) => {
    expect(read({ sign })?.sign).toBe(sign);
  });

  it.each(['nose', 'bell', 'fish', null])('is refused when it is %o', (sign) => {
    expect(() => read({ sign })).toThrow(
      new Error(`objects[0].sign is not a known sign: ${JSON.stringify(sign)}`),
    );
  });
});
