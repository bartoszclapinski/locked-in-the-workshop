import { describe, expect, it } from 'vitest';
import { palette } from '../../common/palette';
import { skyShapes } from '../endingShapes';
import type { Shape } from '../roomShapes';
import { HEIGHT, WIDTH } from '../screen';
import {
  ARM,
  HOUSES,
  PRESENT,
  STAR,
  armShapes,
  bigMoonShapes,
  lightShapes,
  lightsBox,
  presentShapes,
  roofsShapes,
  starShape,
  yardShapes,
} from './filmShapes';
import { contains } from './testBoxes';

const STILL = [
  { name: 'the yard', draw: yardShapes },
  { name: 'the big moon', draw: bigMoonShapes },
  { name: 'the roofs', draw: roofsShapes },
  { name: 'the sky of the results', draw: skyShapes },
];
const pointsOf = (shapes: readonly Shape[]) => shapes.flatMap(({ points }) => points);
const key = ({ points }: Shape): string => JSON.stringify(points);

describe.each(STILL)('$name', ({ draw }) => {
  it('is at most 150 shapes, always the same', () => {
    expect(draw().length).toBeLessThanOrEqual(150);
    expect(draw()).toEqual(draw());
  });

  it('is dark behind the line about the sound', () => {
    const under = draw().findLast(({ points }) => {
      const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
      return Math.min(...xs) <= 0 && Math.max(...xs) >= WIDTH && Math.max(...ys) >= HEIGHT;
    });
    const channels = [16, 8, 0].map((shift) => ((under?.fill ?? 0xffffff) >> shift) & 0xff);
    expect(Math.max(...channels)).toBeLessThan(0x50);
  });
});

describe('the windows of the houses', () => {
  it('are dark in the still picture, and the lights lie exactly on them', () => {
    const still = new Map(roofsShapes().map((shape) => [key(shape), shape.fill]));
    expect(HOUSES.length).toBeGreaterThanOrEqual(3);
    for (const house of HOUSES) {
      const lights = lightShapes(house);
      expect(lights.length).toBeGreaterThan(0);
      for (const point of pointsOf(lights)) expect(contains(lightsBox(house), point)).toBe(true);
      for (const light of lights) {
        expect(light.fill).toBe(palette.gold.hex);
        expect(still.has(key(light))).toBe(true);
        expect(still.get(key(light))).toBeLessThan(0x202020);
      }
    }
  });
});

describe('the small things', () => {
  it.each([
    { name: 'an arm', shapes: armShapes(0xff0000), box: ARM },
    ...[0, 1, 2, 3].map((nth) => ({ name: `present ${nth}`, shapes: presentShapes(nth), box: PRESENT })),
    { name: 'a star', shapes: starShape(), box: STAR },
  ])('$name stays in its box', ({ shapes, box }) => {
    for (const { x, y } of pointsOf(shapes)) {
      expect(x).toBeGreaterThanOrEqual(box.x);
      expect(x).toBeLessThanOrEqual(box.x + box.width);
      expect(y).toBeGreaterThanOrEqual(box.y);
      expect(y).toBeLessThanOrEqual(box.y + box.height);
    }
  });
});
