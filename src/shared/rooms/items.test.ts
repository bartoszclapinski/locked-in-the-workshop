import { describe, expect, it } from 'vitest';
import { LEVELS, type Level } from '../lobby/level';
import { BUCKET_LOOKS } from './items';
import { parseRoom } from './room';

const startTiles = {
  ...{ strongman: { x: 3, y: 6 }, handyman: { x: 4, y: 6 }, tiny: { x: 5, y: 6 } },
  ...{ uvTorch: { x: 3, y: 7 }, runeReader: { x: 4, y: 7 }, keenEar: { x: 5, y: 7 } },
};
const both = (text: string) => ({ pl: `${text} (pl)`, en: `${text} (en)` });

const parcelA = {
  ...{ id: 'parcelA', look: 'parcel', tile: { x: 8, y: 5 } },
  ...{ name: both('Brown parcel'), label: both('Sticker: to the table') },
};
const presentRed = {
  ...{ id: 'presentRed', look: 'present', color: 'red', tile: { x: 6, y: 4 } },
  name: both('Red present'),
};
const presentBlue = { ...presentRed, id: 'presentBlue', color: 'blue', tile: { x: 7, y: 4 } };
/** Only on Hard. */
const parcelD = { ...parcelA, id: 'parcelD', tile: { x: 3, y: 4 }, inRoom: false };
const items = [parcelA, presentRed, presentBlue, parcelD];

const opens = { conditions: [], effects: [{ type: 'completeRoom', title: both('Open') }] };
const door = { id: 'door', look: 'door', tiles: [{ x: 4, y: 0 }], blocks: false, rules: [opens] };
const table = {
  ...{ id: 'table', look: 'table', blocks: true },
  tiles: [
    { x: 1, y: 2 },
    { x: 2, y: 2 },
  ],
  waitsFor: ['parcelA', 'presentRed'],
  ...{ completeFlag: 'tableFull', completeMessage: both('Full!'), wrongMessage: both('Not here.') },
};
const chest = {
  ...{ ...table, id: 'chest', look: 'present', tiles: [{ x: 8, y: 2 }], waitsFor: ['presentBlue'] },
  completeFlag: 'chestFull',
};
const room = { cols: 10, rows: 8, tileWidth: 88, startTiles, objects: [door, table, chest], items };

const read = (change: object = {}, level: Level = 'normal') =>
  parseRoom('depot', { ...room, ...change }, level);
const without = (one: object, field: string): object =>
  Object.fromEntries(Object.entries(one).filter(([name]) => name !== field));

const readA = { ...parcelA, color: null };
const readRed = { ...presentRed, label: null };
const readBlue = { ...presentBlue, label: null };
const readD = { ...without(parcelD, 'inRoom'), color: null };

describe('items in the room file', () => {
  it('are read as they are written, without those that are not in the room', () => {
    expect(read().items).toEqual([readA, readRed, readBlue]);
  });

  it('may be left out', () => {
    const objects = [door];
    expect(parseRoom('depot', { ...without(room, 'items'), objects }).items).toEqual([]);
    expect(read({ objects, items: [] }).items).toEqual([]);
  });

  it('may say that they are in the room and have no label', () => {
    const plain = { ...parcelA, inRoom: true, label: null };
    expect(read({ items: [plain, presentRed, presentBlue] }).items[0]).toEqual({ ...readA, label: null });
  });

  it.each(BUCKET_LOOKS)('may be a bucket, which has no color: %s', (look) => {
    const bucket = { ...parcelA, look };
    expect(read({ items: [bucket, presentRed, presentBlue] }).items[0]).toEqual({ ...readA, look });
    expect(() => read({ items: [{ ...bucket, color: 'red' }, presentRed, presentBlue] })).toThrow(
      new Error('items[0].color is only for a present'),
    );
  });

  it('may lie on an object that does not block', () => {
    const onDoor = { ...parcelA, tile: { x: 4, y: 0 } };
    expect(read({ items: [onDoor, presentRed, presentBlue] }).items[0]?.tile).toEqual({ x: 4, y: 0 });
  });

  it('that are not in the room may have the tile of something else', () => {
    for (const tile of [parcelA.tile, startTiles.tiny, { x: 1, y: 2 }]) {
      expect(read({ items: [parcelA, presentRed, presentBlue, { ...parcelD, tile }] }).items).toHaveLength(3);
    }
  });
});

