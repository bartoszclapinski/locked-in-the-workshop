import { describe, expect, it } from 'vitest';
import { FILM_MS } from '../../../shared/game/film';
import { filmFrame, placeAt } from './filmFrame';
import { curtainAt, shotAt } from './filmTimes';
import type { Sprite } from './sprites';

const MOMENTS = Array.from({ length: FILM_MS / 50 }, (_, i) => i * 50);
const MOST = 40;
const lookOf = ({ x, y, scale, angle, alpha }: Sprite): string => [x, y, scale, angle, alpha].join();
const idsOf = (sprites: readonly Sprite[]): string => sprites.map(({ id }) => id).join();

describe.each([2, 6])('a moment of the film with %i elves', (count) => {
  it('has at most 40 things, so also at most 40 that move', () => {
    for (const ms of MOMENTS) {
      const now = filmFrame(ms, count);
      expect(now.length).toBeLessThanOrEqual(MOST);
      const next = new Map(filmFrame(ms + 16, count).map((one) => [one.id, lookOf(one)]));
      const moving = now.filter((one) => next.has(one.id) && next.get(one.id) !== lookOf(one));
      expect(moving.length).toBeLessThanOrEqual(MOST);
    }
  });

  it('has the same things in the same order during the whole place, each once', () => {
    const seen = new Map<string, string>();
    for (const ms of MOMENTS) {
      const ids = filmFrame(ms, count).map(({ id }) => id);
      expect(new Set(ids).size).toBe(ids.length);
      const place = placeAt(ms);
      expect(ids.join()).toBe(seen.get(place) ?? ids.join());
      seen.set(place, ids.join());
    }
    expect([...seen.keys()]).toEqual(['yard', 'moon', 'roofs', 'sky']);
  });

  it('does not depend on the frames before it', () => {
    const [before, moment] = [9000, 12_000];
    const alone = filmFrame(moment, count);
    filmFrame(before, count);
    expect(filmFrame(moment, count)).toEqual(alone);
    expect(filmFrame(moment, count)).not.toEqual(filmFrame(before, count));
  });
});

describe('the frame', () => {
  it('has the dark fade in front of everything', () => {
    for (const ms of MOMENTS) {
      expect(filmFrame(ms, 4).at(-1)).toMatchObject({ picture: 'curtain', alpha: curtainAt(ms) });
    }
  });

  it('keeps the yard for the first two shots', () => {
    expect(shotAt(5990)).not.toBe(shotAt(6010));
    expect(idsOf(filmFrame(5990, 4))).toBe(idsOf(filmFrame(6010, 4)));
  });

  it('is the last picture after the end, for a timer that comes late', () => {
    expect(filmFrame(FILM_MS + 5000, 3)).toEqual(filmFrame(FILM_MS, 3));
    expect(placeAt(FILM_MS + 5000)).toBe('sky');
  });
});
