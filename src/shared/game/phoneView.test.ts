import { describe, expect, it } from 'vitest';
import { createLobby, markAbsent, type LobbyState } from '../lobby/lobby';
import { viewForPlayer } from '../lobby/views';
import { roomNow } from '../rooms/placedRoom';
import { parseRoom } from '../rooms/room';
import { ACTION_NAMES, actionNameOf, deedAt } from './deeds';
import { gameAfterLobbyChange, type GameState } from './gameState';
import { viewForPhone } from './phoneView';
import { freeTiles } from './testFloor';
import { PLATES, both, gameWith, itemRoom, playing, type Changes } from './testItemRoom';

const lobby: LobbyState = {
  ...createLobby('MRÓZ'),
  players: [
    { id: 'p1', name: 'Ola', elf: 'strongman', ready: true, absentSince: null },
    { id: 'p2', name: 'Kuba', elf: 'tiny', ready: true, absentSince: null },
  ],
  started: true,
};

const tableName = { pl: 'Stół', en: 'Table' };
const note = {
  title: { pl: 'Kartka', en: 'Note' },
  lines: [{ text: { pl: 'Kod zaczyna się od:', en: 'The code starts with:' }, crossedOut: false }],
  digit: { value: 4, place: 1, of: 4 },
};
const lampName = { pl: 'Lampa', en: 'Lamp' };
const line = (pl: string, en: string) => ({ text: { pl, en }, crossedOut: false });
const dark = { title: lampName, lines: [line('Ciemno.', 'It is dark.')] };
const bright = { title: lampName, lines: [line('Świeci!', 'It shines!')] };
const onlyTiny = { title: lampName, lines: [line('Pomoże Mały.', 'Tiny can help.')], helper: 'tiny' };

const room = parseRoom('test-room', {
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
  objects: [
    {
      id: 'desk',
      look: 'table',
      tiles: [{ x: 2, y: 2 }],
      blocks: true,
      name: tableName,
      closeUps: [{ conditions: [], ...note }],
    },
    {
      id: 'lamp',
      look: 'safe',
      tiles: [{ x: 7, y: 6 }],
      blocks: true,
      rules: [{ conditions: [], effects: [{ type: 'setFlag', flag: 'lampOn' }] }],
      name: lampName,
      closeUps: [
        { conditions: [{ type: 'flag', flag: 'lampOn' }], ...bright },
        { conditions: [{ type: 'skill', elf: 'tiny' }], ...dark },
        { conditions: [], ...onlyTiny },
      ],
    },
  ],
});

const toast = { number: 2, text: { pl: 'Zamknięte.', en: 'Locked.' } };
/** p1 is next to the desk, p2 next to the lamp. */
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
  tiles: { strongman: { x: 2, y: 1 }, tiny: { x: 7, y: 5 } },
  absentTiles: {},
  movedTiles: {},
  flags: [],
  toasts: { p1: toast },
  inspecting: {},
};
const NOTHING = {
  ...{ toast: null, nearby: null, closeUp: null, plate: null },
  ...{ carrying: null, itemHere: null, action: 'use', hasNextRoom: false },
};

