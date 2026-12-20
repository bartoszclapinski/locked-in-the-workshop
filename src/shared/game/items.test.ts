import { describe, expect, it } from 'vitest';
import type { Direction } from '../grid/direction';
import { parseRoom } from '../rooms/room';
import type { GameState } from './gameState';
import { DOUBLE_TAP_MS } from './items';
import { PLATES, ROOM_DATA, act, both, gameWith, playing, tileAt } from './testItemRoom';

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
    expect(game.handsUsedAt).toEqual({ p1: 1000, p2: 1001 });
  });

  it('counts a refused item as a try, not as a use of the hands', () => {
    const wrong = { tiles: { tiny: { x: 4, y: 3 } }, items: { decoy: held } };
    const game = press(gameWith(lobby, wrong), 1000);
    expect(textOf(game)).toEqual(both('chest refuses'));
    expect(press(game, 1001).toasts.p1?.number).toBe(2);
    expect(game.handsUsedAt).toEqual({});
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
    });
  });

  it('that is a door opens with its item and is then used with empty or full hands', () => {
    const atDoor = { tiny: { x: 5, y: 1 }, strongman: { x: 6, y: 0 } };
    const items = { key: held, decoy: { elf: 'strongman' } } as const;
    const open = press(gameWith(lobby, { tiles: atDoor, items }), 1000);
    expect(open.flags).toEqual(['doorFull']);
    expect(open.completed).toBeNull();
    expect(press(open, 1001).completed).not.toBeNull();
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
