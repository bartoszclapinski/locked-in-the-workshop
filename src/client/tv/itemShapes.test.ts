import { describe, expect, it } from 'vitest';
import type { TvItem, TvObject } from '../../shared/game/tvView';
import { project, tileCentre, type ScreenPoint } from '../../shared/iso/iso';
import { BUCKET_LOOKS, ITEM_COLORS } from '../../shared/rooms/items';
import { BUCKET_HEIGHT, feedHeap } from './bucketShapes';
import { MAGNIFIER_WIDTH } from './drawElf';
import {
  CARRIED_ABOVE_FEET,
  carriedShapes,
  inStandingOrder,
  itemKey,
  magnifierShift,
  placeOfItem,
  standingItemShapes,
} from './itemShapes';
import { roomProjection, type Shape } from './roomShapes';

const TILE_WIDTHS = [44, 72, 96];
const projectionFor = (tileWidth: number) => roomProjection({ id: 'depot', cols: 10, rows: 8, tileWidth });
const tiles = [
  { x: 1, y: 2 },
  { x: 2, y: 2 },
];
const objects: TvObject[] = [
  { id: 'table', look: 'table', tiles, open: false },
  { id: 'belt', look: 'conveyor', tiles: [{ x: 7, y: 2 }], open: false },
  { id: 'safe', look: 'safe', tiles: [{ x: 4, y: 0 }], open: false },
];
const tile = { x: 3, y: 4 };
const parcel: TvItem = { look: 'parcel', color: null, hasLabel: false, at: { tile } };
const present: TvItem = { look: 'present', color: 'red', hasLabel: false, at: { tile } };
const lantern: TvItem = { ...parcel, look: 'lantern' };
const buckets = BUCKET_LOOKS.map((look): TvItem => ({ ...parcel, look }));
const inObject = (object: string, nth: number): TvItem => ({ ...parcel, at: { object, nth } });

function shapesOf(item: TvItem, tileWidth = 72): Shape[] {
  const place = placeOfItem(item, objects);
  if (place === null) throw new Error('not seen');
  return standingItemShapes(item, place, projectionFor(tileWidth));
}
function bounds(shapes: readonly Shape[]) {
  const points = shapes.flatMap((shape) => shape.points);
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}
const areaOf = (points: Shape['points']): number =>
  Math.abs(
    points.reduce((sum, a, i) => {
      const b = points[(i + 1) % points.length] ?? a;
      return sum + a.x * b.y - b.x * a.y;
    }, 0),
  ) / 2;
const widthOf = (shapes: readonly Shape[]): number => bounds(shapes).right - bounds(shapes).left;

describe.each(TILE_WIDTHS)('an item in a room with tiles of %i px', (tileWidth) => {
  it('lies in the middle of its tile and does not reach over its sides', () => {
    for (const item of [parcel, present, lantern, ...buckets]) {
      const { left, right, bottom } = bounds(shapesOf(item, tileWidth));
      const centre = tileCentre(projectionFor(tileWidth), tile);
      expect((left + right) / 2).toBeCloseTo(centre.x, 5);
      // The floor of the box is a smaller tile with the same middle.
      const half = (right - left) / 2;
      expect(half).toBeLessThan(tileWidth / 2);
      expect(bottom).toBeCloseTo(centre.y + half / 2, 5);
      expect(half * 2).toBeGreaterThanOrEqual(30);
    }
  });

  it('is smaller in the hands, above the head', () => {
    for (const item of [parcel, present, lantern, ...buckets]) {
      const carried = carriedShapes({ ...item, hasLabel: true }, tileWidth);
      expect(widthOf(carried)).toBeLessThan(widthOf(shapesOf(item, tileWidth)));
      const { left, right, bottom } = bounds(carried);
      expect(left + right).toBeCloseTo(0, 5);
      expect(bottom).toBeCloseTo(-CARRIED_ABOVE_FEET, 5);
      expect(CARRIED_ABOVE_FEET).toBeGreaterThan(70);
    }
  });

  it('leaves room for the magnifier of the same elf', () => {
    for (const item of [parcel, present, lantern, ...buckets]) {
      const { left } = bounds(carriedShapes({ ...item, hasLabel: true }, tileWidth));
      // On the left, because furniture on the next tile to the right is drawn later and would cut it.
      expect(magnifierShift(item, tileWidth) + MAGNIFIER_WIDTH / 2).toBeLessThan(left);
    }
    expect(magnifierShift(null, tileWidth)).toBe(0);
  });

  it.each([
    ['table', 0, 46],
    ['belt', 0, 29],
  ])('lies on the %s next to another one, without touching it', (object, first, height) => {
    const projection = projectionFor(tileWidth);
    const [a, b] = [first, first + 1].map((nth) => bounds(shapesOf(inObject(object, nth), tileWidth)));
    if (!a || !b) throw new Error('no items');
    // Along x the next one is lower on the screen and to the right.
    expect(b.left).toBeGreaterThan(a.left);
    expect(a.right - a.left).toBeLessThan(tileWidth / 2);
    const objectTile = objects.find(({ id }) => id === object)?.tiles[0] ?? tile;
    const onTop = (x: number): ScreenPoint =>
      project(projection, objectTile.x + x, objectTile.y + 0.5, height);
    const half = (a.right - a.left) / 2;
    expect((a.left + a.right) / 2).toBeCloseTo(onTop(0.25).x, 5);
    expect((b.left + b.right) / 2).toBeCloseTo(onTop(0.75).x, 5);
    expect(a.bottom).toBeCloseTo(onTop(0.25).y + half / 2, 5);
    // Half a tile from middle to middle is more than the side of one.
    expect((2 * half) / tileWidth).toBeLessThan(0.5);
  });
});