describe('viewForPhone', () => {
  it('says only after the end that there is a next room', () => {
    const over = { ...game, completed: { durationMs: 0, title: tableName, walkingSince: null } };
    const hasNextRoom = (state: GameState | null, isThere: boolean) =>
      viewForPhone(state, lobby, 'p1', room, isThere).hasNextRoom;
    expect(hasNextRoom(over, true)).toBe(true);
    expect(hasNextRoom(over, false)).toBe(false);
    expect(hasNextRoom(game, true)).toBe(false);
    expect(hasNextRoom(null, true)).toBe(false);
  });

  it('is the view of the lobby with nothing more away from everything', () => {
    const away = { ...game, tiles: { strongman: { x: 4, y: 4 } } };
    expect(viewForPhone(away, lobby, 'p2', room)).toEqual({ ...viewForPlayer(lobby, 'p2'), ...NOTHING });
    expect(viewForPhone(away, lobby, 'p1', room)).toEqual({
      ...viewForPlayer(lobby, 'p1'),
      ...NOTHING,
      toast,
    });
  });

  it('names only the object next to the own elf, without what is on it', () => {
    const view = viewForPhone(game, lobby, 'p1', room);
    expect(view).toEqual({ ...viewForPlayer(lobby, 'p1'), ...NOTHING, toast, nearby: tableName });
    const sent = JSON.stringify(view);
    for (const secret of ['Kartka', 'Note', 'Kod zaczyna', 'The code', 'digit', '"value":4']) {
      expect(sent).not.toContain(secret);
    }
  });

  it('names a moved object where it is now', () => {
    const nearbyAt = (tile: { x: number; y: number }) =>
      viewForPhone(
        { ...game, tiles: { strongman: tile }, movedTiles: { desk: { x: 4, y: 3 } } },
        lobby,
        'p1',
        room,
      ).nearby;
    expect(nearbyAt({ x: 4, y: 4 })).toEqual(tableName);
    expect(nearbyAt({ x: 2, y: 1 })).toBeNull();
  });

  it('has the open close-up of this player, and not its conditions', () => {
    expect(viewForPhone({ ...game, inspecting: { p1: 'desk' } }, lobby, 'p1', room)).toEqual({
      ...viewForPlayer(lobby, 'p1'),
      ...NOTHING,
      toast,
      nearby: tableName,
      closeUp: { look: 'table', open: false, ...note, helper: null, keypad: null },
    });
  });

  it('never has the message or the close-up of another player', () => {
    const view = viewForPhone({ ...game, inspecting: { p1: 'desk' } }, lobby, 'p2', room);
    expect(view).toEqual({ ...viewForPlayer(lobby, 'p2'), ...NOTHING, nearby: lampName });
  });

  it('shows the first close-up that fits the elf and the flags now', () => {
    const tiles = { strongman: { x: 6, y: 6 }, tiny: { x: 7, y: 5 } };
    const looking: GameState = { ...game, tiles, inspecting: { p1: 'lamp', p2: 'lamp' } };
    const shown = (state: GameState, id: string) => viewForPhone(state, lobby, id, room).closeUp;
    const look = { look: 'safe', open: false, digit: null, keypad: null };
    expect(shown(looking, 'p1')).toEqual({ ...look, ...onlyTiny });
    expect(shown(looking, 'p2')).toEqual({ ...look, ...dark, helper: null });
    const lit = { ...looking, flags: ['lampOn'] };
    expect(shown(lit, 'p1')).toEqual({ ...look, ...bright, helper: null });
    expect(shown(lit, 'p2')).toEqual({ ...look, ...bright, helper: null });
  });

  it('changes an open "not for you" while the elf with the skill is away', () => {
    const tiles = { strongman: { x: 6, y: 6 }, tiny: { x: 7, y: 5 } };
    const looking: GameState = { ...game, tiles, inspecting: { p1: 'lamp' } };
    const look = { look: 'safe', open: false, digit: null, keypad: null };
    expect(viewForPhone(looking, lobby, 'p1', room).closeUp).toEqual({ ...look, ...onlyTiny });

    const without = markAbsent(lobby, 'p2', 0);
    const left = gameAfterLobbyChange(looking, without, room, 0, 0);
    expect(viewForPhone(left, without, 'p1', room).closeUp).toEqual({ ...look, ...dark, helper: null });

    const back = gameAfterLobbyChange(left, lobby, room, 0, 0);
    expect(viewForPhone(back, lobby, 'p1', room).closeUp).toEqual({ ...look, ...onlyTiny });
  });

  it('has nothing private for an absent player', () => {
    const changed = markAbsent(lobby, 'p1', 0);
    const after = gameAfterLobbyChange({ ...game, inspecting: { p1: 'desk' } }, changed, room, 0, 0);
    expect(viewForPhone(after, changed, 'p1', room)).toMatchObject(NOTHING);
  });

  it('has nothing private before Start', () => {
    expect(viewForPhone(null, { ...lobby, started: false }, 'p1', room)).toMatchObject(NOTHING);
  });
});

