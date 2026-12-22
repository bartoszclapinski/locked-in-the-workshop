import { describe, expect, it } from 'vitest';
import { createLobby, markAbsent, type LobbyState } from '../lobby/lobby';
import { parseRoom, type Room } from '../rooms/room';
import { gameAfterLobbyChange, type GameState } from './gameState';
import { AT, LANTERN_TILE, darkRoom } from './testDarkRoom';
import { gameWith, itemRoom, playing } from './testItemRoom';
import { viewForTv, type TvRoomInfo } from './tvView';

const room: Room = {
  id: 'test-room',
  cols: 8,
  rows: 7,
  tileWidth: 96,
  startTiles: {
    strongman: { x: 4, y: 4 },
    handyman: { x: 6, y: 4 },
    tiny: { x: 5, y: 5 },
    uvTorch: { x: 1, y: 3 },
    runeReader: { x: 1, y: 1 },
    keenEar: { x: 6, y: 1 },
  },
  objects: [],
  drawnCodes: [],
  plates: [],
  items: [],
};
const lobby: LobbyState = {
  ...createLobby('MRÓZ'),
  players: [
    { id: 'p2', name: 'Kuba', elf: 'keenEar', ready: true, absentSince: null },
    { id: 'p3', name: 'Ola', elf: 'strongman', ready: true, absentSince: null },
  ],
  started: true,
};
const game: GameState = {
  roomId: 'test-room',
  startedAt: 0,
  completed: null,
  wrongCodes: {},
  mistakes: 0,
  plates: {},
  items: {},
  lastActionAt: {},
  seed: 0,
  earlierSeconds: [],
  tiles: { strongman: { x: 0, y: 2 }, keenEar: { x: 6, y: 1 } },
  absentTiles: {},
  movedTiles: {},
  flags: [],
  toasts: {},
  inspecting: {},
};

/** The place of the room on the list of the adventure. */
const info: TvRoomInfo = { number: 3, name: { pl: 'Pokój testowy', en: 'Test room' }, now: 0 };

