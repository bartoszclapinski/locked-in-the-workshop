import { describe, expect, it } from 'vitest';
import { TEST_PLACE } from '../../shared/game/testTvInfo';
import type { TvItem } from '../../shared/game/tvView';
import type { TvLobbyPlayer } from '../../shared/lobby/views';
import type { ServerMessage } from '../../shared/protocol';
import {
  applyMessage,
  applyStatus,
  initialTvModel,
  withoutOldFeedings,
  type LobbyInfo,
  withMusic,
  withSound,
  withoutOldFilm,
  withoutOldMusicNote,
} from './tvModel';

const NOW = 1000;

const lobby = (players: TvLobbyPlayer[]): LobbyInfo => ({
  v: 0,
  t: 'lobbyInfo',
  room: 'MRÓZ',
  joinUrl: null,
  players,
  hostId: players[0]?.id ?? null,
  canStart: false,
  level: 'normal',
});

const ola: TvLobbyPlayer = { id: 'p1', name: 'Ola', elf: null, ready: false, connected: true };

describe('tv model', () => {
  it('starts connecting without a lobby', () => {
    expect(initialTvModel).toEqual({
      status: 'connecting',
      lobby: null,
      game: null,
      feedings: [],
      openedAt: null,
      filmStartedAt: null,
      remindsOfFullScreen: false,
      sound: 'starting',
      musicOn: true,
      musicNote: null,
    });
  });

  it('replaces the lobby with the latest one', () => {
    const first = applyMessage(initialTvModel, lobby([ola]), NOW);
    expect(first.lobby?.players).toHaveLength(1);
    expect(applyMessage(first, lobby([]), NOW).lobby?.players).toEqual([]);
  });

  it('keeps the last lobby while disconnected', () => {
    const model = applyMessage(applyStatus(initialTvModel, 'connected'), lobby([ola]), NOW);
    expect(applyStatus(model, 'disconnected')).toEqual({ ...model, status: 'disconnected' });
  });

  it('shows the game after start until the next lobby', () => {
    const tvView = {
      v: 0,
      t: 'tvView',
      scene: 'room',
      elapsedMs: 0,
      mistakes: 0,
      room: { id: 'test-room', cols: 8, rows: 7, tileWidth: 96, ...TEST_PLACE },
      players: [
        { id: 'p1', name: 'Ola', elf: 'tiny', connected: true, tile: { x: 5, y: 5 }, looking: false },
      ],
      objects: [],
      plates: [],
      items: [],
    } as const;
    const playing = applyMessage(applyMessage(initialTvModel, lobby([ola]), NOW), tvView, NOW);
    expect(playing.game?.players).toEqual(tvView.players);
    expect(applyStatus(playing, 'disconnected').game).toBe(playing.game);
    expect(applyMessage(playing, lobby([]), NOW)).toMatchObject({ game: null, lobby: { players: [] } });
  });

  it('shows the map instead of the room, also while disconnected, until the next room', () => {
    const name = { pl: 'Nazwa', en: 'Name' };
    const map = {
      v: 0,
      t: 'tvView',
      scene: 'map',
      next: 1,
      floors: [{ name, rooms: [name, name] }],
      players: [{ elf: 'tiny', connected: true }],
    } as const;
    const room = {
      v: 0,
      t: 'tvView',
      scene: 'room',
      elapsedMs: 0,
      mistakes: 0,
      players: [],
      objects: [],
      plates: [],
      items: [],
      room: { id: 'test-room', cols: 8, rows: 7, tileWidth: 96, ...TEST_PLACE },
    } as const;
    const walking = applyMessage(applyMessage(initialTvModel, room, NOW), map, NOW);
    expect(walking.game).toEqual(map);
    expect(applyStatus(walking, 'disconnected').game).toBe(walking.game);
    expect(applyMessage(walking, room, NOW).game).toEqual(room);
  });

  it('keeps the reminder of full screen through messages and a lost connection', () => {
    const reminding = { ...initialTvModel, remindsOfFullScreen: true };
    const lost = applyStatus(applyMessage(reminding, lobby([ola]), NOW), 'disconnected');
    expect(lost.remindsOfFullScreen).toBe(true);
    expect(applyMessage(initialTvModel, lobby([ola]), NOW).remindsOfFullScreen).toBe(false);
  });

  it('ignores other messages', () => {
    const error = { v: 0, t: 'error', code: 'badMessage', message: 'x' } as const;
    expect(applyMessage(initialTvModel, error, NOW)).toBe(initialTvModel);
  });
});

