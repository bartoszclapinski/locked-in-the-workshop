import { describe, expect, it } from 'vitest';
import { TEST_PLACE } from '../../shared/game/testTvInfo';
import type { TvPlateGroup } from '../../shared/game/plates';
import type { TvItem, TvObject, TvOpenRoom, TvPlayer } from '../../shared/game/tvView';
import type { TvLobbyPlayer } from '../../shared/lobby/views';
import type { ServerMessage } from '../../shared/protocol';
import type { DoneView } from './doneView';
import { endingView } from './endingView';
import { factoryView } from './factoryView';
import { filmView } from './filmView';
import { lobbyView } from './lobbyView';
import {
  sameFurniture,
  sameItems,
  sameLines,
  samePlates,
  sameTexts,
  tvScreen,
  type RoomView,
} from './roomView';
import { strings } from './strings';
import { applyMessage, applyStatus, initialTvModel, withoutOldFilm } from './tvModel';

/** Of every message. */
const NOW = 0;

const room: TvOpenRoom = { id: 'test-room', cols: 8, rows: 7, tileWidth: 96, ...TEST_PLACE };
const players: TvPlayer[] = [
  { id: 'p1', name: 'Ola', elf: 'strongman', connected: true, tile: { x: 4, y: 4 }, looking: false },
  { id: 'p2', name: 'Kuba', elf: 'tiny', connected: true, tile: { x: 5, y: 5 }, looking: false },
];
const objects: TvObject[] = [{ id: 'crate', look: 'crate', tiles: [{ x: 4, y: 5 }], open: false }];
const lobbyPlayers: TvLobbyPlayer[] = players.map(({ id, name, elf }) => ({
  id,
  name,
  elf,
  ready: true,
  connected: true,
}));

const DONE: DoneView = {
  heading: 'Koniec',
  title: 'Otwarte!',
  result: '01:01',
  total: '',
  saved: '',
  again: 'Ola',
  elves: [],
};

const HUD_PL = { number: 'Pokój 1', name: 'Pokój testowy', safe: null };
const ROOM_VIEW: RoomView = {
  ...{ scene: 'room', language: 'pl', status: '', soundLine: '' },
  ...{ room, players, objects, plates: [], items: [], feedLines: [], plateLines: [], done: null },
  ...{ hud: HUD_PL, clock: { openedAt: NOW } },
};

const inLobby = applyMessage(
  applyStatus(initialTvModel, 'connected'),
  {
    v: 0,
    t: 'lobbyInfo',
    room: 'MRÓZ',
    joinUrl: null,
    players: lobbyPlayers,
    hostId: 'p1',
    canStart: true,
    level: 'normal',
  },
  NOW,
);
const playing = applyMessage(
  inLobby,
  {
    v: 0,
    t: 'tvView',
    scene: 'room',
    elapsedMs: 0,
    mistakes: 0,
    room,
    players,
    objects,
    plates: [],
    items: [],
  },
  NOW,
);

