import { describe, expect, it } from 'vitest';
import type { ItemSpot } from '../../shared/game/items';
import type { TvItem, TvObject } from '../../shared/game/tvView';
import type { Tile } from '../../shared/grid/tile';
import { itemPictures, type ItemPicture } from './coveredItems';
import { inStandingOrder } from './itemShapes';
import { standingPieces } from './objectShapes';
import { roomProjection } from './roomShapes';

// Every tile of every room is checked in `content/rooms/itemsInSight.test.ts`.

describe('the picture of an item', () => {
  const projection = roomProjection({ id: 'depot', cols: 10, rows: 8, tileWidth: 72 });
  const table: TvObject = {
    ...{ id: 'table', look: 'table', open: false },
    tiles: [
      { x: 4, y: 4 },
      { x: 5, y: 4 },
    ],
  };
  const crate: TvObject = { id: 'crate', look: 'crate', tiles: [{ x: 2, y: 6 }], open: false };
  const at = (spot: ItemSpot): TvItem => ({ look: 'parcel', color: null, hasLabel: false, at: spot });
  function pictureOf(spot: ItemSpot, objects: readonly TvObject[] = [table, crate]): ItemPicture {
    const [picture] = itemPictures([at(spot)], objects, projection);
    if (!picture) throw new Error('no picture');
    return picture;
  }
  const behind = { tile: { x: 3, y: 3 } };

  it('is the usual one on a free tile and on furniture', () => {
    for (const spot of [{ tile: { x: 7, y: 3 } }, { tile: { x: 4, y: 5 } }, { object: 'table', nth: 1 }]) {
      const picture = pictureOf(spot);
      expect(picture.isCovered).toBe(false);
      expect(picture.shapes.every(({ alpha }) => alpha === undefined)).toBe(true);
    }
    expect(pictureOf({ tile: { x: 7, y: 3 } }).tile).toEqual({ x: 7, y: 3 });
  });

  it('can be seen through and has an outline behind furniture, in the same place', () => {
    const covered = pictureOf(behind);
    const free = pictureOf(behind, []);
    expect([covered.isCovered, free.isCovered]).toEqual([true, false]);
    const body = covered.shapes.slice(0, free.shapes.length);
    expect(body.map(({ points }) => points)).toEqual(free.shapes.map(({ points }) => points));
    expect(body.every(({ alpha = 1 }) => alpha < 1)).toBe(true);
    expect(covered.shapes.length).toBeGreaterThan(free.shapes.length);
  });

  it('is drawn over the furniture and what lies on it, but under an elf in front', () => {
    const items = [at(behind), at({ object: 'table', nth: 0 }), at({ object: 'table', nth: 1 })];
    const pictures = itemPictures(items, [table], projection).filter((picture) => picture !== null);
    const furniture = standingPieces([table], projection);
    // The nearest tile in front of the table on which an elf is in the way of the picture.
    const elf = { tile: { x: 5, y: 5 } };
    const order = inStandingOrder<{ tile: Tile }>(furniture, pictures, [elf]);
    const [covered] = pictures;
    if (!covered) throw new Error('no picture');
    expect(order.indexOf(covered)).toBeGreaterThan(order.indexOf(furniture[0] as { tile: Tile }));
    for (const onTable of pictures.slice(1)) {
      expect(order.indexOf(covered)).toBeGreaterThan(order.indexOf(onTable));
    }
    expect(order.indexOf(covered)).toBeLessThan(order.indexOf(elf));
  });

  it('follows a crate that was pushed in front of the item', () => {
    const item = { tile: { x: 3, y: 6 } };
    expect(pictureOf(item).isCovered).toBe(false);
    expect(pictureOf(item, [{ ...crate, tiles: [{ x: 4, y: 7 }] }]).isCovered).toBe(true);
  });

  it('is missing in the hands of an elf and inside an object', () => {
    const items = [at({ elf: 'tiny' }), at({ object: 'crate', nth: 0 })];
    expect(itemPictures(items, [table, crate], projection)).toEqual([null, null]);
  });
});