describe('a completed room', () => {
  const completed = { durationMs: 161_999, title: { pl: 'Otwarte!', en: 'It is open!' }, walkingSince: null };
  /** The message and the close-up can only be left over by mistake. */
  const over: GameState = { ...game, inspecting: { p1: 'desk' }, completed };

  it('says that a film comes only after the end of a last room with an ending', () => {
    const ending = [{ pl: 'Sanie lecą.', en: 'The sleigh flies.' }];
    const last = { ...over, completed: { ...completed, ending } };
    for (const id of ['p1', 'p2']) {
      expect(viewForPhone(last, lobby, id, room)).toEqual({
        ...viewForPlayer(lobby, id),
        ...NOTHING,
        ...{ screen: 'done', film: true },
      });
    }
    const walking = { ...last, completed: { ...last.completed, walkingSince: 9000 } };
    const others = [
      viewForPhone(over, lobby, 'p1', room),
      viewForPhone(last, lobby, 'p1', room, true),
      viewForPhone(walking, lobby, 'p1', room),
      viewForPhone(game, lobby, 'p1', room),
      viewForPhone(null, lobby, 'p1', room),
    ];
    for (const view of others) expect(view).not.toHaveProperty('film');
  });

  it('is the end for everybody, with nothing from the room', () => {
    for (const id of ['p1', 'p2']) {
      expect(viewForPhone(over, lobby, id, room)).toEqual({
        ...viewForPlayer(lobby, id),
        ...NOTHING,
        screen: 'done',
      });
    }
  });

  it('is the screen of the walk for everybody once the host has set off, with nothing to press', () => {
    const walking = { ...over, completed: { ...completed, walkingSince: 9000 } };
    for (const id of ['p1', 'p2']) {
      expect(viewForPhone(walking, lobby, id, room, true)).toEqual({
        ...viewForPlayer(lobby, id),
        ...NOTHING,
        screen: 'onTheWay',
      });
    }
  });

  it('is the end also for a player who comes back, and the next player is the host until then', () => {
    const without = markAbsent(lobby, 'p1', 0);
    const left = gameAfterLobbyChange(over, without, room, 0, 0);
    expect(viewForPhone(left, without, 'p2', room)).toMatchObject({ screen: 'done', isHost: true });
    const back = gameAfterLobbyChange(left, lobby, room, 0, 0);
    expect(viewForPhone(back, lobby, 'p1', room)).toMatchObject({ screen: 'done', isHost: true });
    expect(viewForPhone(back, lobby, 'p2', room)).toMatchObject({ isHost: false, hostName: 'Ola' });
  });
});

describe('a plate under the elf', () => {
  const { id, ...file } = room;
  const withPlates = parseRoom(id, {
    ...{ ...file, drawnCodes: {} },
    objects: [
      {
        ...{ id: 'desk', look: 'table', tiles: [{ x: 2, y: 2 }], blocks: true, name: tableName },
        closeUps: [{ conditions: [], ...note }],
      },
    ],
    plates: [
      {
        ...{ id: 'power', way: { holdSeconds: 3 }, flag: 'lightOn', message: lampName },
        // The first one is next to the desk.
        tiles: [
          { x: 2, y: 1 },
          { x: 7, y: 3 },
        ],
        needed: { 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 },
      },
    ],
  });
  const onPlate: GameState = { ...game, plates: { power: { steps: [0, null], secondsLeft: null } } };
  const plate = { occupied: 1, needed: 2, goneOut: false };

  it('is there together with the object next to the elf, only for this player', () => {
    expect(viewForPhone(onPlate, lobby, 'p1', withPlates)).toEqual({
      ...viewForPlayer(lobby, 'p1'),
      ...{ ...NOTHING, toast, nearby: tableName, plate },
    });
    expect(viewForPhone(onPlate, lobby, 'p2', withPlates).plate).toBeNull();
  });

  it('is not there after the end and on the way', () => {
    const completed = { durationMs: 0, title: tableName, walkingSince: null };
    for (const walkingSince of [null, 9000]) {
      const over = { ...onPlate, completed: { ...completed, walkingSince } };
      expect(viewForPhone(over, lobby, 'p1', withPlates).plate).toBeNull();
    }
  });
});