describe('a place in the room file', () => {
  it('is read as it is written', () => {
    const [plain, first, second] = read().objects;
    expect(plain?.place).toBeNull();
    expect(first?.place).toEqual({
      items: ['parcelA', 'presentRed'],
      flag: 'tableFull',
      message: both('Full!'),
      wrongMessage: both('Not here.'),
    });
    expect(second?.place?.items).toEqual(['presentBlue']);
  });

  it('sets its flag, so openWhen and the rules may use it', () => {
    const rules = [{ conditions: [{ type: 'flag', flag: 'chestFull' }], effects: opens.effects }];
    const objects = [{ ...door, openWhen: 'tableFull', rules }, table, chest];
    expect(read({ objects }).objects[0]?.openWhen).toBe('tableFull');
    expect(() => read({ objects: [objects[0], table] })).toThrow(
      new Error('objects[0].rules[0].conditions[0]: no effect in the room sets the flag "chestFull"'),
    );
  });

  it('may wait for 6 items, and a table for 2 on every tile', () => {
    const six = Array.from({ length: 6 }, (_, x) => ({ ...parcelA, id: `p${x}`, tile: { x, y: 4 } }));
    const ids = six.map(({ id }) => id);
    const big = { ...chest, waitsFor: ids };
    expect(read({ items: six, objects: [big] }).objects[0]?.place?.items).toEqual(ids);
    const four = { ...table, waitsFor: ids.slice(0, 4) };
    expect(read({ items: six, objects: [four] }).objects[0]?.place?.items).toHaveLength(4);
  });
});

const notBoth = 'must be an object with the texts "pl" and "en"';
const inItem = (i: number, change: object) => ({
  items: items.map((item, j) => (i === j ? { ...item, ...change } : item)),
});
const inTable = (change: object) => ({ objects: [door, { ...table, ...change }, chest] });
const push = {
  conditions: [],
  effects: [{ type: 'push', blockedText: both('It will not move.') }],
};

/** Mistakes that a level can have, too: what is changed in the first item. */
const ITEM_ON_LEVEL: readonly [string, object, string][] = [
  ['a name in one language', { name: { pl: 'Paczka' } }, 'items[0].name: "en" is missing'],
  ['a name that is a text', { name: 'Paczka' }, `items[0].name: ${notBoth}`],
  ['a label in one language', { label: { en: 'Sticker' } }, 'items[0].label: "pl" is missing'],
  ['inRoom that is a text', { inRoom: 'no' }, 'items[0].inRoom must be true or false'],
  [
    'left out, but a place waits for it',
    { inRoom: false },
    'objects[1].waitsFor[0]: no item in the room has the id "parcelA"',
  ],
];

/** The same for the table. */
const TABLE_ON_LEVEL: readonly [string, object, string][] = [
  ['no items', { waitsFor: [] }, 'objects[1].waitsFor must be a list that is not empty'],
  ['an item that is a number', { waitsFor: [7] }, 'objects[1].waitsFor[0] must be a text that is not empty'],
  [
    '7 items',
    { waitsFor: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] },
    'objects[1].waitsFor has 7 items, and the most is 6',
  ],
  [
    'more items than the table has room for',
    { waitsFor: ['a', 'b', 'c', 'd', 'e'] },
    'objects[1].waitsFor has 5 items, but its table has room for 4',
  ],
  [
    'an unknown item',
    { waitsFor: ['parcelA', 'parcelX'] },
    'objects[1].waitsFor[1]: no item in the room has the id "parcelX"',
  ],
  [
    'an item that is not in the room',
    { waitsFor: ['parcelD'] },
    'objects[1].waitsFor[0]: no item in the room has the id "parcelD"',
  ],
  [
    'the same item twice',
    { waitsFor: ['parcelA', 'parcelA'] },
    'objects[1].waitsFor[0] and objects[1].waitsFor[1] are both "parcelA"',
  ],
  [
    'an item of another place',
    { waitsFor: ['parcelA', 'presentBlue'] },
    'objects[1].waitsFor[1] and objects[2].waitsFor[0] are both "presentBlue"',
  ],
  [
    'a message in one language',
    { completeMessage: { pl: 'Pełny!' } },
    'objects[1].completeMessage: "en" is missing',
  ],
  [
    'a wrong message in one language',
    { wrongMessage: { en: 'No.' } },
    'objects[1].wrongMessage: "pl" is missing',
  ],
];

