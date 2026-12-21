import { describe, expect, it } from 'vitest';
import type { Direction } from '../grid/direction';
import type { Tile } from '../grid/tile';
import { ELF_IDS } from '../lobby/elves';
import { joinLobby, leaveLobby, markAbsent, type LobbyState } from '../lobby/lobby';
import { roomNow } from '../rooms/placedRoom';
import { parseRoom, type Room } from '../rooms/room';
import { gameAfterLobbyChange, type GameState } from './gameState';
import { DOUBLE_TAP_MS } from './doubleTap';
import { canLieOn, itemOf, type ItemSpot } from './items';
import { freeTiles, nameOf, reachable } from './testFloor';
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

// p1 is Tiny, p2 the Strongman.
const lobby = playing('tiny', 'strongman');
const press = (game: GameState, now: number, id = 'p1'): GameState =>
  act(game, lobby, id, { t: 'action' }, now);
const walk = (game: GameState, ...dirs: Direction[]): GameState =>
  dirs.reduce((state, dir) => act(state, lobby, 'p1', { t: 'move', dir }, 0), game);
const textOf = (game: GameState, id = 'p1') => game.toasts[id]?.text;

const ON_PARCEL = { tiles: { tiny: { x: 2, y: 4 } } };
const held = { elf: 'tiny' } as const;

describe('an item in the hands', () => {
  it('is picked up, goes with the elf and lies where it is put down', () => {
    let game = press(gameWith(lobby, ON_PARCEL), 1000);
    expect(game.items.parcelA).toEqual(held);
    game = walk(game, 'sw', 'sw');
    expect(game.tiles.tiny).toEqual({ x: 2, y: 6 });
    expect(game.items.parcelA).toEqual(held);
    game = press(game, 2000);
    expect(game.items.parcelA).toEqual(tileAt(2, 6));
    expect(press(walk(game, 'ne', 'sw'), 3000).items.parcelA).toEqual(held);
  });

  it('stays there on a tile with another item and on every plate', () => {
    for (const tiny of [{ x: 3, y: 4 }, ...PLATES]) {
      for (const flags of [[], ['lightOn']]) {
        const game = gameWith(lobby, { tiles: { tiny }, items: { parcelA: held }, flags });
        const after = press(game, 1000);
        expect(after.items).toBe(game.items);
        expect(textOf(after)).toBe('cannotLieHere');
      }
    }
  });

  it('is not taken by an elf that only walks over it', () => {
    const start = gameWith(lobby, { tiles: { tiny: { x: 1, y: 4 } } });
    const game = walk(start, 'se', 'se', 'se');
    expect(game.tiles.tiny).toEqual({ x: 4, y: 4 });
    expect(game.items).toBe(start.items);
  });

  it('may have an id that every object has', () => {
    const items = [{ ...ROOM_DATA.items[4], id: 'constructor' }];
    const [door] = ROOM_DATA.objects;
    const objects = [{ ...door, waitsFor: ['constructor'] }];
    const room = parseRoom('depot', { ...ROOM_DATA, objects, items });
    let game = gameWith(lobby, { tiles: { tiny: { x: 6, y: 6 } } }, room);
    game = act(game, lobby, 'p1', { t: 'action' }, 1000, room);
    expect(Object.entries(game.items)).toEqual([['constructor', held]]);
    game = { ...game, tiles: { ...game.tiles, tiny: { x: 5, y: 1 } } };
    expect(act(game, lobby, 'p1', { t: 'action' }, 2000, room).flags).toEqual(['doorFull']);
  });
});

