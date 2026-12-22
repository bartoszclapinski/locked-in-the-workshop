import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  PROTOCOL_VERSION,
  parsePhoneMessage,
  parseServerMessage,
  type PhoneMessage,
  type ServerMessage,
} from './protocol';

const phoneView: ServerMessage = {
  v: 0,
  t: 'phoneView',
  screen: 'chooseElf',
  elf: 'strongman',
  takenElves: [{ elf: 'tiny', name: 'Kuba' }],
  isHost: false,
  hostName: 'Kuba',
  canStart: false,
  waitingFor: ['Ola', 'Kuba'],
  level: 'normal',
  toast: null,
  nearby: null,
  closeUp: null,
  plate: null,
  carrying: null,
  itemHere: null,
  action: 'use',
  hasNextRoom: false,
};

const tableName = { pl: 'Stół z kartką', en: 'Table with a note' };
const closeUp = {
  look: 'table',
  open: false,
  title: { pl: 'Lista na dziś', en: 'To do today' },
  lines: [
    { text: { pl: '1. Zapakować', en: '1. Wrap' }, crossedOut: true },
    { text: { pl: '2. Schować', en: '2. Hide' }, crossedOut: false },
  ],
  digit: { value: 4, place: 1, of: 4 },
  helper: null,
  keypad: null,
} as const;
const withKeypad = { ...closeUp, look: 'safe', digit: null, keypad: { length: 4, wrongCodes: 0 } } as const;

const tvView: ServerMessage = {
  v: 0,
  t: 'tvView',
  scene: 'room',
  room: {
    id: 'packing-room-v1',
    cols: 8,
    rows: 7,
    tileWidth: 96,
    number: 1,
    name: { pl: 'Pakowalnia', en: 'Packing Room' },
  },
  players: [
    { id: 'p1', name: 'Ola', elf: 'strongman', connected: true, tile: { x: 4, y: 0 }, looking: false },
    { id: 'p2', name: 'Kuba', elf: 'tiny', connected: false, tile: null, looking: false },
  ],
  objects: [
    {
      id: 'table',
      look: 'table',
      tiles: [
        { x: 5, y: 2 },
        { x: 6, y: 2 },
      ],
      open: false,
    },
  ],
  plates: [],
  items: [],
  elapsedMs: 65_000,
  mistakes: 0,
};

const tvPlates = {
  plates: [
    { tile: { x: 1, y: 2 }, state: 'occupied' },
    { tile: { x: 6, y: 2 }, state: 'occupied' },
    { tile: { x: 6, y: 5 }, state: 'dark' },
  ],
  progress: { occupied: 2, needed: 2, sameTime: false, secondsLeft: 3 },
} as const;
const tvItems = [
  { look: 'parcel', color: null, hasLabel: true, at: { tile: { x: 3, y: 4 } } },
  { look: 'present', color: 'red', hasLabel: false, at: { elf: 'strongman' } },
  { look: 'present', color: 'purple', hasLabel: false, at: { object: 'table', nth: 5 } },
  { look: 'parcel', color: null, hasLabel: false, at: { object: 'table', nth: 0 } },
] as const;
const carrying = {
  name: { pl: 'Paczka', en: 'Parcel' },
  label: { pl: 'Na stół', en: 'To the table' },
};
const phonePlate = { occupied: 1, needed: 2, goneOut: false };

const savedGame = { nextRoom: { pl: 'Kotłownia', en: 'Boiler Room' }, playOn: true };

const roomDone = {
  ...tvView,
  // The card has its own time; `toEqual` takes a field that is `undefined` as missing, and JSON leaves it out.
  elapsedMs: undefined,
  mistakes: undefined,
  scene: 'roomDone',
  title: { pl: 'Otwarte!', en: 'It is open!' },
  seconds: 161,
  hostId: 'p1',
  hasNextRoom: false,
  totalSeconds: null,
  ending: null,
} as const;

