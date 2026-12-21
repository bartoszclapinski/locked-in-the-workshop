import { describe, expect, it } from 'vitest';
import attic from '../../../tests/adventures/three-rooms/rooms/test-attic.json';
import cellar from '../../../tests/adventures/three-rooms/rooms/test-cellar.json';
import hall from '../../../tests/adventures/three-rooms/rooms/test-hall.json';
import type { Tile } from '../grid/tile';
import { readObjects } from './objects';
import {
  canUse,
  isBlocked,
  objectInReach,
  objectToInspect,
  roomNow,
  type MovedTiles,
  type PlacedObject,
} from './placedRoom';
import { parseRoom, type Room } from './room';

const size = { cols: 8, rows: 7 };

function roomWith(objects: object[]): Room {
  const corner = { x: 7, y: 6 };
  const startTiles: Room['startTiles'] = {
    strongman: corner,
    handyman: corner,
    tiny: corner,
    uvTorch: corner,
    runeReader: corner,
    keenEar: corner,
  };
  return {
    id: 'test-room',
    ...size,
    tileWidth: 96,
    startTiles,
    objects: readObjects(objects, size),
    drawnCodes: [],
    plates: [],
    items: [],
  };
}

const placed = (
  objects: object[],
  movedTiles: MovedTiles = {},
  flags: readonly string[] = [],
): readonly PlacedObject[] => roomNow(roomWith(objects), { movedTiles, flags, seed: 0 }).objects;

const names = (tiles: readonly Tile[] = []): string[] => tiles.map(({ x, y }) => `${x},${y}`).sort();

describe('roomNow', () => {
  const text = { pl: 'Coś', en: 'Something' };
  const looks = { name: text, closeUps: [{ conditions: [], title: text, lines: [{ text }] }] };
  const rules = [{ conditions: [], effects: [{ type: 'setFlag', flag: 'used' }] }];
  const shaft = {
    ...{ id: 'shaft', look: 'shaft', tiles: [{ x: 4, y: 5 }], blocks: false },
    ...{ useFrom: [4, 3].map((x) => ({ x, y: 5 })), rules, ...looks },
  };
  const board = {
    ...{ id: 'board', look: 'runeBoard', blocks: false, ...looks },
    tiles: [2, 3].map((y) => ({ x: 0, y })),
    useFrom: [2, 3].map((y) => ({ x: 0, y })),
  };
  const crate = { id: 'crate', look: 'crate', tiles: [{ x: 4, y: 5 }], blocks: true };
  const room = roomWith([shaft, board, crate]);
  const find = (id: string, movedTiles: MovedTiles): PlacedObject => {
    const object = roomNow(room, { movedTiles, flags: [], seed: 0 }).objects.find((other) => other.id === id);
    if (!object) throw new Error(`no object ${id}`);
    return object;
  };

  it('is the room of the file before anything moves', () => {
    const { objects, ...rest } = roomNow(room, { movedTiles: {}, flags: [], seed: 0 });
    expect({ ...rest, objects: room.objects, drawnCodes: [] }).toEqual(room);
    expect(objects).toEqual(
      room.objects.map((object) => ({
        ...object,
        ...{ isCovered: object.id === 'shaft', isOpen: false, isLast: false },
      })),
    );
  });

  it.each([
    ['in the middle', { x: 4, y: 3 }, ['3,3', '4,2', '4,4', '5,3']],
    ['in a corner', { x: 7, y: 6 }, ['6,6', '7,5']],
    ['at an edge', { x: 3, y: 6 }, ['2,6', '3,5', '4,6']],
  ])('an object moved %s is there and is used from the tiles around it', (_case, tile, useFrom) => {
    const object = find('crate', { crate: tile });
    expect(object.tiles).toEqual([tile]);
    expect(names(object.useFrom)).toEqual(useFrom);
    expect(object).toEqual({
      ...room.objects[2],
      ...{ tiles: [tile], useFrom: object.useFrom, isCovered: false, isOpen: false, isLast: false },
    });
  });

  it('leaves the other objects where they are, and the room of the file as it was', () => {
    const before = JSON.stringify(room);
    for (const id of ['shaft', 'board']) {
      const { isCovered, isOpen, isLast, ...object } = find(id, { crate: { x: 4, y: 3 } });
      expect([isCovered, isOpen, isLast]).toEqual([false, false, false]);
      expect(object).toEqual(room.objects.find((other) => other.id === id));
    }
    expect(JSON.stringify(room)).toBe(before);
  });

  it('an object under a blocking one is covered until that one moves away, and again when it is back', () => {
    expect(find('shaft', {}).isCovered).toBe(true);
    expect(find('shaft', { crate: { x: 4, y: 6 } }).isCovered).toBe(false);
    expect(find('shaft', { crate: { x: 4, y: 5 } }).isCovered).toBe(true);
  });

  it('an object on two tiles is not covered by something on one of them', () => {
    expect(find('board', { crate: { x: 0, y: 2 } }).isCovered).toBe(false);
  });

  it('an object on two tiles is covered by two others', () => {
    const second = { ...crate, id: 'second', tiles: [{ x: 0, y: 3 }] };
    const objects = placed([board, crate, second], { crate: { x: 0, y: 2 } });
    expect(objects.map(({ isCovered }) => isCovered)).toEqual([true, false, false]);
  });

  it('nothing covers itself, and an object that does not block covers nothing', () => {
    expect(find('crate', {}).isCovered).toBe(false);
  });

  it('a covered object is passed over, and can be used when it is free', () => {
    const next = { x: 3, y: 5 };
    const under = roomNow(room, { movedTiles: {}, flags: [], seed: 0 }).objects;
    expect(objectInReach(under, next)).toBeNull();
    expect(objectToInspect(under, next)).toBeNull();
    expect(canUse(find('shaft', {}), next)).toBe(false);

    const free = roomNow(room, { movedTiles: { crate: { x: 4, y: 3 } }, flags: [], seed: 0 }).objects;
    expect(objectInReach(free, next)?.id).toBe('shaft');
    expect(objectToInspect(free, next)?.id).toBe('shaft');
    expect(canUse(find('shaft', { crate: { x: 4, y: 3 } }), next)).toBe(true);
    expect(canUse(find('shaft', { crate: { x: 4, y: 3 } }), { x: 4, y: 6 })).toBe(false);
  });
});

