import { expect, it } from 'vitest';
import { project, type ScreenPoint } from '../../shared/iso/iso';
import { DECOR_COLORS } from './decorColors';
import { standingPieces } from './objectShapes';
import type { Shape } from './roomShapes';

const projection = { origin: { x: 640, y: 100 }, tileWidth: 52 };
const tile = { x: 5, y: 3 };
const shapes = standingPieces([{ id: 'tree', look: 'tree', tiles: [tile], open: false }], projection).flatMap(
  (piece) => piece.shapes,
);
/** Two sides of each of the three rows of branches, then the star. */
const branches = shapes.filter(({ points }) => points.length === 3);
const star = shapes.find(({ points }) => points.length === 10);

const width = (part: readonly Shape[]): number => {
  const xs = part.flatMap(({ points }) => points.map(({ x }) => x));
  return Math.max(...xs) - Math.min(...xs);
};

/** On the same side of all three edges. */
function isInside({ x, y }: ScreenPoint, { points }: Shape): boolean {
  const sides = points.map((a, i) => {
    const b = points[(i + 1) % points.length] ?? a;
    return Math.sign((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x));
  });
  return new Set(sides).size === 1;
}

it('a tree has three rows of branches, narrower towards its top', () => {
  expect(branches).toHaveLength(6);
  const [low = 0, middle = 0, high = 0] = [0, 2, 4].map((i) => width(branches.slice(i, i + 2)));
  expect(low).toBeLessThanOrEqual(projection.tileWidth);
  expect(middle).toBeLessThan(low);
  expect(high).toBeLessThan(middle);
});

it('a tree has a star at its top, over its middle', () => {
  const ys = star?.points.map(({ y }) => y) ?? [];
  const top = Math.min(...branches.flatMap(({ points }) => points.map(({ y }) => y)));
  expect(Math.min(...ys)).toBeLessThan(top);
  expect(Math.max(...ys)).toBeGreaterThan(top);
  expect(star?.points[0]?.x).toBeCloseTo(project(projection, tile.x + 0.5, tile.y + 0.5).x);
});

it('the middle of every bauble is on the branches', () => {
  const baubles = shapes.slice(-5);
  expect(baubles).toHaveLength(5);
  for (const { points, fill } of baubles) {
    expect(DECOR_COLORS).toContain(fill);
    const middle = {
      x: points.reduce((sum, { x }) => sum + x, 0) / points.length,
      y: points.reduce((sum, { y }) => sum + y, 0) / points.length,
    };
    expect(branches.some((side) => isInside(middle, side))).toBe(true);
  }
});
