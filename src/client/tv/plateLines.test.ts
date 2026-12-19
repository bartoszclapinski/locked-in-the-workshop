import { describe, expect, it } from 'vitest';
import type { PlateProgress, TvPlateGroup } from '../../shared/game/plates';
import type { Language } from '../../shared/i18n/language';
import { plateLines } from './plateLines';

const held: PlateProgress = { occupied: 2, needed: 3, sameTime: false, secondsLeft: null };
const together: PlateProgress = { occupied: 1, needed: 2, sameTime: true, secondsLeft: null };
const groupWith = (progress: PlateProgress | null): TvPlateGroup => ({
  plates: [{ tile: { x: 1, y: 2 }, state: 'shining' }],
  progress,
});
const texts = (language: Language, ...all: (PlateProgress | null)[]): string[] =>
  plateLines(all.map(groupWith), language).map(({ label, value }) => `${label} ${value}`.trim());

describe('plateLines', () => {
  it('says how many plates are occupied', () => {
    expect(texts('pl', held)).toEqual(['Płyty 2 / 3']);
    expect(texts('en', held)).toEqual(['Plates 2 / 3']);
  });

  it('says how long to hold on while all are held', () => {
    const all = { ...held, occupied: 3, secondsLeft: 3 };
    expect(texts('pl', all)).toEqual(['Płyty 3 / 3', 'Trzymajcie 3 s']);
    expect(texts('en', all)).toEqual(['Plates 3 / 3', 'Hold on 3 s']);
  });

  it('says to step on together in a group of this kind', () => {
    expect(texts('pl', together)).toEqual(['Płyty 1 / 2', 'Wejdźcie razem']);
    expect(texts('en', together)).toEqual(['Plates 1 / 2', 'Step on together']);
  });

  it('has the groups in the order of the file, only those with an elf on a shining plate', () => {
    expect(texts('pl', null)).toEqual([]);
    expect(texts('pl', together, null, held)).toEqual(['Płyty 1 / 2', 'Wejdźcie razem', 'Płyty 2 / 3']);
  });

  it('marks the number, which is golden and begins the lines of a group', () => {
    const lines = plateLines([groupWith({ ...held, secondsLeft: 1 })], 'pl');
    expect(lines.map(({ isNumber }) => isNumber)).toEqual([true, false]);
  });
});