describe('tvScreen', () => {
  it('is the lobby before start and before the first message', () => {
    expect(tvScreen(inLobby, 'pl')).toEqual(lobbyView(inLobby, 'pl'));
    expect(tvScreen(initialTvModel, 'en')).toEqual(lobbyView(initialTvModel, 'en'));
  });

  it('says that the room is dark only while it is', () => {
    const lantern: TvItem = { look: 'lantern', color: null, hasLabel: true, at: { tile: { x: 1, y: 1 } } };
    const dark = applyMessage(
      inLobby,
      {
        ...{
          v: 0,
          t: 'tvView',
          scene: 'room',
          elapsedMs: 0,
          mistakes: 0,
          room,
          players,
          objects,
          plates: [],
        },
        ...{ dark: true, items: [{ ...lantern, radius: 2 }] },
      },
      NOW,
    );
    expect(tvScreen(dark, 'pl')).toHaveProperty('dark', true);
    expect(tvScreen(playing, 'pl')).not.toHaveProperty('dark');
  });

  it('has the line about the sound, on the map and in the room alike', () => {
    expect(tvScreen({ ...playing, sound: 'locked' }, 'en')).toMatchObject({
      soundLine: 'Click or press a key to turn on the sound.',
    });
    expect(tvScreen({ ...playing, sound: 'on' }, 'pl')).toMatchObject({ soundLine: '' });
  });

  it('is the map between two rooms, with the status', () => {
    const map = {
      scene: 'map',
      next: 1,
      players: [{ elf: 'tiny', connected: true }],
      floors: [
        {
          name: { pl: 'Parter', en: 'Ground floor' },
          rooms: [
            { pl: 'Piwnica', en: 'Cellar' },
            { pl: 'Korytarz', en: 'Hall' },
          ],
        },
      ],
    } as const;
    const walking = applyMessage(playing, { v: 0, t: 'tvView', ...map }, NOW);
    expect(tvScreen(walking, 'en')).toEqual(factoryView(map, 'en', '', ''));
    const lost = applyStatus(walking, 'disconnected');
    expect(tvScreen(lost, 'pl')).toEqual(factoryView(map, 'pl', strings.pl.disconnected, ''));
  });

  it('reminds of full screen only in the lobby', () => {
    const over = {
      v: 0,
      t: 'tvView',
      scene: 'roomDone',
      ...{ room, players, objects, plates: [], items: [] },
      ...{ title: { pl: 'Otwarte!', en: 'Open!' }, seconds: 61, totalSeconds: 100 },
      ...{ hostId: 'p2', hasNextRoom: false },
    } as const;
    const map = { v: 0, t: 'tvView', scene: 'map', next: 0, players: [], floors: [] } as const;
    const messages: ServerMessage[] = [
      map,
      { ...over, ending: null },
      { ...over, ending: [{ pl: 'Sanie lecą.', en: 'The sleigh flies.' }] },
    ];
    const games = [playing, ...messages.map((msg) => applyMessage(playing, msg, NOW))];
    const scenes = games.map((game) => tvScreen({ ...game, remindsOfFullScreen: true }, 'pl'));
    expect(scenes.map(({ scene }) => scene)).toEqual(['room', 'map', 'room', 'film']);
    for (const scene of scenes) expect(scene).not.toHaveProperty('fullScreen');
    expect(tvScreen({ ...inLobby, remindsOfFullScreen: true }, 'pl')).toHaveProperty(
      'fullScreen',
      strings.pl.fullScreen,
    );
  });

  it('is the room with the players after start', () => {
    expect(tvScreen(playing, 'en')).toEqual({
      scene: 'room',
      language: 'en',
      status: '',
      soundLine: '',
      room,
      players,
      objects,
      plates: [],
      items: [],
      feedLines: [],
      plateLines: [],
      done: null,
      hud: { number: 'Room 1', name: 'Test room', safe: null },
      clock: { openedAt: NOW },
    });
  });

  it('has the safe of the room and the moment at which the room opened', () => {
    const safe: TvObject = { id: 'safe', look: 'safe', tiles: [{ x: 7, y: 0 }], open: true };
    const later = applyMessage(
      inLobby,
      {
        v: 0,
        t: 'tvView',
        scene: 'room',
        elapsedMs: 4000,
        mistakes: 0,
        room,
        players,
        objects: [safe],
        plates: [],
        items: [],
      },
      10_000,
    );
    expect(tvScreen(later, 'pl')).toMatchObject({
      hud: { ...HUD_PL, safe: { text: 'Sejf otwarty', open: true } },
      clock: { openedAt: 6000 },
    });
  });

  it('has the items of the room', () => {
    const items = [{ look: 'parcel', color: null, hasLabel: true, at: { tile: { x: 1, y: 1 } } }] as const;
    const { game } = playing;
    if (game?.scene !== 'room') throw new Error('not in the room');
    expect(tvScreen({ ...playing, game: { ...game, items } }, 'pl')).toMatchObject({ items });
  });

  it('keeps the room under the status message while disconnected', () => {
    expect(tvScreen(applyStatus(playing, 'disconnected'), 'pl')).toEqual({
      scene: 'room',
      language: 'pl',
      status: 'Brak połączenia z serwerem – ponowne łączenie…',
      soundLine: '',
      room,
      players,
      objects,
      plates: [],
      items: [],
      feedLines: [],
      plateLines: [],
      done: null,
      hud: HUD_PL,
      clock: { openedAt: NOW },
    });
  });
});

describe('the end', () => {
  const end = {
    ...{ title: { pl: 'Otwarte!', en: 'Open!' }, seconds: 61, hostId: 'p2' },
    ...{ hasNextRoom: false, totalSeconds: null, ending: null },
  };
  const completed = applyMessage(
    playing,
    {
      v: 0,
      t: 'tvView',
      scene: 'roomDone',
      room,
      players,
      objects,
      plates: [],
      items: [],
      ...end,
    },
    NOW,
  );

  it('is the room with a card over it', () => {
    expect(tvScreen(completed, 'pl')).toEqual({
      ...tvScreen(playing, 'pl'),
      clock: { seconds: 61 },
      done: {
        heading: 'Pokój ukończony',
        title: 'Otwarte!',
        result: 'Czas 01:01 · 2 elfy',
        total: '',
        saved: '',
        again: 'Jeszcze raz? Kuba naciska Zagraj jeszcze raz',
        elves: ['strongman', 'tiny'],
      },
    });
  });
});

