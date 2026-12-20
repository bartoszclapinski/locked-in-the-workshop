import type { Tile } from '../grid/tile';
import type { LocalizedText } from '../i18n/localizedText';
import { ELF_IDS, type ElfId } from '../lobby/elves';
import { createLobby, type LobbyState } from '../lobby/lobby';
import { parseRoom, type Room } from '../rooms/room';
import { gameAfterLobbyChange, type GameState } from './gameState';
import type { ItemSpot } from './items';
import { settlePlates } from './plates';
import { reduceGame, type GameAction } from './reduceGame';

// A room with every kind of place and item for tests, and a game in it.

export const both = (text: string): LocalizedText => ({ pl: `${text} (pl)`, en: `${text} (en)` });

const always = (...effects: object[]) => [{ conditions: [], effects }];
const says = (text: string) => always({ type: 'message', text: both(text) });
const place = (items: string[], name: string) => ({
  ...{ waitsFor: items, completeFlag: `${name}Full` },
  ...{ completeMessage: both(`${name} complete`), wrongMessage: both(`${name} refuses`) },
});

/** On its three plates two are needed, so the last one is dark. */
export const PLATES = [
  { x: 1, y: 5 },
  { x: 8, y: 6 },
  { x: 9, y: 6 },
] as const;

/** Elves start on the last row, `strongman` at x = 0. */
export const ROOM_DATA = {
  ...{ cols: 10, rows: 8, tileWidth: 88 },
  startTiles: Object.fromEntries(ELF_IDS.map((elf, x) => [elf, { x, y: 7 }])),
  objects: [
    {
      ...{ id: 'door', look: 'door', tiles: [{ x: 5, y: 0 }], blocks: true, openWhen: 'doorFull' },
      ...place(['key'], 'door'),
      rules: [
        {
          conditions: [{ type: 'flag', flag: 'doorFull' }],
          effects: [{ type: 'completeRoom', title: both('Out') }],
        },
        ...says('Locked'),
      ],
    },
    {
      ...{ id: 'table', look: 'table', blocks: true, lastWhen: 'lightOn' },
      tiles: [
        { x: 1, y: 2 },
        { x: 2, y: 2 },
      ],
      ...place(['parcelA', 'presentRed'], 'table'),
    },
    {
      ...{ id: 'chest', look: 'present', tiles: [{ x: 4, y: 2 }], blocks: true },
      ...place(['presentBlue'], 'chest'),
    },
    {
      ...{ id: 'safe', look: 'safe', tiles: [{ x: 8, y: 0 }], blocks: true, name: both('Safe') },
      closeUps: [
        {
          ...{ conditions: [], title: both('Safe'), lines: [{ text: both('Closed') }] },
          keypad: { code: '12', flag: 'safeOpen', message: both('Click') },
        },
      ],
    },
    {
      ...{ id: 'crate', look: 'crate', tiles: [{ x: 7, y: 4 }], blocks: true },
      rules: [
        {
          conditions: [{ type: 'skill', elf: 'strongman' }],
          effects: [{ type: 'push', blockedText: both('It does not move') }],
        },
      ],
    },
    { id: 'shaft', look: 'shaft', tiles: [{ x: 0, y: 4 }], blocks: false, rules: says('It is dark') },
  ],
  plates: [
    {
      ...{ id: 'power', tiles: PLATES, needed: { 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 } },
      ...{ way: { holdSeconds: 3 }, flag: 'lightOn', message: both('Light') },
    },
  ],
  items: [
    { id: 'key', look: 'parcel', tile: { x: 3, y: 4 }, name: both('Key') },
    {
      ...{ id: 'parcelA', look: 'parcel', tile: { x: 2, y: 4 } },
      ...{ name: both('Parcel'), label: both('To the table') },
    },
    { id: 'presentRed', look: 'present', color: 'red', tile: { x: 4, y: 4 }, name: both('Red') },
    { id: 'presentBlue', look: 'present', color: 'blue', tile: { x: 5, y: 4 }, name: both('Blue') },
    { id: 'decoy', look: 'parcel', tile: { x: 6, y: 6 }, name: both('Other parcel') },
  ],
};

export const itemRoom: Room = parseRoom('depot', ROOM_DATA);

/** Players p1, p2, … after Start. */
export function playing(...elves: ElfId[]): LobbyState {
  const players = elves.map((elf, i) => ({
    ...{ id: `p${i + 1}`, name: `Elf ${i + 1}`, elf, ready: true, absentSince: null },
  }));
  return { ...createLobby('MRÓZ'), players, started: true };
}

/** What differs from a game that has just started at 0. */
export interface Changes {
  readonly tiles?: GameState['tiles'];
  readonly items?: Readonly<Record<string, ItemSpot>>;
  readonly flags?: readonly string[];
  readonly movedTiles?: GameState['movedTiles'];
}

export function gameWith(
  lobby: LobbyState,
  { tiles, items, flags = [], movedTiles = {} }: Changes = {},
  room: Room = itemRoom,
): GameState {
  const start = gameAfterLobbyChange(null, lobby, room, 0, 0);
  if (start === null) throw new Error('there is no game');
  const changed = {
    ...start,
    ...{ tiles: { ...start.tiles, ...tiles }, items: { ...start.items, ...items }, flags, movedTiles },
  };
  return settlePlates(changed, lobby, room, 0);
}

export function act(
  game: GameState,
  lobby: LobbyState,
  id: string,
  action: GameAction,
  now: number,
  room: Room = itemRoom,
): GameState {
  const result = reduceGame(game, lobby, id, action, room, now);
  if (!result.ok) throw new Error(`${action.t} of ${id} refused`);
  return result.state;
}

export const tileAt = (x: number, y: number): { tile: Tile } => ({ tile: { x, y } });