describe('the place of an item', () => {
  it('is its tile, or the tile of the object for every two items', () => {
    expect(placeOfItem(parcel, objects)).toMatchObject({ tile, nth: 0 });
    const onTable = [0, 1, 2, 3].map((nth) => placeOfItem(inObject('table', nth), objects)?.tile);
    expect(onTable).toEqual([tiles[0], tiles[0], tiles[1], tiles[1]]);
  });

  it('is not seen in other objects, and in the hands it belongs to the elf', () => {
    expect(placeOfItem(inObject('safe', 0), objects)).toBeNull();
    expect(placeOfItem({ ...parcel, at: { elf: 'tiny' } }, objects)).toBeNull();
  });
});

describe('the look of an item', () => {
  it('is different for a parcel and for every color of a present', () => {
    const looks = [parcel, ...ITEM_COLORS.map((color) => ({ ...present, color }))];
    expect(new Set(looks.map((item) => JSON.stringify(shapesOf(item)))).size).toBe(6);
    expect(new Set(looks.map((item) => JSON.stringify(carriedShapes(item, 72)))).size).toBe(6);
  });

  it('is different for every bucket, also without colors, on the floor and in the hands', () => {
    const points = (shapes: readonly Shape[]): string => JSON.stringify(shapes.map((shape) => shape.points));
    expect(new Set(buckets.map((item) => points(shapesOf(item)))).size).toBe(7);
    expect(new Set(buckets.map((item) => points(carriedShapes(item, 72)))).size).toBe(7);
  });

  it('is the same bucket every time, with content of its own color above the rim', () => {
    const fills = (item: TvItem): number[] => shapesOf(item).map(({ fill }) => fill);
    const [first = parcel, ...others] = buckets;
    const common = fills(first).filter((fill) => others.every((other) => fills(other).includes(fill)));
    expect(common.length).toBeGreaterThan(1);
    const contents = buckets.map((item) => shapesOf(item).filter(({ fill }) => !common.includes(fill)));
    /** The color that takes the most place. */
    const main = contents.map((shapes) => {
      const areas = new Map<number, number>();
      for (const { points, fill } of shapes) areas.set(fill, (areas.get(fill) ?? 0) + areaOf(points));
      return [...areas].reduce((most, one) => (one[1] > most[1] ? one : most), [0, 0])[0];
    });
    expect(new Set(main).size).toBe(7);
    buckets.forEach((item, i) => {
      const rim = bounds(shapesOf(item).filter(({ fill }) => common.includes(fill))).top;
      expect(bounds(contents[i] ?? []).top, item.look).toBeLessThan(rim - 2);
    });
  });

  it('has the heap of its feed at the rim, over everything else of the bucket', () => {
    for (const look of BUCKET_LOOKS) {
      const shapes = carriedShapes({ ...parcel, look }, 72);
      const { left, right } = bounds(shapes);
      const width = 27;
      // The lowest point is 0.15 of the width under the middle of the bottom.
      const rim = { x: (left + right) / 2, y: -CARRIED_ABOVE_FEET - (0.15 + BUCKET_HEIGHT) * width };
      const heap = feedHeap(look, rim, width);
      expect(heap.length, look).toBeGreaterThan(0);
      const drawn = shapes.slice(-heap.length);
      heap.forEach(({ points, fill }, i) => {
        expect(drawn[i]?.fill, look).toBe(fill);
        points.forEach((point, j) => {
          expect(drawn[i]?.points[j]?.x, look).toBeCloseTo(point.x, 5);
          expect(drawn[i]?.points[j]?.y, look).toBeCloseTo(point.y, 5);
        });
      });
    }
  });

  it('has a question mark with a label, only in the hands', () => {
    for (const item of [parcel, present, ...buckets]) {
      const withLabel = { ...item, hasLabel: true };
      expect(shapesOf(withLabel)).toEqual(shapesOf(item));
      const [marked, plain] = [carriedShapes(withLabel, 72), carriedShapes(item, 72)];
      expect(marked.slice(0, plain.length)).toEqual(plain);
      const mark = bounds(marked.slice(plain.length));
      const box = bounds(plain);
      expect(marked.length).toBeGreaterThan(plain.length);
      expect(mark.bottom - mark.top).toBeGreaterThan(12);
      expect(mark.left).toBeGreaterThan(box.left);
      expect(mark.top).toBeGreaterThan(box.top);
      expect(mark.bottom).toBeLessThan(box.bottom);
    }
  });
});

