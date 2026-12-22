import { describe, expect, it } from 'vitest';
import { ELF_IDS } from '../../shared/lobby/elves';
import { DOT_RADIUS } from './doneLayout';
import { PICTURE_BOTTOM, endingLayout } from './endingLayout';
import type { EndingView } from './endingView';
import { HEIGHT, WIDTH } from './screen';
import { strings } from './strings';

/** Every letter has 0.6 of the size of the font; at most 0.58 was measured with the real ones. */
const letters = (text: string, size: number): number => text.length * size * 0.6;

/** The longest name the server gives. */
const HOST = 'WWWWWWWWWWWW 2';

function view(language: 'pl' | 'en', count: number, changes: Partial<EndingView> = {}): EndingView {
  const t = strings[language];
  const elves = count < 5 ? t.upTo4Elves(String(count)) : t.from5Elves(String(count));
  return {
    ...{
      scene: 'ending',
      language,
      status: '',
      soundLine: '',
      heading: t.adventureComplete,
      title: 'Santa jest na nogach!',
    },
    sentences: ['a', 'b', 'c'].map((letter) => letter.repeat(60)),
    ...{ result: t.result('99:59', elves), total: t.total('100:00'), again: t.playAgain(HOST) },
    saved: '',
    elves: ELF_IDS.slice(0, count),
    ...changes,
  };
}

describe('the texts of the ending', () => {
  const cases = (['pl', 'en'] as const).flatMap((language) =>
    [2, 6].flatMap((count) => [
      { language, count, name: 'everything', changes: {} },
      { language, count, name: 'one sentence', changes: { sentences: ['Koniec'] } },
      { language, count, name: 'nobody is the host', changes: { again: '' } },
      { language, count, name: 'the only room', changes: { total: '' } },
      { language, count, name: 'a very long title', changes: { title: 'W'.repeat(38) } },
    ]),
  );

  it.each(cases)(
    'fit under the picture and can be read: $name, $count elves, $language',
    ({ language, count, changes }) => {
      const { texts, dots } = endingLayout(view(language, count, changes), letters);
      const rows = [
        ...texts.map(({ text, size, centerY }) => {
          expect(size).toBeGreaterThanOrEqual(24);
          const width = letters(text, size);
          expect(width).toBeLessThanOrEqual(1100);
          return { top: centerY - size / 2, bottom: centerY + size / 2 };
        }),
        ...dots.slice(0, 1).map(({ y }) => ({ top: y - DOT_RADIUS, bottom: y + DOT_RADIUS })),
      ].sort((a, b) => a.top - b.top);
      expect(rows[0]?.top).toBeGreaterThanOrEqual(PICTURE_BOTTOM);
      expect(rows.at(-1)?.bottom).toBeLessThanOrEqual(HEIGHT - 20);
      rows.forEach(({ bottom }, i) => expect(bottom).toBeLessThan(rows[i + 1]?.top ?? Infinity));
      expect(dots).toHaveLength(count);
      dots.forEach(({ x }, i) => {
        expect(x - DOT_RADIUS).toBeGreaterThan(0);
        expect(x + DOT_RADIUS).toBeLessThan((dots[i + 1]?.x ?? WIDTH + DOT_RADIUS) - DOT_RADIUS);
      });
    },
  );

  it('are in this order, with both times in one row', () => {
    const { texts } = endingLayout(view('pl', 4), letters);
    expect(texts.map(({ part }) => part)).toEqual([
      ...['heading', 'title', 'sentence', 'sentence', 'sentence', 'times', 'again'],
    ]);
    expect(texts[5]?.text).toBe('Czas 99:59 · 4 elfy · Razem 100:00');
    expect(texts[2]?.size).toBeGreaterThan(24);
  });

  it('have no empty row', () => {
    const { texts } = endingLayout(view('en', 2, { total: '', again: '' }), letters);
    expect(texts.map(({ part }) => part)).not.toContain('again');
    expect(texts.find(({ part }) => part === 'times')?.text).toBe('Time 99:59 · 2 elves');
  });
});
