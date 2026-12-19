import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';

const ids = readdirSync(ROOMS_DIR)
  .filter((file) => file.endsWith('.json'))
  .map((file) => file.slice(0, -'.json'.length));

describe('content/rooms', () => {
  it('has the first room', () => {
    expect(ids).toContain('packing-room-v1');
  });

  it.each(ids)('%s is a valid room', (id) => {
    expect(loadRoom(id).id).toBe(id);
  });
});

describe('packing-room-v1', () => {
  it('has the size and the starting tiles from the design', () => {
    expect(loadRoom('packing-room-v1')).toEqual({
      id: 'packing-room-v1',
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
    });
  });
});