describe('a mistake in the items and places', () => {
  it.each<[string, object, string]>([
    ['not a list', { items: {} }, 'items must be a list'],
    ['not an item', { items: ['parcelA'] }, 'items[0] must be an object'],
    ['an unknown field', inItem(0, { size: 2 }), 'items[0].size is not a known field'],
    ['no id', inItem(0, { id: ' ' }), 'items[0].id must be a text that is not empty'],
    ['the same id', inItem(1, { id: 'parcelA' }), 'items[0] and items[1] have the same id "parcelA"'],
    [
      'the same id, not in the room',
      inItem(3, { id: 'parcelA' }),
      'items[0] and items[3] have the same id "parcelA"',
    ],
    ['an unknown look', inItem(0, { look: 'box' }), 'items[0].look is not a known look: "box"'],
    ['an unknown color', inItem(1, { color: 'teal' }), 'items[1].color is not a known color: "teal"'],
    [
      'a present without a color',
      { items: [parcelA, without(presentRed, 'color'), presentBlue] },
      'items[1].color is missing, but the item is a present',
    ],
    ['a parcel with a color', inItem(0, { color: 'red' }), 'items[0].color is only for a present'],
    ['no name', { items: [without(parcelA, 'name')] }, `items[0].name: ${notBoth}`],
    ['no tile', { items: [without(parcelA, 'tile')] }, 'items[0].tile must have whole numbers x and y'],
    ['outside the room', inItem(0, { tile: { x: 10, y: 2 } }), 'items[0].tile (10, 2) is outside the room'],
    [
      'outside the room, not in the room',
      inItem(3, { tile: { x: 1, y: 8 } }),
      'items[3].tile (1, 8) is outside the room',
    ],
    ['under an object', inItem(0, { tile: { x: 1, y: 2 } }), 'objects[1] blocks items[0].tile (1, 2)'],
    [
      'on a starting tile',
      inItem(0, { tile: { x: 3, y: 6 } }),
      'items[0].tile (3, 6) is also startTiles.strongman',
    ],
    [
      'on the tile of another item',
      inItem(1, { tile: { x: 8, y: 5 } }),
      'items[0].tile and items[1].tile are both (8, 5)',
    ],
    [
      'the third entry stays the third one when an earlier item is not in the room',
      { items: [parcelD, parcelA, presentRed, { ...presentBlue, tile: { x: 8, y: 2 } }] },
      'objects[2] blocks items[3].tile (8, 2)',
    ],
    [
      'only the other fields of a place',
      { objects: [door, without(table, 'waitsFor'), chest] },
      'objects[1].waitsFor must be a list that is not empty',
    ],
    [
      'no flag',
      { objects: [door, without(table, 'completeFlag')] },
      'objects[1].completeFlag must be a text that is not empty',
    ],
    [
      'no message',
      { objects: [door, without(table, 'completeMessage')] },
      `objects[1].completeMessage: ${notBoth}`,
    ],
    [
      'no wrong message',
      { objects: [door, without(table, 'wrongMessage')] },
      `objects[1].wrongMessage: ${notBoth}`,
    ],
    [
      'a place that can be pushed',
      inTable({ tiles: [{ x: 1, y: 2 }], rules: [push] }),
      'objects[1].waitsFor must be left out, because rules[0].effects[0] pushes the object',
    ],
    [
      'a conveyor with 3 items on one tile',
      inTable({ look: 'conveyor', tiles: [{ x: 1, y: 2 }], waitsFor: ['a', 'b', 'c'] }),
      'objects[1].waitsFor has 3 items, but its conveyor has room for 2',
    ],
    ['an object with this id', { objects: [{ ...door, id: 'items' }] }, 'objects[0].id must not be "items"'],
    ...ITEM_ON_LEVEL.map(([name, change, problem]): [string, object, string] => [
      name,
      inItem(0, change),
      problem,
    ]),
    ...TABLE_ON_LEVEL.map(([name, change, problem]): [string, object, string] => [
      name,
      inTable(change),
      problem,
    ]),
  ])('is found: %s', (_case, change, problem) => {
    for (const level of LEVELS) expect(() => read(change, level)).toThrow(new Error(problem));
  });

  it('is found: on a plate', () => {
    const plate = {
      ...{ id: 'power', flag: 'lightOn', message: both('On!'), way: { holdSeconds: 3 } },
      needed: { 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 },
      tiles: [
        { x: 8, y: 5 },
        { x: 1, y: 5 },
      ],
    };
    expect(() => read({ plates: [plate] })).toThrow(
      new Error('items[0].tile (8, 5) is also plates[0].tiles[0]'),
    );
  });

  it.each([
    ...ITEM_ON_LEVEL.map(([name, change, problem]) => [name, { items: { parcelA: change } }, problem]),
    ...TABLE_ON_LEVEL.map(([name, change, problem]) => [name, { table: change }, problem]),
  ] as [string, object, string][])('only on one level names the level: %s', (_case, hard, problem) => {
    const levels = { hard };
    expect(() => read({ levels }, 'hard')).toThrow(new Error(`levels.hard: ${problem}`));
    expect(read({ levels })).toEqual(read());
  });
});