describe('a close-up with a keypad', () => {
  const name = { pl: 'Sejf', en: 'Safe' };
  const type = line('Wpisz 3 cyfry.', 'Type 3 digits.');
  const hears = line('Słyszysz 3 zapadki.', 'You hear 3 clicks.');
  const keypad = { code: '071', flag: 'safeOpen', message: { pl: 'Klik!', en: 'Click!' } };
  const { id, ...file } = room;
  const vault = parseRoom(id, {
    ...file,
    drawnCodes: {},
    objects: [
      {
        ...{ id: 'box', look: 'safe', tiles: [{ x: 2, y: 2 }], blocks: true, name },
        openWhen: 'safeOpen',
        closeUps: [
          {
            conditions: [{ type: 'flag', flag: 'safeOpen' }],
            title: name,
            lines: [line('Pusty.', 'Empty.')],
          },
          { conditions: [{ type: 'skill', elf: 'keenEar' }], title: name, lines: [type, hears], keypad },
          { conditions: [], title: name, lines: [type], keypad },
        ],
      },
    ],
  });
  const typing: GameState = {
    ...game,
    toasts: {},
    tiles: { strongman: { x: 2, y: 1 }, keenEar: { x: 1, y: 2 } },
    inspecting: { p1: 'box', p2: 'box' },
    wrongCodes: { p2: 2 },
  };
  const withEar: LobbyState = {
    ...lobby,
    players: lobby.players.map((player) => (player.id === 'p2' ? { ...player, elf: 'keenEar' } : player)),
  };

  it('says how many digits it takes and how many codes of this player were wrong', () => {
    expect(viewForPhone(typing, withEar, 'p1', vault).closeUp).toEqual({
      ...{ look: 'safe', open: false, title: name, lines: [type], digit: null, helper: null },
      keypad: { length: 3, wrongCodes: 0 },
    });
    expect(viewForPhone(typing, withEar, 'p2', vault).closeUp?.keypad).toEqual({ length: 3, wrongCodes: 2 });
  });

  it('has the sentence of the Keen Ear only for this elf, and for everybody when nobody plays her', () => {
    const linesOf = (state: GameState, players: LobbyState, id: string) =>
      viewForPhone(state, players, id, vault).closeUp?.lines;
    expect(linesOf(typing, withEar, 'p1')).toEqual([type]);
    expect(linesOf(typing, withEar, 'p2')).toEqual([type, hears]);
    const { strongman } = typing.tiles;
    const withoutEar = { ...typing, tiles: { ...(strongman && { strongman }), tiny: { x: 1, y: 2 } } };
    for (const id of ['p1', 'p2']) expect(linesOf(withoutEar, lobby, id)).toEqual([type, hears]);
  });

  it('is open and without a keypad after the flag', () => {
    const opened = { ...typing, flags: ['safeOpen'] };
    for (const id of ['p1', 'p2']) {
      expect(viewForPhone(opened, withEar, id, vault).closeUp).toMatchObject({ open: true, keypad: null });
    }
  });

  it('never has the code, whatever the flags, the elf and the wrong codes are', () => {
    for (const flags of [[], ['safeOpen']]) {
      for (const players of [lobby, withEar]) {
        for (const wrongCodes of [{}, { p1: 1, p2: 5 }]) {
          for (const id of ['p1', 'p2']) {
            const sent = JSON.stringify(viewForPhone({ ...typing, flags, wrongCodes }, players, id, vault));
            for (const secret of ['071', '"code"', 'safeOpen', 'Klik']) expect(sent).not.toContain(secret);
          }
        }
      }
    }
  });
});