describe('parsePhoneMessage', () => {
  it('accepts a join and drops extra fields', () => {
    expect(parsePhoneMessage('{"v":0,"t":"join","room":"mroz","name":"Ola","isHost":true}')).toEqual({
      ok: true,
      msg: { v: 0, t: 'join', room: 'mroz', name: 'Ola' },
    });
  });

  it.each(['abc', ''])('accepts a join with the token %j', (sessionToken) => {
    const msg = { v: 0, t: 'join', room: 'MROZ', name: '', sessionToken };
    expect(parsePhoneMessage(JSON.stringify(msg))).toEqual({ ok: true, msg });
  });

  it.each([5, null, {}, ['abc']])('rejects a join with the token %j', (sessionToken) => {
    const msg = { v: 0, t: 'join', room: 'MROZ', name: 'Ola', sessionToken };
    expect(parsePhoneMessage(JSON.stringify(msg))).toEqual({
      ok: false,
      reason: 'invalid field sessionToken in join',
    });
  });

  it('accepts an empty name, which is a bad name and not a bad message', () => {
    expect(parsePhoneMessage('{"v":0,"t":"join","room":"","name":""}').ok).toBe(true);
  });

  it.each<PhoneMessage>([
    { v: 0, t: 'chooseElf', elf: 'runeReader' },
    { v: 0, t: 'ready', ready: true },
    { v: 0, t: 'ready', ready: false },
    { v: 0, t: 'start' },
    { v: 0, t: 'chooseLevel', level: 'easy' },
    { v: 0, t: 'chooseLevel', level: 'normal' },
    { v: 0, t: 'chooseLevel', level: 'hard' },
    { v: 0, t: 'chooseGame', playOn: true },
    { v: 0, t: 'chooseGame', playOn: false },
    { v: 0, t: 'move', dir: 'ne' },
    { v: 0, t: 'move', dir: 'se' },
    { v: 0, t: 'move', dir: 'sw' },
    { v: 0, t: 'move', dir: 'nw' },
    { v: 0, t: 'action' },
    { v: 0, t: 'inspect' },
    { v: 0, t: 'closePanel' },
    { v: 0, t: 'playAgain' },
    { v: 0, t: 'nextRoom' },
    { v: 0, t: 'keypad', digits: '4719' },
    { v: 0, t: 'keypad', digits: '0' },
    { v: 0, t: 'keypad', digits: '012345' },
  ])('accepts %o and drops extra fields', (msg) => {
    expect(parsePhoneMessage(JSON.stringify({ ...msg, playerId: 'p1' }))).toEqual({ ok: true, msg });
  });

  it.each([undefined, null, 4719, '', '1234567', '47a9', '47 9', [['4', '7']]])(
    'rejects a keypad with the digits %j and does not repeat them',
    (digits) => {
      expect(parsePhoneMessage(JSON.stringify({ v: 0, t: 'keypad', digits }))).toEqual({
        ok: false,
        reason: 'invalid field digits in keypad',
      });
    },
  );

  it.each([undefined, null, '', 'Hard', 'medium', 3, ['hard']])('rejects the level %j', (level) => {
    expect(parsePhoneMessage(JSON.stringify({ v: 0, t: 'chooseLevel', level }))).toEqual({
      ok: false,
      reason: 'invalid field level in chooseLevel',
    });
  });

  it.each([undefined, null, '', 'true', 0, 1, [true]])('rejects the choice of a game %j', (playOn) => {
    expect(parsePhoneMessage(JSON.stringify({ v: 0, t: 'chooseGame', playOn }))).toEqual({
      ok: false,
      reason: 'invalid field playOn in chooseGame',
    });
  });

  it.each([
    ['chooseElf without an elf', '{"v":0,"t":"chooseElf"}'],
    ['chooseElf with an unknown elf', '{"v":0,"t":"chooseElf","elf":"santa"}'],
    ['chooseElf with null', '{"v":0,"t":"chooseElf","elf":null}'],
    ['ready without ready', '{"v":0,"t":"ready"}'],
    ['ready with a text', '{"v":0,"t":"ready","ready":"true"}'],
    ['move without dir', '{"v":0,"t":"move"}'],
    ['move with an unknown dir', '{"v":0,"t":"move","dir":"up"}'],
    ['move with null', '{"v":0,"t":"move","dir":null}'],
    ['move with a number', '{"v":0,"t":"move","dir":0}'],
    ['a join without a room', '{"v":0,"t":"join","name":"Ola"}'],
    ['a join without a name', '{"v":0,"t":"join","room":"MROZ"}'],
    ['a join with a number as the room', '{"v":0,"t":"join","room":5,"name":"Ola"}'],
    ['a join with a number as the name', '{"v":0,"t":"join","room":"MROZ","name":5}'],
    ['not JSON', 'not json'],
    ['null', 'null'],
    ['an array', '[1,2]'],
    ['a number', '42'],
    ['a string', '"join"'],
    ['unknown t', '{"v":0,"t":"dance"}'],
    ['missing t', '{"v":0,"id":1}'],
    ['missing v', '{"t":"join","room":"MROZ","name":"Ola"}'],
    ['v: 1', '{"v":1,"t":"join","room":"MROZ","name":"Ola"}'],
    ['v as string', '{"v":"0","t":"join","room":"MROZ","name":"Ola"}'],
    ['the removed ping', '{"v":0,"t":"ping","id":1}'],
    ['a server-only type', '{"v":0,"t":"welcome","playerId":"p1","name":"Ola"}'],
  ])('rejects %s', (_name, raw) => {
    const result = parsePhoneMessage(raw);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).not.toBe('');
  });
});

const tvMap = {
  v: 0,
  t: 'tvView',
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
    { elf: 'strongman', connected: true },
    { elf: 'tiny', connected: false },
  ],
} as const satisfies ServerMessage;

