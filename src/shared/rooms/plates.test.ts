import { describe, expect, it } from 'vitest';
import { LEVELS, type Level } from '../lobby/level';
import { neededPlates, type PlateGroup } from './plates';
import { parseRoom } from './room';

const startTiles = {
  ...{ strongman: { x: 2, y: 5 }, handyman: { x: 3, y: 5 }, tiny: { x: 4, y: 5 } },
  ...{ uvTorch: { x: 5, y: 5 }, runeReader: { x: 3, y: 6 }, keenEar: { x: 4, y: 6 } },
};
const both = (text: string) => ({ pl: `${text} (pl)`, en: `${text} (en)` });
const needed = { 2: 2, 3: 2, 4: 3, 5: 3, 6: 3 };
const power = {
  id: 'power',
  tiles: [
    { x: 1, y: 2 },
    { x: 6, y: 2 },
    { x: 6, y: 5 },
  ],
  needed,
  way: { holdSeconds: 3 },
  flag: 'lightOn',
  message: both('The power is on!'),
};
const tilesAt = (count: number) => Array.from({ length: count }, (_, i) => ({ x: i, y: 3 }));
const bell = { ...power, id: 'bell', tiles: tilesAt(2), needed: { 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 } };
const opens = { conditions: [], effects: [{ type: 'completeRoom', title: both('Open') }] };
const door = { id: 'door', look: 'door', tiles: [{ x: 3, y: 0 }], blocks: false, rules: [opens] };
const table = { id: 'table', look: 'table', tiles: [{ x: 1, y: 2 }], blocks: true };
const room = { cols: 8, rows: 7, tileWidth: 96, startTiles, objects: [door], plates: [power] };

const without = (group: object, field: string): object =>
  Object.fromEntries(Object.entries(group).filter(([name]) => name !== field));

describe('a group of plates in the room file', () => {
  it('is read as it is written', () => {
    expect(parseRoom('yard', room).plates).toEqual([power]);
    expect(parseRoom('yard', { ...room, plates: [power, bell] }).plates).toEqual([power, bell]);
    const sameTime = { ...power, way: { sameTime: true } };
    expect(parseRoom('yard', { ...room, plates: [sameTime] }).plates).toEqual([sameTime]);
  });

  it('may be left out', () => {
    expect(parseRoom('yard', without(room, 'plates')).plates).toEqual([]);
    expect(parseRoom('yard', { ...room, plates: [] }).plates).toEqual([]);
  });

  it('may have 6 plates, and 1 or 10 seconds', () => {
    const all = { ...power, tiles: tilesAt(6), needed: { 2: 2, 3: 3, 4: 4, 5: 5, 6: 6 } };
    for (const holdSeconds of [1, 10]) {
      const group = { ...all, way: { holdSeconds } };
      expect(parseRoom('yard', { ...room, plates: [group] }).plates).toEqual([group]);
    }
  });

  it('may lie under an object that does not block', () => {
    const mat = { ...door, id: 'mat', tiles: power.tiles };
    expect(parseRoom('yard', { ...room, objects: [mat] }).plates).toEqual([power]);
  });
});

describe('neededPlates', () => {
  it('is the number from the file, and 1 for one elf or none', () => {
    const [group] = parseRoom('yard', { ...room, plates: [power] }).plates as [PlateGroup];
    expect([0, 1, 2, 3, 4, 5, 6].map((elves) => neededPlates(group, elves))).toEqual([1, 1, 2, 2, 3, 3, 3]);
  });
});

describe('the flag of a group', () => {
  const rule = { conditions: [{ type: 'flag', flag: 'lightOn' }], effects: opens.effects };
  const objects = [{ ...door, openWhen: 'lightOn', lastWhen: 'lightOn', rules: [rule] }];

  it('counts as set for the objects of the room', () => {
    expect(parseRoom('yard', { ...room, objects }).objects[0]?.openWhen).toBe('lightOn');
  });

  it('is not set without the group', () => {
    expect(() => parseRoom('yard', { ...room, objects, plates: [] })).toThrow(
      new Error('objects[0].rules[0].conditions[0]: no effect in the room sets the flag "lightOn"'),
    );
  });
});

