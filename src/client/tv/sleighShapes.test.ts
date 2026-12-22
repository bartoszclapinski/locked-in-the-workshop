import { describe, expect, it } from 'vitest';
import type { Shape } from './roomShapes';
import {
  SANTA,
  SLEIGH,
  darkSleighShapes,
  emptySleighShapes,
  sackShapes,
  sittingSantaShapes,
  sleighShapes,
  standingSantaShapes,
} from './sleighShapes';

const pointsOf = (shapes: readonly Shape[]) => shapes.flatMap(({ points }) => points);

describe.each([
  { name: 'the sleigh', shapes: sleighShapes(), box: SLEIGH },
  { name: 'Santa on his feet', shapes: standingSantaShapes(), box: SANTA },
])('$name', ({ shapes, box }) => {
  it('stays in its box and fills it', () => {
    const points = pointsOf(shapes);
    const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThanOrEqual(box.width);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(box.height);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.85 * box.width);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(0.9 * box.height);
  });
});

describe('the parts of the sleigh', () => {
  it('are together the whole one: the sack, Santa, and the sleigh in front of them', () => {
    expect([...sackShapes(), ...sittingSantaShapes(), ...emptySleighShapes()]).toEqual(sleighShapes());
  });

  it('have a dark copy with the same points, in one color', () => {
    const dark = darkSleighShapes();
    expect(dark.map(({ points }) => points)).toEqual(sleighShapes().map(({ points }) => points));
    expect(new Set(dark.map(({ fill }) => fill)).size).toBe(1);
  });
});