describe('parseServerMessage', () => {
  it.each<ServerMessage>([
    { v: 0, t: 'welcome', playerId: 'p1', name: 'Ola 2', sessionToken: 'abc' },
    { v: 0, t: 'error', code: 'replaced', message: 'x' },
    { v: 0, t: 'error', code: 'badMessage', message: 'unknown message type' },
    { v: 0, t: 'error', code: 'wrongRoom', message: 'x' },
    { v: 0, t: 'error', code: 'roomFull', message: 'x' },
    { v: 0, t: 'error', code: 'badName', message: 'x' },
    { v: 0, t: 'error', code: 'alreadyJoined', message: 'x' },
    { v: 0, t: 'error', code: 'elfTaken', message: 'x' },
    { v: 0, t: 'error', code: 'cannotStart', message: 'x' },
    { v: 0, t: 'error', code: 'gameStarted', message: 'x' },
    { v: 0, t: 'error', code: 'notAllowed', message: 'x' },
    {
      ...{ v: 0, t: 'lobbyInfo', room: 'MRÓZ', joinUrl: null, players: [] },
      ...{ hostId: null, canStart: false, level: 'normal' },
    },
    {
      ...{ v: 0, t: 'lobbyInfo', room: 'MRÓZ', joinUrl: null, players: [] },
      ...{ hostId: null, canStart: false, level: 'normal', savedGame },
    },
    {
      v: 0,
      t: 'lobbyInfo',
      room: 'MRÓZ',
      joinUrl: 'http://192.168.1.20:3000/phone/?room=MROZ',
      players: [
        { id: 'p1', name: 'Ola', elf: 'strongman', ready: true, connected: true },
        { id: 'p2', name: 'Kuba', elf: null, ready: false, connected: false },
      ],
      hostId: 'p1',
      canStart: false,
      level: 'hard',
    },
    phoneView,
    { ...phoneView, level: 'easy' },
    { ...phoneView, savedGame },
    { ...phoneView, savedGame: { ...savedGame, playOn: false } },
    {
      ...phoneView,
      screen: 'lobby',
      elf: null,
      takenElves: [],
      waitingFor: [],
      isHost: true,
      canStart: true,
    },
    { ...phoneView, screen: 'pad' },
    { ...phoneView, screen: 'pad', toast: { number: 1, text: 'nothingHere' } },
    { ...phoneView, screen: 'pad', toast: { number: 2, text: 'tryMagnifier' } },
    { ...phoneView, screen: 'pad', toast: { number: 3, text: 'moveCloser' } },
    { ...phoneView, screen: 'pad', nearby: tableName },
    { ...phoneView, screen: 'pad', nearby: tableName, closeUp },
    { ...phoneView, screen: 'pad', closeUp: { ...closeUp, digit: null, helper: 'tiny' } },
    { ...phoneView, screen: 'pad', closeUp: { ...closeUp, open: true } },
    { ...phoneView, screen: 'pad', closeUp: withKeypad },
    { ...phoneView, screen: 'pad', closeUp: { ...withKeypad, keypad: { length: 6, wrongCodes: 12 } } },
    { ...phoneView, screen: 'pad', toast: { number: 12, text: { pl: 'Zamknięte.', en: 'Locked.' } } },
    { ...phoneView, screen: 'pad', plate: phonePlate },
    { ...phoneView, screen: 'pad', plate: { occupied: 0, needed: 6, goneOut: true } },
    { ...phoneView, screen: 'pad', carrying, action: 'putDown' },
    { ...phoneView, screen: 'pad', carrying: { ...carrying, label: null }, itemHere: carrying.name },
    { ...phoneView, screen: 'pad', itemHere: carrying.name, action: 'pickUp' },
    { ...phoneView, screen: 'pad', toast: { number: 1, text: 'itFits' } },
    { ...phoneView, screen: 'pad', toast: { number: 1, text: 'cannotLieHere' } },
    { ...phoneView, screen: 'done' },
    { ...phoneView, screen: 'done', hasNextRoom: true },
    { ...phoneView, screen: 'onTheWay' },
    tvView,
    {
      ...tvView,
      plates: [tvPlates, { plates: [{ tile: { x: 0, y: 0 }, state: 'shining' }], progress: null }],
    },
    {
      ...tvView,
      plates: [
        {
          plates: (['out', 'done', 'dark'] as const).map((state, x) => ({ tile: { x, y: 0 }, state })),
          progress: { occupied: 0, needed: 1, sameTime: true, secondsLeft: null },
        },
      ],
    },
    { ...tvView, items: tvItems },
    { ...roomDone, items: tvItems },
    roomDone,
    { ...roomDone, seconds: 0, hostId: null },
    { ...roomDone, hasNextRoom: true, totalSeconds: 361 },
    { ...roomDone, hasNextRoom: true, saved: true },
    { ...roomDone, totalSeconds: 0 },
    { ...roomDone, ending: [roomDone.title] },
    { ...roomDone, ending: [roomDone.title, roomDone.title, roomDone.title] },
    tvMap,
    { ...tvMap, next: 2 },
  ])('accepts %o', (msg) => {
    expect(parseServerMessage(JSON.stringify(msg))).toEqual({ ok: true, msg });
  });

  it.each([
    ['welcome without a name', '{"v":0,"t":"welcome","playerId":"p1","sessionToken":"abc"}'],
    ['welcome without a playerId', '{"v":0,"t":"welcome","name":"Ola","sessionToken":"abc"}'],
    ['welcome without a token', '{"v":0,"t":"welcome","playerId":"p1","name":"Ola"}'],
    ['welcome with an empty token', '{"v":0,"t":"welcome","playerId":"p1","name":"Ola","sessionToken":""}'],
    ['the old welcome', '{"v":0,"t":"welcome","phoneNumber":1}'],
    ['the removed pong', '{"v":0,"t":"pong","id":7}'],
    ['the removed pinged', '{"v":0,"t":"pinged","phoneNumber":1}'],
    ['error with unknown code', '{"v":0,"t":"error","code":"oops","message":"x"}'],
    ['error without message', '{"v":0,"t":"error","code":"badMessage"}'],
    ['the removed status', '{"v":0,"t":"status","phones":0}'],
    ['wrong version', '{"v":1,"t":"welcome","playerId":"p1","name":"Ola","sessionToken":"abc"}'],
    ['a phone-only type', '{"v":0,"t":"join","room":"MROZ","name":"Ola"}'],
    ['not JSON', '{'],
  ])('rejects %s', (_name, raw) => {
    expect(parseServerMessage(raw).ok).toBe(false);
  });
});

/** A valid message with some fields changed; `undefined` removes a field. */
const parseChanged = (msg: object, changed: object) =>
  parseServerMessage(JSON.stringify({ ...msg, ...changed }));

describe('lobbyInfo', () => {
  const player = { id: 'p1', name: 'Ola', elf: 'tiny', ready: true, connected: true };
  const lobbyInfo = {
    v: 0,
    t: 'lobbyInfo',
    room: 'MRÓZ',
    joinUrl: null,
    players: [player],
    hostId: 'p1',
    canStart: false,
    level: 'normal',
  };

  it('loses extra fields', () => {
    const players = [{ ...player, secret: 1 }];
    expect(parseChanged(lobbyInfo, { players, secret: 1 })).toEqual({ ok: true, msg: lobbyInfo });
  });

  it.each([
    { room: '' },
    { joinUrl: undefined },
    { players: undefined },
    { players: [null] },
    { hostId: undefined },
    { hostId: '' },
    { hostId: 1 },
    { canStart: undefined },
    { canStart: 'yes' },
    { level: undefined },
    { level: 'Hard' },
    { level: null },
  ])('is rejected with %o', (changed) => {
    expect(parseChanged(lobbyInfo, changed).ok).toBe(false);
  });

  it.each([
    { id: undefined },
    { id: '' },
    { name: undefined },
    { name: '' },
    { elf: undefined },
    { elf: 'santa' },
    { elf: 5 },
    { ready: undefined },
    { ready: 'yes' },
    { ready: null },
    { connected: undefined },
    { connected: 'yes' },
    { connected: null },
  ])('is rejected with a player with %o', (changed) => {
    expect(parseChanged(lobbyInfo, { players: [{ ...player, ...changed }] }).ok).toBe(false);
  });
});

