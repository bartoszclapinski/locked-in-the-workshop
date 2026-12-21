import { describe, expect, it } from 'vitest';
import type { PlateState } from '../../shared/game/plates';
import type { TvObject } from '../../shared/game/tvView';
import { project } from '../../shared/iso/iso';
import { elfColors, palette } from '../common/palette';
import { GINGERBREAD } from './bucketShapes';
import { EDGE } from './cookieShapes';
import { flatShapes, standingPieces } from './objectShapes';
import { plateShapes } from './plateShapes';
import { FLOOR, roomProjection } from './roomShapes';

const projection = roomProjection({ id: 'big', cols: 14, rows: 10, tileWidth: 72 });

const tray = (count: number, open = false): TvObject => ({
  ...{ id: 'tray', look: 'tray', open },
  tiles: Array.from({ length: count }, (_, i) => ({ x: 5 + i, y: 2 })),
});
/** The only color of a tray. */
const COLOR = flatShapes([tray(1)], projection)[0]?.fill ?? 0;

/** By the formula of WCAG, from 1 to 21. */
function contrast(a: number, b: number): number {
  const luminance = (color: number): number =>
    [16, 8, 0]
      .map((shift) => ((color >> shift) & 0xff) / 255)
      .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
      .reduce((sum, value, i) => sum + value * ([0.2126, 0.7152, 0.0722][i] ?? 0), 0);
  const [dark = 0, light = 0] = [luminance(a), luminance(b)].sort((one, other) => one - other);
  return (light + 0.05) / (dark + 0.05);
}

describe('a tray', () => {
  it.each([1, 5])('is one flat polygon a little bigger than its %i tiles', (count) => {
    const corners = [
      [4.85, 1.85],
      [5 + count + 0.15, 1.85],
      [5 + count + 0.15, 3.15],
      [4.85, 3.15],
    ] as const;
    const shapes = flatShapes([tray(count)], projection);
    expect(shapes).toHaveLength(1);
    const points = shapes[0]?.points ?? [];
    expect(points).toHaveLength(4);
    corners.forEach(([x, y], i) => {
      const expected = project(projection, x, y);
      expect(points[i]?.x).toBeCloseTo(expected.x, 6);
      expect(points[i]?.y).toBeCloseTo(expected.y, 6);
    });
    expect(standingPieces([tray(count)], projection)).toEqual([]);
  });

  it('looks the same whether it is open or not', () => {
    expect(flatShapes([tray(5, true)], projection)).toEqual(flatShapes([tray(5)], projection));
  });

  it('stands out from the floor, and the dark edge of a cookie from it', () => {
    for (const other of [FLOOR.odd, FLOOR.even, EDGE]) {
      expect(contrast(COLOR, other), other.toString(16)).toBeGreaterThanOrEqual(2);
    }
  });

  it('has no color of a plate, an elf or the icing', () => {
    const states: PlateState[] = ['shining', 'occupied', 'out', 'dark', 'done'];
    const plates = states.map((state) => ({ tile: { x: 1, y: 1 }, state }));
    const progress = { occupied: 0, needed: 2, sameTime: false, secondsLeft: null };
    const others = [
      ...plateShapes([{ plates, progress }], projection).map(({ fill }) => fill),
      ...Object.values(elfColors).map(({ hex }) => hex),
      ...[GINGERBREAD.icing, palette.gold.hex, palette.cream.hex],
    ];
    /** The biggest difference in one channel; the E2E tests count colors that are at most 3 away. */
    const distance = (other: number): number =>
      Math.max(...[16, 8, 0].map((shift) => Math.abs(((COLOR >> shift) & 0xff) - ((other >> shift) & 0xff))));
    for (const other of others) expect(distance(other), other.toString(16)).toBeGreaterThan(20);
  });
});
