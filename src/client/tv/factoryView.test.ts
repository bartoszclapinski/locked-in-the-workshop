import { describe, expect, it } from 'vitest';
import type { TvMapView } from '../../shared/game/tvMap';
import { factoryView, sameFactory } from './factoryView';

const map: TvMapView = {
  scene: 'map',
  floors: [
    {
      name: { pl: 'Na dole', en: 'Downstairs' },
      rooms: [
        { pl: 'Piwnica', en: 'Cellar' },
        { pl: 'Korytarz', en: 'Hall' },
      ],
    },
    { name: { pl: 'Na górze', en: 'Upstairs' }, rooms: [{ pl: 'Strych', en: 'Attic' }] },
  ],
  next: 1,
  players: [
    { elf: 'tiny', connected: true },
    { elf: 'strongman', connected: false },
  ],
};

describe('factoryView', () => {
  it('has all names, the state of every room and the sentence with the next one', () => {
    expect(factoryView(map, 'pl', '', '')).toEqual({
      ...{ scene: 'map', language: 'pl', status: '', soundLine: '', title: 'Fabryka Mikołaja', next: 1 },
      sentence: 'Następny pokój: Korytarz',
      floors: [
        {
          name: 'Na dole',
          rooms: [
            { name: 'Piwnica', state: 'finished' },
            { name: 'Korytarz', state: 'next' },
          ],
        },
        { name: 'Na górze', rooms: [{ name: 'Strych', state: 'later' }] },
      ],
      elves: map.players,
    });
  });

  it('counts the rooms through the floors, also in English', () => {
    expect(factoryView({ ...map, next: 2 }, 'en', 'Connecting…', '')).toMatchObject({
      ...{ language: 'en', status: 'Connecting…', title: "Santa's Factory", sentence: 'Next room: Attic' },
      floors: [
        {
          name: 'Downstairs',
          rooms: [
            { name: 'Cellar', state: 'finished' },
            { name: 'Hall', state: 'finished' },
          ],
        },
        { name: 'Upstairs', rooms: [{ name: 'Attic', state: 'next' }] },
      ],
    });
  });
});

describe('sameFactory', () => {
  const view = factoryView(map, 'pl', '', '');

  it('does not notice the elves', () => {
    const players = map.players.map(({ elf }) => ({ elf, connected: true }));
    expect(sameFactory(view, factoryView({ ...map, players }, 'pl', '', ''))).toBe(true);
  });

  it.each([
    ['the language', factoryView(map, 'en', '', '')],
    ['the status', factoryView(map, 'pl', 'Łączenie…', '')],
    ['the next room', factoryView({ ...map, next: 2 }, 'pl', '', '')],
    ['the line about the sound', factoryView(map, 'pl', '', 'Muzyka włączona')],
  ])('notices %s', (_case, other) => {
    expect(sameFactory(view, other)).toBe(false);
  });
});
