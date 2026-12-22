import { describe, expect, it } from 'vitest';
import type { TvObject, TvRoomView, TvView } from '../../../shared/game/tvView';
import type { ObjectSign } from '../../../shared/rooms/objects';
import { initialTvModel, type TvModel } from '../tvModel';
import { soundCues } from './soundCues';
import { isTicking, musicShouldPlay, soundLine } from './soundState';

const clock = (sign?: string): TvObject => ({
  ...{ id: 'big', look: 'bigClock', tiles: [{ x: 1, y: 0 }], open: false },
  ...(sign === undefined ? {} : { sign: sign as ObjectSign }),
});
const parts = (objects: TvObject[]) => ({
  room: { id: 'tower', cols: 8, rows: 6, tileWidth: 72, number: 9, name: { pl: 'Wieża', en: 'Tower' } },
  ...{ players: [], objects, plates: [], items: [] },
});
const room = (objects: TvObject[] = []): TvRoomView => ({
  scene: 'room',
  elapsedMs: 0,
  mistakes: 0,
  ...parts(objects),
});
type Done = Extract<TvRoomView, { scene: 'roomDone' }>;
const done = (ending: Done['ending'] = null, objects: TvObject[] = []): TvRoomView => ({
  ...{ scene: 'roomDone', title: { pl: 'Brawo', en: 'Bravo' }, seconds: 1, hostId: null },
  ...{ hasNextRoom: ending === null, totalSeconds: null, ending },
  ...parts(objects),
});
const map = { scene: 'map', next: 2, floors: [], players: [] } as unknown as TvView;
const model = (more: Partial<TvModel>): TvModel => ({ ...initialTvModel, status: 'connected', ...more });

describe('isTicking', () => {
  it('ticks in a room with a big clock that shows a time', () => {
    expect(isTicking(model({ game: room([clock('sun')]) }))).toBe(true);
  });

  it.each([
    ['a clock without a time', model({ game: room([clock()]) })],
    ['the end of the room', model({ game: done(null, [clock('sun')]) })],
    ['no connection', model({ status: 'disconnected', game: room([clock('sun')]) })],
    ['a connection that is not there yet', model({ status: 'connecting', game: room([clock('sun')]) })],
    ['the lobby', model({ game: null })],
    ['the map', model({ game: map })],
    ['a room without a clock', model({ game: room() })],
  ])('does not tick with %s', (_case, state) => {
    expect(isTicking(state)).toBe(false);
  });
});

describe('musicShouldPlay', () => {
  const on = { sound: 'on', musicOn: true } as const;
  it.each([
    ['the lobby', null],
    ['a room', room()],
    ['the result with a next room', done()],
    ['the map', map],
  ])('plays in %s', (_case, game) => {
    expect(musicShouldPlay(model({ ...on, game }))).toBe(true);
  });

  it.each(['none', 'starting', 'locked'] as const)('is silent while the sound is %s', (sound) => {
    expect(musicShouldPlay(model({ ...on, sound }))).toBe(false);
  });

  it('is silent when muted by M', () => {
    expect(musicShouldPlay(model({ ...on, musicOn: false }))).toBe(false);
  });

  it('is silent after a reload into the ending, and nothing of the finale is played', () => {
    const ending = done([{ pl: 'Koniec', en: 'The end' }]);
    expect(soundCues(null, ending)).toEqual([]);
    expect(musicShouldPlay(model({ ...on, game: ending }))).toBe(false);
  });

  it('is silent in the ending, until the lobby', () => {
    expect(musicShouldPlay(model({ ...on, game: done([{ pl: 'Koniec', en: 'The end' }]) }))).toBe(false);
  });
});

describe('soundLine', () => {
  it('asks for a click while the browser does not allow sound, in both languages', () => {
    expect(soundLine(model({ sound: 'locked' }), 'pl')).toBe(
      'Kliknij albo naciśnij klawisz, żeby włączyć dźwięk.',
    );
    expect(soundLine(model({ sound: 'locked' }), 'en')).toBe('Click or press a key to turn on the sound.');
  });

  it.each(['starting', 'none', 'on'] as const)('is empty while the sound is %s', (sound) => {
    expect(soundLine(model({ sound }), 'pl')).toBe('');
  });

  it('shows the note after M, also while locked', () => {
    const off = { musicNote: { on: false, until: 3000 } };
    expect(soundLine(model({ sound: 'on', ...off }), 'pl')).toBe('Muzyka wyłączona');
    expect(soundLine(model({ sound: 'locked', ...off }), 'en')).toBe('Music off');
    expect(soundLine(model({ sound: 'on', musicNote: { on: true, until: 3000 } }), 'pl')).toBe(
      'Muzyka włączona',
    );
    expect(soundLine(model({ sound: 'on', musicNote: { on: true, until: 3000 } }), 'en')).toBe('Music on');
  });
});