describe('an object that opens or goes last with a flag', () => {
  const text = { pl: 'Coś', en: 'Something' };
  const usable = {
    rules: ['opened', 'late', 'other'].map((flag) => ({
      conditions: [],
      effects: [{ type: 'setFlag', flag }],
    })),
    ...{ name: text, closeUps: [{ conditions: [], title: text, lines: [{ text }] }] },
  };
  const at = (id: string, x: number, y: number, more: object = {}): object => ({
    ...{ id, look: 'safe', tiles: [{ x, y }], blocks: true, ...usable },
    ...more,
  });
  /** Both next to (2, 1). */
  const first = at('first', 3, 1, { openWhen: 'opened', lastWhen: 'late' });
  const second = at('second', 2, 2);
  const between = { x: 2, y: 1 };

  it.each<[string[], boolean, boolean]>([
    [[], false, false],
    [['other'], false, false],
    [['opened'], true, false],
    [['late'], false, true],
    [['opened', 'late'], true, true],
  ])('with the flags %o: open %s, last %s', (flags, isOpen, isLast) => {
    const [object, other] = placed([first, second], {}, flags);
    expect(object).toMatchObject({ isOpen, isLast });
    expect(other).toMatchObject({ isOpen: false, isLast: false });
  });

  it('keeps its place on the list', () => {
    expect(placed([first, second], {}, ['late']).map(({ id }) => id)).toEqual(['first', 'second']);
  });

  it('is found after the other ones once it is last, and still where it is alone', () => {
    for (const search of [objectInReach, objectToInspect]) {
      expect(search(placed([first, second]), between)?.id).toBe('first');
      const late = placed([first, second], {}, ['late']);
      expect(search(late, between)?.id).toBe('second');
      expect(search(late, { x: 3, y: 0 })?.id).toBe('first');
    }
  });

  it('keeps the order of the file among the last ones', () => {
    const both = placed([first, at('second', 2, 2, { lastWhen: 'late' })], {}, ['late']);
    expect(objectInReach(both, between)?.id).toBe('first');
    expect(objectToInspect(both, between)?.id).toBe('first');
  });

  it('is taken when the other one is covered', () => {
    const lid = { id: 'lid', look: 'crate', tiles: [{ x: 2, y: 2 }], blocks: true };
    const hole = at('second', 2, 2, { blocks: false, useFrom: [between] });
    const objects = placed([first, hole, lid], {}, ['late']);
    expect(objectInReach(objects, between)?.id).toBe('first');
    expect(objectToInspect(objects, between)?.id).toBe('first');
  });
});

