import { describe, expect, it } from 'vitest';
import boilerRoom from '../../../content/rooms/boiler-room.json';
import warehouse from '../../../content/rooms/parcel-warehouse.json';
import stable from '../../../content/rooms/reindeer-stable.json';
import bedroom from '../../../content/rooms/santas-bedroom.json';
import type { TvPlateGroup } from '../../shared/game/plates';
import { project } from '../../shared/iso/iso';
import { LEVELS } from '../../shared/lobby/level';
import { parseRoom } from '../../shared/rooms/room';
import { flatShapes, standingPieces } from './objectShapes';
import { plateLines } from './plateLines';
import { PLATE_LINE, plateLineBoxes } from './plateLinesLayout';
import { roomProjection, roomShapes, type Shape } from './roomShapes';
import { HEIGHT, WIDTH } from './screen';
import { PILL } from './stripLayout';

// The bigger rooms of the family: do their pictures fit the screen?

const ROOMS = [
  ['parcel-warehouse', warehouse],
  ['reindeer-stable', stable],
  ['boiler-room', boilerRoom],
  ['santas-bedroom', bedroom],
] as const;
const ROOMS_WITH_PLATES = ROOMS.filter(([id, data]) => parseRoom(id, data).plates.length > 0);

function bounds(shapes: readonly Shape[]) {
  const points = shapes.flatMap((shape) => shape.points);
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

describe.each(ROOMS)('the picture of %s', (id, data) => {
  const room = parseRoom(id, data);
  const projection = roomProjection(room);

  it('has the walls inside the screen, and the floor ends above the strip with the players', () => {
    const { left, right, top, bottom } = bounds(roomShapes(room));
    expect(left).toBeGreaterThan(0);
    expect(right).toBeLessThan(WIDTH);
    expect(top).toBeGreaterThan(0);
    expect(bottom).toBeLessThan(PILL.top);
    expect(PILL.top).toBeLessThan(HEIGHT);
  });

  it('has the door and all furniture between the top of the walls and the edge of the floor', () => {
    const walls = bounds(roomShapes(room));
    for (const open of [false, true]) {
      for (const object of room.objects) {
        const one = [{ ...object, open: open && object.openWhen !== null }];
        const pieces = standingPieces(one, projection).flatMap(({ shapes }) => shapes);
        const seen = bounds([...flatShapes(one, projection), ...pieces]);
        expect(seen.left, object.id).toBeGreaterThanOrEqual(walls.left);
        expect(seen.right, object.id).toBeLessThanOrEqual(walls.right);
        expect(seen.top, object.id).toBeGreaterThanOrEqual(walls.top);
        expect(seen.bottom, object.id).toBeLessThanOrEqual(walls.bottom);
      }
    }
  });
});

describe('the reindeer of the stable', () => {
  const room = parseRoom('reindeer-stable', stable);
  const projection = roomProjection(room);
  const picture = (id: string, open: boolean) => {
    const one = room.objects.filter((object) => object.id === id).map((object) => ({ ...object, open }));
    const pieces = standingPieces(one, projection).flatMap(({ shapes }) => shapes);
    return bounds([...flatShapes(one, projection), ...pieces]);
  };

  it('do not cover the door, hungry or fed', () => {
    const reindeer = room.objects.filter(({ look }) => look === 'reindeer');
    expect(reindeer).toHaveLength(4);
    for (const { id } of reindeer) {
      for (const open of [false, true]) {
        expect(picture(id, open).right, id).toBeLessThan(picture('door', false).left);
      }
    }
  });
});

it('only these rooms have plates', () => {
  expect(ROOMS_WITH_PLATES.map(([id]) => id)).toEqual(['parcel-warehouse', 'santas-bedroom']);
});

describe.each(ROOMS_WITH_PLATES)('the lines about the plates of %s', (id, data) => {
  const room = parseRoom(id, data);
  const projection = roomProjection(room);

  /** Measured in Chromium at 24 px, rounded up, as in `plateLinesLayout.test.ts`. */
  const WIDTHS: Record<string, number> = {
    ...{ Płyty: 52, Plates: 63, Trzymajcie: 110, 'Hold on': 86 },
    ...{ 'Wejdźcie razem': 166, 'Step on together': 180 },
  };
  /** Not more than the widest number, `6 / 6`. */
  const measure = (text: string): number => WIDTHS[text] ?? (/^\d( \/ \d| s)$/.test(text) ? 52 : NaN);

  const front = project(projection, room.cols, room.rows);
  const right = project(projection, room.cols, 0);
  /** The edge of the floor from its front corner to the right one, with its visible side. */
  const floorEndsAt = (y: number): number =>
    front.x + ((front.y + 18 - y) * (right.x - front.x)) / (front.y - right.y);

  it.each(LEVELS.flatMap((level) => (['pl', 'en'] as const).map((language) => [level, language] as const)))(
    'are away from the floor and the strip: %s, %s',
    (level, language) => {
      const groups = parseRoom(room.id, data, level).plates.map(({ tiles, way }): TvPlateGroup => {
        const sameTime = 'sameTime' in way;
        return {
          plates: tiles.map((tile) => ({ tile, state: 'occupied' })),
          progress: {
            ...{ occupied: 3, needed: 3, sameTime },
            secondsLeft: sameTime ? null : way.holdSeconds,
          },
        };
      });
      const boxes = plateLineBoxes(plateLines(groups, language), measure);
      expect(boxes).toHaveLength(2);
      for (const { x, top, width } of boxes) {
        expect(x).toBeGreaterThan(floorEndsAt(top) + 20);
        expect(x + width).toBeLessThan(WIDTH);
        expect(top + PLATE_LINE.height).toBeLessThan(PILL.top);
      }
    },
  );
});