describe('viewForTv', () => {
  it('has the size of the room and the players on their current tiles in joining order, and nothing else', () => {
    expect(viewForTv(game, lobby, room, info)).toEqual({
      scene: 'room',
      elapsedMs: 0,
      mistakes: 0,
      room: { id: 'test-room', cols: 8, rows: 7, tileWidth: 96, number: 3, name: info.name },
      players: [
        { id: 'p2', name: 'Kuba', elf: 'keenEar', connected: true, tile: { x: 6, y: 1 }, looking: false },
        { id: 'p3', name: 'Ola', elf: 'strongman', connected: true, tile: { x: 0, y: 2 }, looking: false },
      ],
      objects: [],
      plates: [],
      items: [],
    });
  });

  it('has only the id, the look and the tiles of an object, also when there are rules, flags and messages', () => {
    const text = { pl: 'Kod to 4719.', en: 'The code is 4719.' };
    const { id, ...file } = room;
    const furnished = parseRoom(id, {
      ...file,
      drawnCodes: {},
      objects: [
        { id: 'shaft', look: 'shaft', tiles: [{ x: 2, y: 2 }], blocks: false, useFrom: [{ x: 2, y: 2 }] },
        {
          id: 'table',
          look: 'table',
          tiles: [
            { x: 2, y: 5 },
            { x: 3, y: 5 },
          ],
          blocks: true,
          rules: [
            {
              conditions: [],
              effects: [
                { type: 'setFlag', flag: 'read' },
                { type: 'message', text },
              ],
            },
            { conditions: [{ type: 'flag', flag: 'read' }], effects: [{ type: 'message', text }] },
          ],
        },
      ],
    });
    const played: GameState = { ...game, flags: ['read'], toasts: { p2: { number: 1, text } } };
    const view = viewForTv(played, lobby, furnished, info);
    expect(view.objects).toEqual([
      { id: 'shaft', look: 'shaft', tiles: [{ x: 2, y: 2 }], open: false },
      {
        id: 'table',
        look: 'table',
        tiles: [
          { x: 2, y: 5 },
          { x: 3, y: 5 },
        ],
        open: false,
      },
    ]);
    expect(Object.keys(view).sort()).toEqual([
      ...['elapsedMs', 'items', 'mistakes', 'objects', 'plates', 'players', 'room', 'scene'],
    ]);
    const before = viewForTv({ ...played, earlierSeconds: [161] }, lobby, furnished, {
      ...info,
      hasNextRoom: true,
    });
    expect(before).toEqual(view);
  });

  it('has a moved object on its tile at this moment, and nothing more about it', () => {
    const { id, ...file } = room;
    const at = (id: string, x: number): object => ({ id, look: 'crate', tiles: [{ x, y: 3 }], blocks: true });
    const furnished = parseRoom(id, { ...file, drawnCodes: {}, objects: [at('crate', 2), at('other', 5)] });
    const moved = { ...game, movedTiles: { crate: { x: 2, y: 4 } } };
    expect(viewForTv(moved, lobby, furnished, info).objects).toEqual([
      { id: 'crate', look: 'crate', tiles: [{ x: 2, y: 4 }], open: false },
      { id: 'other', look: 'crate', tiles: [{ x: 5, y: 3 }], open: false },
    ]);
  });

  it('has the sign of a reindeer, and no field for it on the others', () => {
    const { id, ...file } = room;
    const stall = (id: string, x: number, more: object = {}): object => ({
      ...{ id, look: 'reindeer', tiles: [{ x, y: 3 }], blocks: true },
      ...more,
    });
    const objects = [stall('first', 2, { sign: 'moon' }), stall('second', 5)];
    const { objects: seen } = viewForTv(
      game,
      lobby,
      parseRoom(id, { ...file, drawnCodes: {}, objects }),
      info,
    );
    expect(seen[0]).toEqual({
      ...{ id: 'first', look: 'reindeer', tiles: [{ x: 2, y: 3 }] },
      ...{ open: false, sign: 'moon' },
    });
    expect(seen[1]).not.toHaveProperty('sign');
  });

  it('has the sign of a cabinet of drawers', () => {
    const { id, ...file } = room;
    const objects = [
      { id: 'cabinet', look: 'drawers', sign: 'snowflake', tiles: [{ x: 0, y: 4 }], blocks: true },
    ];
    const { objects: seen } = viewForTv(
      game,
      lobby,
      parseRoom(id, { ...file, drawnCodes: {}, objects }),
      info,
    );
    expect(seen[0]).toEqual({
      ...{ id: 'cabinet', look: 'drawers', tiles: [{ x: 0, y: 4 }] },
      ...{ open: false, sign: 'snowflake' },
    });
  });

  it('has the sign of a big toy', () => {
    const { id, ...file } = room;
    const objects = [{ id: 'drum', look: 'toy', sign: 'drum', tiles: [{ x: 2, y: 3 }], blocks: true }];
    const furnished = parseRoom(id, { ...file, drawnCodes: {}, objects });
    expect(viewForTv(game, lobby, furnished, info).objects).toEqual([
      { id: 'drum', look: 'toy', tiles: [{ x: 2, y: 3 }], open: false, sign: 'drum' },
    ]);
  });

  it('has the sign of a big cookie', () => {
    const { id, ...file } = room;
    const objects = [{ id: 'one', look: 'cookie', sign: 'moon', tiles: [{ x: 2, y: 3 }], blocks: false }];
    const furnished = parseRoom(id, { ...file, drawnCodes: {}, objects });
    expect(viewForTv(game, lobby, furnished, info).objects).toEqual([
      { id: 'one', look: 'cookie', tiles: [{ x: 2, y: 3 }], open: false, sign: 'moon' },
    ]);
  });

  it('has only the place of a tray', () => {
    const { id, ...file } = room;
    const tiles = [1, 2, 3].map((x) => ({ x, y: 3 }));
    const objects = [{ id: 'row', look: 'tray', tiles, blocks: false }];
    const furnished = parseRoom(id, { ...file, drawnCodes: {}, objects });
    expect(viewForTv(game, lobby, furnished, info).objects).toEqual([
      { id: 'row', look: 'tray', tiles, open: false },
    ]);
  });

  it('has a book closed or at the rune of this moment, and nothing about its flags', () => {
    const { id, ...file } = room;
    const signWhen = { star: 'secretA', moon: 'secretB', heart: 'secretC', drop: 'secretD' };
    const effects = Object.values(signWhen).map((flag) => ({ type: 'setFlag', flag }));
    const objects = [
      {
        ...{ id: 'one', look: 'book', tiles: [{ x: 2, y: 3 }], blocks: true, signWhen },
        rules: [{ conditions: [], effects }],
      },
    ];
    const furnished = parseRoom(id, { ...file, drawnCodes: {}, objects });
    const seen = (flags: string[]) => viewForTv({ ...game, flags }, lobby, furnished, info);
    const closed = { id: 'one', look: 'book', tiles: [{ x: 2, y: 3 }], open: false };
    // `toStrictEqual`: a closed book has no field `sign`, also not an undefined one.
    expect(seen([]).objects).toStrictEqual([closed]);
    for (const [sign, flag] of Object.entries(signWhen)) {
      expect(seen([flag]).objects).toStrictEqual([{ ...closed, sign }]);
      expect(JSON.stringify(seen([flag]))).not.toMatch(/signWhen|secret/);
    }
  });

  it.each(['bigClock', 'smallClock'])('has a %s with the time of this moment, or without one', (look) => {
    const { id, ...file } = room;
    const signWhen = { bell: 'secretA', sun: 'secretB', star: 'secretC', moon: 'secretD' };
    const effects = Object.values(signWhen).map((flag) => ({ type: 'setFlag', flag }));
    const tower = { id: 'one', look, tiles: [{ x: 2, y: 3 }] };
    const objects = [{ ...tower, blocks: true, signWhen, rules: [{ conditions: [], effects }] }];
    const furnished = parseRoom(id, { ...file, drawnCodes: {}, objects });
    const seen = (flags: string[]) => viewForTv({ ...game, flags }, lobby, furnished, info);
    expect(seen([]).objects).toStrictEqual([{ ...tower, open: false }]);
    for (const [sign, flag] of Object.entries(signWhen)) {
      expect(seen([flag]).objects).toStrictEqual([{ ...tower, open: false, sign }]);
      expect(JSON.stringify(seen([flag]))).not.toMatch(/signWhen|secret/);
    }
  });

  it('has the decoration of an object, and no field for it on the others', () => {
    const { id, ...file } = room;
    const belt = (id: string, x: number, more: object = {}): object => ({
      ...{ id, look: 'conveyor', tiles: [{ x, y: 3 }], blocks: true },
      ...more,
    });
    const objects = [belt('first', 2, { decor: 'presents' }), belt('second', 5)];
    const { objects: seen } = viewForTv(
      game,
      lobby,
      parseRoom(id, { ...file, drawnCodes: {}, objects }),
      info,
    );
    expect(seen[0]).toEqual({
      ...{ id: 'first', look: 'conveyor', tiles: [{ x: 2, y: 3 }] },
      ...{ open: false, decor: 'presents' },
    });
    expect(seen[1]).not.toHaveProperty('decor');
  });

  it('says which objects are open, and nothing about a keypad', () => {
    const { id, ...file } = room;
    const name = { pl: 'Sejf', en: 'Safe' };
    const keypad = { code: '4719', flag: 'safeOpen', message: name };
    const at = (id: string, look: string, x: number, more: object = {}): object => ({
      ...{ id, look, tiles: [{ x, y: 3 }], blocks: true },
      ...more,
    });
    const closeUps = [{ conditions: [], title: name, lines: [{ text: name }], keypad }];
    const furnished = parseRoom(id, {
      ...file,
      drawnCodes: {},
      objects: [
        at('safe', 'safe', 2, { name, closeUps, openWhen: 'safeOpen', lastWhen: 'safeOpen' }),
        at('other', 'safe', 5),
      ],
    });
    const objectsWith = (more: Partial<GameState>) =>
      viewForTv({ ...game, wrongCodes: { p2: 3 }, ...more }, lobby, furnished, info).objects;
    const safe = { id: 'safe', look: 'safe', tiles: [{ x: 2, y: 3 }] };
    const other = { id: 'other', look: 'safe', tiles: [{ x: 5, y: 3 }], open: false };
    expect(objectsWith({})).toEqual([{ ...safe, open: false }, other]);
    expect(objectsWith({ flags: ['safeOpen'] })).toEqual([{ ...safe, open: true }, other]);
  });

  it('says only that a player is looking at something', () => {
    const before = viewForTv(game, lobby, room, info);
    const view = viewForTv({ ...game, inspecting: { p3: 'table' } }, lobby, room, info);
    const [kuba, ola] = before.players;
    expect(view).toEqual({ ...before, players: [kuba, { ...ola, looking: true }] });
  });

  it('keeps an absent player in their place, without a tile and without the time of the loss', () => {
    const without = markAbsent(lobby, 'p2', 5000);
    const left = gameAfterLobbyChange({ ...game, inspecting: { p2: 'table' } }, without, room, 0, 0);
    if (left === null) throw new Error('the game has ended');
    expect(viewForTv(left, without, room, info).players).toEqual([
      { id: 'p2', name: 'Kuba', elf: 'keenEar', connected: false, tile: null, looking: false },
      { id: 'p3', name: 'Ola', elf: 'strongman', connected: true, tile: { x: 0, y: 2 }, looking: false },
    ]);
  });

  it('has the number and the name of the room while it is played and after its end, and of no other room', () => {
    const second = { number: 2, name: { pl: 'Drugi', en: 'Second' }, now: 0 };
    const playing = viewForTv(game, lobby, room, second);
    const done = viewForTv(
      { ...game, completed: { durationMs: 1, title: info.name, walkingSince: null } },
      lobby,
      room,
      {
        ...second,
        hasNextRoom: true,
      },
    );
    for (const view of [playing, done]) {
      expect(view.room).toEqual({
        id: 'test-room',
        cols: 8,
        rows: 7,
        tileWidth: 96,
        number: 2,
        name: second.name,
      });
    }
    expect(JSON.stringify(playing).match(/"pl"/g)).toHaveLength(1);
  });

  it.each([
    [0, 0],
    [65_000, 65_000],
    [65_000.9, 65_000],
    [-5, 0],
  ])('has the time since the opening of the room at %d ms: %d ms', (now, elapsedMs) => {
    expect(viewForTv(game, lobby, room, { ...info, now })).toMatchObject({ scene: 'room', elapsedMs });
    const later = { ...game, startedAt: 1000 };
    expect(viewForTv(later, lobby, room, { ...info, now: now + 1000 })).toMatchObject({ elapsedMs });
  });

  it('sends the count of mistakes in an open room', () => {
    expect(viewForTv(game, lobby, room, info)).toMatchObject({ mistakes: 0 });
    expect(viewForTv({ ...game, mistakes: 3 }, lobby, room, info)).toMatchObject({ mistakes: 3 });
  });

  it('has no count of mistakes after the end', () => {
    const over: GameState = {
      ...game,
      mistakes: 2,
      completed: { durationMs: 5000, title: info.name, walkingSince: null },
    };
    expect(viewForTv(over, lobby, room, { ...info, now: 9000 })).not.toHaveProperty('mistakes');
  });

  it('has no time after the end, because the card has its own', () => {
    const over: GameState = {
      ...game,
      completed: { durationMs: 5000, title: info.name, walkingSince: null },
    };
    expect(viewForTv(over, lobby, room, { ...info, now: 9000 })).not.toHaveProperty('elapsedMs');
  });

  describe('of a completed room', () => {
    const title = { pl: 'Otwarte!', en: 'It is open!' };
    const overAfter = (durationMs: number): GameState => ({
      ...game,
      completed: { durationMs, title, walkingSince: null },
    });

    it('is the room with the title, the time and the host', () => {
      expect(viewForTv(overAfter(161_999), lobby, room, info)).toEqual({
        ...viewForTv(game, lobby, room, info),
        // `toEqual` takes a field that is `undefined` as missing: the card has no time of its own.
        elapsedMs: undefined,
        mistakes: undefined,
        ...{ scene: 'roomDone', title, seconds: 161, hostId: 'p2' },
        ...{ hasNextRoom: false, totalSeconds: null, ending: null },
      });
    });

    it('has the ending of the story only in the last room', () => {
      const ending = [{ pl: 'Sanie lecą.', en: 'The sleigh flies.' }];
      const over = overAfter(1000);
      if (over.completed === null) throw new Error('the room is not completed');
      const end = { ...over, completed: { ...over.completed, ending } };
      expect(viewForTv(end, lobby, room, info)).toMatchObject({ scene: 'roomDone', ending });
      const notLast = viewForTv(end, lobby, room, { ...info, hasNextRoom: true });
      expect(notLast).toMatchObject({ scene: 'roomDone', ending: null });
      expect(JSON.stringify(notLast)).not.toContain('Sanie');
    });

    it('has nothing of an ending before the end', () => {
      const ending = [{ pl: 'Sanie lecą.', en: 'The sleigh flies.' }];
      const way = { conditions: [], effects: [{ type: 'completeRoom', title, ending }] };
      const bell = { id: 'bell', look: 'present', tiles: [{ x: 3, y: 3 }], blocks: true, rules: [way] };
      const { cols, rows, tileWidth, startTiles } = room;
      const last = parseRoom('last', { cols, rows, tileWidth, startTiles, objects: [bell] });
      const view = viewForTv(game, lobby, last, info);
      expect(view).not.toHaveProperty('ending');
      expect(JSON.stringify(view)).not.toContain('Sanie');
    });

    it('says whether there is a next room', () => {
      expect(viewForTv(overAfter(1000), lobby, room, { ...info, hasNextRoom: true })).toMatchObject({
        hasNextRoom: true,
      });
      expect(viewForTv(overAfter(1000), lobby, room, { ...info, hasNextRoom: false })).toMatchObject({
        hasNextRoom: false,
      });
    });

    it('says that the game is saved only when it is and there is a next room', () => {
      const over = overAfter(1000);
      expect(viewForTv(over, lobby, room, { ...info, hasNextRoom: true, saved: true })).toMatchObject({
        saved: true,
      });
      expect(viewForTv(over, lobby, room, { ...info, hasNextRoom: true })).not.toHaveProperty('saved');
      expect(viewForTv(over, lobby, room, { ...info, hasNextRoom: false, saved: true })).not.toHaveProperty(
        'saved',
      );
      expect(viewForTv(game, lobby, room, { ...info, hasNextRoom: true, saved: true })).not.toHaveProperty(
        'saved',
      );
    });

    it.each([
      ['in the first room', [], 200_999, null],
      ['after a room before it', [161], 200_999, 361],
      ['after two', [161, 200], 999, 361],
      ['after a room of 0 seconds', [0], 0, 0],
    ])('has the sum of the rounded times %s', (_case, earlierSeconds, durationMs, totalSeconds) => {
      const view = viewForTv({ ...overAfter(durationMs), earlierSeconds }, lobby, room, info);
      expect(view).toMatchObject({ totalSeconds });
    });

    it.each([
      [0, 0],
      [999, 0],
      [1000, 1],
      [4_530_000, 4530],
    ])('after %i ms has %i seconds', (durationMs, seconds) => {
      expect(viewForTv(overAfter(durationMs), lobby, room, info)).toMatchObject({ seconds });
    });

    it('keeps the players who are napping, and has no host when all are', () => {
      const first = markAbsent(lobby, 'p2', 0);
      const left = gameAfterLobbyChange(overAfter(1000), first, room, 0, 0);
      if (left === null) throw new Error('the game has ended');
      const view = viewForTv(left, first, room, info);
      expect(view).toMatchObject({ scene: 'roomDone', hostId: 'p3' });
      expect(view.players.map(({ name, connected }) => [name, connected])).toEqual([
        ['Kuba', false],
        ['Ola', true],
      ]);
      const nobody = markAbsent(first, 'p3', 0);
      expect(viewForTv(left, nobody, room, info)).toMatchObject({ hostId: null });
    });
  });
});