const seven = { ...power, tiles: tilesAt(7) };
const four = (value: unknown) => ({ needed: { ...needed, 4: value } });
const wholeSeconds = 'plates[0].way.holdSeconds must be a whole number from 1 to 10';
const eitherWay = 'plates[0].way must have either holdSeconds or sameTime';

/** Mistakes that a level can have, too: what is changed in the group. */
const CHANGEABLE: readonly [string, object, string][] = [
  ['a number is missing', { needed: without(needed, '4') }, 'plates[0].needed.4 is missing'],
  ['no numbers', { needed: 3 }, 'plates[0].needed must be an object'],
  ['a number for 7', { needed: { ...needed, 7: 3 } }, 'plates[0].needed.7 is not a known field'],
  ['a half', four(2.5), 'plates[0].needed.4 must be a whole number from 2 to 4'],
  ['a text', four('3'), 'plates[0].needed.4 must be a whole number from 2 to 4'],
  ['one plate', four(1), 'plates[0].needed.4 must be a whole number from 2 to 4'],
  ['more than elves', four(5), 'plates[0].needed.4 must be a whole number from 2 to 4'],
  [
    'more than plates',
    { needed: { ...needed, 6: 4 } },
    'plates[0].needed.6 is 4, but the group has only 3 plates',
  ],
  [
    'fewer with more elves',
    { needed: { ...needed, 6: 2 } },
    'plates[0].needed.6 is 2, less than for 5 elves',
  ],
  ['both ways', { way: { holdSeconds: 3, sameTime: true } }, eitherWay],
  ['neither way', { way: {} }, eitherWay],
  ['a way that is a text', { way: 'hold' }, 'plates[0].way must be an object'],
  ['an unknown way', { way: { seconds: 3 } }, 'plates[0].way.seconds is not a known field'],
  ['not the same time', { way: { sameTime: false } }, 'plates[0].way.sameTime must be true'],
  ['0 seconds', { way: { holdSeconds: 0 } }, wholeSeconds],
  ['11 seconds', { way: { holdSeconds: 11 } }, wholeSeconds],
  ['half a second', { way: { holdSeconds: 1.5 } }, wholeSeconds],
  ['a message in one language', { message: { pl: 'Jest prąd!' } }, 'plates[0].message: "en" is missing'],
  [
    'a message that is a text',
    { message: 'Jest prąd!' },
    'plates[0].message: must be an object with the texts "pl" and "en"',
  ],
];

describe('a mistake in the plates', () => {
  it.each<[string, object, string]>([
    ['not a list', { plates: {} }, 'plates must be a list'],
    ['not a group', { plates: ['power'] }, 'plates[0] must be an object'],
    ['an unknown field', { plates: [{ ...power, tile: 1 }] }, 'plates[0].tile is not a known field'],
    ['no id', { plates: [{ ...power, id: ' ' }] }, 'plates[0].id must be a text that is not empty'],
    [
      'the same id',
      { plates: [power, { ...bell, id: 'power' }] },
      'plates[0] and plates[1] have the same id "power"',
    ],
    ['no plates', { plates: [{ ...power, tiles: [] }] }, 'plates[0].tiles must be a list that is not empty'],
    ['7 plates', { plates: [seven] }, 'plates[0].tiles has 7 plates, and the most is 6'],
    [
      'outside the room',
      { plates: [{ ...power, tiles: [power.tiles[0], { x: 8, y: 2 }, power.tiles[2]] }] },
      'plates[0].tiles[1] (8, 2) is outside the room',
    ],
    ['under an object', { objects: [door, table] }, 'objects[1] blocks plates[0].tiles[0] (1, 2)'],
    [
      'on a starting tile',
      { plates: [{ ...power, tiles: [{ x: 2, y: 5 }, ...power.tiles] }] },
      'plates[0].tiles[0] (2, 5) is also startTiles.strongman',
    ],
    [
      'two plates of two groups on one tile',
      { plates: [power, { ...bell, tiles: [{ x: 1, y: 2 }, ...bell.tiles] }] },
      'plates[0].tiles[0] and plates[1].tiles[0] are both (1, 2)',
    ],
    [
      'two plates of one group on one tile',
      { plates: [{ ...power, tiles: [...power.tiles, { x: 6, y: 2 }] }] },
      'plates[0].tiles[1] and plates[0].tiles[3] are both (6, 2)',
    ],
    ['no flag', { plates: [without(power, 'flag')] }, 'plates[0].flag must be a text that is not empty'],
    ['no way', { plates: [without(power, 'way')] }, 'plates[0].way must be an object'],
    [
      'no message',
      { plates: [without(power, 'message')] },
      'plates[0].message: must be an object with the texts "pl" and "en"',
    ],
    [
      'an object with this id',
      { objects: [{ ...door, id: 'plates' }] },
      'objects[0].id must not be "plates"',
    ],
    ...CHANGEABLE.map(([name, change, problem]): [string, object, string] => [
      name,
      { plates: [{ ...power, ...change }] },
      problem,
    ]),
  ])('is found: %s', (_case, change, problem) => {
    for (const level of LEVELS) {
      expect(() => parseRoom('yard', { ...room, ...change }, level)).toThrow(new Error(problem));
    }
  });

  it.each(CHANGEABLE)('only on one level names the level: %s', (_case, change, problem) => {
    const data = { ...room, levels: { hard: { plates: { power: change } } } };
    expect(() => parseRoom('yard', data, 'hard')).toThrow(new Error(`levels.hard: ${problem}`));
    expect(parseRoom('yard', data)).toEqual(parseRoom('yard', room));
  });
});