describe('phoneView', () => {
  it('loses extra fields', () => {
    const takenElves = [{ elf: 'tiny', name: 'Kuba', id: 'p2' }];
    expect(parseChanged(phoneView, { takenElves, secret: 1 })).toEqual({ ok: true, msg: phoneView });
    const toast = { number: 1, text: 'nothingHere' };
    expect(parseChanged(phoneView, { toast: { ...toast, object: 'crate' } })).toEqual({
      ok: true,
      msg: { ...phoneView, toast },
    });
    const { digit, lines } = closeUp;
    const talkative = {
      ...closeUp,
      conditions: [],
      digit: { ...digit, code: 4719 },
      lines: lines.map((line) => ({ ...line, secret: 1 })),
    };
    expect(parseChanged(phoneView, { closeUp: talkative })).toEqual({
      ok: true,
      msg: { ...phoneView, closeUp },
    });
    const careless = { ...withKeypad, keypad: { ...withKeypad.keypad, code: '4719', flag: 'safeOpen' } };
    expect(parseChanged(phoneView, { closeUp: careless })).toEqual({
      ok: true,
      msg: { ...phoneView, closeUp: withKeypad },
    });
  });

  it('says that the elf is in the dark, or has no such field', () => {
    const dark = { inDark: true, toast: { number: 1, text: 'tooDark' } };
    expect(parseChanged(phoneView, dark)).toEqual({ ok: true, msg: { ...phoneView, ...dark } });
    expect(JSON.stringify(parseChanged(phoneView, {}))).not.toContain('inDark');
  });

  it('says that the TV shows a film after the end, or has no such field', () => {
    const end = { screen: 'done', film: true };
    expect(parseChanged(phoneView, end)).toEqual({ ok: true, msg: { ...phoneView, ...end } });
    expect(JSON.stringify(parseChanged(phoneView, { screen: 'done' }))).not.toContain('film');
  });

  it.each([false, 1, 'true', null])('is rejected with film %j', (film) => {
    expect(parseChanged(phoneView, { film })).toEqual({
      ok: false,
      reason: 'invalid field film in phoneView',
    });
  });

  it.each([false, null, 1, 'yes'])('is rejected with inDark %j', (inDark) => {
    expect(parseChanged(phoneView, { inDark })).toEqual({
      ok: false,
      reason: 'invalid field inDark in phoneView',
    });
  });

  it.each([
    undefined,
    'plate',
    {},
    { ...phonePlate, occupied: undefined },
    { ...phonePlate, occupied: -1 },
    { ...phonePlate, occupied: 3 },
    { ...phonePlate, occupied: 0.5 },
    { ...phonePlate, needed: undefined },
    { ...phonePlate, occupied: 0, needed: 0 },
    { ...phonePlate, needed: 7 },
    { ...phonePlate, needed: '2' },
    { ...phonePlate, goneOut: undefined },
    { ...phonePlate, goneOut: null },
  ])('is rejected with the plate %o', (plate) => {
    expect(parseChanged(phoneView, { plate })).toEqual({
      ok: false,
      reason: 'invalid field plate in phoneView',
    });
  });

  it.each([undefined, 'Stół', {}, { pl: 'Stół' }, { pl: 'Stół', en: '' }])(
    'is rejected with the object next to the elf %o',
    (nearby) => {
      expect(parseChanged(phoneView, { nearby })).toEqual({
        ok: false,
        reason: 'invalid field nearby in phoneView',
      });
    },
  );

  it.each([
    undefined,
    'table',
    {},
    { ...closeUp, look: undefined },
    { ...closeUp, look: 'oak' },
    { ...closeUp, title: undefined },
    { ...closeUp, title: { pl: 'Lista' } },
    { ...closeUp, lines: undefined },
    { ...closeUp, lines: [] },
    { ...closeUp, lines: ['Lista'] },
    { ...closeUp, lines: [{ text: { pl: 'Lista' }, crossedOut: false }] },
    { ...closeUp, lines: [{ text: tableName }] },
    { ...closeUp, lines: [{ text: tableName, crossedOut: 'yes' }] },
    { ...closeUp, digit: undefined },
    { ...closeUp, digit: 4 },
    { ...closeUp, digit: { value: 10, place: 1, of: 4 } },
    { ...closeUp, digit: { value: 4, place: 5, of: 4 } },
    { ...closeUp, open: undefined },
    { ...closeUp, open: 'yes' },
    { ...closeUp, keypad: undefined },
    { ...closeUp, keypad: 4 },
    { ...closeUp, keypad: { wrongCodes: 0 } },
    { ...closeUp, keypad: { length: 0, wrongCodes: 0 } },
    { ...closeUp, keypad: { length: 7, wrongCodes: 0 } },
    { ...closeUp, keypad: { length: 4 } },
    { ...closeUp, keypad: { length: 4, wrongCodes: -1 } },
    { ...closeUp, keypad: { length: 4, wrongCodes: 0.5 } },
    { ...closeUp, helper: undefined },
    { ...closeUp, helper: 'santa' },
  ])('is rejected with the close-up %o', (value) => {
    expect(parseChanged(phoneView, { closeUp: value })).toEqual({
      ok: false,
      reason: 'invalid field closeUp in phoneView',
    });
  });

  it.each([
    undefined,
    'nothingHere',
    {},
    { text: 'nothingHere' },
    { number: 1, text: 'tryHammer' },
    { number: 0, text: 'nothingHere' },
    { number: '1', text: 'nothingHere' },
    { number: 1 },
    { number: 1, text: 'wrongRoom' },
    { number: 1, text: { pl: 'Zamknięte.' } },
    { number: 1, text: { pl: 'Zamknięte.', en: '' } },
  ])('is rejected with the toast %o', (toast) => {
    expect(parseChanged(phoneView, { toast })).toEqual({
      ok: false,
      reason: 'invalid field toast in phoneView',
    });
  });

  it.each([
    { screen: undefined },
    { screen: 'finale' },
    { elf: undefined },
    { elf: 'santa' },
    { takenElves: undefined },
    { takenElves: [null] },
    { takenElves: [{ elf: null, name: 'Kuba' }] },
    { takenElves: [{ elf: 'tiny', name: '' }] },
    { isHost: undefined },
    { isHost: 1 },
    { hostName: undefined },
    { hostName: '' },
    { canStart: undefined },
    { canStart: null },
    { hasNextRoom: undefined },
    { hasNextRoom: null },
    { waitingFor: undefined },
    { waitingFor: 'Kuba' },
    { waitingFor: ['Kuba', 5] },
    { waitingFor: [''] },
    { level: undefined },
    { level: 'medium' },
    { level: null },
  ])('is rejected with %o', (changed) => {
    expect(parseChanged(phoneView, changed).ok).toBe(false);
  });
});

