import { describe, expect, it } from 'vitest';
import { TEST_PLACE } from '../../shared/game/testTvInfo';
import type { TvPlayer, TvRoomView } from '../../shared/game/tvView';
import { ELF_IDS } from '../../shared/lobby/elves';
import { endingView, sameEnding, type EndingView } from './endingView';

type Finished = Extract<TvRoomView, { scene: 'roomDone' }>;

const NAMES = ['Ola', 'Kuba', 'Zosia', 'Staś', 'Hania', 'Tomek'];
const players = (count: number): TvPlayer[] =>
  ELF_IDS.slice(0, count).map((elf, i) => ({
    ...{ id: `p${i + 1}`, name: NAMES[i] ?? '', elf, connected: true, tile: null, looking: false },
  }));
const ending = [
  { pl: 'Sanie lecą.', en: 'The sleigh flies.' },
  { pl: 'Dobranoc!', en: 'Good night!' },
];
const finished = (changes: Partial<Finished> = {}): Finished => ({
  ...{
    scene: 'roomDone',
    room: { id: 'attic', cols: 8, rows: 7, tileWidth: 96, ...TEST_PLACE },
    players: players(2),
  },
  ...{ objects: [], plates: [], items: [], title: { pl: 'Gotowe!', en: 'Ready!' }, seconds: 320 },
  ...{ hostId: 'p1', hasNextRoom: false, totalSeconds: 2710, ending },
  ...changes,
});
const view = (changes: Partial<Finished> = {}, language: 'pl' | 'en' = 'pl'): EndingView => {
  const made = endingView(finished(changes), language, '', '');
  if (made === null) throw new Error('no ending');
  return made;
};

describe('endingView', () => {
  it('has all texts in both languages', () => {
    expect(view()).toEqual({
      ...{
        scene: 'ending',
        language: 'pl',
        status: '',
        soundLine: '',
        heading: 'Koniec przygody',
        title: 'Gotowe!',
      },
      sentences: ['Sanie lecą.', 'Dobranoc!'],
      ...{ result: 'Czas 05:20 · 2 elfy', total: 'Razem 45:10', saved: '' },
      ...{ again: 'Jeszcze raz? Ola naciska Zagraj jeszcze raz', elves: ELF_IDS.slice(0, 2) },
    });
    expect(view({}, 'en')).toEqual({
      ...{
        scene: 'ending',
        language: 'en',
        status: '',
        soundLine: '',
        heading: 'The end of the adventure',
        title: 'Ready!',
      },
      sentences: ['The sleigh flies.', 'Good night!'],
      ...{ result: 'Time 05:20 · 2 elves', total: 'In total 45:10', saved: '' },
      ...{ again: 'Once more? Ola presses Play again', elves: ELF_IDS.slice(0, 2) },
    });
  });

  it('is the end of the adventure also when this is the only room, then without a total', () => {
    expect(view({ totalSeconds: null })).toMatchObject({ heading: 'Koniec przygody', total: '' });
    expect(view({ totalSeconds: null }, 'en').heading).toBe('The end of the adventure');
  });

  it('names nobody when there is no host', () => {
    expect(view({ hostId: null }).again).toBe('');
  });

  it('counts more than an hour in minutes', () => {
    expect(view({ totalSeconds: 6000, players: players(6) })).toMatchObject({
      ...{ result: 'Czas 05:20 · 6 elfów', total: 'Razem 100:00', elves: ELF_IDS },
    });
  });

  it('keeps the status', () => {
    expect(endingView(finished(), 'pl', 'Brak', '')?.status).toBe('Brak');
  });

  it('keeps the line about the sound', () => {
    expect(endingView(finished(), 'pl', '', 'Muzyka włączona')?.soundLine).toBe('Muzyka włączona');
  });

  it('is nothing for a room without sentences', () => {
    expect(endingView(finished({ ending: null }), 'pl', '', '')).toBeNull();
  });
});

describe('sameEnding', () => {
  it('is true only for the same texts and elves', () => {
    expect(sameEnding(view(), view())).toBe(true);
    const others = [view({}, 'en'), view({ hostId: 'p2' }), view({ ending: ending.slice(1) })];
    for (const other of [...others, { ...view(), status: 'Brak' }]) {
      expect(sameEnding(view(), other)).toBe(false);
    }
  });
});
