import { describe, expect, it } from 'vitest';
import type { Tile } from '../grid/tile';
import { parseRoom, type Room } from '../rooms/room';
import { actionNameOf, deedAt, type ActionName, type Deed } from './deeds';
import { DOUBLE_TAP_MS } from './doubleTap';
import type { GameState } from './gameState';
import {
  PLATES,
  ROOM_DATA,
  act,
  both,
  gameWith,
  itemRoom,
  playing,
  tileAt,
  type Changes,
} from './testItemRoom';

// The player p1 is Tiny; the Strongman is on the floor, too, so Tiny cannot push.
const lobby = playing('tiny', 'strongman');
const NOW = 9000;

interface Row {
  readonly name: string;
  readonly on: Tile;
  readonly holds?: string;
  readonly changes?: Changes;
  readonly does: Deed['does'];
  readonly button: ActionName;
  /** What is different after the press; `items` only the changed ones. */
  readonly after: Partial<Omit<GameState, 'items'>> & Pick<Changes, 'items'>;
  readonly room?: Room;
}

const toast = (text: GameState['toasts'][string]['text']) => ({ toasts: { p1: { number: 1, text } } });
const held = { elf: 'tiny' } as const;

const NEXT_TO_TABLE = { x: 1, y: 3 };
const BETWEEN = { x: 3, y: 2 };
const NEXT_TO_CHEST = { x: 4, y: 3 };
const AT_DOOR = { x: 5, y: 1 };
const AT_SAFE = { x: 8, y: 1 };
const NEXT_TO_CRATE = { x: 6, y: 4 };
const AT_SHAFT = { x: 0, y: 5 };
const OPEN_FLOOR = { x: 8, y: 3 };

const chestIsFull = { items: { presentBlue: { object: 'chest', nth: 0 } }, flags: ['chestFull'] };
const doorIsFull = { items: { key: { object: 'door', nth: 0 } }, flags: ['doorFull'] };
const completed = { durationMs: NOW, title: both('Out'), walkingSince: null };
const leaves = { completed, toasts: {} };
const says = (text: string) => toast(both(text));
const nothing = { does: 'nothing', button: 'use' } as const;
const putsDown = (item: string, { x, y }: Tile) =>
  ({
    does: 'putDown',
    button: 'putDown',
    after: { items: { [item]: tileAt(x, y) } },
  }) as const;

/** The chest does not block, and the crate stands on it. */
const coveredRoom = parseRoom('depot', {
  ...ROOM_DATA,
  objects: ROOM_DATA.objects.map((one) => (one.id === 'chest' ? { ...one, blocks: false } : one)),
});