describe('the saved game in the lobby', () => {
  const lobbyInfo = {
    ...{ v: 0, t: 'lobbyInfo', room: 'MRÓZ', joinUrl: null, players: [] },
    ...{ hostId: null, canStart: false, level: 'normal' },
  };

  describe.each([
    ['lobbyInfo', lobbyInfo],
    ['phoneView', phoneView],
  ])('of %s', (t, msg) => {
    it('loses extra fields', () => {
      expect(parseChanged(msg, { savedGame: { ...savedGame, seed: 2026 } })).toEqual({
        ok: true,
        msg: { ...msg, savedGame },
      });
    });

    it.each([
      [null],
      [true],
      [[]],
      [{}],
      [{ playOn: true }],
      [{ ...savedGame, nextRoom: null }],
      [{ ...savedGame, nextRoom: 'Kotłownia' }],
      [{ ...savedGame, nextRoom: { pl: 'Kotłownia' } }],
      [{ ...savedGame, playOn: null }],
      [{ ...savedGame, playOn: 'yes' }],
    ])('is rejected when it is %j', (wrong) => {
      expect(parseChanged(msg, { savedGame: wrong })).toEqual({
        ok: false,
        reason: `invalid field savedGame in ${t}`,
      });
    });
  });
});

describe('tvView', () => {
  const room = {
    id: 'packing-room-v1',
    cols: 8,
    rows: 7,
    tileWidth: 96,
    number: 1,
    name: { pl: 'Pakowalnia', en: 'Packing Room' },
  };
  const player = {
    id: 'p1',
    name: 'Ola',
    elf: 'strongman',
    connected: true,
    tile: { x: 4, y: 0 },
    looking: false,
  };
  const absent = { id: 'p2', name: 'Kuba', elf: 'tiny', connected: false, tile: null, looking: false };

  const table = {
    id: 'table',
    look: 'table',
    tiles: [
      { x: 5, y: 2 },
      { x: 6, y: 2 },
    ],
    open: false,
  };

  it('can have a player who is looking at a close-up', () => {
    const looking = { players: [{ ...player, looking: true }] };
    expect(parseChanged(tvView, looking)).toEqual({ ok: true, msg: { ...tvView, ...looking } });
  });

  it.each(['shelf', 'bed', 'clock', 'reindeer', 'boiler', 'valve', 'tray'])(
    'can have this look: %s',
    (look) => {
      const objects = [{ ...table, look }];
      expect(parseChanged(tvView, { objects })).toEqual({ ok: true, msg: { ...tvView, objects } });
    },
  );

  it.each(['star', 'moon', 'bell', 'nose'])('can have a reindeer with this sign: %s', (sign) => {
    const objects = [{ ...table, look: 'reindeer', sign }];
    expect(parseChanged(tvView, { objects })).toEqual({ ok: true, msg: { ...tvView, objects } });
  });

  it.each(['star', 'moon', 'heart', 'sun', 'drop'])('can have a valve with this sign: %s', (sign) => {
    const objects = [{ ...table, look: 'valve', sign }];
    expect(parseChanged(tvView, { objects })).toEqual({ ok: true, msg: { ...tvView, objects } });
  });

  it.each(['star', 'bell', 'heart', 'moon', 'mitten', 'snowflake', 'sun', 'drop'])(
    'can have a cabinet of drawers with this sign: %s',
    (sign) => {
      const objects = [{ ...table, look: 'drawers', sign }];
      expect(parseChanged(tvView, { objects })).toEqual({ ok: true, msg: { ...tvView, objects } });
    },
  );

  it.each(['drum', 'duck', 'train', 'bear'])('can have a big toy with this sign: %s', (sign) => {
    const objects = [{ ...table, look: 'toy', sign }];
    expect(parseChanged(tvView, { objects })).toEqual({ ok: true, msg: { ...tvView, objects } });
  });

  it.each(['star', 'heart', 'moon'])('can have a big cookie with this sign: %s', (sign) => {
    const objects = [{ ...table, look: 'cookie', sign }];
    expect(parseChanged(tvView, { objects })).toEqual({ ok: true, msg: { ...tvView, objects } });
  });

  it.each(['star', 'moon', 'heart', 'drop'])('can have an open book with this sign: %s', (sign) => {
    const objects = [{ ...table, look: 'book', sign }];
    expect(parseChanged(tvView, { objects })).toEqual({ ok: true, msg: { ...tvView, objects } });
  });

  it('can have a closed book, without a sign', () => {
    const objects = [{ ...table, look: 'book' }];
    expect(parseChanged(tvView, { objects })).toEqual({ ok: true, msg: { ...tvView, objects } });
  });

  it.each(
    ['bigClock', 'smallClock'].flatMap((look) => ['bell', 'sun', 'star', 'moon'].map((sign) => [look, sign])),
  )('can have a %s with this time: %s', (look, sign) => {
    const objects = [{ ...table, look, sign }];
    expect(parseChanged(tvView, { objects })).toEqual({ ok: true, msg: { ...tvView, objects } });
  });

  it.each(['bigClock', 'smallClock'])('can have a %s without a time', (look) => {
    const objects = [{ ...table, look }];
    expect(parseChanged(tvView, { objects })).toEqual({ ok: true, msg: { ...tvView, objects } });
  });

  it.each([
    ['conveyor', 'presents'],
    ['table', 'noteAndCandle'],
  ])('can have a %s with the decoration %s', (look, decor) => {
    const objects = [{ ...table, look, decor }];
    expect(parseChanged(tvView, { objects })).toEqual({ ok: true, msg: { ...tvView, objects } });
  });

  it('has no field for a decoration that is not there', () => {
    const read = parseChanged(tvView, { objects: [table] });
    expect(JSON.stringify(read)).not.toContain('decor');
  });

  it('has no field for a sign that is not there', () => {
    const read = parseChanged(tvView, { objects: [{ ...table, look: 'reindeer' }] });
    expect(JSON.stringify(read)).not.toContain('sign');
  });

  it.each([0, 1, 4_530_000])('can have the time %d ms since the opening', (elapsedMs) => {
    expect(parseChanged(tvView, { elapsedMs })).toEqual({ ok: true, msg: { ...tvView, elapsedMs } });
  });

  it.each([undefined, null, -1, 1.5, '65000', Infinity])('is rejected with the time %o', (elapsedMs) => {
    expect(parseChanged(tvView, { elapsedMs })).toEqual({
      ok: false,
      reason: 'invalid field elapsedMs in tvView',
    });
  });

  it.each([0, 7])('reads the count of mistakes %d of an open room', (mistakes) => {
    expect(parseChanged(tvView, { mistakes })).toEqual({ ok: true, msg: { ...tvView, mistakes } });
  });

  it.each([undefined, null, -1, 1.5, '1'])(
    'refuses a room view with the count of mistakes %o',
    (mistakes) => {
      expect(parseChanged(tvView, { mistakes })).toEqual({
        ok: false,
        reason: 'invalid field mistakes in tvView',
      });
    },
  );

  it('loses the count of mistakes after the end of the room', () => {
    expect(parseChanged(roomDone, { mistakes: 5 })).toEqual({ ok: true, msg: roomDone });
  });

  it('loses the time after the end of the room', () => {
    expect(parseChanged(roomDone, { elapsedMs: 5 })).toEqual({ ok: true, msg: roomDone });
  });

  it('loses extra fields, also in the room, the tile and the object', () => {
    const changed = {
      room: { ...room, startTiles: {}, code: '4719' },
      players: [
        { ...player, tile: { x: 4, y: 0, secret: 1 }, ready: true },
        { ...absent, absentSince: 5 },
      ],
      objects: [
        { ...table, blocks: true, openWhen: 'x', useFrom: [], rules: [{ conditions: [], effects: [] }] },
      ],
      secret: 1,
    };
    expect(parseChanged(tvView, changed)).toEqual({ ok: true, msg: tvView });
  });

  it.each([
    undefined,
    null,
    'packing-room-v1',
    { ...room, id: '' },
    { ...room, id: undefined },
    { ...room, cols: 0 },
    { ...room, cols: undefined },
    { ...room, rows: 1.5 },
    { ...room, rows: -7 },
    { ...room, tileWidth: '96' },
    { ...room, tileWidth: 0 },
    { ...room, number: 0 },
    { ...room, number: 1.5 },
    { ...room, number: '1' },
    { ...room, number: undefined },
    { ...room, name: undefined },
    { ...room, name: { pl: 'Pakowalnia' } },
    { ...room, name: { pl: 'Pakowalnia', en: '' } },
    { ...room, name: 'Pakowalnia' },
  ])('is rejected with the room %o', (changed) => {
    expect(parseChanged(tvView, { room: changed })).toEqual({
      ok: false,
      reason: 'invalid field room in tvView',
    });
  });

  it.each([
    undefined,
    null,
    {},
    { x: 4 },
    { x: 4, y: 0.5 },
    { x: '4', y: 0 },
    { x: -1, y: 0 },
    { x: 8, y: 0 },
    { x: 4, y: 7 },
  ])('is rejected with a player on the tile %o', (tile) => {
    expect(parseChanged(tvView, { players: [{ ...player, tile }] })).toEqual({
      ok: false,
      reason: 'invalid field players in tvView',
    });
  });

  it.each([
    undefined,
    null,
    [null],
    [{ ...table, id: '' }],
    [{ ...table, id: undefined }],
    [{ ...table, look: 'box' }],
    [{ ...table, look: 'toString' }],
    [{ ...table, look: 'reindeer', sign: 'sun' }],
    [{ ...table, look: 'reindeer', sign: 'toString' }],
    [{ ...table, look: 'reindeer', sign: null }],
    [{ ...table, look: 'crate', sign: 'star' }],
    [{ ...table, look: 'valve', sign: 'nose' }],
    [{ ...table, look: 'boiler', sign: 'star' }],
    [{ ...table, look: 'drawers' }],
    [{ ...table, look: 'drawers', sign: 'nose' }],
    [{ ...table, look: 'drawers', sign: 'drum' }],
    [{ ...table, look: 'toy' }],
    [{ ...table, look: 'toy', sign: 'star' }],
    [{ ...table, look: 'cookie' }],
    [{ ...table, look: 'cookie', sign: 'sun' }],
    [{ ...table, look: 'book', sign: 'sun' }],
    [{ ...table, look: 'book', sign: null }],
    [{ ...table, look: 'book', sign: '' }],
    [{ ...table, look: 'book', sign: 'bell' }],
    [{ ...table, look: 'clock', sign: 'bell' }],
    ...['bigClock', 'smallClock'].flatMap((look) =>
      ['heart', 'drop', null, ''].map((sign) => [{ ...table, look, sign }]),
    ),
    [{ ...table, look: 'reindeer', sign: 'mitten' }],
    [{ ...table, look: 'valve', sign: 'snowflake' }],
    [{ ...table, decor: 'presents' }],
    [{ ...table, decor: 'flowers' }],
    [{ ...table, decor: null }],
    [{ ...table, look: 'safe', decor: 'noteAndCandle' }],
    [{ ...table, open: undefined }],
    [{ ...table, open: 'yes' }],
    [{ ...table, tiles: undefined }],
    [{ ...table, tiles: [] }],
    [{ ...table, tiles: [{ x: 5 }] }],
    [{ ...table, tiles: [...table.tiles, { x: 8, y: 2 }] }],
  ])('is rejected with the objects %o', (objects) => {
    expect(parseChanged(tvView, { objects })).toEqual({
      ok: false,
      reason: 'invalid field objects in tvView',
    });
  });

  const { plates, progress } = tvPlates;
  it.each([
    undefined,
    null,
    [null],
    [{ ...tvPlates, plates: undefined }],
    [{ ...tvPlates, plates: [] }],
    [{ ...tvPlates, plates: [{ state: 'dark' }] }],
    [{ ...tvPlates, plates: [{ tile: { x: 8, y: 2 }, state: 'dark' }] }],
    [{ ...tvPlates, plates: [{ tile: { x: 1, y: 2 } }] }],
    [{ ...tvPlates, plates: [...plates, { tile: { x: 1, y: 2 }, state: 'broken' }] }],
    [{ plates }],
    [{ ...tvPlates, progress: 'held' }],
    [{ ...tvPlates, progress: { ...progress, occupied: 3 } }],
    [{ ...tvPlates, progress: { ...progress, occupied: -1 } }],
    [{ ...tvPlates, progress: { ...progress, needed: 7 } }],
    [{ ...tvPlates, progress: { ...progress, occupied: 0, needed: 0 } }],
    [{ ...tvPlates, progress: { ...progress, sameTime: undefined } }],
    [{ ...tvPlates, progress: { ...progress, secondsLeft: undefined } }],
    [{ ...tvPlates, progress: { ...progress, secondsLeft: 0 } }],
    [{ ...tvPlates, progress: { ...progress, secondsLeft: 11 } }],
    [{ ...tvPlates, progress: { ...progress, secondsLeft: 2.5 } }],
  ])('is rejected with the plates %o', (wrong) => {
    expect(parseChanged(tvView, { plates: wrong })).toEqual({
      ok: false,
      reason: 'invalid field plates in tvView',
    });
  });

  it('loses the id and the flag of a group of plates', () => {
    const careless = { ...tvPlates, id: 'power', flag: 'lightOn', progress: { ...progress, steps: [0, 0] } };
    expect(parseChanged(tvView, { plates: [careless] })).toEqual({
      ok: true,
      msg: { ...tvView, plates: [tvPlates] },
    });
  });

  it.each([
    { scene: undefined },
    { scene: 'lobby' },
    { players: undefined },
    { players: [null] },
    { players: [{ ...player, id: '' }] },
    { players: [{ ...player, name: '' }] },
    { players: [{ ...player, elf: null }] },
    { players: [{ ...player, connected: undefined }] },
    { players: [{ ...player, connected: 'yes' }] },
    { players: [{ ...player, connected: false }] },
    { players: [{ ...player, looking: undefined }] },
    { players: [{ ...player, looking: 'table' }] },
    { players: [{ ...absent, looking: true }] },
    { players: [{ ...absent, tile: undefined }] },
    { players: [{ ...absent, connected: true }] },
  ])('is rejected with %o', (changed) => {
    expect(parseChanged(tvView, changed).ok).toBe(false);
  });
});

