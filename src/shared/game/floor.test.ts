import { describe, expect, it } from 'vitest';
import type { Room } from '../rooms/room';
import { isFree, nearestFreeTile } from './floor';
import type { GameState } from './gameState';

const room: Room = {
  id: 'test-room',
  cols: 8,
  rows: 7,
  tileWidth: 96,
  startTiles: {
    strongman: { x: 4, y: 4 },
    handyman: { x: 6, y: 4 },
    tiny: { x: 5, y: 5 },
    uvTorch: { x: 1, y: 3 },
    runeReader: { x: 1, y: 1 },
    keenEar: { x: 6, y: 1 },
  },
  objects: [],
};

describe('isFree', () => {
  const tiles: GameState['tiles'] = { tiny: { x: 5, y: 5 } };

  it.each([
    ['an empty tile', { x: 5, y: 4 }, true],
    ['the tile of an elf', { x: 5, y: 5 }, false],
    ['a tile outside the room', { x: 8, y: 5 }, false],
  ])('for %s', (_case, tile, expected) => {
    expect(isFree(tiles, room, tile)).toBe(expected);
  });
});

describe('nearestFreeTile', () => {
  it.each<[string, GameState['tiles'], { x: number; y: number }, { x: number; y: number }]>([
    ['the wanted tile when it is free', { tiny: { x: 0, y: 0 } }, { x: 3, y: 3 }, { x: 3, y: 3 }],
    ['the top one of four equally near', { tiny: { x: 3, y: 3 } }, { x: 3, y: 3 }, { x: 3, y: 2 }],
    [
      'the left one of two in the same row',
      { tiny: { x: 3, y: 3 }, keenEar: { x: 3, y: 2 } },
      { x: 3, y: 3 },
      { x: 2, y: 3 },
    ],
    ['a tile inside the room in a corner', { tiny: { x: 7, y: 6 } }, { x: 7, y: 6 }, { x: 7, y: 5 }],
    [
      'a tile two steps away among five elves',
      {
        strongman: { x: 0, y: 0 },
        handyman: { x: 1, y: 0 },
        tiny: { x: 0, y: 1 },
        uvTorch: { x: 2, y: 0 },
        runeReader: { x: 1, y: 1 },
      },
      { x: 0, y: 0 },
      { x: 0, y: 2 },
    ],
  ])('is %s', (_case, tiles, wanted, expected) => {
    expect(nearestFreeTile(tiles, room, wanted)).toEqual(expected);
    const reversed = Object.fromEntries(Object.entries(tiles).reverse());
    expect(nearestFreeTile(reversed, room, wanted)).toEqual(expected);
  });
});
