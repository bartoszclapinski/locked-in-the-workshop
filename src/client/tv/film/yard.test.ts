import { describe, expect, it } from 'vitest';
import { HEIGHT, WIDTH } from '../screen';
import { DOOR } from './filmShapes';
import { TAKE_OFF_MS } from './filmTimes';
import { boxOf, type Sprite } from './sprites';
import { yardSprites } from './yard';
import { isInside, middleOf, touches } from './testBoxes';

const MOMENTS = Array.from({ length: TAKE_OFF_MS / 50 + 1 }, (_, i) => i * 50);
/** Where the line about the sound begins. */
const SOUND_LINE = 696;

const at = (ms: number, id: string, count = 6): Sprite => {
  const sprite = yardSprites(ms, count).find((one) => one.id === id);
  if (sprite === undefined) throw new Error(`no ${id}`);
  return sprite;
};
const boxAt = (ms: number, id: string) => boxOf(at(ms, id));

describe.each([2, 3, 4, 5, 6])('%i elves at the factory', (count) => {
  it('are there from the start to the take-off, each once and each with an arm', () => {
    for (const ms of MOMENTS) {
      const sprites = yardSprites(ms, count);
      for (const picture of ['elf', 'arm'] as const) {
        const all = sprites.filter((sprite) => sprite.picture === picture);
        expect(all.map(({ nth }) => nth)).toEqual(Array.from({ length: count }, (_, i) => i));
        for (const { alpha } of all) expect(alpha).toBe(1);
      }
    }
  });

  it('cover nobody: not another elf, not Santa and not the sleigh', () => {
    for (const ms of MOMENTS) {
      const sprites = yardSprites(ms, count).filter(({ alpha }) => alpha > 0);
      const isOfElf = ({ picture }: Sprite): boolean => picture === 'elf' || picture === 'arm';
      for (const one of sprites.filter(isOfElf)) {
        const box = boxOf(one);
        expect(box.x).toBeGreaterThan(0);
        expect(box.x + box.width).toBeLessThan(WIDTH);
        expect(box.y).toBeGreaterThan(0);
        expect(box.y + box.height).toBeLessThan(SOUND_LINE);
        for (const other of sprites) {
          if (isOfElf(other) && other.nth === one.nth) continue;
          expect(touches(box, boxOf(other)), `${one.id} and ${other.id} at ${ms}`).toBe(false);
        }
      }
    }
  });

  it('stand together in the middle', () => {
    const middles = yardSprites(0, count)
      .filter(({ picture }) => picture === 'elf')
      .map((elf) => middleOf(boxOf(elf)).x);
    expect(((middles[0] ?? 0) + (middles.at(-1) ?? 0)) / 2).toBeCloseTo(WIDTH / 2);
  });
});

describe('the arms', () => {
  it('wave without a stop, not all together', () => {
    const angles = (id: string) => MOMENTS.map((ms) => at(ms, id).angle);
    const first = angles('arm0');
    expect(Math.max(...first) - Math.min(...first)).toBeGreaterThan(40);
    first.slice(1).forEach((angle, i) => expect(angle).not.toBe(first[i]));
    expect(angles('arm1')).not.toEqual(first);
  });
});

describe('Santa', () => {
  const isThere = (ms: number, id: string): boolean => at(ms, id).alpha > 0;

  it('comes out of the door with the sack and walks only to the right', () => {
    const start = boxAt(900, 'santaWalking');
    expect(isInside(start, { ...DOOR, height: DOOR.height + 12 })).toBe(true);
    expect(isThere(400, 'santaWalking')).toBe(false);
    let x = -Infinity;
    for (const ms of MOMENTS.filter((moment) => moment >= 900 && moment <= 6000)) {
      expect(isThere(ms, 'santaWalking') && isThere(ms, 'sack')).toBe(true);
      expect(touches(boxAt(ms, 'santaWalking'), boxAt(ms, 'sack'))).toBe(true);
      expect(boxAt(ms, 'santaWalking').x).toBeGreaterThanOrEqual(x);
      x = boxAt(ms, 'santaWalking').x;
    }
    expect(x).toBeGreaterThan(600);
    expect(touches(boxAt(6000, 'santaWalking'), boxAt(6000, 'emptySleigh'))).toBe(false);
  });

  it('sits in the sleigh from 10 s on, before the take-off, and is never there twice', () => {
    for (const ms of MOMENTS.filter((moment) => moment >= 900)) {
      expect(isThere(ms, 'santaWalking'), `at ${ms}`).toBe(!isThere(ms, 'santaSitting'));
    }
    for (const ms of [10_000, TAKE_OFF_MS]) {
      expect(isThere(ms, 'santaSitting')).toBe(true);
      expect(isInside(boxAt(ms, 'santaSitting'), boxAt(ms, 'emptySleigh'))).toBe(true);
    }
  });
});

describe('the presents and the sack', () => {
  const way = (id: string, from: number, to: number) =>
    MOMENTS.filter((ms) => ms >= from && ms <= to).map((ms) => middleOf(boxAt(ms, id)));

  it.each([0, 1, 2, 3, 4, 5, 6, 7])('present %i flies in an arc from the sack onto the sleigh', (i) => {
    const id = `present${i}`;
    const start = 6200 + 330 * i;
    expect(at(start - 1, id).alpha).toBe(0);
    expect(touches(boxAt(start, id), boxAt(start, 'sack'))).toBe(true);
    const path = way(id, start, 9300);
    const heights = path.map(({ y }) => y);
    expect(Math.min(...heights)).toBeLessThan(Math.min(heights[0] ?? 0, heights.at(-1) ?? 0) - 30);
    expect(isInside(boxAt(9300, id), boxAt(9300, 'emptySleigh'))).toBe(true);
    expect(at(TAKE_OFF_MS, id)).toMatchObject({ x: at(9300, id).x, y: at(9300, id).y });
  });

  it('are followed by the sack, which ends in its place on the sleigh', () => {
    const heights = way('sack', 9000, 9600).map(({ y }) => y);
    expect(Math.min(...heights)).toBeLessThan(Math.min(heights[0] ?? 0, heights.at(-1) ?? 0) - 30);
    const [sack, sleigh] = [at(9600, 'sack'), at(9600, 'emptySleigh')];
    expect(sack).toMatchObject({ x: sleigh.x, y: sleigh.y, scale: sleigh.scale });
    expect(isInside(boxOf(sack), boxOf(sleigh))).toBe(true);
  });
});

describe('the whole yard', () => {
  it('is on the screen', () => {
    for (const ms of MOMENTS) {
      for (const sprite of yardSprites(ms, 6)) {
        expect(isInside(boxOf(sprite), { x: 0, y: 0, width: WIDTH, height: HEIGHT }), sprite.id).toBe(true);
      }
    }
  });
});