describe('items in the messages', () => {
  const [parcel, present] = tvItems;
  it.each([
    undefined,
    null,
    [null],
    [{ ...parcel, look: 'box' }],
    [{ ...parcel, look: undefined }],
    [{ ...parcel, color: undefined }],
    [{ ...parcel, color: 'red' }],
    [{ ...present, color: null }],
    [{ ...present, color: 'teal' }],
    [{ ...parcel, hasLabel: undefined }],
    [{ ...parcel, hasLabel: 'Na stół' }],
    [{ ...parcel, at: undefined }],
    [{ ...parcel, at: null }],
    [{ ...parcel, at: {} }],
    [{ ...parcel, at: { tile: { x: 8, y: 0 } } }],
    [{ ...parcel, at: { tile: { x: 0.5, y: 0 } } }],
    [{ ...parcel, at: { tile: null } }],
    [{ ...parcel, at: { elf: 'santa' } }],
    // Not a player, and a player who is away.
    [{ ...parcel, at: { elf: 'keenEar' } }],
    [{ ...parcel, at: { elf: 'tiny' } }],
    [{ ...parcel, at: { object: 'chest', nth: 0 } }],
    [{ ...parcel, at: { object: 'table' } }],
    [{ ...parcel, at: { object: 'table', nth: -1 } }],
    [{ ...parcel, at: { object: 'table', nth: 6 } }],
    [{ ...parcel, at: { object: 'table', nth: 0.5 } }],
  ])('tvView is rejected with the items %o', (items) => {
    expect(parseChanged(tvView, { items })).toEqual({ ok: false, reason: 'invalid field items in tvView' });
  });

  it.each([
    ...['hayBucket', 'appleBucket', 'carrotBucket', 'acornBucket', 'sugarBucket', 'mossBucket'],
    'gingerbreadBucket',
  ])('tvView can have a bucket, which has no color: %s', (look) => {
    const items = [{ ...parcel, look }];
    expect(parseChanged(tvView, { items })).toEqual({ ok: true, msg: { ...tvView, items } });
    expect(parseChanged(tvView, { items: [{ ...parcel, look, color: 'red' }] })).toEqual({
      ok: false,
      reason: 'invalid field items in tvView',
    });
  });

  it('tvView can have a lantern in a room that is not dark', () => {
    const items = [{ ...parcel, look: 'lantern' }];
    expect(parseChanged(tvView, { items })).toEqual({ ok: true, msg: { ...tvView, items } });
  });

  it('tvView loses the id, the name and the label of an item', () => {
    const careless = { ...parcel, id: 'decoy', name: 'x', label: 'x', at: { ...parcel.at, elf: undefined } };
    expect(parseChanged(tvView, { items: [careless] })).toEqual({
      ok: true,
      msg: { ...tvView, items: [parcel] },
    });
  });

  it.each([
    ['carrying', undefined],
    ['carrying', 'Paczka'],
    ['carrying', {}],
    ['carrying', { ...carrying, name: null }],
    ['carrying', { ...carrying, name: { pl: 'Paczka' } }],
    ['carrying', { name: carrying.name }],
    ['carrying', { ...carrying, label: { en: 'To the table' } }],
    ['itemHere', undefined],
    ['itemHere', 'Paczka'],
    ['itemHere', { pl: 'Paczka' }],
    ['action', undefined],
    ['action', null],
    ['action', 'throw'],
  ])('phoneView is rejected with the %s %o', (field, value) => {
    expect(parseChanged(phoneView, { [field]: value })).toEqual({
      ok: false,
      reason: `invalid field ${field} in phoneView`,
    });
  });

  it('phoneView loses the id of the item', () => {
    expect(parseChanged(phoneView, { carrying: { ...carrying, id: 'decoy' } })).toEqual({
      ok: true,
      msg: { ...phoneView, carrying },
    });
  });
});