const ROWS: readonly Row[] = [
  {
    ...{ name: 'empty hands, on an item', on: { x: 2, y: 4 }, does: 'pickUp', button: 'pickUp' },
    after: { items: { parcelA: held } },
  },
  {
    name: 'empty hands, on an item next to a door that can be used',
    ...{ on: AT_DOOR, changes: { items: { decoy: { tile: AT_DOOR } } }, does: 'pickUp', button: 'pickUp' },
    after: { items: { decoy: held } },
  },
  { name: 'empty hands, at an object', on: AT_SHAFT, does: 'use', button: 'use', after: says('It is dark') },
  {
    name: 'empty hands, at a place with rules',
    on: AT_DOOR,
    does: 'use',
    button: 'use',
    after: says('Locked'),
  },
  {
    ...{ name: 'empty hands, at a complete place', on: AT_DOOR, changes: doorIsFull },
    ...{ does: 'use', button: 'use', after: leaves },
  },
  { name: 'empty hands, on the open floor', on: OPEN_FLOOR, ...nothing, after: toast('nothingHere') },
  {
    name: 'empty hands, at a place without rules',
    on: NEXT_TO_TABLE,
    ...nothing,
    after: toast('nothingHere'),
  },
  { name: 'empty hands, at a close-up', on: AT_SAFE, ...nothing, after: toast('tryMagnifier') },
  { name: 'empty hands, no rule fits', on: NEXT_TO_CRATE, ...nothing, after: toast('nothingHere') },
  {
    ...{ name: 'full hands, at the place of the item', on: NEXT_TO_TABLE, holds: 'parcelA' },
    ...{ does: 'putIn', button: 'putDown' },
    after: { items: { parcelA: { object: 'table', nth: 0 } }, ...toast('itFits') },
  },
  {
    ...{ name: 'full hands, at the place of the last item', on: NEXT_TO_TABLE, holds: 'parcelA' },
    changes: { items: { presentRed: { object: 'table', nth: 0 } } },
    ...{ does: 'putIn', button: 'putDown' },
    after: {
      items: { parcelA: { object: 'table', nth: 1 } },
      ...says('table complete'),
      flags: ['tableFull'],
    },
  },
  {
    ...{ name: 'full hands, the second of two places waits for it', on: BETWEEN, holds: 'presentBlue' },
    ...{ does: 'putIn', button: 'putDown' },
    after: {
      items: { presentBlue: { object: 'chest', nth: 0 } },
      ...says('chest complete'),
      flags: ['chestFull'],
    },
  },
  {
    ...{ name: 'full hands, at another place', on: NEXT_TO_CHEST, holds: 'parcelA' },
    ...{ does: 'refuse', button: 'putDown', after: says('chest refuses') },
  },
  {
    ...{ name: 'full hands, at another place with rules', on: AT_DOOR, holds: 'parcelA' },
    ...{ does: 'refuse', button: 'putDown', after: says('door refuses') },
  },
  {
    ...{ name: 'full hands, at two other places: the order of the file', on: BETWEEN, holds: 'decoy' },
    ...{ does: 'refuse', button: 'putDown', after: says('table refuses') },
  },
  {
    ...{ name: 'full hands, at two other places: the last one is last', on: BETWEEN, holds: 'decoy' },
    changes: { flags: ['lightOn'] },
    ...{ does: 'refuse', button: 'putDown', after: says('chest refuses') },
  },
  {
    ...{ name: 'full hands, only one of two places is complete', on: BETWEEN, holds: 'decoy' },
    changes: { ...chestIsFull, flags: ['chestFull', 'lightOn'] },
    ...{ does: 'refuse', button: 'putDown', after: says('table refuses') },
  },
  {
    ...{ name: 'full hands, at an object', on: AT_SHAFT, holds: 'parcelA' },
    ...{ does: 'use', button: 'use', after: says('It is dark') },
  },
  {
    ...{ name: 'full hands, at a complete door', on: AT_DOOR, holds: 'parcelA', changes: doorIsFull },
    ...{ does: 'use', button: 'use', after: leaves },
  },
  { name: 'full hands, on a free tile', on: OPEN_FLOOR, holds: 'decoy', ...putsDown('decoy', OPEN_FLOOR) },
  {
    ...{ name: 'full hands, at a complete place without rules', on: NEXT_TO_CHEST, holds: 'decoy' },
    ...{ changes: chestIsFull, ...putsDown('decoy', NEXT_TO_CHEST) },
  },
  {
    ...{ name: 'full hands, no rule fits', on: NEXT_TO_CRATE, holds: 'decoy' },
    ...putsDown('decoy', NEXT_TO_CRATE),
  },
  { name: 'full hands, at a close-up', on: AT_SAFE, holds: 'decoy', ...putsDown('decoy', AT_SAFE) },
  {
    ...{ name: 'full hands, at a covered place', on: NEXT_TO_CHEST, holds: 'presentBlue' },
    ...{ changes: { movedTiles: { crate: { x: 4, y: 2 } } }, room: coveredRoom },
    ...putsDown('presentBlue', NEXT_TO_CHEST),
  },
  {
    ...{ name: 'full hands, on another item', on: { x: 3, y: 4 }, holds: 'parcelA' },
    ...{ does: 'cannotLieHere', button: 'putDown', after: toast('cannotLieHere') },
  },
  ...(
    [
      ['a shining plate', PLATES[0], []],
      ['a dark plate', PLATES[2], []],
      ['a done plate', PLATES[0], ['lightOn']],
    ] as const
  ).map(([what, on, flags]): Row => ({
    ...{ name: `full hands, on ${what}`, on, holds: 'parcelA', changes: { flags } },
    ...{ does: 'cannotLieHere', button: 'putDown', after: toast('cannotLieHere') },
  })),
];

describe('what Action does', () => {
  it.each(ROWS)('$name: $does, the button says $button', (row) => {
    const { on, holds, changes = {}, room = itemRoom } = row;
    const items = { ...changes.items, ...(holds === undefined ? {} : { [holds]: held }) };
    const game = gameWith(lobby, { ...changes, tiles: { tiny: on }, items }, room);
    const deed = deedAt(game, room, 'tiny', on);
    expect(deed.does).toBe(row.does);
    expect(actionNameOf(deed)).toBe(row.button);
    const press = (now: number, state: GameState) => act(state, lobby, 'p1', { t: 'action' }, now, room);
    const after = press(NOW, game);
    expect(after).toEqual({
      ...{ ...game, ...row.after, items: { ...game.items, ...row.after.items } },
      lastActionAt: { p1: NOW },
    });

    // The second tap of a double tap does nothing, whatever the first one did; a later press does.
    expect(press(NOW + DOUBLE_TAP_MS - 1, after)).toBe(after);
    const later = press(NOW + DOUBLE_TAP_MS, after);
    if (after.completed !== null) expect(later).toBe(after);
    else expect(later.lastActionAt).toEqual({ p1: NOW + DOUBLE_TAP_MS });
  });

  it('is a push also with full hands, for the elf that can', () => {
    const items = { decoy: { elf: 'strongman' } } as const;
    const game = gameWith(lobby, { tiles: { strongman: NEXT_TO_CRATE }, items });
    const deed = deedAt(game, itemRoom, 'strongman', NEXT_TO_CRATE);
    expect([deed.does, actionNameOf(deed)]).toEqual(['use', 'use']);
    const after = act(game, lobby, 'p2', { t: 'action' }, NOW);
    expect(after).toEqual({ ...game, movedTiles: { crate: { x: 8, y: 4 } }, lastActionAt: { p2: NOW } });
  });
});
