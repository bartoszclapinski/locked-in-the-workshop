import { describe, expect, it } from 'vitest';
import type { ScreenPoint } from '../../shared/iso/iso';
import { ITEM_COLORS } from '../../shared/rooms/items';
import { PRESENT_COLORS, RIBBON_COLORS } from './decorColors';
import { standingItemShapes } from './itemShapes';
import { standingPieces } from './objectShapes';
import type { Shape } from './roomShapes';

const projection = { origin: { x: 640, y: 100 }, tileWidth: 72 };
const tile = { x: 3, y: 3 };

const area = (points: readonly ScreenPoint[]): number =>
  Math.abs(
    points.reduce((sum, a, i) => {
      const b = points[(i + 1) % points.length] ?? a;
      return sum + a.x * b.y - b.x * a.y;
    }, 0) / 2,
  );
const areaOf = (shapes: readonly Shape[]): number =>
  shapes.reduce((sum, { points }) => sum + area(points), 0);

function objectShapes(look: 'present' | 'conveyor'): Shape[] {
  const object = { id: 'one', look, tiles: [tile], open: false } as const;
  const withDecor = look === 'conveyor' ? { ...object, decor: 'presents' as const } : object;
  return standingPieces([withDecor], projection).flatMap(({ shapes }) => shapes);
}

/** The three faces of the box and everything that is drawn on them. */
const PRESENTS: [string, Shape[]][] = [
  ['the present of the Packing Room', objectShapes('present')],
  ['a present on the conveyor', objectShapes('conveyor').slice(6)],
  ...ITEM_COLORS.map((color): [string, Shape[]] => {
    const item = { look: 'present', color, hasLabel: true, at: { tile } } as const;
    const place = { tile, nth: 0, x: 0.5, height: 0, width: null };
    return [`a ${color} present on the floor`, standingItemShapes(item, place, projection)];
  }),
];

describe.each(PRESENTS)('the ribbon of %s', (_name, shapes) => {
  const box = shapes.slice(0, 3);
  const ribbon = shapes.slice(3);

  it('leaves most of the present in its own color', () => {
    expect(ribbon.length).toBeGreaterThan(0);
    expect(areaOf(ribbon)).toBeLessThan(0.45 * areaOf(box));
  });

  it('goes around it both ways, and no part of it is as wide as a board through the present', () => {
    const width = (points: readonly ScreenPoint[]): number =>
      Math.max(...points.map(({ x }) => x)) - Math.min(...points.map(({ x }) => x));
    const [left, right] = ribbon;
    const whole = width(box.flatMap(({ points }) => points));
    for (const side of [left, right]) expect(width(side?.points ?? [])).toBeLessThan(0.15 * whole);
  });
});

it('the ribbon is gold on every present of the design', () => {
  expect(PRESENT_COLORS.map(({ top }) => top)).not.toContain(RIBBON_COLORS.top);
});
