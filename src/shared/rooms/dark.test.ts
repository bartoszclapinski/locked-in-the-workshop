import { describe, expect, it } from 'vitest';
import { ELF_IDS } from '../lobby/elves';
import { LEVELS } from '../lobby/level';
import { parseRoom } from './room';

const both = (text: string) => ({ pl: `${text} (pl)`, en: `${text} (en)` });

const set = (flag: string) => ({ conditions: [], effects: [{ type: 'setFlag', flag }] });
const lever = {
  ...{ id: 'lever', look: 'table', tiles: [{ x: 0, y: 0 }], blocks: true, rules: [set('lightOn')] },
};
const place = (more: object = {}) => ({
  ...{ id: 'rack', look: 'shelf', tiles: [{ x: 4, y: 0 }], blocks: true, waitsFor: ['hay'] },
  ...{ completeFlag: 'rackFull', completeMessage: both('Full'), wrongMessage: both('No'), ...more },
});
const keypad = {
  ...{ id: 'safe', look: 'safe', tiles: [{ x: 2, y: 0 }], blocks: true, name: both('Safe') },
  closeUps: [
    {
      ...{ conditions: [], title: both('Safe'), lines: [{ text: both('Code') }] },
      keypad: { code: '1', flag: 'byKeypad', message: both('Click') },
    },
  ],
};
const lantern = (more: object = {}) => ({
  ...{ id: 'lamp', look: 'lantern', tile: { x: 0, y: 4 }, name: both('Lantern'), radius: 2.5, ...more },
});
const parcel = (more: object = {}) => ({
  ...{ id: 'hay', look: 'parcel', tile: { x: 1, y: 4 }, name: both('Hay'), ...more },
});
const plates = [
  {
    ...{ id: 'power', tiles: [1, 3].map((x) => ({ x, y: 2 })), needed: { 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 } },
    ...{ way: { holdSeconds: 3 }, flag: 'byPlates', message: both('Power') },
  },
];
const room = (more: object = {}) => ({
  ...{ cols: 8, rows: 7, tileWidth: 72, darkUntil: 'lightOn' },
  startTiles: Object.fromEntries(ELF_IDS.map((elf, x) => [elf, { x, y: 6 }])),
  objects: [lever, keypad, place()],
  items: [lantern(), parcel()],
  ...more,
});
const withoutDark = (more: object = {}) => {
  const { darkUntil, ...rest } = room(more);
  expect(darkUntil).toBe('lightOn');
  return rest;
};