describe('the feedings of the tv model', () => {
  const bucket = (look: 'hayBucket' | 'appleBucket', nth: number): TvItem => ({
    ...{ look, color: null, hasLabel: false, at: { object: 'bell', nth } },
  });
  const stable = (...items: TvItem[]): ServerMessage => ({
    ...{ v: 0, t: 'tvView', scene: 'room', elapsedMs: 0, mistakes: 0, players: [], plates: [], items },
    room: { id: 'stable', cols: 14, rows: 10, tileWidth: 72, ...TEST_PLACE },
    objects: [{ id: 'bell', look: 'reindeer', sign: 'bell', tiles: [{ x: 4, y: 0 }], open: false }],
  });
  const [hay, apples] = [bucket('hayBucket', 0), bucket('appleBucket', 1)];
  const hungry = applyMessage(applyStatus(initialTvModel, 'connected'), stable(), NOW);
  const fed = applyMessage(hungry, stable(hay), NOW);
  const ate = { sign: 'bell', look: 'hayBucket', until: NOW + 8000 };

  it('come with a message, but not with the first one', () => {
    expect(hungry.feedings).toEqual([]);
    expect(fed.feedings).toEqual([ate]);
    expect(applyMessage(initialTvModel, stable(hay), NOW).feedings).toEqual([]);
  });

  it('also come for what was eaten while the TV was disconnected', () => {
    const lost = applyStatus(fed, 'disconnected');
    expect(lost.feedings).toEqual([ate]);
    const back = applyMessage(applyStatus(lost, 'connected'), stable(hay, apples), NOW + 20_000);
    expect(back.feedings).toEqual([{ sign: 'bell', look: 'appleBucket', until: NOW + 28_000 }]);
  });

  it('end with the lobby, the map and another room', () => {
    const map: ServerMessage = { v: 0, t: 'tvView', scene: 'map', next: 1, floors: [], players: [] };
    const other = {
      ...stable(hay),
      room: { id: 'depot', cols: 8, rows: 7, tileWidth: 96, ...TEST_PLACE },
    } as ServerMessage;
    for (const msg of [lobby([ola]), map, other]) expect(applyMessage(fed, msg, NOW).feedings).toEqual([]);
  });

  it('are left out when their time has passed, and nothing else changes', () => {
    expect(withoutOldFeedings(fed, NOW + 7999)).toBe(fed);
    expect(withoutOldFeedings(fed, NOW + 8000)).toEqual({ ...fed, feedings: [] });
    expect(withoutOldFeedings(hungry, NOW)).toBe(hungry);
  });
});