describe('items and places on a level', () => {
  it('may be left out on Easy, when no place waits for them', () => {
    const levels = {
      easy: { items: { parcelA: { inRoom: false } }, table: { waitsFor: ['presentRed'] } },
    };
    const easy = read({ levels }, 'easy');
    expect(easy.items).toEqual([readRed, readBlue]);
    expect(easy.objects[1]?.place?.items).toEqual(['presentRed']);
    expect(read({ levels })).toEqual(read());
    expect(read({ levels }, 'hard')).toEqual(read());
  });

  it('may be only on Hard, with other texts', () => {
    const wrongMessage = both('Think again.');
    const levels = {
      hard: {
        items: {
          parcelD: { inRoom: true },
          parcelA: { label: null },
          presentRed: { name: both('Present') },
        },
        table: { wrongMessage, completeMessage: both('Done!') },
      },
    };
    const hard = read({ levels }, 'hard');
    expect(hard.items).toEqual([
      { ...readA, label: null },
      { ...readRed, name: both('Present') },
      readBlue,
      readD,
    ]);
    const { message, flag, ...rest } = hard.objects[1]?.place ?? {};
    expect({ message, flag }).toEqual({ message: both('Done!'), flag: 'tableFull' });
    expect(rest).toEqual({ items: ['parcelA', 'presentRed'], wrongMessage });
    expect(read({ levels }, 'easy')).toEqual(read());
  });

  it('are checked against each other on this level', () => {
    const levels = { hard: { items: { parcelD: { inRoom: true } } } };
    const data = { items: [parcelA, presentRed, presentBlue, { ...parcelD, tile: parcelA.tile }], levels };
    expect(read(data).items).toHaveLength(3);
    expect(() => read(data, 'hard')).toThrow(
      new Error('levels.hard: items[0].tile and items[3].tile are both (8, 5)'),
    );
  });

  it('cannot make an object a place', () => {
    const levels = { hard: { door: { waitsFor: ['parcelD'] }, items: { parcelD: { inRoom: true } } } };
    expect(() => read({ levels }, 'hard')).toThrow(
      new Error('levels.hard: objects[0].completeFlag must be a text that is not empty'),
    );
  });

  const same = 'must be the same on every level';
  it.each<[string, object, string]>([
    ['an unknown item', { items: { foo: {} } }, 'levels.hard.items.foo is not an item of the room'],
    ['an object', { items: { table: {} } }, 'levels.hard.items.table is not an item of the room'],
    ['a tile', { items: { parcelA: { tile: {} } } }, `levels.hard.items.parcelA.tile ${same}`],
    ['a look', { items: { parcelA: { look: 'present' } } }, `levels.hard.items.parcelA.look ${same}`],
    ['a color', { items: { presentRed: { color: 'red' } } }, `levels.hard.items.presentRed.color ${same}`],
    ['an id', { items: { parcelA: { id: 'x' } } }, `levels.hard.items.parcelA.id ${same}`],
    ['the flag of a place', { table: { completeFlag: 'x' } }, `levels.hard.table.completeFlag ${same}`],
    [
      'an unknown field',
      { items: { parcelA: { size: 1 } } },
      'levels.hard.items.parcelA.size is not a known field',
    ],
    ['a list', { items: [] }, 'levels.hard.items must be an object'],
    ['an item that is a text', { items: { parcelA: 'x' } }, 'levels.hard.items.parcelA must be an object'],
  ])('that are wrong are found on every level: %s', (_case, hard, problem) => {
    for (const level of LEVELS) expect(() => read({ levels: { hard } }, level)).toThrow(new Error(problem));
  });
});