describe('the ending of the story', () => {
  const ending = [{ pl: 'Sanie lecą.', en: 'The sleigh flies.' }];
  const over = {
    scene: 'roomDone',
    ...{ room, players, objects, plates: [], items: [] },
    ...{ title: { pl: 'Otwarte!', en: 'Open!' }, seconds: 61, hostId: 'p2', hasNextRoom: false },
    totalSeconds: 100,
  } as const;

  const last = { v: 0, t: 'tvView', ...over, ending } as const;

  it('is the film first, with the status', () => {
    const film = applyMessage(playing, last, NOW);
    expect(tvScreen(film, 'en')).toEqual(filmView({ ...over, ending }, 'en', '', '', NOW));
    const lost = applyStatus(film, 'disconnected');
    expect(tvScreen(lost, 'pl')).toMatchObject({ scene: 'film', status: strings.pl.disconnected });
  });

  it.each([
    ['after the film', withoutOldFilm(applyMessage(playing, last, NOW), NOW + 26_000)],
    ['on a page that was just opened', applyMessage(applyStatus(initialTvModel, 'connected'), last, NOW)],
  ])('is a screen of its own %s, with the status', (_case, end) => {
    expect(tvScreen(end, 'en')).toEqual(endingView({ ...over, ending }, 'en', '', ''));
    expect(tvScreen(end, 'pl').scene).toBe('ending');
    const lost = applyStatus(end, 'disconnected');
    expect(tvScreen(lost, 'pl')).toMatchObject({ scene: 'ending', status: strings.pl.disconnected });
  });

  it('is the card of today over the room when there are no sentences', () => {
    const end = applyMessage(playing, { v: 0, t: 'tvView', ...over, ending: null }, NOW);
    expect(tvScreen(end, 'pl')).toMatchObject({ scene: 'room', done: { heading: 'Koniec przygody' } });
  });
});

describe('the sentences about feedings', () => {
  const bell: TvObject = { id: 'bell', look: 'reindeer', sign: 'bell', tiles: [{ x: 2, y: 0 }], open: false };
  const hay: TvItem = { look: 'hayBucket', color: null, hasLabel: false, at: { object: 'bell', nth: 0 } };
  const parts = { room, players, objects: [bell], plates: [] } as const;
  const hungry = applyMessage(
    inLobby,
    { v: 0, t: 'tvView', scene: 'room', elapsedMs: 0, mistakes: 0, ...parts, items: [] },
    NOW,
  );
  const fed = applyMessage(
    hungry,
    { v: 0, t: 'tvView', scene: 'room', elapsedMs: 0, mistakes: 0, ...parts, items: [hay] },
    NOW,
  );

  it('are in the language of the TV, also when it is switched', () => {
    const line = { value: '', isNumber: false };
    expect(tvScreen(fed, 'pl')).toMatchObject({ feedLines: [{ ...line, label: 'Dzwonek zjadł siano' }] });
    expect(tvScreen(fed, 'en')).toMatchObject({ feedLines: [{ ...line, label: 'The Bell ate hay' }] });
    expect(tvScreen(hungry, 'pl')).toMatchObject({ feedLines: [] });
  });

  it.each([
    ['the card', null],
    ['the ending', [{ pl: 'Sanie lecą.', en: 'The sleigh flies.' }]],
  ])('are gone with %s', (_case, ending) => {
    const end = applyMessage(
      fed,
      {
        ...{ v: 0, t: 'tvView', scene: 'roomDone', ...parts, items: [hay] },
        ...{ title: { pl: 'Koniec', en: 'The end' }, seconds: 61, hostId: 'p2', hasNextRoom: false },
        ...{ totalSeconds: 100, ending },
      },
      NOW,
    );
    expect(JSON.stringify(tvScreen(end, 'pl'))).not.toContain('zjadł');
    expect(end.feedings).toEqual([]);
  });
});