describe('the lantern', () => {
  const points = (shapes: readonly Shape[]): string => JSON.stringify(shapes.map((shape) => shape.points));

  it('differs from every other item, also without colors', () => {
    const others = [parcel, present, ...buckets];
    expect(others.map((item) => points(shapesOf(item)))).not.toContain(points(shapesOf(lantern)));
    expect(others.map((item) => points(carriedShapes(item, 72)))).not.toContain(
      points(carriedShapes(lantern, 72)),
    );
  });

  it('is as wide as a parcel, and higher', () => {
    const [lamp, box] = [bounds(shapesOf(lantern)), bounds(shapesOf(parcel))];
    expect(lamp.right - lamp.left).toBeCloseTo(box.right - box.left, 5);
    expect(lamp.top).toBeLessThan(box.top);
  });

  it('has no question mark, although it has a label', () => {
    expect(carriedShapes({ ...lantern, hasLabel: true }, 72)).toEqual(carriedShapes(lantern, 72));
  });
});

describe('the drawing order', () => {
  const at = (name: string, x: number, y: number, nth = 0) => ({ name, tile: { x, y }, nth });

  it('on one tile is furniture, items as they came, elves', () => {
    const order = inStandingOrder(
      [at('table', 1, 2)],
      [at('second', 1, 2, 1), at('first', 1, 2, 0)],
      [at('elf', 1, 2)],
    );
    expect(order.map(({ name }) => name)).toEqual(['table', 'first', 'second', 'elf']);
  });

  it('on different tiles is from the farthest to the closest', () => {
    const order = inStandingOrder(
      [at('table', 3, 3)],
      [at('near', 3, 4), at('far', 3, 2)],
      [at('elf', 3, 2.5), at('in front', 4, 4)],
    );
    expect(order.map(({ name }) => name)).toEqual(['far', 'elf', 'table', 'near', 'in front']);
  });
});

describe('the key of an item', () => {
  it('changes only with the look, the color, the place and the room', () => {
    const key = itemKey(present, 'depot');
    expect(itemKey({ ...present, at: { tile: { ...tile } } }, 'depot')).toBe(key);
    expect(itemKey({ ...present, hasLabel: true }, 'depot')).toBe(key);
    const others = [
      itemKey(parcel, 'depot'),
      itemKey({ ...present, color: 'blue' }, 'depot'),
      itemKey({ ...present, at: { tile: { x: 4, y: 3 } } }, 'depot'),
      itemKey({ ...present, at: { object: 'table', nth: 0 } }, 'depot'),
      itemKey({ ...present, at: { object: 'table', nth: 1 } }, 'depot'),
      itemKey(present, 'other'),
    ];
    expect(new Set([key, ...others]).size).toBe(7);
  });
});