describe('a double tap', () => {
  const pickedUp = press(gameWith(lobby, ON_PARCEL), 1000);

  it('does not put down what was just picked up', () => {
    expect(DOUBLE_TAP_MS).toBe(500);
    expect(press(pickedUp, 1499.9)).toBe(pickedUp);
    expect(press(pickedUp, 1500).items.parcelA).toEqual(tileAt(2, 4));
  });

  it('does not pick up what was just put down', () => {
    const putDown = press(pickedUp, 2000);
    expect(press(putDown, 2499.9)).toBe(putDown);
    expect(press(putDown, 2500).items.parcelA).toEqual(held);
  });

  it('does not start the time again', () => {
    const twice = press(press(pickedUp, 1200), 1400);
    expect(press(twice, 1500).items.parcelA).toEqual(tileAt(2, 4));
  });

  it('does not put the item in its place, and says nothing at another one', () => {
    const atTable = gameWith(lobby, {
      tiles: { tiny: { x: 1, y: 3 } },
      items: { parcelA: tileAt(1, 3), presentRed: held },
    });
    const fits = press(atTable, 600);
    expect(fits.items.presentRed).toEqual({ object: 'table', nth: 0 });
    expect(press(fits, 1000)).toBe(fits);
    const again = press(fits, 1100);
    expect(again.items.parcelA).toEqual(held);
    expect(press(again, 1300)).toBe(again);
    expect(press(again, 1600).flags).toEqual(['tableFull']);

    const atChest = { tiles: { tiny: { x: 4, y: 3 } }, items: { decoy: tileAt(4, 3) } };
    const wrong = press(gameWith(lobby, atChest), 1000);
    expect(press(wrong, 1200)).toBe(wrong);
    expect(textOf(press(wrong, 1500))).toEqual(both('chest refuses'));
  });

  it('is of one player only', () => {
    const tiles = { tiny: { x: 2, y: 4 }, strongman: { x: 3, y: 4 } };
    const game = press(press(gameWith(lobby, { tiles }), 1000), 1001, 'p2');
    expect(game.items).toMatchObject({ parcelA: held, key: { elf: 'strongman' } });
    expect(game.lastActionAt).toEqual({ p1: 1000, p2: 1001 });
  });

  it('counts a refused item as a try, and does not hide its message', () => {
    const wrong = { tiles: { tiny: { x: 4, y: 3 } }, items: { decoy: held } };
    const game = press(gameWith(lobby, wrong), 1000);
    expect(textOf(game)).toEqual(both('chest refuses'));
    expect(game.lastActionAt).toEqual({ p1: 1000 });
    expect(press(game, 1499)).toBe(game);
    expect(press(game, 1500).toasts.p1?.number).toBe(2);
  });
});

describe('a place', () => {
  const tiles = { tiny: { x: 1, y: 3 }, strongman: { x: 2, y: 3 } };

  it.each([
    ['parcelA', 'presentRed'],
    ['presentRed', 'parcelA'],
  ])('is complete with the last item: %s, then %s', (first, second) => {
    const items = { [first]: held, [second]: { elf: 'strongman' } } as const;
    let game = press(gameWith(lobby, { tiles, items }), 1000);
    expect(textOf(game)).toBe('itFits');
    expect(game.flags).toEqual([]);
    game = press(game, 1001, 'p2');
    expect(game.flags).toEqual(['tableFull']);
    expect(textOf(game, 'p2')).toEqual(both('table complete'));
    expect(game.toasts.p1).toEqual({ number: 1, text: 'itFits' });
    expect(game.items).toMatchObject({
      [first]: { object: 'table', nth: 0 },
      [second]: { object: 'table', nth: 1 },
    });
  });

  it.each(['key', 'decoy'])('refuses the wrong item %s, and nothing else changes', (id) => {
    const game = gameWith(lobby, { tiles, items: { [id]: held } });
    expect(press(game, 1000)).toEqual({
      ...game,
      toasts: { p1: { number: 1, text: both('table refuses') } },
      lastActionAt: { p1: 1000 },
    });
  });

  it('that is a door opens with its item and is then used with empty or full hands', () => {
    const atDoor = { tiny: { x: 5, y: 1 }, strongman: { x: 6, y: 0 } };
    const items = { key: held, decoy: { elf: 'strongman' } } as const;
    const open = press(gameWith(lobby, { tiles: atDoor, items }), 1000);
    expect(open.flags).toEqual(['doorFull']);
    expect(open.completed).toBeNull();
    expect(press(open, 1499)).toBe(open);
    expect(press(open, 1500).completed).not.toBeNull();
    expect(press(open, 1001, 'p2').completed).not.toBeNull();
  });

  it('is not complete because something else has set its flag', () => {
    const game = gameWith(lobby, { tiles, items: { parcelA: held }, flags: ['tableFull'] });
    const after = press(game, 1000);
    expect(after.items.parcelA).toEqual({ object: 'table', nth: 0 });
    expect(textOf(after)).toBe('itFits');
  });
});

