import { describe, expect, it } from 'vitest';
import { FLIGHT_MS, sleighAt } from './endingFlight';
import { PICTURE_BOTTOM } from './endingLayout';
import { MOON } from './endingShapes';
import { WIDTH } from './screen';
import { SLEIGH } from './sleighShapes';

/** The status pill ends here, see `addStatusPill`. */
const STATUS_BOTTOM = 58;
const everyFrame = Array.from({ length: Math.ceil(FLIGHT_MS / 16) + 1 }, (_, i) => i * 16);

describe('the flight of the sleigh', () => {
  it('takes 8 seconds', () => {
    expect(FLIGHT_MS).toBe(8000);
  });

  it('never covers the texts, the status and the moon', () => {
    for (const ms of everyFrame) {
      const { x, y } = sleighAt(ms);
      expect(y).toBeGreaterThan(STATUS_BOTTOM);
      expect(y + SLEIGH.height).toBeLessThan(PICTURE_BOTTOM);
      expect(x + SLEIGH.width).toBeLessThan(MOON.x - MOON.radius);
    }
  });

  it('comes from the left edge and never goes back', () => {
    expect(sleighAt(0).x + SLEIGH.width).toBeLessThanOrEqual(0);
    everyFrame.slice(1).forEach((ms, i) => {
      expect(sleighAt(ms).x).toBeGreaterThanOrEqual(sleighAt(everyFrame[i] ?? 0).x);
    });
  });

  it('flies up and then a little down, slower and slower', () => {
    const heights = everyFrame.map((ms) => sleighAt(ms).y);
    const highest = heights.indexOf(Math.min(...heights));
    expect(highest).toBeGreaterThan(50);
    expect(highest).toBeLessThan(heights.length - 50);
    const way = (from: number) => sleighAt(from + 1000).x - sleighAt(from).x;
    expect(way(7000)).toBeLessThan(way(0) / 3);
  });

  it('stands still after it, whole on the screen', () => {
    const end = sleighAt(FLIGHT_MS);
    for (const ms of [FLIGHT_MS + 1, FLIGHT_MS + 16, 60_000, 1e9]) expect(sleighAt(ms)).toEqual(end);
    expect(sleighAt(FLIGHT_MS - 500)).not.toEqual(end);
    expect(end.x).toBeGreaterThan(0);
    expect(end.x + SLEIGH.width).toBeLessThan(WIDTH);
  });

  it('has not begun before its time', () => {
    expect(sleighAt(-5)).toEqual(sleighAt(0));
  });
});
