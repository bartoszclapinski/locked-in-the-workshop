import { describe, expect, it } from 'vitest';
import { TEST_PLACE } from '../../shared/game/testTvInfo';
import type { TvPlayer, TvRoomView } from '../../shared/game/tvView';
import { ELF_IDS } from '../../shared/lobby/elves';
import { doneView, sameDone, timeText } from './doneView';

const NAMES = ['Ola', 'Kuba', 'Zuzia', 'Adam', 'Babcia', 'Dziadek'];
const players = (count: number): TvPlayer[] =>
  ELF_IDS.slice(0, count).map((elf, i) => ({
    id: `p${i + 1}`,
    name: NAMES[i] ?? '',
    elf,
    connected: true,
    tile: { x: i, y: 0 },
    looking: false,
  }));

interface Changes {
  seconds?: number;
  hostId?: string | null;
  hasNextRoom?: boolean;
  totalSeconds?: number | null;
  saved?: true;
}
const finished = (count: number, changes: Changes = {}): TvRoomView => ({
  scene: 'roomDone',
  room: { id: 'test-room', cols: 8, rows: 7, tileWidth: 96, ...TEST_PLACE },
  players: players(count),
  objects: [],
  plates: [],
  items: [],
  title: { pl: 'Pakowalnia otwarta!', en: 'The Packing Room is open!' },
  seconds: 161,
  hostId: 'p1',
  hasNextRoom: false,
  totalSeconds: null,
  ending: null,
  ...changes,
});

describe('the time', () => {
  it.each([
    [0, '00:00'],
    [9, '00:09'],
    [60, '01:00'],
    [161, '02:41'],
    [3599, '59:59'],
    [4530, '75:30'],
    [6000, '100:00'],
  ])('%i s is %s', (seconds, text) => {
    expect(timeText(seconds)).toBe(text);
  });
});

describe('the card at the end', () => {
  it('has all texts in both languages and a dot for every elf', () => {
    const elves = ELF_IDS.slice(0, 2);
    expect(doneView(finished(2), 'pl')).toEqual({
      heading: 'Pokój ukończony',
      title: 'Pakowalnia otwarta!',
      result: 'Czas 02:41 · 2 elfy',
      total: '',
      saved: '',
      again: 'Jeszcze raz? Ola naciska Zagraj jeszcze raz',
      elves,
    });
    expect(doneView(finished(2), 'en')).toEqual({
      heading: 'Room complete',
      title: 'The Packing Room is open!',
      result: 'Time 02:41 · 2 elves',
      total: '',
      saved: '',
      again: 'Once more? Ola presses Play again',
      elves,
    });
  });

  it('between rooms names the button that opens the next one, and has a total from the second room on', () => {
    const first = finished(2, { hasNextRoom: true });
    expect(doneView(first, 'pl')).toMatchObject({
      ...{ heading: 'Pokój ukończony', total: '' },
      again: 'Idziemy dalej? Ola naciska Następny pokój',
    });
    const second = finished(2, { hasNextRoom: true, seconds: 200, totalSeconds: 361 });
    expect(doneView(second, 'pl')).toMatchObject({
      ...{ heading: 'Pokój ukończony', result: 'Czas 03:20 · 2 elfy', total: 'Razem 06:01' },
      again: 'Idziemy dalej? Ola naciska Następny pokój',
    });
    expect(doneView(second, 'en')).toMatchObject({
      ...{ heading: 'Room complete', result: 'Time 03:20 · 2 elves', total: 'In total 06:01' },
      again: 'Shall we go on? Ola presses Next room',
    });
  });

  it('says that the game is saved only when it is', () => {
    const between = { hasNextRoom: true, totalSeconds: 361 };
    const card = (language: 'pl' | 'en') => doneView(finished(2, { ...between, saved: true }), language);
    expect(card('pl')?.saved).toBe('Zapisano. To dobry moment na przerwę.');
    expect(card('en')?.saved).toBe('Saved. A good moment for a break.');
    expect(doneView(finished(2, between), 'pl')?.saved).toBe('');
  });

  it('is the end of the adventure after the last of many rooms', () => {
    const last = finished(2, { totalSeconds: 4530 });
    expect(doneView(last, 'pl')).toMatchObject({
      ...{ heading: 'Koniec przygody', title: 'Pakowalnia otwarta!', total: 'Razem 75:30' },
      again: 'Jeszcze raz? Ola naciska Zagraj jeszcze raz',
    });
    expect(doneView(last, 'en')).toMatchObject({
      ...{ heading: 'The end of the adventure', total: 'In total 75:30' },
      again: 'Once more? Ola presses Play again',
    });
  });

  it('has a total also after rooms of 0 seconds', () => {
    expect(doneView(finished(2, { seconds: 0, totalSeconds: 0 }), 'pl')?.total).toBe('Razem 00:00');
  });

  it.each([
    [2, '2 elfy', '2 elves'],
    [3, '3 elfy', '3 elves'],
    [4, '4 elfy', '4 elves'],
    [5, '5 elfów', '5 elves'],
    [6, '6 elfów', '6 elves'],
  ])('counts %i elves', (count, pl, en) => {
    expect(doneView(finished(count), 'pl')?.result).toBe(`Czas 02:41 · ${pl}`);
    expect(doneView(finished(count), 'en')?.result).toBe(`Time 02:41 · ${en}`);
    expect(doneView(finished(count), 'en')?.elves).toHaveLength(count);
  });

  it('names the host, and nobody when there is none', () => {
    expect(doneView(finished(2, { hostId: 'p2' }), 'pl')?.again).toContain('Kuba');
    for (const hasNextRoom of [true, false]) {
      expect(doneView(finished(2, { hostId: null, hasNextRoom }), 'pl')?.again).toBe('');
    }
  });

  it('is not there before the end', () => {
    const { room, objects, plates, items } = finished(2);
    expect(
      doneView(
        { scene: 'room', elapsedMs: 0, mistakes: 0, room, objects, plates, items, players: players(2) },
        'pl',
      ),
    ).toBeNull();
  });
});

describe('sameDone', () => {
  const card = doneView(finished(2), 'pl');

  it('notices only another total', () => {
    const withTotal = (totalSeconds: number) => doneView(finished(2, { totalSeconds }), 'pl');
    expect(sameDone(withTotal(361), withTotal(361))).toBe(true);
    expect(sameDone(withTotal(361), withTotal(362))).toBe(false);
  });

  it('is true for the same texts', () => {
    expect(sameDone(null, null)).toBe(true);
    expect(sameDone(card, doneView(finished(2), 'pl'))).toBe(true);
  });

  it.each([
    ['nothing', null],
    ['another host', doneView(finished(2, { hostId: 'p2' }), 'pl')],
    ['another total', doneView(finished(2, { hasNextRoom: true, totalSeconds: 361 }), 'pl')],
    ['the saved game', doneView(finished(2, { saved: true }), 'pl')],
    ['another time', doneView(finished(2, { seconds: 162 }), 'pl')],
    ['another language', doneView(finished(2), 'en')],
  ])('is false for %s', (_case, other) => {
    expect(sameDone(card, other)).toBe(false);
    expect(sameDone(other, card)).toBe(false);
  });
});
