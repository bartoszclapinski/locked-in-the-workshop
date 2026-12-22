import { describe, expect, it } from 'vitest';
import adventure from '../../../content/adventure.json';
import type { TvObject, TvRoomView } from '../../shared/game/tvView';
import { timeText } from './doneView';
import { clockSeconds, hudView } from './hudView';

const ROOMS = adventure.floors.flatMap(({ rooms }) => rooms);

const safe = (open: boolean): TvObject => ({ id: 'safe', look: 'safe', tiles: [{ x: 7, y: 0 }], open });
const table: TvObject = { id: 'table', look: 'table', tiles: [{ x: 5, y: 2 }], open: false };

function view(number: number, objects: readonly TvObject[] = []): TvRoomView {
  const name = ROOMS[number - 1]?.name ?? { pl: 'Pokój', en: 'Room' };
  return {
    ...{ scene: 'room', elapsedMs: 0, mistakes: 0, players: [], objects, plates: [], items: [] },
    room: { id: 'room', cols: 8, rows: 7, tileWidth: 96, number, name },
  };
}

describe('the hud of a room', () => {
  it.each(ROOMS.map(({ name }, i) => [i + 1, name] as const))(
    'has the number %i and the name of the room in both languages',
    (number, name) => {
      expect(hudView(view(number), 'pl')).toMatchObject({ number: `Pokój ${number}`, name: name.pl });
      expect(hudView(view(number), 'en')).toMatchObject({ number: `Room ${number}`, name: name.en });
    },
  );

  it('has a locked safe, an open one, and none in a room without a safe', () => {
    expect(hudView(view(1, [table, safe(false)]), 'pl').safe).toEqual({
      text: 'Sejf zamknięty',
      open: false,
    });
    expect(hudView(view(1, [table, safe(true)]), 'pl').safe).toEqual({ text: 'Sejf otwarty', open: true });
    expect(hudView(view(1, [safe(false)]), 'en').safe).toEqual({ text: 'Safe locked', open: false });
    expect(hudView(view(1, [safe(true)]), 'en').safe).toEqual({ text: 'Safe open', open: true });
    expect(hudView(view(2, [table]), 'pl').safe).toBeNull();
  });

  it('shows the first safe when there are two', () => {
    const second = { ...safe(true), id: 'second' };
    expect(hudView(view(1, [safe(false), second]), 'pl').safe).toMatchObject({ open: false });
  });

  it('is the same after the end of the room', () => {
    const playing = view(1, [safe(true)]);
    const done: TvRoomView = {
      ...{ ...playing, elapsedMs: undefined, mistakes: undefined },
      ...{ scene: 'roomDone', title: { pl: 'Otwarte!', en: 'Open!' }, seconds: 75, hostId: null },
      ...{ hasNextRoom: true, totalSeconds: null, ending: null },
    };
    expect(hudView(done, 'pl')).toEqual(hudView(playing, 'pl'));
  });
});

describe('the clock of a room', () => {
  it.each([
    [0, 0],
    [999, 0],
    [5000, 5],
    [65_400, 65],
    [3_600_000, 3600],
    [4_503_000, 4503],
  ])('after %i ms shows %i seconds', (ms, seconds) => {
    expect(clockSeconds({ openedAt: 2000 }, 2000 + ms)).toBe(seconds);
  });

  it('is never below 0', () => {
    expect(clockSeconds({ openedAt: 2000 }, 1000)).toBe(0);
  });

  it('writes an hour and more as minutes', () => {
    expect(timeText(clockSeconds({ openedAt: 0 }, 4_503_000))).toBe('75:03');
  });

  it('stands still for a finished room, with the time of the card', () => {
    expect(clockSeconds({ seconds: 161 }, 0)).toBe(161);
    expect(clockSeconds({ seconds: 161 }, 99_000_000)).toBe(161);
  });
});
