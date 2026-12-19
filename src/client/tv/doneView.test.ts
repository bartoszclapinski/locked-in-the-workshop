import { describe, expect, it } from 'vitest';
import type { TvPlayer, TvView } from '../../shared/game/tvView';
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

const finished = (count: number, changes: { seconds?: number; hostId?: string | null } = {}): TvView => ({
  scene: 'roomDone',
  room: { id: 'test-room', cols: 8, rows: 7, tileWidth: 96 },
  players: players(count),
  objects: [],
  title: { pl: 'Pakowalnia otwarta!', en: 'The Packing Room is open!' },
  seconds: 161,
  hostId: 'p1',
  hasNextRoom: false,
  totalSeconds: null,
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
      again: 'Jeszcze raz? Ola naciska Zagraj jeszcze raz',
      elves,
    });
    expect(doneView(finished(2), 'en')).toEqual({
      heading: 'Room complete',
      title: 'The Packing Room is open!',
      result: 'Time 02:41 · 2 elves',
      again: 'Once more? Ola presses Play again',
      elves,
    });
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
    expect(doneView(finished(2, { hostId: null }), 'pl')?.again).toBe('');
  });

  it('is not there before the end', () => {
    const { room, objects } = finished(2);
    expect(doneView({ scene: 'room', room, objects, players: players(2) }, 'pl')).toBeNull();
  });
});

describe('sameDone', () => {
  const card = doneView(finished(2), 'pl');

  it('is true for the same texts', () => {
    expect(sameDone(null, null)).toBe(true);
    expect(sameDone(card, doneView(finished(2), 'pl'))).toBe(true);
  });

  it.each([
    ['nothing', null],
    ['another host', doneView(finished(2, { hostId: 'p2' }), 'pl')],
    ['another time', doneView(finished(2, { seconds: 162 }), 'pl')],
    ['another language', doneView(finished(2), 'en')],
  ])('is false for %s', (_case, other) => {
    expect(sameDone(card, other)).toBe(false);
    expect(sameDone(other, card)).toBe(false);
  });
});