describe('items on the phone', () => {
  // p1 is Tiny, p2 the Strongman.
  const players = playing('tiny', 'strongman');
  const held = { elf: 'tiny' } as const;
  const viewAt = (x: number, y: number, changes: Changes = {}, id = 'p1') =>
    viewForPhone(gameWith(players, { ...changes, tiles: { tiny: { x, y } } }), players, id, itemRoom);
  const empty = { carrying: null, itemHere: null, action: 'use' };

  it('are nothing away from them', () => {
    expect(viewAt(8, 3)).toMatchObject(empty);
  });

  it('have only a name on the floor', () => {
    const view = viewAt(2, 4);
    expect(view).toMatchObject({ ...empty, itemHere: both('Parcel'), action: 'pickUp' });
    expect(JSON.stringify(view)).not.toContain('To the table');
  });

  it('have a name and a label in the hands, only for this player', () => {
    const carrying = { name: both('Parcel'), label: both('To the table') };
    expect(viewAt(8, 3, { items: { parcelA: held } })).toMatchObject({
      ...empty,
      ...{ carrying, action: 'putDown' },
    });
    expect(viewAt(8, 3, { items: { decoy: held } }).carrying).toEqual({
      name: both('Other parcel'),
      label: null,
    });
    const other = JSON.stringify(viewAt(8, 3, { items: { parcelA: held } }, 'p2'));
    expect(other).not.toContain('Parcel');
    expect(other).not.toContain('To the table');
  });

  it('do not hide what is next to the elf', () => {
    expect(viewAt(8, 1, { items: { parcelA: held } })).toMatchObject({
      carrying: { name: both('Parcel') },
      nearby: both('Safe'),
    });
    expect(viewAt(8, 1, { items: { parcelA: { tile: { x: 8, y: 1 } } } })).toMatchObject({
      itemHere: both('Parcel'),
      nearby: both('Safe'),
    });
  });

  it('are called the same at the right and at a wrong place', () => {
    expect(viewAt(1, 3, { items: { parcelA: held } }).action).toBe('putDown');
    expect(viewAt(1, 3, { items: { decoy: held } }).action).toBe('putDown');
    expect(viewAt(PLATES[0].x, PLATES[0].y, { items: { decoy: held } }).action).toBe('putDown');
    expect(viewAt(0, 5, { items: { decoy: held } }).action).toBe('use');
  });

  it('name the button after what it will do, on every tile and with every item in the hands', () => {
    // The door is also a place: with its key Action gives the key instead of reading the sign.
    expect(viewAt(5, 1, { items: { key: held } }).action).toBe('putDown');
    expect(viewAt(5, 1, { items: { parcelA: held } }).action).toBe('putDown');
    expect(viewAt(5, 1, { items: { key: held }, flags: ['doorFull'] }).action).toBe('putDown');
    const names = new Set<string>();
    const now = roomNow(itemRoom, { movedTiles: {}, flags: [], seed: 0 });
    for (const items of [{}, ...itemRoom.items.map(({ id }) => ({ [id]: held }))]) {
      for (const tile of freeTiles(now)) {
        const game = gameWith(players, { items, tiles: { tiny: tile } });
        const { action } = viewForPhone(game, players, 'p1', itemRoom);
        expect(action, JSON.stringify([items, tile])).toBe(
          actionNameOf(deedAt(game, itemRoom, 'tiny', tile)),
        );
        names.add(action);
      }
    }
    expect([...names].sort()).toEqual([...ACTION_NAMES].sort());
  });

  it('are not there after the end, on the way and before Start', () => {
    const completed = { durationMs: 0, title: tableName, walkingSince: null };
    const carrying = gameWith(players, { items: { parcelA: held } });
    for (const walkingSince of [null, 9000]) {
      const over = { ...carrying, completed: { ...completed, walkingSince } };
      expect(viewForPhone(over, players, 'p1', itemRoom)).toMatchObject(empty);
    }
    expect(viewForPhone(null, players, 'p1', itemRoom)).toMatchObject(empty);
  });
});
