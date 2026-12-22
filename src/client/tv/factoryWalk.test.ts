import { describe, expect, it } from 'vitest';
import { WALK_MS } from '../../shared/game/nextRoom';
import { GROUP, factoryLayout, groupPlaces, type Box, type Point } from './factoryLayout';
import { factoryView } from './factoryView';
import { placeAt, walkAfter, wayTo } from './factoryWalk';
import { mapOf, measured } from './testFactory';

/** Shorter than a frame, and the end of the walk is a multiple of it. */
const FRAME_MS = 10;
/** The walk has to be over by then. */
const END_MS = 5000;

/** Every map with 1–4 floors and 1–3 rooms on each. */
function allMaps(floors: number): number[][] {
  if (floors === 0) return [[]];
  return allMaps(floors - 1).flatMap((lower) => [1, 2, 3].map((count) => [...lower, count]));
}
const maps = [1, 2, 3, 4].flatMap(allMaps);

const layoutOf = (roomCounts: readonly number[], next: number) =>
  factoryLayout(factoryView(mapOf(roomCounts, next), 'pl', '', ''), measured);

const places = groupPlaces(6);
/** All six elves with the arrow. */
const groupAt = ({ x, y }: Point): Box => ({
  x: x + Math.min(...places) - GROUP.halfElf,
  y: y - GROUP.height,
  width: Math.max(...places) - Math.min(...places) + 2 * GROUP.halfElf,
  height: GROUP.height + GROUP.belowFeet,
});
const isInside = (inner: Box, outer: Box): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

describe('the walk', () => {
  it('has 120 maps to try', () => {
    expect(maps).toHaveLength(120);
  });

  it.each(maps.map((counts) => [counts.join('-'), counts] as const))(
    'on the floors %s starts in the finished room, ends in the next one, and never goes through a ceiling',
    (_name, counts) => {
      const roomCount = counts.reduce((sum, count) => sum + count, 0);
      for (let next = 1; next < roomCount; next++) {
        const { rooms, floors, stairs } = layoutOf(counts, next);
        const [from, to] = [rooms[next - 1], rooms[next]];
        if (!from || !to) throw new Error('no room');
        const way = wayTo(layoutOf(counts, next), next);
        const free = [...floors.map(({ free }) => free), ...stairs];
        const problems: string[] = [];
        let last = from.feet;
        for (let ms = 0; ms <= WALK_MS; ms += FRAME_MS) {
          const place = placeAt(way, ms);
          if (ms <= 1000 && (place.x !== from.feet.x || place.y !== from.feet.y))
            problems.push(`${ms}: left`);
          if (ms >= END_MS && (place.x !== to.feet.x || place.y !== to.feet.y)) problems.push(`${ms}: late`);
          if (!free.some((box) => isInside(groupAt(place), box))) problems.push(`${ms}: in a wall`);
          // The longest way has 1064 px, so a frame has less than 5.
          if (Math.hypot(place.x - last.x, place.y - last.y) > 5) problems.push(`${ms}: a jump`);
          last = place;
        }
        expect(problems).toEqual([]);
      }
    },
  );

  it('to another floor goes over the stairs', () => {
    const layout = layoutOf([2, 1], 2);
    const [stairs] = layout.stairs;
    const [, hall, attic] = layout.rooms;
    if (!stairs || !hall || !attic) throw new Error('no stairs');
    const x = stairs.x + stairs.width / 2;
    expect(wayTo(layout, 2)).toEqual([hall.feet, { x, y: hall.feet.y }, { x, y: attic.feet.y }, attic.feet]);
    expect(wayTo(layout, 1)).toEqual([layout.rooms[0]?.feet, hall.feet]);
  });

  it('is shorter to a room that is closer', () => {
    const arrival = (counts: number[]): number => {
      const way = wayTo(layoutOf(counts, 1), 1);
      const end = way.at(-1);
      let ms = 0;
      while (placeAt(way, ms).x !== end?.x || placeAt(way, ms).y !== end.y) ms += FRAME_MS;
      return ms;
    };
    expect(arrival([3])).toBeLessThan(arrival([2]));
    expect(arrival([2])).toBeLessThan(arrival([1, 1]));
    expect(arrival([1, 1])).toBeLessThanOrEqual(END_MS);
    expect(WALK_MS).toBeGreaterThan(END_MS);
  });
});

describe('walkAfter', () => {
  it('goes on for the same room, and starts again for another one', () => {
    const walk = walkAfter(null, 1, 500);
    expect(walk).toEqual({ next: 1, startedAt: 500 });
    expect(walkAfter(walk, 1, 2500)).toBe(walk);
    expect(walkAfter(walk, 2, 9000)).toEqual({ next: 2, startedAt: 9000 });
  });
});
