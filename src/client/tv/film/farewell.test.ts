import { describe, expect, it } from 'vitest';
import { FILM_MS } from '../../../shared/game/film';
import { ELF_IDS } from '../../../shared/lobby/elves';
import { DOT_RADIUS } from '../doneLayout';
import { PICTURE_BOTTOM, endingLayout } from '../endingLayout';
import { MOON } from '../endingShapes';
import type { EndingView } from '../endingView';
import { STATUS } from '../hudLayout';
import { HEIGHT, WIDTH } from '../screen';
import { strings } from '../strings';
import { distantSleigh, farewellSprites } from './farewell';
import { WISHES_MS } from './filmTimes';
import { boxOf } from './sprites';
import { isInside, middleOf, touches } from './testBoxes';

const START = 21_500;
const MOMENTS = Array.from({ length: (FILM_MS - START) / 20 + 1 }, (_, i) => START + i * 20);
const SCREEN = { x: 0, y: 0, width: WIDTH, height: HEIGHT };

describe('the sleigh in the distance', () => {
  it('only gets smaller, slower and slower, and flies away over the roofs', () => {
    MOMENTS.slice(1).forEach((ms, i) => {
      expect(distantSleigh(ms).scale).toBeLessThan(distantSleigh(MOMENTS[i] ?? 0).scale);
    });
    const change = (from: number) => distantSleigh(from).scale - distantSleigh(from + 500).scale;
    expect(change(25_000)).toBeLessThan(change(START) / 2);
    for (const ms of MOMENTS) {
      const box = boxOf(distantSleigh(ms));
      expect(isInside(box, SCREEN)).toBe(true);
      expect(box.y).toBeGreaterThan(STATUS.top + STATUS.height);
      expect(box.y + box.height).toBeLessThan(PICTURE_BOTTOM);
      expect(box.x + box.width).toBeLessThan(MOON.x - MOON.radius);
    }
  });

  it('stands still from the end of the film on, small and whole', () => {
    const end = distantSleigh(FILM_MS);
    for (const ms of [FILM_MS + 1, FILM_MS + 16, 60_000, 1e9]) expect(distantSleigh(ms)).toEqual(end);
    expect(distantSleigh(FILM_MS - 500)).not.toEqual(end);
    expect(end.scale).toBeLessThan(0.3);
  });

  it('covers no text of the results', () => {
    const t = strings.pl;
    const view: EndingView = {
      ...({ scene: 'ending', language: 'pl', status: '', soundLine: '', saved: '' } as const),
      ...{ heading: t.adventureComplete, title: 'M'.repeat(20), sentences: ['a', 'b', 'c'] },
      ...{ result: 'x', total: 'y', again: 'z', elves: ELF_IDS },
    };
    const { texts, dots } = endingLayout(view, (text, size) => text.length * size * 0.6);
    const sleigh = boxOf(distantSleigh(FILM_MS));
    for (const { centerY, size } of texts) {
      expect(touches(sleigh, { x: 0, y: centerY - size, width: WIDTH, height: size * 2 })).toBe(false);
    }
    for (const { y } of dots) expect(sleigh.y + sleigh.height).toBeLessThan(y - DOT_RADIUS);
  });
});

describe('the wishes', () => {
  const wishes = (ms: number) => {
    const found = farewellSprites(ms).find(({ picture }) => picture === 'wishes');
    if (found === undefined) throw new Error('no wishes');
    return found;
  };

  it('come at 22 s and stay to the end, in the middle, under the sleigh', () => {
    expect(wishes(WISHES_MS).alpha).toBe(0);
    for (const ms of MOMENTS.filter((moment) => moment >= WISHES_MS + 300)) expect(wishes(ms).alpha).toBe(1);
    const box = boxOf(wishes(FILM_MS));
    expect(isInside(box, SCREEN)).toBe(true);
    expect(middleOf(box).x).toBe(WIDTH / 2);
    expect(box.y).toBeGreaterThan(PICTURE_BOTTOM);
  });
});
