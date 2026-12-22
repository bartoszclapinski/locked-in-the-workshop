import { describe, expect, it } from 'vitest';
import type { Tile } from '../../../shared/grid/tile';
import type { TvObject, TvPlayer, TvRoomView, TvView } from '../../../shared/game/tvView';
import type { ObjectLook, ObjectSign } from '../../../shared/rooms/objects';
import { soundCues, type SoundCue } from './soundCues';

const elf = (id: string, tile: Tile | null): TvPlayer => ({
  ...{ id, name: id, elf: id === 'p1' ? 'strongman' : id === 'p2' ? 'tiny' : 'keenEar' },
  ...{ connected: true, tile, looking: false },
});
const thing = (id: string, look: ObjectLook, x: number, open = false, sign?: string): TvObject => ({
  ...{ id, look, tiles: [{ x, y: 0 }], open },
  ...(sign === undefined ? {} : { sign: sign as ObjectSign }),
});

const BASE = {
  room: { id: 'room', cols: 12, rows: 6, tileWidth: 72, number: 1, name: { pl: 'Pokój', en: 'Room' } },
  players: [elf('p1', { x: 1, y: 3 }), elf('p2', { x: 2, y: 3 }), elf('p3', { x: 3, y: 3 })],
  objects: [] as TvObject[],
  plates: [],
  items: [],
};
type Open = Extract<TvRoomView, { scene: 'room' }>;
const view = (more: Partial<Open> = {}): Open => ({
  scene: 'room',
  elapsedMs: 0,
  mistakes: 0,
  ...BASE,
  ...more,
});
type Done = Extract<TvRoomView, { scene: 'roomDone' }>;
const done = (before: Open, more: Pick<Done, 'hasNextRoom' | 'ending'>): Done => {
  const { room, players, objects, plates, items } = before;
  return {
    ...{ room, players, objects, plates, items },
    scene: 'roomDone',
    title: { pl: 'Brawo', en: 'Bravo' },
    seconds: 5,
    hostId: 'p1',
    totalSeconds: null,
    ...more,
  };
};
const kinds = (cues: readonly SoundCue[]): string[] => cues.map(({ kind }) => kind);
const moved = (players: readonly TvPlayer[], id: string, tile: Tile | null): TvPlayer[] =>
  players.map((player) => (player.id === id ? { ...player, tile } : player));