describe('sameTexts', () => {
  const [ola, kuba] = players as [TvPlayer, TvPlayer];
  const view = ROOM_VIEW;

  it('notices a new host at the end', () => {
    const before: RoomView = { ...view, done: DONE };
    expect(sameTexts(before, { ...view, done: { ...DONE } })).toBe(true);
    expect(sameTexts(before, { ...view, done: { ...DONE, again: 'Kuba' } })).toBe(false);
  });

  it('is true when the elves only stand somewhere else', () => {
    const walked = [{ ...ola, tile: { x: 0, y: 0 } }, kuba];
    expect(sameTexts(view, { ...view, room: { ...room }, players: walked })).toBe(true);
  });

  it('does not depend on who is looking at a close-up', () => {
    expect(sameTexts(view, { ...view, players: [{ ...ola, looking: true }, kuba] })).toBe(true);
  });

  it('does not depend on the objects', () => {
    expect(sameTexts(view, { ...view, objects: [] })).toBe(true);
  });

  it.each<[string, Partial<RoomView>]>([
    ['another language', { language: 'en' }],
    ['another status', { status: 'Brak połączenia' }],
    ['another line about the sound', { soundLine: 'Muzyka wyłączona' }],
    ['a missing player', { players: [ola] }],
    ['a new player', { players: [ola, kuba, { ...kuba, name: 'Ala', elf: 'keenEar' }] }],
    ['another order', { players: [kuba, ola] }],
    ['another name', { players: [{ ...ola, name: 'Ala' }, kuba] }],
    ['another elf', { players: [{ ...ola, elf: 'keenEar' }, kuba] }],
    ['the end', { done: DONE }],
    ['a player who became absent', { players: [{ ...ola, connected: false, tile: null }, kuba] }],
  ])('is false for %s', (_case, change) => {
    expect(sameTexts(view, { ...view, ...change })).toBe(false);
  });
});

describe('sameFurniture', () => {
  const view = ROOM_VIEW;
  const [crate] = objects as [TvObject];

  it('is true when the crate, the elves and the texts change', () => {
    const pushed = [{ ...crate, tiles: [{ x: 4, y: 6 }] }];
    const other: RoomView = { ...view, language: 'en', players: [], objects: pushed };
    expect(sameFurniture(view, other)).toBe(true);
  });

  it.each<[string, Partial<RoomView>]>([
    ['another room', { room: { ...room, id: 'other' } }],
    ['an object that opened', { objects: [{ ...crate, open: true }] }],
    ['another object', { objects: [{ ...crate, id: 'box' }] }],
    ['a missing object', { objects: [] }],
    ['a new object', { objects: [crate, { ...crate, id: 'box' }] }],
  ])('is false for %s', (_case, change) => {
    expect(sameFurniture(view, { ...view, ...change })).toBe(false);
  });
});

describe('sameFurniture with a book', () => {
  const closed: TvObject = { id: 'book', look: 'book', tiles: [{ x: 2, y: 3 }], open: false };
  const seen = (object: TvObject): RoomView => ({ ...ROOM_VIEW, objects: [object] });

  it.each<[string, TvObject, TvObject]>([
    ['appears', closed, { ...closed, sign: 'star' }],
    ['changes', { ...closed, sign: 'star' }, { ...closed, sign: 'moon' }],
    ['goes away', { ...closed, sign: 'drop' }, closed],
  ])('is false when its sign %s', (_case, before, after) => {
    expect(sameFurniture(seen(before), seen(after))).toBe(false);
  });

  it('is true for the same sign and for a book that stays closed', () => {
    expect(sameFurniture(seen(closed), seen({ ...closed }))).toBe(true);
    const open: TvObject = { ...closed, sign: 'heart' };
    expect(sameFurniture(seen(open), seen({ ...open }))).toBe(true);
  });
});

describe.each(['bigClock', 'smallClock'] as const)('sameFurniture with a %s', (look) => {
  const stopped: TvObject = { id: 'clock', look, tiles: [{ x: 2, y: 3 }], open: false };
  const seen = (object: TvObject): RoomView => ({ ...ROOM_VIEW, objects: [object] });

  it.each<[string, TvObject, TvObject]>([
    ['appears', stopped, { ...stopped, sign: 'bell' }],
    ['changes', { ...stopped, sign: 'bell' }, { ...stopped, sign: 'sun' }],
    ['goes away', { ...stopped, sign: 'moon' }, stopped],
  ])('is false when its time %s', (_case, before, after) => {
    expect(sameFurniture(seen(before), seen(after))).toBe(false);
  });
});