describe('an object whose sign follows flags', () => {
  const flags = ['b1', 'b2', 'b3', 'b4', 'other'];
  const book = {
    ...{ id: 'book', look: 'book', tiles: [{ x: 3, y: 1 }], blocks: true },
    rules: [{ conditions: [], effects: flags.map((flag) => ({ type: 'setFlag', flag })) }],
    signWhen: { star: 'b1', moon: 'b2', heart: 'b3', drop: 'b4' },
  };
  const valve = { id: 'valve', look: 'valve', tiles: [{ x: 5, y: 1 }], blocks: true, sign: 'sun' };

  it.each([[[]], [['other']]])('has no field for a sign without its flags: %o', (set: string[]) => {
    expect(placed([book], {}, set)[0]).not.toHaveProperty('sign');
  });

  it.each([
    ['b1', 'star'],
    ['b2', 'moon'],
    ['b3', 'heart'],
    ['b4', 'drop'],
  ])('with the flag %s has the sign %s, and is not open', (flag, sign) => {
    expect(placed([book], {}, ['other', flag])[0]).toMatchObject({ sign, isOpen: false });
  });

  it('has the first sign on the list of the file when two flags are set, in any order', () => {
    expect(placed([book], {}, ['b2', 'b4'])[0]?.sign).toBe('moon');
    expect(placed([book], {}, ['b4', 'b2'])[0]?.sign).toBe('moon');
  });

  it.each(['bigClock', 'smallClock'])('shows the time of a %s, or none, and is never open', (look) => {
    const signWhen = { bell: 'b1', sun: 'b2', star: 'b3', moon: 'b4' };
    const clock = { ...book, look, signWhen };
    expect(placed([clock], {}, ['other'])[0]).not.toHaveProperty('sign');
    for (const [sign, flag] of Object.entries(signWhen)) {
      expect(placed([clock], {}, ['other', flag])[0]).toMatchObject({ sign, isOpen: false });
    }
  });

  it('leaves the fixed sign of another object as it is', () => {
    for (const set of [[], ['b1']]) expect(placed([book, valve], {}, set)[1]?.sign).toBe('sun');
  });
});

describe('isBlocked', () => {
  const objects = placed([
    { id: 'shaft', look: 'shaft', tiles: [{ x: 1, y: 1 }], blocks: false },
    {
      id: 'table',
      look: 'table',
      tiles: [
        { x: 5, y: 2 },
        { x: 6, y: 2 },
      ],
      blocks: true,
    },
  ]);

  it.each([
    ['every tile of a blocking object', { x: 6, y: 2 }, true],
    ['a tile next to it', { x: 7, y: 2 }, false],
    ['the tile of an object that does not block', { x: 1, y: 1 }, false],
  ])('for %s', (_case, tile, expected) => {
    expect(isBlocked(objects, tile)).toBe(expected);
  });
});

describe('a room without drawn codes', () => {
  it.each([
    ['cellar', cellar],
    ['hall', hall],
    ['attic', attic],
  ])('is the same with every seed: %s', (id, data) => {
    const room = parseRoom(id, data);
    const withSeed = (seed: number) => roomNow(room, { movedTiles: {}, flags: [], seed });
    expect(withSeed(2026)).toEqual(withSeed(1));
    expect(withSeed(1).objects.map(({ closeUps }) => closeUps)).toEqual(
      room.objects.map(({ closeUps }) => closeUps),
    );
    expect(room.drawnCodes).toEqual([]);
  });
});

describe('objectInReach', () => {
  const rules = [{ conditions: [], effects: [{ type: 'setFlag', flag: 'used' }] }];
  const at = (id: string, x: number, y: number, more: object = {}): object => ({
    id,
    look: 'crate',
    tiles: [{ x, y }],
    blocks: true,
    ...more,
  });
  const objects = placed([at('plain', 1, 1), at('first', 3, 1, { rules }), at('second', 2, 2, { rules })]);

  it('skips an object without rules', () => {
    expect(objectInReach(objects, { x: 1, y: 0 })).toBeNull();
    expect(objectInReach(objects, { x: 1, y: 2 })?.id).toBe('second');
  });

  it('takes the first one in the order of the file', () => {
    expect(objectInReach(objects, { x: 2, y: 1 })?.id).toBe('first');
    expect(objectInReach([...objects].reverse(), { x: 2, y: 1 })?.id).toBe('second');
  });

  it('is null away from everything', () => {
    expect(objectInReach(objects, { x: 7, y: 6 })).toBeNull();
  });
});

describe('objectToInspect', () => {
  const text = { pl: 'Coś', en: 'Something' };
  const looks = { name: text, closeUps: [{ conditions: [], title: text, lines: [{ text }] }] };
  const rules = [{ conditions: [], effects: [{ type: 'setFlag', flag: 'used' }] }];
  const at = (id: string, x: number, y: number, more: object): object => ({
    id,
    look: 'crate',
    tiles: [{ x, y }],
    blocks: true,
    ...more,
  });
  const objects = placed([
    at('onlyRules', 1, 1, { rules }),
    at('first', 3, 1, looks),
    at('second', 2, 2, { ...looks, rules }),
  ]);

  it('skips an object without close-ups, also when it has rules', () => {
    expect(objectToInspect(objects, { x: 1, y: 0 })).toBeNull();
    expect(objectToInspect(objects, { x: 1, y: 2 })?.id).toBe('second');
    expect(objectInReach(objects, { x: 1, y: 2 })?.id).toBe('onlyRules');
  });

  it('takes the first one in the order of the file, whether it has rules or not', () => {
    expect(objectToInspect(objects, { x: 2, y: 1 })?.id).toBe('first');
    expect(objectToInspect([...objects].reverse(), { x: 2, y: 1 })?.id).toBe('second');
  });

  it('is null away from everything', () => {
    expect(objectToInspect(objects, { x: 7, y: 6 })).toBeNull();
  });
});
