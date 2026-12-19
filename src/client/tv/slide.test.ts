import { describe, expect, it } from 'vitest';
import type { Tile } from '../../shared/grid/tile';
import { inDrawingOrder } from '../../shared/iso/iso';
import type { ElfId } from '../../shared/lobby/elves';
import { SLIDE_MS, positionAt, slidesAfter, type Slide, type Slides } from './slide';

const FRAME_MS = 1000 / 60;

const at = (elf: ElfId, x: number, y: number): [ElfId, Tile] => [elf, { x, y }];
const absent = (elf: ElfId): [ElfId, null] => [elf, null];

function slideOf<K>(slides: Slides<K>, key: K): Slide {
  const slide = slides.get(key);
  if (!slide) throw new Error(`no slide of ${String(key)}`);
  return slide;
}
const place = (slides: Slides<ElfId>, elf: ElfId, now: number): Tile => positionAt(slideOf(slides, elf), now);

const standing = slidesAfter<ElfId>(new Map(), [at('strongman', 4, 4), at('tiny', 5, 5)], 1000);

describe('a slide', () => {
  const walking = slidesAfter(standing, [at('strongman', 5, 4), at('tiny', 5, 5)], 2000);

  it('does not begin for an elf seen for the first time', () => {
    for (const now of [0, 1000, 1050, 5000])
      expect(place(standing, 'strongman', now)).toEqual({ x: 4, y: 4 });
  });

  it('is halfway after half of the time and exactly on the tile at the end', () => {
    expect(place(walking, 'strongman', 2000)).toEqual({ x: 4, y: 4 });
    expect(place(walking, 'strongman', 2000 + SLIDE_MS / 2)).toEqual({ x: 4.5, y: 4 });
    for (const later of [0, 1, 10_000]) {
      expect(place(walking, 'strongman', 2000 + SLIDE_MS + later)).toEqual({ x: 5, y: 4 });
    }
  });

  it('never leaves the way between the tiles', () => {
    expect(place(walking, 'strongman', 1990)).toEqual({ x: 4, y: 4 });
    for (let ms = 0; ms <= SLIDE_MS; ms++) {
      const { x, y } = place(walking, 'strongman', 2000 + ms);
      expect(x).toBeGreaterThanOrEqual(4);
      expect(x).toBeLessThanOrEqual(5);
      expect(y).toBe(4);
    }
  });

  it('ends at most 150 ms after the view, with the frame it waits for', () => {
    expect(SLIDE_MS + FRAME_MS).toBeLessThanOrEqual(150);
  });

  it('leaves the other elves alone', () => {
    expect(slideOf(walking, 'tiny')).toBe(slideOf(standing, 'tiny'));
  });

  it('keeps the walking elf behind an elf closer to the viewer', () => {
    for (let ms = 0; ms <= SLIDE_MS; ms += 5) {
      const elves = (['tiny', 'strongman'] as const).map((elf) => ({
        elf,
        tile: place(walking, elf, 2000 + ms),
      }));
      expect(inDrawingOrder(elves).map(({ elf }) => elf)).toEqual(['strongman', 'tiny']);
    }
  });
});

describe('an absent elf', () => {
  it('has no slide, and after the return stands on its tile at once', () => {
    const gone = slidesAfter(standing, [absent('strongman'), at('tiny', 5, 5)], 2000);
    expect([...gone.keys()]).toEqual(['tiny']);
    const back = slidesAfter(gone, [at('strongman', 0, 0), at('tiny', 5, 5)], 3000);
    expect(place(back, 'strongman', 3000)).toEqual({ x: 0, y: 0 });
    expect(slideOf(back, 'tiny')).toBe(slideOf(standing, 'tiny'));
  });
});

describe('a new view during a slide', () => {
  const first = slidesAfter(standing, [at('strongman', 5, 4)], 2000);

  it('goes on from the current place to the newest tile', () => {
    const middle = 2000 + SLIDE_MS / 2;
    const second = slidesAfter(first, [at('strongman', 5, 3)], middle);
    expect(place(second, 'strongman', middle)).toEqual(place(first, 'strongman', middle));
    expect(place(second, 'strongman', middle + SLIDE_MS)).toEqual({ x: 5, y: 3 });
  });

  it('after quick presses ends one slide after the last view', () => {
    let slides = standing;
    let now = 2000;
    for (const x of [3, 2, 1, 0]) slides = slidesAfter(slides, [at('strongman', x, 4)], (now += 20));
    slides = slidesAfter(slides, [at('strongman', 0, 3)], (now += 20));
    expect(place(slides, 'strongman', now)).not.toEqual({ x: 0, y: 3 });
    expect(place(slides, 'strongman', now + SLIDE_MS)).toEqual({ x: 0, y: 3 });
  });

  it('with the same tiles does not start the slide again', () => {
    const again = slidesAfter(first, [at('strongman', 5, 4)], 2000 + SLIDE_MS / 2);
    expect(slideOf(again, 'strongman')).toBe(slideOf(first, 'strongman'));
  });

  it('without an elf forgets it, and the others go on', () => {
    const both = slidesAfter(standing, [at('strongman', 5, 4), at('tiny', 5, 5)], 2000);
    const left = slidesAfter(both, [at('strongman', 5, 4)], 2050);
    expect([...left.keys()]).toEqual(['strongman']);
    expect(slideOf(left, 'strongman')).toBe(slideOf(both, 'strongman'));
  });
});

describe('a piece of furniture', () => {
  const placed = slidesAfter(new Map<string, Slide>(), [['crate', { x: 4, y: 5 }]], 1000);

  it('seen for the first time stands on its tile at once', () => {
    expect(positionAt(slideOf(placed, 'crate'), 1000)).toEqual({ x: 4, y: 5 });
  });

  it('slides like an elf', () => {
    const pushed = slidesAfter(placed, [['crate', { x: 4, y: 6 }]], 2000);
    expect(positionAt(slideOf(pushed, 'crate'), 2000 + SLIDE_MS / 2)).toEqual({ x: 4, y: 5.5 });
    expect(positionAt(slideOf(pushed, 'crate'), 2000 + SLIDE_MS)).toEqual({ x: 4, y: 6 });
  });
});