describe('sameFurniture with feed', () => {
  const bell: TvObject = { id: 'bell', look: 'reindeer', sign: 'bell', tiles: [{ x: 2, y: 0 }], open: false };
  const hay: TvItem = { look: 'hayBucket', color: null, hasLabel: false, at: { tile: { x: 3, y: 3 } } };
  const view: RoomView = { ...ROOM_VIEW, objects: [bell], items: [hay] };
  const eaten: RoomView = { ...view, items: [{ ...hay, at: { object: 'bell', nth: 0 } }] };

  it('is false after the first of two buckets, when the reindeer is still hungry', () => {
    expect(sameFurniture(view, eaten)).toBe(false);
    expect(sameFurniture(eaten, { ...eaten, players: [] })).toBe(true);
  });

  it('is true for a bucket in the hands or on the floor', () => {
    expect(sameFurniture(view, { ...view, items: [{ ...hay, at: { elf: 'tiny' } }] })).toBe(true);
    expect(sameFurniture(view, { ...view, items: [{ ...hay, at: { tile: { x: 1, y: 1 } } }] })).toBe(true);
  });
});

describe('samePlates', () => {
  const held = (secondsLeft: number): TvPlateGroup => ({
    plates: [
      { tile: { x: 1, y: 2 }, state: 'occupied' },
      { tile: { x: 6, y: 2 }, state: 'occupied' },
    ],
    progress: { occupied: 2, needed: 2, sameTime: false, secondsLeft },
  });
  const view: RoomView = { ...ROOM_VIEW, plates: [held(3)] };

  it('is true for a moved elf and for another second', () => {
    const [ola] = players as [TvPlayer];
    const walked = [{ ...ola, tile: { x: 0, y: 0 } }];
    expect(samePlates(view, { ...view, players: walked, plates: [held(2)] })).toBe(true);
  });

  it('is false for another state and another room', () => {
    const [first, second] = held(3).plates;
    if (!first || !second) throw new Error('no plates');
    const released = { plates: [first, { ...second, state: 'shining' as const }], progress: null };
    expect(samePlates(view, { ...view, plates: [released] })).toBe(false);
    expect(samePlates(view, { ...view, room: { ...room, id: 'other' } })).toBe(false);
  });
});

describe('sameItems', () => {
  const parcel: TvItem = { look: 'parcel', color: null, hasLabel: false, at: { tile: { x: 1, y: 1 } } };
  const view: RoomView = { ...ROOM_VIEW, items: [parcel] };

  it('is true for a moved elf and an opened object', () => {
    const opened = objects.map((object) => ({ ...object, open: true }));
    expect(sameItems(view, { ...view, players: [], objects: opened, items: [{ ...parcel }] })).toBe(true);
  });

  it('is false for a moved item, pushed furniture and another room', () => {
    const inHands = [{ ...parcel, at: { elf: 'tiny' as const } }];
    const pushed = objects.map((object) => ({ ...object, tiles: [{ x: 3, y: 5 }] }));
    expect(sameItems(view, { ...view, items: inHands })).toBe(false);
    expect(sameItems(view, { ...view, objects: pushed })).toBe(false);
    expect(sameItems(view, { ...view, room: { ...room, id: 'other' } })).toBe(false);
  });
});

describe('sameLines', () => {
  const number = { label: 'Płyty', value: '2 / 2', isNumber: true };
  const hold = { label: 'Trzymajcie', value: '3 s', isNumber: false };
  const view: RoomView = { ...ROOM_VIEW, plateLines: [number, hold] };

  it('is true when only something else changes', () => {
    const other = { ...view, players: [], plateLines: [{ ...number }, { ...hold }] };
    expect(sameLines(view, other)).toBe(true);
  });

  it('is false for another second, another language and another number of lines', () => {
    for (const plateLines of [[], [number], [number, hold, number]]) {
      expect(sameLines(view, { ...view, plateLines })).toBe(false);
    }
    expect(sameLines(view, { ...view, plateLines: [number, { ...hold, value: '2 s' }] })).toBe(false);
    expect(sameLines(view, { ...view, plateLines: [{ ...number, label: 'Plates' }, hold] })).toBe(false);
  });

  it('compares the sentences about feedings, too', () => {
    const ate = { label: 'Dzwonek zjadł siano', value: '', isNumber: false };
    const fed = { ...view, feedLines: [ate] };
    expect(sameLines(fed, { ...fed, items: [], feedLines: [{ ...ate }] })).toBe(true);
    expect(sameLines(fed, view)).toBe(false);
    expect(sameLines(fed, { ...fed, feedLines: [{ ...ate, label: 'The Bell ate hay' }] })).toBe(false);
  });
});