describe('items on the tv', () => {
  const players = playing('tiny', 'strongman');
  const items = {
    parcelA: { object: 'table', nth: 1 },
    presentRed: { elf: 'tiny' },
    decoy: { tile: { x: 7, y: 6 } },
  } as const;
  const carried = gameWith(players, { items });
  const expected = [
    { look: 'parcel', color: null, hasLabel: false, at: { tile: { x: 3, y: 4 } } },
    { look: 'parcel', color: null, hasLabel: true, at: items.parcelA },
    { look: 'present', color: 'red', hasLabel: false, at: items.presentRed },
    { look: 'present', color: 'blue', hasLabel: false, at: { tile: { x: 5, y: 4 } } },
    { look: 'parcel', color: null, hasLabel: false, at: items.decoy },
  ];

  it('are where they are, in the order of the file', () => {
    expect(viewForTv(carried, players, itemRoom, info).items).toEqual(expected);
  });

  it('stay there after the end', () => {
    const completed = { durationMs: 0, title: { pl: 'Koniec', en: 'The end' }, walkingSince: null };
    expect(viewForTv({ ...carried, completed }, players, itemRoom, info)).toMatchObject({
      scene: 'roomDone',
      items: expected,
    });
  });

  it('have no id, name or label, and nothing about the places', () => {
    const sent = JSON.stringify(viewForTv(carried, players, itemRoom, info));
    for (const secret of ['parcelA', 'presentRed', 'decoy', 'Parcel', 'To the table', 'waitsFor', 'Full']) {
      expect(sent).not.toContain(secret);
    }
  });
});

