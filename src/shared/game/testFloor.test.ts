import { describe, expect, it } from 'vitest';
import { ELF_IDS } from '../lobby/elves';
import { parseRoom } from '../rooms/room';
import { itemsOutOfReach, placesOutOfReach } from './testFloor';
import { both, itemRoom } from './testItemRoom';

// In the upper left corner there is one free tile behind furniture; the elves start on the last row.
const walled = parseRoom('walled', {
  ...{ cols: 6, rows: 6, tileWidth: 96 },
  startTiles: Object.fromEntries(ELF_IDS.map((elf, x) => [elf, { x, y: 5 }])),
  objects: [
    { id: 'wallRight', look: 'present', tiles: [{ x: 1, y: 0 }], blocks: true },
    { id: 'wallBelow', look: 'present', tiles: [{ x: 1, y: 1 }], blocks: true },
    { id: 'wallLast', look: 'present', tiles: [{ x: 0, y: 2 }], blocks: true },
    {
      ...{ id: 'table', look: 'table', tiles: [{ x: 4, y: 2 }], blocks: true },
      ...{ waitsFor: ['near'], completeFlag: 'tableFull' },
      ...{ completeMessage: both('Full'), wrongMessage: both('No') },
    },
    {
      ...{ id: 'chest', look: 'present', tiles: [{ x: 0, y: 1 }], blocks: true, useFrom: [{ x: 0, y: 0 }] },
      ...{ waitsFor: ['far'], completeFlag: 'chestFull' },
      ...{ completeMessage: both('Full'), wrongMessage: both('No') },
    },
  ],
  items: [
    { id: 'near', look: 'parcel', tile: { x: 3, y: 3 }, name: both('Near') },
    { id: 'far', look: 'parcel', tile: { x: 0, y: 0 }, name: both('Far') },
  ],
});

describe('the checks of items and places', () => {
  it('find an item behind furniture', () => {
    expect(itemsOutOfReach(walled)).toEqual(ELF_IDS.map((elf) => `${elf} to far 0,0`));
  });

  it('find a place that can be used only from behind furniture', () => {
    expect(placesOutOfReach(walled)).toEqual(ELF_IDS.map((elf) => `${elf} to chest`));
  });

  it('find nothing where every elf can walk to everything', () => {
    expect(itemsOutOfReach(itemRoom)).toEqual([]);
    expect(placesOutOfReach(itemRoom)).toEqual([]);
  });
});