describe('tvView of a dark room', () => {
  const [parcel] = tvItems;
  const lantern = { look: 'lantern', color: null, hasLabel: true, at: { tile: { x: 3, y: 4 } } };
  const shining = { ...lantern, radius: 2.5 };

  it.each([1, 2.5, 6])('has a lantern with the radius %j', (radius) => {
    const dark = { dark: true, items: [parcel, { ...lantern, radius }] };
    expect(parseChanged(tvView, dark)).toEqual({ ok: true, msg: { ...tvView, ...dark } });
    expect(parseChanged(roomDone, dark)).toEqual({ ok: true, msg: { ...roomDone, ...dark } });
  });

  it('is the only one with these fields', () => {
    const read = JSON.stringify(parseChanged(tvView, { items: [lantern] }));
    expect(read).not.toContain('dark');
    expect(read).not.toContain('radius');
  });

  it.each([false, null, 1, 'yes'])('is rejected with dark %j', (dark) => {
    expect(parseChanged(tvView, { dark, items: [shining] })).toEqual({
      ok: false,
      reason: 'invalid field dark in tvView',
    });
  });

  it.each([
    ['no lantern', true, [parcel]],
    ['two lanterns', true, [shining, shining]],
    ['two lanterns, one without a radius', true, [shining, lantern]],
    ['a lantern without a radius', true, [lantern]],
    ['a radius without the dark', undefined, [shining]],
    ['a radius of a parcel', true, [shining, { ...parcel, radius: 2 }]],
    ['a radius of nothing', true, [{ ...lantern, radius: 0 }]],
    ['a radius that is too big', true, [{ ...lantern, radius: 7 }]],
    ['a radius that is a text', true, [{ ...lantern, radius: '2' }]],
  ])('is rejected with %s', (_case, dark, items) => {
    expect(parseChanged(tvView, { dark, items })).toEqual({
      ok: false,
      reason: 'invalid field items in tvView',
    });
  });
});