describe('with an item in the hands', () => {
  it('an elf holds a plate', () => {
    const tiles = { tiny: PLATES[0], strongman: PLATES[1] };
    const withItem = gameWith(lobby, { tiles, items: { parcelA: held } });
    const { plates, flags } = act(withItem, lobby, 'p1', { t: 'closePanel' }, 3000);
    expect({ plates, flags }).toEqual({ plates: {}, flags: ['lightOn'] });
  });

  it('an elf looks through the Magnifier and types a code', () => {
    let game = gameWith(lobby, { tiles: { tiny: { x: 8, y: 1 } }, items: { parcelA: held } });
    game = act(game, lobby, 'p1', { t: 'inspect' }, 1000);
    expect(game.inspecting).toEqual({ p1: 'safe' });
    game = act(game, lobby, 'p1', { t: 'keypad', digits: '12' }, 2000);
    expect(game.flags).toEqual(['safeOpen']);
    expect(game.items.parcelA).toEqual(held);
  });
});

describe('the item of a player who goes away', () => {
  const lost = (state: LobbyState, ...ids: string[]): LobbyState =>
    ids.reduce((current, id) => markAbsent(current, id, 0), state);
  function back(state: LobbyState, seat: string): LobbyState {
    const result = joinLobby(state, { room: 'MRÓZ', name: '', seat });
    if (!result.ok) throw new Error(result.code);
    return result.state;
  }
  function after(game: GameState, state: LobbyState, room: Room = itemRoom): GameState {
    const next = gameAfterLobbyChange(game, state, room, 0, 0);
    if (next === null) throw new Error('the game has ended');
    return next;
  }
  const OPEN_FLOOR = { x: 8, y: 3 };
  const carrying = (tiny: Tile, changes: Changes['items'] = {}): GameState => ({
    ...gameWith(lobby, { tiles: { tiny }, items: { parcelA: held, ...changes } }),
    lastActionAt: { p1: 100, p2: 50 },
  });

  it('lies on the tile of the elf, another one takes it, and the returning player has empty hands', () => {
    const without = lost(lobby, 'p1');
    let game = after(carrying(OPEN_FLOOR), without);
    expect(game.items.parcelA).toEqual({ tile: OPEN_FLOOR });
    expect(game.lastActionAt).toEqual({ p2: 50 });
    game = { ...game, tiles: { strongman: OPEN_FLOOR } };
    game = act(game, without, 'p2', { t: 'action' }, 1000);
    expect(game.items.parcelA).toEqual({ elf: 'strongman' });
    game = after(game, back(without, 'p1'));
    expect(itemOf(game, itemRoom, 'tiny')).toBeNull();
    expect(game.items.parcelA).toEqual({ elf: 'strongman' });
  });

  it('lies under the elf that returns, and can be taken at once', () => {
    const without = lost(lobby, 'p1');
    const game = after(after(carrying(OPEN_FLOOR), without), back(without, 'p1'));
    expect(game.tiles.tiny).toEqual(OPEN_FLOOR);
    expect(press(game, 101).items.parcelA).toEqual(held);
  });

  it('also when the seat ends or the room is completed', () => {
    expect(after(carrying(OPEN_FLOOR), leaveLobby(lobby, 'p1')).items.parcelA).toEqual({ tile: OPEN_FLOOR });
    const completed = { durationMs: 1, title: both('Out'), walkingSince: null };
    const done = { ...carrying(OPEN_FLOOR), completed };
    expect(after(done, lost(lobby, 'p1')).items.parcelA).toEqual({ tile: OPEN_FLOOR });
  });

  it('lies next to a plate or another item', () => {
    const landing = (tiny: Tile) => after(carrying(tiny), lost(lobby, 'p1')).items.parcelA;
    expect(landing(PLATES[0])).toEqual(tileAt(1, 4));
    // A dark plate, with a shining one next to it.
    expect(landing(PLATES[2])).toEqual(tileAt(9, 5));
    expect(landing({ x: 3, y: 4 })).toEqual(tileAt(3, 3));
  });

  it('can always be reached from where the elf stood', () => {
    const now = roomNow(itemRoom, carrying(OPEN_FLOOR));
    for (const tile of freeTiles(now)) {
      const game = after(carrying(tile), lost(lobby, 'p1'));
      const spot = game.items.parcelA;
      if (spot === undefined || !('tile' in spot)) throw new Error('not on the floor');
      const others = { ...game, items: { ...game.items, parcelA: held } };
      expect(canLieOn(others, itemRoom, spot.tile)).toBe(true);
      expect(reachable(now, tile)).toContain(nameOf(spot.tile));
    }
  });

  it('lies on another tile than the item of another player who goes away at the same time', () => {
    const start = carrying({ x: 8, y: 6 }, { presentRed: { elf: 'strongman' } });
    const game = { ...start, tiles: { ...start.tiles, strongman: { x: 8, y: 5 } } };
    expect(after(game, lost(lobby, 'p1', 'p2')).items).toMatchObject({
      parcelA: tileAt(8, 5),
      presentRed: tileAt(8, 4),
    });
  });

  it('does not change the items in the hands of the others', () => {
    const game = carrying(OPEN_FLOOR);
    expect(after(game, lost(lobby, 'p2')).items).toBe(game.items);
  });

  const wall = (tiles: Tile[]) => ({ id: 'wall', look: 'table', tiles, blocks: true });
  const parcel = (id: string, x: number, y: number) => ({
    ...{ id, look: 'parcel', tile: { x, y }, name: both(id) },
  });
  const small = (objects: object[], items: object[]): Room =>
    parseRoom('small', {
      ...{ cols: 6, rows: 6, tileWidth: 88, objects, items },
      startTiles: Object.fromEntries(ELF_IDS.map((elf, x) => [elf, { x, y: 5 }])),
    });
  const drop = (room: Room, changes: Changes): ItemSpot | undefined =>
    after(gameWith(lobby, { ...changes, items: { mine: held } }, room), lost(lobby, 'p1'), room).items.mine;

  it('does not fly over furniture to a near tile', () => {
    const column = [0, 1, 2, 3].map((y) => ({ x: 1, y }));
    const items = [parcel('a', 0, 0), parcel('b', 0, 1), parcel('c', 0, 2), parcel('mine', 5, 2)];
    // (2, 1) is as near as (0, 3), but behind the wall.
    expect(drop(small([wall(column)], items), { tiles: { tiny: { x: 0, y: 1 } } })).toEqual(tileAt(0, 3));
  });

  it('lies behind a crate when the corner is full', () => {
    const crate = { id: 'crate', look: 'crate', tiles: [{ x: 3, y: 3 }], blocks: true };
    const room = small([wall([{ x: 1, y: 0 }]), crate], [parcel('a', 0, 0), parcel('mine', 5, 2)]);
    const shut = { tiles: { tiny: { x: 0, y: 0 } }, movedTiles: { crate: { x: 0, y: 1 } } };
    expect(drop(room, shut)).toEqual(tileAt(2, 0));
  });
});

