import { describe, expect, it } from 'vitest';
import { WIDTH } from '../screen';
import { HOUSES, openingOf } from './filmShapes';
import { curtainAt } from './filmTimes';
import { roofsSprites } from './roofs';
import { boxOf, type Sprite } from './sprites';
import { contains, isInside, middleOf } from './testBoxes';

const [START, END] = [16_000, 21_500];
const MOMENTS = Array.from({ length: (END - START) / 10 }, (_, i) => START + i * 10);
const at = (ms: number, id: string): Sprite => {
  const sprite = roofsSprites(ms).find((one) => one.id === id);
  if (sprite === undefined) throw new Error(`no ${id}`);
  return sprite;
};
const houses = HOUSES.map((house, i) => ({ i, house }));
/** The moments at which the present is seen falling. */
const falling = (i: number): number[] => MOMENTS.filter((ms) => at(ms, `present${i}`).alpha > 0);

describe('over the roofs', () => {
  it('the sleigh crosses the whole screen to the right', () => {
    const box = (ms: number) => boxOf(at(ms, 'sleigh'));
    MOMENTS.slice(1).forEach((ms, i) => expect(box(ms).x).toBeGreaterThan(box(MOMENTS[i] ?? 0).x));
    expect(box(START).x + box(START).width).toBeLessThanOrEqual(0);
    expect(box(END - 1).x).toBeGreaterThan(WIDTH);
  });

  it('at least 3 presents fall', () => {
    expect(roofsSprites(START).filter(({ picture }) => picture === 'present').length).toBeGreaterThanOrEqual(
      3,
    );
  });

  it.each(houses)('present $i falls from the sleigh straight into the chimney', ({ i, house }) => {
    const moments = falling(i);
    const [first, last] = [moments[0] ?? 0, moments.at(-1) ?? 0];
    expect(contains(boxOf(at(first, 'sleigh')), middleOf(boxOf(at(first, `present${i}`))))).toBe(true);
    const places = moments.map((ms) => middleOf(boxOf(at(ms, `present${i}`))));
    places.slice(1).forEach(({ x, y }, k) => {
      expect(x).toBeCloseTo(places[k]?.x ?? 0);
      expect(y).toBeGreaterThan(places[k]?.y ?? 0);
    });
    const end = boxOf(at(last + 10, `present${i}`));
    const opening = openingOf(house);
    expect(middleOf(end).x).toBeCloseTo(middleOf(opening).x);
    expect(middleOf(end).y).toBeCloseTo(middleOf(opening).y);
    expect(end.x).toBeGreaterThan(opening.x);
    expect(end.x + end.width).toBeLessThan(opening.x + opening.width);
  });

  it.each(houses)(
    'the windows of house $i are dark until its present is in, and then lit for good',
    ({ i }) => {
      const landed = (falling(i).at(-1) ?? 0) + 10;
      const light = (ms: number): number => at(ms, `lights${i}`).alpha;
      for (const ms of MOMENTS.filter((moment) => moment <= landed - 10)) expect(light(ms)).toBe(0);
      for (const ms of MOMENTS.filter((moment) => moment >= landed + 300)) expect(light(ms)).toBe(1);
      MOMENTS.slice(1).forEach((ms, k) => expect(light(ms)).toBeGreaterThanOrEqual(light(MOMENTS[k] ?? 0)));
      // Seen before the picture gets dark.
      expect(MOMENTS.some((ms) => light(ms) === 1 && curtainAt(ms) === 0)).toBe(true);
    },
  );

  it('has the lights in their places', () => {
    houses.forEach(({ i, house }) => {
      const box = boxOf(at(START, `lights${i}`));
      expect(middleOf(box).x).toBeCloseTo(house.x);
      expect(isInside(box, { x: 0, y: house.ridge, width: WIDTH, height: 720 - house.ridge })).toBe(true);
    });
  });
});