describe('a dark room', () => {
  it('has its flag on every level, and a lantern with the radius of the level', () => {
    const levels = { easy: { items: { lamp: { radius: 3 } } }, hard: { items: { lamp: { radius: 2 } } } };
    const read = LEVELS.map((level) => parseRoom('cellar', room({ levels }), level));
    expect(read.map(({ darkUntil }) => darkUntil)).toEqual(['lightOn', 'lightOn', 'lightOn']);
    const radii = LEVELS.map((level, i) => [level, read[i]?.items[0]?.radius]);
    expect(Object.fromEntries(radii)).toEqual({ easy: 3, normal: 2.5, hard: 2 });
    expect(read[0]?.items[0]).toEqual({ ...lantern({ radius: 3 }), color: null, label: null });
  });

  it.each(['byKeypad', 'rackFull'])('may wait for a flag of a keypad or of a place: %s', (darkUntil) => {
    expect(parseRoom('cellar', room({ darkUntil })).darkUntil).toBe(darkUntil);
  });

  it.each([1, 1.5, 6])('may have this radius: %s', (radius) => {
    expect(parseRoom('cellar', room({ items: [lantern({ radius }), parcel()] })).items[0]?.radius).toBe(
      radius,
    );
  });

  it('leaves both fields out of a room that is not dark', () => {
    const read = parseRoom('cellar', withoutDark({ items: [parcel()] }));
    expect(read).not.toHaveProperty('darkUntil');
    expect(read.items[0]).not.toHaveProperty('radius');
  });

  const wrongRadius = 'items[0].radius must be a number from 1 to 6';
  it.each([
    ['an empty flag', room({ darkUntil: ' ' }), 'darkUntil must be a text that is not empty'],
    [
      'a flag that nothing sets',
      room({ darkUntil: 'light' }),
      'darkUntil: no effect in the room sets the flag "light"',
    ],
    ['no lantern', room({ items: [parcel()] }), 'darkUntil needs an item with the look lantern'],
    [
      'no items',
      room({ items: undefined, objects: [lever] }),
      'darkUntil needs an item with the look lantern',
    ],
    [
      'two lanterns',
      room({ items: [lantern(), parcel(), lantern({ id: 'other', tile: { x: 2, y: 4 }, inRoom: false })] }),
      'items[0] and items[2] are both a lantern, and a dark room has only one',
    ],
    [
      'a lantern that is not there',
      room({ items: [lantern({ inRoom: false }), parcel()] }),
      'items[0].inRoom must be true for a lantern',
    ],
    [
      'a place that waits for the lantern',
      room({ objects: [lever, keypad, place({ waitsFor: ['hay', 'lamp'] })] }),
      'objects[2].waitsFor[1] is the lantern, which would take the light away',
    ],
    ['plates', room({ plates }), 'plates must be left out in a room with darkUntil'],
    [
      'a lantern without darkUntil',
      withoutDark({ items: [parcel(), lantern()] }),
      'items[1].look is lantern, but the room has no darkUntil',
    ],
    ['a lantern without a radius', room({ items: [lantern({ radius: undefined }), parcel()] }), wrongRadius],
    ['a radius that is too small', room({ items: [lantern({ radius: 0.9 }), parcel()] }), wrongRadius],
    ['a radius that is too big', room({ items: [lantern({ radius: 6.1 }), parcel()] }), wrongRadius],
    ['a radius that is a text', room({ items: [lantern({ radius: '2' }), parcel()] }), wrongRadius],
    [
      'a radius of a parcel',
      room({ items: [lantern(), parcel({ radius: 2 })] }),
      'items[1].radius is only for a lantern',
    ],
    [
      'a rule that clears the flag',
      room({
        objects: [
          {
            ...lever,
            rules: [{ conditions: [], effects: [{ type: 'clearFlag', flag: 'lightOn' }] }, set('lightOn')],
          },
          ...[keypad, place()],
        ],
      }),
      'objects[0].rules[0].effects[0]: the flag "lightOn" must stay set, because darkUntil waits for it',
    ],
  ])('is refused with %s', (_case, data, problem) => {
    for (const level of LEVELS) expect(() => parseRoom('cellar', data, level)).toThrow(new Error(problem));
  });
});

describe('a dark room on a level', () => {
  const onHard = (hard: object) => () => parseRoom('cellar', room({ levels: { hard } }), 'hard');

  it.each([
    ['id', 'other'],
    ['look', 'parcel'],
    ['color', 'red'],
    ['tile', { x: 5, y: 5 }],
    ['name', both('Other')],
    ['label', both('Other')],
    ['inRoom', false],
  ])('cannot change this field of the lantern: %s', (field, value) => {
    expect(onHard({ items: { lamp: { [field]: value } } })).toThrow(
      new Error(`levels.hard.items.lamp.${field} must be the same on every level`),
    );
  });

  it('cannot give a radius to another item, or a wrong one to the lantern', () => {
    expect(onHard({ items: { hay: { radius: 2 } } })).toThrow(
      new Error('levels.hard.items.hay.radius is not a known field'),
    );
    expect(onHard({ items: { lamp: { radius: 7 } } })).toThrow(
      new Error('levels.hard: items[0].radius must be a number from 1 to 6'),
    );
  });

  it('can still change the name of another item', () => {
    const levels = { hard: { items: { hay: { name: both('Straw') } } } };
    expect(parseRoom('cellar', room({ levels }), 'hard').items[1]?.name).toEqual(both('Straw'));
  });

  it('is dark until the same flag, which must be set and may not be the job of a place with the lantern', () => {
    expect(onHard({ darkUntil: 'byKeypad' })).toThrow('levels.hard.darkUntil is not an object of the room');
    expect(onHard({ lever: { rules: [set('other')] } })).toThrow(
      new Error('levels.hard: darkUntil: no effect in the room sets the flag "lightOn"'),
    );
    expect(onHard({ rack: { waitsFor: ['lamp'] } })).toThrow(
      new Error('levels.hard: objects[2].waitsFor[0] is the lantern, which would take the light away'),
    );
  });
});