describe('a crate next to an item', () => {
  const strongman = playing('strongman', 'tiny');
  it.each<[Direction, Tile, Tile]>([
    ['se', { x: 6, y: 4 }, { x: 8, y: 4 }],
    ['nw', { x: 8, y: 4 }, { x: 6, y: 4 }],
    ['sw', { x: 7, y: 3 }, { x: 7, y: 5 }],
    ['ne', { x: 7, y: 5 }, { x: 7, y: 3 }],
  ])('is not pushed to the %s onto it', (_dir, from, to) => {
    const on = (tile: Tile): GameState =>
      gameWith(strongman, { tiles: { strongman: from }, items: { decoy: { tile } } });
    const blocked = on(to);
    expect(act(blocked, strongman, 'p1', { t: 'action' }, 1000)).toEqual({
      ...blocked,
      toasts: { p1: { number: 1, text: both('It does not move') } },
      lastActionAt: { p1: 1000 },
    });
    const moved = act(on({ x: 0, y: 0 }), strongman, 'p1', { t: 'action' }, 1000);
    expect(moved.movedTiles).toEqual({ crate: to });
  });
});

it('the state with items is the same after it is saved and read', () => {
  const items = { parcelA: held, presentRed: { object: 'table', nth: 0 } } as const;
  const game = { ...gameWith(lobby, { items }), lastActionAt: { p1: 12.5 } };
  expect(JSON.parse(JSON.stringify(game))).toEqual(game);
});