describe('soundCues', () => {
  describe('steps', () => {
    it('plays one step when an elf moves to another tile', () => {
      const before = view();
      expect(soundCues(before, view({ players: moved(before.players, 'p1', { x: 1, y: 2 }) }))).toEqual([
        { kind: 'step' },
      ]);
    });

    it('plays one step when three elves move in one view', () => {
      const players = BASE.players.map((player) => ({ ...player, tile: { x: 5, y: 5 } }));
      expect(soundCues(view(), view({ players }))).toEqual([{ kind: 'step' }]);
    });

    it.each([
      ['a return from a nap', null, { x: 1, y: 3 }],
      ['leaving the floor', { x: 1, y: 3 }, null],
      ['a refused step', { x: 1, y: 3 }, { x: 1, y: 3 }],
    ] as const)('plays nothing for %s', (_case, was, now) => {
      const before = view({ players: moved(BASE.players, 'p1', was) });
      expect(soundCues(before, view({ players: moved(BASE.players, 'p1', now) }))).toEqual([]);
    });
  });

  describe('objects that open', () => {
    it.each(['safe', 'door'] as const)('plays the %s once when it opens', (look) => {
      const objects = [thing('a', look, 1), thing('b', look, 2)];
      const opened = objects.map((object) => ({ ...object, open: true }));
      expect(soundCues(view({ objects }), view({ objects: opened }))).toEqual([{ kind: look }]);
    });

    it.each(['valve', 'drawers', 'book', 'crate'] as const)(
      'plays nothing when a %s opens or moves',
      (look) => {
        const before = view({ objects: [thing('a', look, 1)] });
        expect(soundCues(before, view({ objects: [thing('a', look, 1, true)] }))).toEqual([]);
        expect(soundCues(before, view({ objects: [thing('a', look, 2)] }))).toEqual([]);
      },
    );

    it('plays nothing for a door that was open before', () => {
      const objects = [thing('door', 'door', 1, true)];
      expect(soundCues(view({ objects }), view({ objects }))).toEqual([]);
    });
  });

  describe('a first view', () => {
    const open = view({ objects: [thing('safe', 'safe', 1, true)], mistakes: 3 });
    const map: TvView = { scene: 'map', next: 1, floors: [], players: [] } as unknown as TvView;
    it.each([
      ['nothing before', null],
      ['the map before', map],
      ['another room before', view({ room: { ...BASE.room, id: 'other' } })],
    ])('plays nothing after %s, whatever is already open', (_case, before) => {
      expect(soundCues(before, open)).toEqual([]);
    });

    it('plays nothing on the map', () => {
      expect(soundCues(open, map)).toEqual([]);
    });
  });

  describe('the end of a room', () => {
    const before = view();
    it('plays the jingle when there is a next room', () => {
      expect(soundCues(before, done(before, { hasNextRoom: true, ending: null }))).toEqual([
        { kind: 'roomDone' },
      ]);
    });

    it('plays the finale and no jingle after the last room with an ending', () => {
      const ending = [{ pl: 'Koniec', en: 'The end' }];
      expect(soundCues(before, done(before, { hasNextRoom: false, ending }))).toEqual([{ kind: 'finale' }]);
    });

    it('plays nothing without a next room and without an ending', () => {
      expect(soundCues(before, done(before, { hasNextRoom: false, ending: null }))).toEqual([]);
    });

    it('plays nothing between two views of the result', () => {
      const card = done(before, { hasNextRoom: true, ending: null });
      expect(soundCues(card, card)).toEqual([]);
    });
  });

  describe('a dark room', () => {
    const lantern = {
      look: 'lantern',
      color: null,
      hasLabel: false,
      radius: 1.5,
      at: { elf: 'strongman' },
    } as const;
    const dark = (objects: TvObject[], players = BASE.players): Open =>
      view({ dark: true, items: [lantern], objects, players });

    it('plays nothing for a door that opens outside the light', () => {
      expect(soundCues(dark([thing('door', 'door', 9)]), dark([thing('door', 'door', 9, true)]))).toEqual([]);
    });

    it('plays the door inside the light', () => {
      const before = dark([thing('door', 'door', 1)], moved(BASE.players, 'p1', { x: 1, y: 1 }));
      const after = dark([thing('door', 'door', 1, true)], moved(BASE.players, 'p1', { x: 1, y: 1 }));
      expect(soundCues(before, after)).toEqual([{ kind: 'door' }]);
    });

    it('plays the step of an elf in the dark', () => {
      const before = dark([]);
      expect(kinds(soundCues(before, dark([], moved(BASE.players, 'p3', { x: 9, y: 5 }))))).toEqual(['step']);
    });
  });

  describe('the toys', () => {
    const toys = (open: readonly string[]): TvObject[] =>
      ['drum', 'duck', 'train', 'bear'].map((toy, i) =>
        thing(`t${i}`, 'toy', i + 1, open.includes(toy), toy),
      );

    it.each(['drum', 'duck', 'train', 'bear'] as const)(
      'plays the %s when it alone starts to shine',
      (toy) => {
        expect(soundCues(view({ objects: toys([]) }), view({ objects: toys([toy]) }))).toEqual([
          { kind: 'toy', toy },
        ]);
      },
    );

    it('plays the concert and no single toy when all four shine after one', () => {
      const all = ['drum', 'duck', 'train', 'bear'];
      expect(soundCues(view({ objects: toys(['duck']) }), view({ objects: toys(all) }))).toEqual([
        { kind: 'concert' },
      ]);
    });

    it('plays nothing when the toys go dark', () => {
      expect(soundCues(view({ objects: toys(['duck']) }), view({ objects: toys([]) }))).toEqual([]);
    });

    it('plays only the mistake when the toys go dark and the count grows', () => {
      const after = view({ objects: toys([]), mistakes: 1 });
      expect(soundCues(view({ objects: toys(['duck']) }), after)).toEqual([{ kind: 'mistake' }]);
    });
  });

  describe('mistakes', () => {
    it('plays the bonk when the count grows, and not when it stays', () => {
      expect(soundCues(view({ mistakes: 1 }), view({ mistakes: 2 }))).toEqual([{ kind: 'mistake' }]);
      expect(soundCues(view({ mistakes: 2 }), view({ mistakes: 2 }))).toEqual([]);
    });
  });

  describe('the clock tower', () => {
    const tower = (sign: string | undefined, crankOpen = false, withClock = true): TvObject[] => [
      ...(withClock ? [thing('big', 'bigClock', 1, false, sign)] : []),
      thing('crank', 'valve', 3, crankOpen, 'sun'),
    ];

    it.each([
      ['starts', undefined, 'sun'],
      ['shows another time', 'sun', 'star'],
    ])('strikes once when the big clock %s', (_case, was, now) => {
      expect(soundCues(view({ objects: tower(was) }), view({ objects: tower(now) }))).toEqual([
        { kind: 'strike' },
      ]);
    });

    it('strikes nothing when the time stays', () => {
      expect(soundCues(view({ objects: tower('sun') }), view({ objects: tower('sun') }))).toEqual([]);
    });

    it('chimes when the crank opens with a big clock in the room, and not without one', () => {
      expect(soundCues(view({ objects: tower('sun') }), view({ objects: tower('sun', true) }))).toEqual([
        { kind: 'chime' },
      ]);
      const without = (open: boolean) => view({ objects: tower('sun', open, false) });
      expect(soundCues(without(false), without(true))).toEqual([]);
    });
  });

  it('depends only on what is drawn: other ids, names and times give the same cues', () => {
    const before = view({ objects: [thing('door', 'door', 1), thing('t', 'toy', 2, false, 'bear')] });
    const after = view({
      objects: [thing('door', 'door', 1, true), thing('t', 'toy', 2, true, 'bear')],
      players: moved(BASE.players, 'p2', { x: 2, y: 2 }),
    });
    const renamed = (one: Open, elapsedMs: number): Open => ({
      ...one,
      elapsedMs,
      room: { ...one.room, name: { pl: 'Inny', en: 'Other' } },
      objects: one.objects.map((object, i) => ({ ...object, id: `x${i}` })),
    });
    expect(soundCues(renamed(before, 10), renamed(after, 99_000))).toEqual(soundCues(before, after));
  });

  it('gives exactly one cue of each kind in a view with a step, a door and a mistake', () => {
    const objects = [thing('d1', 'door', 1), thing('d2', 'door', 2)];
    const after = view({
      objects: objects.map((object) => ({ ...object, open: true })),
      players: BASE.players.map((player, i) => ({ ...player, tile: { x: 6 + i, y: 5 } })),
      mistakes: 2,
    });
    expect(kinds(soundCues(view({ objects }), after))).toEqual(['step', 'door', 'mistake']);
  });
});