describe('tvView of a completed room', () => {
  it('loses extra fields, and the room still has none of the end', () => {
    expect(parseChanged(roomDone, { durationMs: 161_999 })).toEqual({ ok: true, msg: roomDone });
    expect(parseChanged(roomDone, { scene: 'room', elapsedMs: 65_000, mistakes: 0 })).toEqual({
      ok: true,
      msg: tvView,
    });
  });

  it.each([
    ['title', undefined],
    ['title', { pl: 'Otwarte!' }],
    ['title', 'Otwarte!'],
    ['seconds', undefined],
    ['seconds', -1],
    ['seconds', 1.5],
    ['seconds', '161'],
    ['hostId', undefined],
    ['hostId', ''],
    ['hasNextRoom', undefined],
    ['hasNextRoom', null],
    ['hasNextRoom', 'yes'],
    ['totalSeconds', undefined],
    ['totalSeconds', -1],
    ['totalSeconds', 1.5],
    ['totalSeconds', '361'],
    ['ending', undefined],
    ['ending', []],
    ['ending', 'Koniec'],
    ['ending', ['Koniec']],
    ['ending', [{ pl: 'Koniec' }]],
    ['ending', Array.from({ length: 4 }, () => roomDone.title)],
    ['saved', false],
    ['saved', null],
    ['saved', 1],
    ['players', undefined],
    ['objects', undefined],
  ])('is rejected with the %s %o', (field, value) => {
    expect(parseChanged(roomDone, { [field]: value })).toEqual({
      ok: false,
      reason: `invalid field ${field} in tvView`,
    });
  });
});

describe('tvView of the map', () => {
  const [downstairs, upstairs] = tvMap.floors;
  const [strongman] = tvMap.players;

  it('loses extra fields, also of a floor and a player', () => {
    const changed = {
      floors: [{ ...downstairs, level: 0 }, upstairs],
      players: [{ ...strongman, name: 'Ola' }, tvMap.players[1]],
      title: { pl: 'Otwarte!', en: 'It is open!' },
    };
    expect(parseChanged(tvMap, changed)).toEqual({ ok: true, msg: tvMap });
  });

  it.each([
    ['floors', undefined],
    ['floors', []],
    ['floors', ['Na dole']],
    ['floors', [{ rooms: downstairs.rooms }]],
    ['floors', [{ ...downstairs, name: { pl: 'Na dole' } }]],
    ['floors', [{ name: downstairs.name }]],
    ['floors', [downstairs, { ...upstairs, rooms: [] }]],
    ['floors', [{ ...downstairs, rooms: [...downstairs.rooms, { en: 'Attic' }] }]],
    ['floors', [{ ...downstairs, rooms: [...downstairs.rooms, 'Strych'] }]],
    ['next', undefined],
    ['next', 0],
    ['next', -1],
    ['next', 1.5],
    ['next', '1'],
    ['next', 3],
    ['players', undefined],
    ['players', [null]],
    ['players', [{ ...strongman, elf: 'santa' }]],
    ['players', [{ ...strongman, connected: undefined }]],
    ['players', [{ ...strongman, connected: 'yes' }]],
  ])('is rejected with the %s %o', (field, value) => {
    expect(parseChanged(tvMap, { [field]: value })).toEqual({
      ok: false,
      reason: `invalid field ${field} in tvView`,
    });
  });
});

describe('message types', () => {
  it('carry the protocol version', () => {
    expect(PROTOCOL_VERSION).toBe(0);
    expectTypeOf<PhoneMessage['v']>().toEqualTypeOf<typeof PROTOCOL_VERSION>();
    expectTypeOf<ServerMessage['v']>().toEqualTypeOf<typeof PROTOCOL_VERSION>();
  });
});