describe('the moment at which the room opened', () => {
  const parts = (id: string) =>
    ({
      v: 0,
      t: 'tvView',
      ...{ players: [], objects: [], plates: [], items: [] },
      room: { id, cols: 8, rows: 7, tileWidth: 96, ...TEST_PLACE },
    }) as const;
  const view = (id: string, elapsedMs: number): ServerMessage => ({
    ...parts(id),
    scene: 'room',
    elapsedMs,
    mistakes: 0,
  });
  const done = (id: string): ServerMessage => ({
    ...parts(id),
    ...{ scene: 'roomDone', title: TEST_PLACE.name, seconds: 70, hostId: null },
    ...{ hasNextRoom: true, totalSeconds: null, ending: null },
  });
  const map: ServerMessage = { v: 0, t: 'tvView', scene: 'map', next: 1, floors: [], players: [] };
  const cellar = applyMessage(initialTvModel, view('cellar', 2000), 10_000);

  it('is the time of the message less the time of the view', () => {
    expect(cellar.openedAt).toBe(8000);
  });

  it('keeps the earliest one in the same room, so a late view never makes the time go back', () => {
    expect(applyMessage(cellar, view('cellar', 2500), 11_000).openedAt).toBe(8000);
    expect(applyMessage(cellar, view('cellar', 3500), 11_000).openedAt).toBe(7500);
  });

  it.each([
    ['another room', applyMessage(cellar, view('hall', 300), 20_000), 19_700],
    [
      'the same room after the map',
      applyMessage(applyMessage(cellar, map, 15_000), view('cellar', 0), 20_000),
      20_000,
    ],
    [
      'the same room after the lobby',
      applyMessage(applyMessage(cellar, lobby([ola]), 15_000), view('cellar', 100), 20_000),
      19_900,
    ],
    [
      'a fresh page that comes after 65 seconds',
      applyMessage(initialTvModel, view('cellar', 65_000), 70_000),
      5000,
    ],
  ])('begins again in %s', (_case, model, openedAt) => {
    expect(model.openedAt).toBe(openedAt);
  });

  it('is forgotten at the end of the room, on the map and in the lobby', () => {
    for (const msg of [done('cellar'), map, lobby([ola])]) {
      expect(applyMessage(cellar, msg, 20_000).openedAt).toBeNull();
    }
  });

  it('stays while the connection is lost', () => {
    const lost = applyStatus(cellar, 'disconnected');
    expect(lost.openedAt).toBe(8000);
    expect(applyMessage(applyStatus(lost, 'connected'), view('cellar', 40_000), 49_000).openedAt).toBe(8000);
  });

  it.each([[[0, 300, 2000]], [[2000, 300, 0]], [[300, 0, 2000]], [[2000, 0, 300]]])(
    'never lowers the seconds for views that are %j ms late',
    (delays) => {
      let model = applyMessage(initialTvModel, view('cellar', 0), 0);
      let [seconds, now] = [0, 0];
      for (const [i, delay] of delays.entries()) {
        const sent = (i + 1) * 1000;
        // Messages come in the order they were sent, and the clock of the TV never goes back.
        now = Math.max(now, sent + delay);
        model = applyMessage(model, view('cellar', sent), now);
        const shown = Math.floor((now - (model.openedAt ?? Infinity)) / 1000);
        expect(shown).toBeGreaterThanOrEqual(seconds);
        seconds = shown;
      }
    },
  );
});

