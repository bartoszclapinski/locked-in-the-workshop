import { describe, expect, it } from 'vitest';
import { parseRoom } from './room';

const startTiles = {
  strongman: { x: 4, y: 4 },
  handyman: { x: 6, y: 4 },
  tiny: { x: 5, y: 5 },
  uvTorch: { x: 1, y: 3 },
  runeReader: { x: 1, y: 1 },
  keenEar: { x: 6, y: 1 },
};
const valid = { cols: 8, rows: 7, tileWidth: 96, startTiles };

describe('parseRoom', () => {
  it('reads a valid room, takes the id from outside and drops unknown fields', () => {
    const data = { ...valid, id: 'other', secret: 1, startTiles: { ...startTiles, santa: { x: 0, y: 0 } } };
    expect(parseRoom('test-room', data)).toEqual({ id: 'test-room', ...valid });
  });

  it.each([null, undefined, 5, 'room', [valid]])('refuses %o', (data) => {
    expect(() => parseRoom('test-room', data)).toThrow('a room must be a JSON object');
  });

  describe.each(['cols', 'rows', 'tileWidth'])('%s', (field) => {
    it.each([undefined, 0, -8, 1.5, '8'])('cannot be %o', (value) => {
      expect(() => parseRoom('test-room', { ...valid, [field]: value })).toThrow(
        `${field} must be a positive whole number`,
      );
    });
  });

  it.each([undefined, null, 'none', []])('refuses startTiles %o', (value) => {
    expect(() => parseRoom('test-room', { ...valid, startTiles: value })).toThrow(
      'startTiles must be an object',
    );
  });

  it.each([
    ['nothing', undefined, 'startTiles.tiny is missing'],
    ['a fraction', { x: 1.5, y: 2 }, 'startTiles.tiny must have whole numbers x and y'],
    ['null', null, 'startTiles.tiny must have whole numbers x and y'],
    ['one coordinate', { x: 1 }, 'startTiles.tiny must have whole numbers x and y'],
    ['a tile behind the right edge', { x: 8, y: 5 }, 'startTiles.tiny (8, 5) is outside the room'],
    ['a tile behind the left edge', { x: 5, y: 7 }, 'startTiles.tiny (5, 7) is outside the room'],
    ['a negative tile', { x: -1, y: 5 }, 'startTiles.tiny (-1, 5) is outside the room'],
    ['a taken tile', { x: 4, y: 4 }, 'startTiles.strongman and startTiles.tiny are both (4, 4)'],
  ])('refuses %s as a starting tile', (_case, tiny, problem) => {
    expect(() => parseRoom('test-room', { ...valid, startTiles: { ...startTiles, tiny } })).toThrow(problem);
  });
});
