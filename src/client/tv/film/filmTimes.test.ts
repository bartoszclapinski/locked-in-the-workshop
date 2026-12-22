import { describe, expect, it } from 'vitest';
import { FILM_MS } from '../../../shared/game/film';
import { SHOTS, TAKE_OFF_MS, WISHES_MS, curtainAt, nextFilmChange, shotAt } from './filmTimes';

/** The borders of the spec, in ms. */
const SPEC = { goodbye: 0, presents: 6000, takeOff: 10_500, roofs: 16_000, christmas: 22_000 };

describe('the shots of the film', () => {
  it('come in their order, without a gap, and the results from 26 s on', () => {
    const seen = new Map<string, number>();
    let last = '';
    for (let ms = 0; ms <= 27_000; ms++) {
      const shot = shotAt(ms);
      if (shot === last) continue;
      expect(seen.has(shot), `${shot} comes twice`).toBe(false);
      seen.set(shot, ms);
      last = shot;
    }
    expect([...seen.keys()]).toEqual([...Object.keys(SPEC), 'results']);
    expect(seen.get('results')).toBe(26_000);
    for (const [shot, from] of Object.entries(SPEC)) {
      expect(Math.abs((seen.get(shot) ?? Infinity) - from), shot).toBeLessThanOrEqual(1000);
    }
  });

  it('start with the first one, also for a moment before the film', () => {
    expect(shotAt(-5)).toBe('goodbye');
    expect(shotAt(1e9)).toBe('results');
  });

  it('have the take-off and the wishes in their places', () => {
    expect(SHOTS.find(({ shot }) => shot === 'takeOff')?.from).toBe(TAKE_OFF_MS);
    expect(shotAt(WISHES_MS)).toBe('christmas');
    expect(FILM_MS - WISHES_MS).toBeGreaterThanOrEqual(3000);
  });
});

describe('the dark fade', () => {
  it('is whole only when the picture changes, and takes at most half a second', () => {
    const whole = [];
    for (let ms = 0; ms <= FILM_MS; ms++) if (curtainAt(ms) === 1) whole.push(ms);
    expect(whole).toEqual([0, 10_500, 16_000, 21_500]);
    for (const border of whole) {
      for (const side of [-250, 250]) expect(curtainAt(border + side)).toBe(0);
    }
    for (const ms of [3000, 6000, 13_000, 22_000, 26_000]) expect(curtainAt(ms)).toBe(0);
  });

  it('never flashes', () => {
    for (let ms = 0; ms <= FILM_MS; ms++) {
      expect(Math.abs(curtainAt(ms + 25) - curtainAt(ms))).toBeLessThanOrEqual(0.1 + 1e-9);
    }
  });
});

describe('the next change of the film', () => {
  const MOMENTS = [6000, 9000, 10_500, 16_000, 21_500, 22_000, 26_000];

  it('goes through all moments and ends', () => {
    const seen: number[] = [];
    for (let next = nextFilmChange(0); next !== null; next = nextFilmChange(next)) seen.push(next);
    expect(seen).toEqual(MOMENTS);
    expect(nextFilmChange(30_000)).toBeNull();
  });

  it('is the same moment again for a timer that came a little early', () => {
    for (const moment of MOMENTS) expect(nextFilmChange(moment - 0.4)).toBe(moment);
  });
});