describe('the film of the tv model', () => {
  const END = 50_000;
  const parts = (id: string) =>
    ({
      ...({ v: 0, t: 'tvView' } as const),
      ...{ players: [], objects: [], plates: [], items: [] },
      room: { id, cols: 8, rows: 7, tileWidth: 96, ...TEST_PLACE },
    }) as const;
  const room = (id = 'attic'): ServerMessage => ({
    ...parts(id),
    ...{ scene: 'room', elapsedMs: 0, mistakes: 0 },
  });
  const done = (hasEnding = true, hostId: string | null = 'p1'): ServerMessage => ({
    ...parts('attic'),
    ...{ scene: 'roomDone', title: TEST_PLACE.name, seconds: 70, hostId },
    ...{ hasNextRoom: false, totalSeconds: null, ending: hasEnding ? [TEST_PLACE.name] : null },
  });
  const map: ServerMessage = { v: 0, t: 'tvView', scene: 'map', next: 1, floors: [], players: [] };
  const playing = applyMessage(applyStatus(initialTvModel, 'connected'), room(), NOW);
  const film = applyMessage(playing, done(), END);

  it('starts when the last room ends', () => {
    expect(playing.filmStartedAt).toBeNull();
    expect(film.filmStartedAt).toBe(END);
  });

  it('does not start after a room without an ending', () => {
    expect(applyMessage(playing, done(false), END).filmStartedAt).toBeNull();
  });

  it('does not start on a page opened or reloaded in the ending, also not with its next view', () => {
    const opened = applyMessage(initialTvModel, done(), END);
    expect(opened.filmStartedAt).toBeNull();
    expect(applyMessage(opened, done(true, 'p2'), END + 1000).filmStartedAt).toBeNull();
  });

  it('goes on when the connection is lost and comes back', () => {
    const lost = applyStatus(film, 'disconnected');
    expect(lost.filmStartedAt).toBe(END);
    expect(applyMessage(applyStatus(lost, 'connected'), done(), END + 7000).filmStartedAt).toBe(END);
  });

  it('starts with the reconnect when the connection was lost before the end', () => {
    const back = applyStatus(applyStatus(playing, 'disconnected'), 'connected');
    expect(applyMessage(back, done(), END + 9000).filmStartedAt).toBe(END + 9000);
  });

  it('goes on when only the host changes', () => {
    expect(applyMessage(film, done(true, 'p2'), END + 3000).filmStartedAt).toBe(END);
  });

  it('is over after 26 seconds and does not come again with another view', () => {
    expect(withoutOldFilm(film, END + 25_999)).toBe(film);
    const over = withoutOldFilm(film, END + 26_000);
    expect(over).toEqual({ ...film, filmStartedAt: null });
    expect(withoutOldFilm(over, END + 60_000)).toBe(over);
    expect(applyMessage(over, done(true, 'p2'), END + 30_000).filmStartedAt).toBeNull();
  });

  it('keeps its start when the music or the sound changes', () => {
    expect(withMusic(withSound(film, 'on'), false, END + 2000).filmStartedAt).toBe(END);
  });

  it('ends with the lobby, and the next ending starts a new one', () => {
    const inLobby = applyMessage(film, lobby([ola]), END + 4000);
    expect(inLobby.filmStartedAt).toBeNull();
    const again = applyMessage(applyMessage(inLobby, room(), END + 5000), done(), END + 90_000);
    expect(again.filmStartedAt).toBe(END + 90_000);
  });

  it('does not start when the TV has not shown the last room', () => {
    for (const before of [map, room('cellar')]) {
      const model = applyMessage(initialTvModel, before, NOW);
      expect(applyMessage(model, done(), END).filmStartedAt).toBeNull();
    }
  });
});

describe('the sound of the tv model', () => {
  it('starts while the browser has not said whether it allows sound', () => {
    expect(initialTvModel.sound).toBe('starting');
  });

  it('changes only the sound', () => {
    const before = { ...initialTvModel, status: 'connected' as const };
    expect(withSound(before, 'locked')).toEqual({ ...before, sound: 'locked' });
    expect(withSound(withSound(before, 'locked'), 'on').sound).toBe('on');
  });

  it('gives back the same model when the sound does not change', () => {
    expect(withSound(initialTvModel, 'starting')).toBe(initialTvModel);
  });
});

describe('the music of the tv model', () => {
  it('turns the music off with a note for 2 seconds', () => {
    expect(withMusic(initialTvModel, false, 1000)).toEqual({
      ...initialTvModel,
      musicOn: false,
      musicNote: { on: false, until: 3000 },
    });
  });

  it('keeps the note until its end, then lets it go', () => {
    const noted = withMusic(initialTvModel, true, 1000);
    expect(withoutOldMusicNote(noted, 2999)).toBe(noted);
    expect(withoutOldMusicNote(noted, 3000)).toEqual({ ...noted, musicNote: null });
    expect(withoutOldMusicNote(initialTvModel, 5000)).toBe(initialTvModel);
  });
});
