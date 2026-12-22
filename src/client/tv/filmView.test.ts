import { describe, expect, it } from 'vitest';
import { FILM_MS } from '../../shared/game/film';
import { TEST_PLACE } from '../../shared/game/testTvInfo';
import type { TvPlayer, TvRoomView } from '../../shared/game/tvView';
import { ELF_IDS } from '../../shared/lobby/elves';
import { WISHES_MS } from './film/filmTimes';
import { WISHES_BOX } from './film/sprites';
import { WISHES_SIZE, filmView } from './filmView';
import { WIDTH } from './screen';

const players = (count: number, napping = -1): TvPlayer[] =>
  ELF_IDS.slice(0, count).map((elf, i) => ({
    ...{ id: `p${i}`, name: `N${i}`, elf, connected: i !== napping, tile: null, looking: false },
  }));
const finished = (all: TvPlayer[]): TvRoomView => ({
  ...{ scene: 'roomDone', room: { id: 'attic', cols: 8, rows: 7, tileWidth: 96, ...TEST_PLACE } },
  ...{ players: all, objects: [], plates: [], items: [], title: { pl: 'Gotowe!', en: 'Ready!' } },
  ...{ seconds: 320, hostId: 'p0', hasNextRoom: false, totalSeconds: 2710 },
  ending: [{ pl: 'Sanie lecą.', en: 'The sleigh flies.' }],
});

describe('filmView', () => {
  it('has the wishes in both languages, and nothing of the results', () => {
    const game = finished(players(2));
    expect(filmView(game, 'pl', '', '', 1234)).toEqual({
      ...{ scene: 'film', language: 'pl', status: '', soundLine: '', startedAt: 1234 },
      ...{ elves: ELF_IDS.slice(0, 2), wishes: 'Wesołych Świąt!' },
    });
    expect(filmView(game, 'en', '', '', 1234).wishes).toBe('Merry Christmas!');
  });

  it('keeps the status and the line about the sound', () => {
    expect(filmView(finished(players(2)), 'pl', 'Brak', 'Muzyka', 0)).toMatchObject({
      ...{ status: 'Brak', soundLine: 'Muzyka' },
    });
  });

  it('has the elves of all players, also of a napping one', () => {
    expect(filmView(finished(players(6, 2)), 'pl', '', '', 0).elves).toEqual(ELF_IDS);
  });
});

describe('the wishes', () => {
  it('are big, fit on the screen in both languages and can be read for at least 3 seconds', () => {
    expect(WISHES_SIZE).toBeGreaterThanOrEqual(80);
    for (const language of ['pl', 'en'] as const) {
      const { wishes } = filmView(finished(players(2)), language, '', '', 0);
      // Every letter has 0.6 of the size of the font; at most 0.58 was measured with the real ones.
      expect(wishes.length * WISHES_SIZE * 0.6).toBeLessThanOrEqual(WISHES_BOX.width);
    }
    expect(WISHES_BOX.width).toBeLessThanOrEqual(WIDTH - 2 * 72);
    expect(WISHES_SIZE).toBeLessThan(WISHES_BOX.height);
    expect(FILM_MS - WISHES_MS).toBeGreaterThanOrEqual(3000);
  });
});
