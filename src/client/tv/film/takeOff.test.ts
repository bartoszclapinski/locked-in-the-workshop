import { describe, expect, it } from 'vitest';
import { WIDTH } from '../screen';
import { BIG_MOON } from './filmShapes';
import { TAKE_OFF_MS } from './filmTimes';
import { boxOf, type Sprite } from './sprites';
import { takeOffSprites } from './takeOff';
import { contains, middleOf } from './testBoxes';

const END = 16_000;
const MOMENTS = Array.from({ length: (END - TAKE_OFF_MS) / 20 }, (_, i) => TAKE_OFF_MS + i * 20);
const at = (ms: number, id: string): Sprite => {
  const sprite = takeOffSprites(ms).find((one) => one.id === id);
  if (sprite === undefined) throw new Error(`no ${id}`);
  return sprite;
};
const stars = (ms: number) => takeOffSprites(ms).filter(({ picture }) => picture === 'star');
const boxAt = (ms: number) => boxOf(at(ms, 'sleigh'));

describe('the sleigh in front of the moon', () => {
  it('moves at once, goes only to the right, and has left the screen at the end', () => {
    expect(boxAt(TAKE_OFF_MS + 100).x).toBeGreaterThan(boxAt(TAKE_OFF_MS).x + 3);
    MOMENTS.slice(1).forEach((ms, i) => expect(boxAt(ms).x).toBeGreaterThan(boxAt(MOMENTS[i] ?? 0).x));
    expect(boxAt(TAKE_OFF_MS).x).toBeGreaterThan(0);
    expect(boxAt(END - 1).x).toBeGreaterThan(WIDTH);
  });

  it('passes over the middle of the moon as a dark shape', () => {
    const over = MOMENTS.filter((ms) => contains(boxAt(ms), BIG_MOON));
    expect(over.length).toBeGreaterThan(10);
    for (const ms of over) expect(at(ms, 'darkSleigh').alpha).toBe(1);
    const nearest = Math.min(
      ...MOMENTS.map((ms) => {
        const { x, y } = middleOf(boxAt(ms));
        return Math.hypot(x - BIG_MOON.x, y - BIG_MOON.y);
      }),
    );
    expect(nearest).toBeLessThan(15);
  });

  it('has its colors at the start, and its dark copy is always in the same place', () => {
    expect(at(TAKE_OFF_MS, 'darkSleigh').alpha).toBe(0);
    for (const ms of MOMENTS) {
      const [sleigh, dark] = [at(ms, 'sleigh'), at(ms, 'darkSleigh')];
      expect(dark).toMatchObject({ x: sleigh.x, y: sleigh.y, scale: sleigh.scale });
    }
  });
});

describe('the stars of the trail', () => {
  it('are behind the sleigh, and at most 17 are there at once', () => {
    for (const ms of MOMENTS) {
      const seen = stars(ms).filter(({ alpha }) => alpha > 0);
      expect(seen.length).toBeLessThanOrEqual(17);
      for (const star of seen) {
        const { x, width } = boxOf(star);
        expect(x + width).toBeLessThanOrEqual(boxAt(ms).x);
      }
    }
    expect(stars(13_000).filter(({ alpha }) => alpha > 0).length).toBeGreaterThan(10);
  });

  it('get smaller and are gone after a second and a half', () => {
    // Star 0 is born at the take-off, and its place is used again a little after its end.
    const life = Array.from({ length: 151 }, (_, i) => at(TAKE_OFF_MS + i * 10, 'star0'));
    life.slice(1).forEach(({ scale }, i) => expect(scale).toBeLessThanOrEqual(life[i]?.scale ?? 0));
    expect(life[0]?.alpha).toBe(1);
    expect(life[150]?.alpha).toBe(0);
    const born = new Map<string, number>();
    const scales = new Map<string, number>();
    for (const ms of MOMENTS) {
      for (const { id, scale, alpha } of stars(ms)) {
        // A new star in the same place is big again.
        if (alpha > 0 && scale > (scales.get(id) ?? 0)) born.set(id, ms);
        scales.set(id, scale);
        if (alpha > 0) expect(ms - (born.get(id) ?? 0), `${id} at ${ms}`).toBeLessThanOrEqual(1500);
      }
    }
  });
});
