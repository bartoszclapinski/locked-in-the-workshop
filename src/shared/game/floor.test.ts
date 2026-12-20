import { describe, expect, it } from 'vitest';
import { roomNow } from '../rooms/placedRoom';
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
  drawnCodes: [],
  plates: [],
  items: [],
};

/** A crate on (3, 3) and a rug, which does not block, on (3, 4). */
const furnished: Room = {
  ...room,
  objects: [
    {
      id: 'crate',
      look: 'crate',
      tiles: [{ x: 3, y: 3 }],
      blocks: true,
      useFrom: [],
      rules: [],
      name: null,
      closeUps: [],
      openWhen: null,
      lastWhen: null,
      place: null,
    },
    {
      id: 'rug',
      look: 'shaft',
      tiles: [{ x: 3, y: 4 }],
      blocks: false,
      useFrom: [],
      rules: [],
      name: null,
      closeUps: [],
      openWhen: null,
      lastWhen: null,
      place: null,
    },
  ],
};

describe('isFree', () => {
  const tiles: GameState['tiles'] = { tiny: { x: 5, y: 5 } };

  it.each([
    ['an empty tile', { x: 5, y: 4 }, true],
    ['the tile of an elf', { x: 5, y: 5 }, false],
    ['a tile outside the room', { x: 8, y: 5 }, false],
  ])('for %s', (_case, tile, expected) => {
    expect(isFree(tiles, roomNow(room, { movedTiles: {}, flags: [], seed: 0 }), tile)).toBe(expected);
  });

  it('is false under a blocking object only', () => {
    expect(isFree(tiles, roomNow(furnished, { movedTiles: {}, flags: [], seed: 0 }), { x: 3, y: 3 })).toBe(
      false,
    );
    expect(isFree(tiles, roomNow(furnished, { movedTiles: {}, flags: [], seed: 0 }), { x: 3, y: 4 })).toBe(
      true,
    );
  });
});

describe('a moved object', () => {
  const moved = roomNow(furnished, { movedTiles: { crate: { x: 3, y: 2 } }, flags: [], seed: 0 });

  it('blocks its new tile, and the old one is free', () => {
    expect(isFree({}, moved, { x: 3, y: 2 })).toBe(false);
    expect(isFree({}, moved, { x: 3, y: 3 })).toBe(true);
  });

  it('is not the nearest free tile', () => {
    expect(nearestFreeTile({}, moved, { x: 3, y: 2 })).toEqual({ x: 3, y: 1 });
    expect(nearestFreeTile({}, moved, { x: 3, y: 3 })).toEqual({ x: 3, y: 3 });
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
    expect(nearestFreeTile(tiles, roomNow(room, { movedTiles: {}, flags: [], seed: 0 }), wanted)).toEqual(
      expected,
    );
    const reversed = Object.fromEntries(Object.entries(tiles).reverse());
    expect(nearestFreeTile(reversed, roomNow(room, { movedTiles: {}, flags: [], seed: 0 }), wanted)).toEqual(
      expected,
    );
  });

  it('is never under a blocking object', () => {
    expect(
      nearestFreeTile({}, roomNow(furnished, { movedTiles: {}, flags: [], seed: 0 }), { x: 3, y: 3 }),
    ).toEqual({
      x: 3,
      y: 2,
    });
    expect(
      nearestFreeTile({ tiny: { x: 3, y: 4 } }, roomNow(furnished, { movedTiles: {}, flags: [], seed: 0 }), {
        x: 3,
        y: 4,
      }),
    ).toEqual({
      x: 2,
      y: 4,
    });
  });
});