describe('plates on a level', () => {
  const on = (level: Level, plates: unknown, asked: Level = level) =>
    parseRoom('yard', { ...room, plates: [power, bell], levels: { [level]: { plates } } }, asked).plates;

  it('have their own numbers, way and message on the same tiles', () => {
    const easy = { needed: bell.needed, way: { holdSeconds: 2 }, message: both('Light!') };
    expect(on('easy', { power: easy })).toEqual([{ ...power, ...easy }, bell]);
    expect(on('hard', { power: { way: { sameTime: true } } })).toEqual([
      { ...power, way: { sameTime: true } },
      bell,
    ]);
    expect(on('hard', { bell: { message: both('Ding!') } })).toEqual([
      power,
      { ...bell, message: both('Ding!') },
    ]);
  });

  it('can go from "same time" to a hold', () => {
    const data = {
      ...room,
      plates: [{ ...power, way: { sameTime: true } }],
      levels: { easy: { plates: { power: { way: { holdSeconds: 2 } } } } },
    };
    expect(parseRoom('yard', data, 'easy').plates[0]?.way).toEqual({ holdSeconds: 2 });
    expect(parseRoom('yard', data).plates[0]?.way).toEqual({ sameTime: true });
  });

  it('are as on Normal when the level says nothing about them', () => {
    expect(on('hard', { power: { way: { sameTime: true } } }, 'easy')).toEqual([power, bell]);
    expect(on('hard', {})).toEqual([power, bell]);
    const other = { ...room, levels: { hard: { door: { useFrom: [{ x: 3, y: 1 }] } } } };
    expect(parseRoom('yard', other, 'hard').plates).toEqual([power]);
  });

  const same = 'must be the same on every level';
  it.each<[string, unknown, string]>([
    ['other tiles', { power: { tiles: [] } }, `levels.hard.plates.power.tiles ${same}`],
    ['another id', { power: { id: 'x' } }, `levels.hard.plates.power.id ${same}`],
    ['another flag', { power: { flag: 'x' } }, `levels.hard.plates.power.flag ${same}`],
    ['an unknown group', { powr: {} }, 'levels.hard.plates.powr is not a group of plates of the room'],
    ['an object', { door: {} }, 'levels.hard.plates.door is not a group of plates of the room'],
    ['an unknown field', { power: { ways: 1 } }, 'levels.hard.plates.power.ways is not a known field'],
    ['a list', [], 'levels.hard.plates must be an object'],
    ['a group that is a text', { power: 'x' }, 'levels.hard.plates.power must be an object'],
  ])('that are wrong are found on every level: %s', (_case, plates, problem) => {
    for (const level of LEVELS) {
      expect(() => on('hard', plates, level)).toThrow(new Error(problem));
    }
  });
});
