import { describe, expect, it } from 'vitest';
import { palette } from '../common/palette';
import { SLEIGH } from './endingFlight';
import { PICTURE_BOTTOM } from './endingLayout';
import { MOON, NIGHT_ROOF, skyShapes, sleighShapes } from './endingShapes';
import type { Shape } from './roomShapes';
import { HEIGHT, WIDTH } from './screen';

const pointsOf = (shapes: readonly Shape[]) => shapes.flatMap(({ points }) => points);

describe('the sleigh', () => {
  it('stays in its box and fills it', () => {
    const points = pointsOf(sleighShapes());
    const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThanOrEqual(SLEIGH.width);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(SLEIGH.height);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.9 * SLEIGH.width);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(0.9 * SLEIGH.height);
  });
});

describe('the sky and the roofs', () => {
  it('have nothing bright behind the texts', () => {
    for (const { points, fill } of skyShapes()) {
      if (fill === NIGHT_ROOF) continue;
      for (const { y } of points) expect(y).toBeLessThanOrEqual(PICTURE_BOTTOM);
    }
  });

  it('have the dark roofs behind all texts', () => {
    const whole = skyShapes().some(({ points, fill }) => {
      const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
      const isWide = Math.min(...xs) <= 0 && Math.max(...xs) >= WIDTH;
      return fill === NIGHT_ROOF && isWide && Math.min(...ys) <= PICTURE_BOTTOM && Math.max(...ys) >= HEIGHT;
    });
    expect(whole).toBe(true);
  });

  it('have the moon in its place, and no star on it or beside it', () => {
    const [moon] = skyShapes().filter(({ fill, alpha }) => fill === palette.cream.hex && alpha === undefined);
    const xs = moon?.points.map(({ x }) => x) ?? [];
    expect(Math.max(...xs)).toBeCloseTo(MOON.x + MOON.radius);
    for (const { points, alpha } of skyShapes()) {
      if (alpha === undefined) continue;
      for (const { x, y } of points) {
        expect(Math.hypot(x - MOON.x, y - MOON.y)).toBeGreaterThan(MOON.radius + 10);
      }
    }
  });

  it('are some dozens of shapes, so that they are quickly drawn, and always the same', () => {
    expect(skyShapes().length + sleighShapes().length).toBeLessThan(200);
    expect(skyShapes()).toEqual(skyShapes());
  });
});
