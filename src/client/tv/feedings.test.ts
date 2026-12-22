import { describe, expect, it } from 'vitest';
import { TEST_PLACE } from '../../shared/game/testTvInfo';
import type { TvItem, TvObject, TvRoomView, TvView } from '../../shared/game/tvView';
import type { BucketLook } from '../../shared/rooms/items';
import { currentFeedings, feedingsAfter, nextEnd, type Feeding } from './feedings';

const NOW = 100_000;
const stall = (id: string, sign: TvObject['sign'], x: number): TvObject => ({
  ...{ id, look: 'reindeer', tiles: [{ x, y: 0 }], open: false },
  ...(sign === undefined ? {} : { sign }),
});
const objects: TvObject[] = [
  stall('star', 'star', 0),
  stall('moon', 'moon', 2),
  stall('bell', 'bell', 4),
  stall('rudolf', 'nose', 6),
  { id: 'table', look: 'table', tiles: [{ x: 3, y: 4 }], open: false },
];

const bucket = (look: BucketLook, at: TvItem['at']): TvItem => ({ look, color: null, hasLabel: false, at });
const eaten = (look: BucketLook, object: string, nth = 0): TvItem => bucket(look, { object, nth });

const parts = (items: readonly TvItem[]) => ({
  room: { id: 'stable', cols: 14, rows: 10, tileWidth: 72, ...TEST_PLACE },
  ...{ players: [], objects, plates: [], items },
});
const room = (...items: TvItem[]): TvRoomView => ({
  scene: 'room',
  elapsedMs: 0,
  mistakes: 0,
  ...parts(items),
});
const inOtherRoom = (view: TvRoomView): TvRoomView => ({ ...view, room: { ...view.room, id: 'depot' } });
const done = (...items: TvItem[]): TvRoomView => ({
  ...{ scene: 'roomDone', ...parts(items), title: { pl: 'Koniec', en: 'The end' }, seconds: 1 },
  ...{ hostId: null, hasNextRoom: false, totalSeconds: null, ending: null },
});
const map: TvView = { scene: 'map', next: 1, floors: [], players: [] };

const HAY = eaten('hayBucket', 'bell');
const APPLES = eaten('appleBucket', 'bell', 1);
const shown = (look: BucketLook, until: number, sign: Feeding['sign'] = 'bell'): Feeding => ({
  ...{ sign, look, until },
});

describe('a feeding', () => {
  it('is a new bucket in a reindeer, for 8 seconds', () => {
    expect(feedingsAfter([], room(), room(HAY), NOW)).toEqual([shown('hayBucket', NOW + 8000)]);
  });

  it('is each of two buckets, one after the other', () => {
    const first = feedingsAfter([], room(), room(HAY), NOW);
    expect(feedingsAfter(first, room(HAY), room(HAY, APPLES), NOW + 500)).toEqual([
      shown('hayBucket', NOW + 8000),
      shown('appleBucket', NOW + 8500),
    ]);
  });

  it('is not a bucket that is picked up, put down, dropped or refused', () => {
    const onFloor = room(bucket('hayBucket', { tile: { x: 1, y: 5 } }));
    const inHands = room(bucket('hayBucket', { elf: 'tiny' }));
    const elsewhere = room(bucket('hayBucket', { tile: { x: 2, y: 1 } }));
    for (const [before, after] of [
      [onFloor, inHands],
      [inHands, elsewhere],
      [inHands, inHands],
    ] as const) {
      expect(feedingsAfter([], before, after, NOW)).toEqual([]);
    }
  });

  it('is not another elf, an object that opens, or a bucket on a table', () => {
    const tiny = { id: 'p1', name: 'Ola', elf: 'tiny', connected: true, tile: null, looking: false } as const;
    const opened = objects.map((object) => ({ ...object, open: true }));
    for (const after of [
      { ...room(HAY), players: [tiny] },
      { ...room(HAY), objects: opened },
      room(HAY, eaten('mossBucket', 'table')),
    ]) {
      expect(feedingsAfter([], room(HAY), after, NOW)).toEqual([]);
    }
  });

  it('of a reindeer without a sign is not told', () => {
    const plain = { ...room(), objects: [stall('bell', undefined, 4)] };
    expect(feedingsAfter([], plain, { ...plain, items: [HAY] }, NOW)).toEqual([]);
  });

  it('can be one of many in one view: by the objects, and by the order within one reindeer', () => {
    const after = room(APPLES, HAY, eaten('carrotBucket', 'star'));
    expect(feedingsAfter([], room(), after, NOW)).toEqual([
      shown('carrotBucket', NOW + 8000, 'star'),
      shown('hayBucket', NOW + 8000),
      shown('appleBucket', NOW + 8000),
    ]);
  });
});

describe('the sentences about feedings', () => {
  const old = [shown('hayBucket', NOW + 3000)];

  it.each<[string, TvView | null, TvView]>([
    ['the page was just loaded, or a new game', null, room(HAY)],
    ['the stable opens after the walk', map, room(HAY)],
    ['it opens, and the TV was offline for the walk', inOtherRoom(room()), room(HAY)],
    ['the room is completed', room(), done(HAY)],
    ['the room was completed already', done(), done(HAY)],
    ['the elves walk', room(), map],
  ])('are empty when %s', (_case, before, after) => {
    expect(feedingsAfter(old, before, after, NOW)).toEqual([]);
  });

  it('keep their time when something else changes', () => {
    expect(feedingsAfter(old, room(HAY), room(HAY), NOW + 2999)).toEqual(old);
  });

  it('end after exactly 8 seconds', () => {
    const feedings = feedingsAfter([], room(), room(HAY), NOW);
    expect(currentFeedings(feedings, NOW + 7999)).toEqual(feedings);
    expect(currentFeedings(feedings, NOW + 8000)).toEqual([]);
    expect(feedingsAfter(feedings, room(HAY), room(HAY), NOW + 8000)).toEqual([]);
  });

  it('are at most 3: a fourth one replaces the oldest', () => {
    const three = (['carrotBucket', 'acornBucket', 'sugarBucket'] as const).map((look, i) =>
      shown(look, NOW + 1000 * (i + 1), 'moon'),
    );
    expect(feedingsAfter(three, room(), room(HAY), NOW)).toEqual([
      ...three.slice(1),
      shown('hayBucket', NOW + 8000),
    ]);
  });

  it('first leave out the ones that have ended', () => {
    const feedings = [1000, 5000, 6000].map((ms) => shown('mossBucket', NOW + ms, 'nose'));
    expect(feedingsAfter(feedings, room(), room(HAY), NOW + 1000)).toEqual([
      ...feedings.slice(1),
      shown('hayBucket', NOW + 9000),
    ]);
  });
});

describe('the next end', () => {
  it('is the earliest one', () => {
    expect(nextEnd([])).toBeNull();
    expect(nextEnd([shown('hayBucket', 30), shown('appleBucket', 20), shown('mossBucket', 40)])).toBe(20);
  });
});
