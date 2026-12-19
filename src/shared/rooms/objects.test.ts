import { describe, expect, it } from 'vitest';
import type { Tile } from '../grid/tile';
import { isBlocked, objectInReach, objectToInspect, readObjects } from './objects';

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

describe('isBlocked', () => {
  const objects = readObjects(
    [
      { id: 'shaft', look: 'shaft', tiles: [{ x: 1, y: 1 }], blocks: false },
      {
        id: 'table',
        look: 'table',
        tiles: [
          { x: 5, y: 2 },
          { x: 6, y: 2 },
        ],
        blocks: true,
      },
    ],
    size,
  );

  it.each([
    ['every tile of a blocking object', { x: 6, y: 2 }, true],
    ['a tile next to it', { x: 7, y: 2 }, false],
    ['the tile of an object that does not block', { x: 1, y: 1 }, false],
  ])('for %s', (_case, tile, expected) => {
    expect(isBlocked(objects, tile)).toBe(expected);
  });
});

describe('objectInReach', () => {
  const rules = [{ conditions: [], effects: [{ type: 'setFlag', flag: 'used' }] }];
  const at = (id: string, x: number, y: number, more: object = {}): object => ({
    id,
    look: 'crate',
    tiles: [{ x, y }],
    blocks: true,
    ...more,
  });
  const objects = readObjects(
    [at('plain', 1, 1), at('first', 3, 1, { rules }), at('second', 2, 2, { rules })],
    size,
  );

  it('skips an object without rules', () => {
    expect(objectInReach(objects, { x: 1, y: 0 })).toBeNull();
    expect(objectInReach(objects, { x: 1, y: 2 })?.id).toBe('second');
  });

  it('takes the first one in the order of the file', () => {
    expect(objectInReach(objects, { x: 2, y: 1 })?.id).toBe('first');
    expect(objectInReach([...objects].reverse(), { x: 2, y: 1 })?.id).toBe('second');
  });

  it('is null away from everything', () => {
    expect(objectInReach(objects, { x: 7, y: 6 })).toBeNull();
  });
});

describe('objectToInspect', () => {
  const text = { pl: 'Coś', en: 'Something' };
  const looks = { name: text, closeUps: [{ conditions: [], title: text, lines: [{ text }] }] };
  const rules = [{ conditions: [], effects: [{ type: 'setFlag', flag: 'used' }] }];
  const at = (id: string, x: number, y: number, more: object): object => ({
    id,
    look: 'crate',
    tiles: [{ x, y }],
    blocks: true,
    ...more,
  });
  const objects = readObjects(
    [at('onlyRules', 1, 1, { rules }), at('first', 3, 1, looks), at('second', 2, 2, { ...looks, rules })],
    size,
  );

  it('skips an object without close-ups, also when it has rules', () => {
    expect(objectToInspect(objects, { x: 1, y: 0 })).toBeNull();
    expect(objectToInspect(objects, { x: 1, y: 2 })?.id).toBe('second');
    expect(objectInReach(objects, { x: 1, y: 2 })?.id).toBe('onlyRules');
  });

  it('takes the first one in the order of the file, whether it has rules or not', () => {
    expect(objectToInspect(objects, { x: 2, y: 1 })?.id).toBe('first');
    expect(objectToInspect([...objects].reverse(), { x: 2, y: 1 })?.id).toBe('second');
  });

  it('is null away from everything', () => {
    expect(objectToInspect(objects, { x: 7, y: 6 })).toBeNull();
  });
});
