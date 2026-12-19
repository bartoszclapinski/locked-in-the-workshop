import { describe, expect, it } from 'vitest';
import { MAX_SEED, drawCodes, type DrawnCode } from './drawnCodes';

const SEEDS = Array.from({ length: 10_000 }, (_, seed) => seed);
const code = (length: number, without: number[] = [], name = 'safe'): DrawnCode => ({
  name,
  length,
  without,
});
const draw = (drawn: DrawnCode, seed: number, roomId = 'packing-room-v1'): string =>
  drawCodes(roomId, [drawn], seed).get(drawn.name) ?? '';

describe('drawCodes', () => {
  it('always gives the same code for the same seed, room and name', () => {
    for (const seed of SEEDS.slice(0, 100)) expect(draw(code(4), seed)).toBe(draw(code(4), seed));
  });

  // A change here would change the codes of the games that are already saved.
  it.each([
    [2026, code(3), '189'],
    [2026, code(4), '1896'],
    [2026, code(5, [2, 8]), '19754'],
    [MAX_SEED, code(4), '7548'],
  ])('gives a known code: seed %i, %o', (seed, drawn, expected) => {
    expect(draw(drawn, seed)).toBe(expected);
  });

  // Nothing is random here: the seeds are always the same.
  describe.each([
    ['3 of 10 digits', code(3)],
    ['4 of 10 digits', code(4)],
    ['5 of 8 digits', code(5, [2, 8])],
  ])('%s', (_, drawn) => {
    const codes = SEEDS.map((seed) => draw(drawn, seed));

    it('has the right length and only different, allowed digits', () => {
      const forbidden = new RegExp(`[^${allowed(drawn).join('')}]`);
      const wrong = codes.filter(
        (digits) =>
          digits.length !== drawn.length || new Set(digits).size !== drawn.length || forbidden.test(digits),
      );
      expect(wrong).toEqual([]);
    });

    it('has every allowed digit about equally often at every place', () => {
      const expected = SEEDS.length / allowed(drawn).length;
      for (let place = 0; place < drawn.length; place++) {
        for (const digit of allowed(drawn)) {
          const count = codes.filter((digits) => digits[place] === String(digit)).length;
          const where = `${digit} at place ${place + 1}`;
          expect(count, where).toBeGreaterThan(expected * 0.85);
          expect(count, where).toBeLessThan(expected * 1.15);
        }
      }
    });
  });

  it('draws another code in another room', () => {
    const same = SEEDS.filter((seed) => draw(code(4), seed, 'cellar') === draw(code(4), seed, 'attic'));
    expect(same.length).toBeLessThan(SEEDS.length / 100);
  });

  it('draws every code of a room on its own', () => {
    const same = SEEDS.filter((seed) => {
      const codes = drawCodes('cellar', [code(4, [], 'safe'), code(4, [], 'gate')], seed);
      return codes.get('safe') === codes.get('gate');
    });
    expect(same.length).toBeLessThan(SEEDS.length / 100);
  });

  it.each([0, MAX_SEED])('works with the seed %i', (seed) => {
    expect(draw(code(6), seed)).toMatch(/^\d{6}$/);
  });

  it('has no codes for a room without them', () => {
    expect(drawCodes('cellar', [], 1).size).toBe(0);
  });
});

function allowed({ without }: DrawnCode): number[] {
  return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((digit) => !without.includes(digit));
}