describe('viewForTv of a dark room', () => {
  const players = playing('tiny', 'strongman');
  const inTheHands = { tiles: { tiny: AT.lever }, items: { lamp: { elf: 'tiny' } } } as const;

  it.each([
    ['easy', 3],
    ['normal', 2.5],
    ['hard', 2],
  ] as const)('says that it is dark, and how far the lantern lights on %s', (level, radius) => {
    const cellar = darkRoom(level);
    const lying = viewForTv(gameWith(players, {}, cellar), players, cellar, info);
    expect(lying).toHaveProperty('dark', true);
    const lantern = { look: 'lantern', color: null, hasLabel: true, radius };
    expect(lying.items[0]).toEqual({ ...lantern, at: { tile: LANTERN_TILE } });
    expect(lying.items[1]).not.toHaveProperty('radius');
    const carried = viewForTv(gameWith(players, inTheHands, cellar), players, cellar, info);
    expect(carried.items[0]).toEqual({ ...lantern, at: { elf: 'tiny' } });
  });

  it('says nothing about the dark when the flag is set', () => {
    const cellar = darkRoom();
    const view = viewForTv(
      gameWith(players, { ...inTheHands, flags: ['lampsOn'] }, cellar),
      players,
      cellar,
      info,
    );
    expect(view).not.toHaveProperty('dark');
    expect(view.items[0]).toEqual({ look: 'lantern', color: null, hasLabel: true, at: { elf: 'tiny' } });
  });

  it('never has these fields in another room', () => {
    const view = viewForTv(gameWith(players), players, itemRoom, info);
    expect(view).not.toHaveProperty('dark');
    expect(JSON.stringify(view)).not.toContain('radius');
  });
});
