import { describe, expect, it } from 'vitest';
import { parseRoom } from './room';

const startTiles = {
  strongman: { x: 4, y: 4 },
  handyman: { x: 6, y: 4 },
  tiny: { x: 5, y: 5 },
  uvTorch: { x: 1, y: 3 },
  runeReader: { x: 1, y: 1 },
  keenEar: { x: 6, y: 1 },
};
const valid = { cols: 8, rows: 7, tileWidth: 96, startTiles, objects: [] };
const tree = { id: 'tree', look: 'tree', tiles: [{ x: 0, y: 0 }], blocks: true };
const shaft = {
  id: 'shaft',
  look: 'shaft',
  tiles: [{ x: 4, y: 5 }],
  blocks: false,
  useFrom: [{ x: 4, y: 5 }],
};
const crate = { id: 'crate', look: 'crate', tiles: [{ x: 4, y: 5 }], blocks: true };

describe('parseRoom', () => {
  it('reads a valid room and takes the id from outside', () => {
    expect(parseRoom('test-room', valid)).toEqual({
      id: 'test-room',
      ...valid,
      drawnCodes: [],
      plates: [],
      items: [],
    });
  });

  it.each([
    ['the room', { ...valid, id: 'other' }, 'id is not a known field'],
    [
      'startTiles',
      { ...valid, startTiles: { ...startTiles, santa: { x: 0, y: 0 } } },
      'startTiles.santa is not a known field',
    ],
    [
      'a starting tile',
      { ...valid, startTiles: { ...startTiles, tiny: { x: 5, y: 5, z: 1 } } },
      'startTiles.tiny.z is not a known field',
    ],
    [
      'an object',
      { ...valid, objects: [tree, { ...crate, block: true }] },
      'objects[1].block is not a known field',
    ],
    [
      'a tile of an object',
      { ...valid, objects: [{ ...tree, tiles: [{ x: 0, y: 0, z: 1 }] }] },
      'objects[0].tiles[0].z is not a known field',
    ],
  ])('refuses an unknown field in %s', (_case, data, problem) => {
    expect(() => parseRoom('test-room', data)).toThrow(problem);
  });

  it.each([null, undefined, 5, 'room', [valid]])('refuses %o', (data) => {
    expect(() => parseRoom('test-room', data)).toThrow('a room must be a JSON object');
  });

  describe.each(['cols', 'rows', 'tileWidth'])('%s', (field) => {
    it.each([undefined, 0, -8, 1.5, '8'])('cannot be %o', (value) => {
      expect(() => parseRoom('test-room', { ...valid, [field]: value })).toThrow(
        `${field} must be a positive whole number`,
      );
    });
  });

  it.each([undefined, null, 'none', []])('refuses startTiles %o', (value) => {
    expect(() => parseRoom('test-room', { ...valid, startTiles: value })).toThrow(
      'startTiles must be an object',
    );
  });

  it.each([
    ['nothing', undefined, 'startTiles.tiny is missing'],
    ['a fraction', { x: 1.5, y: 2 }, 'startTiles.tiny must have whole numbers x and y'],
    ['null', null, 'startTiles.tiny must have whole numbers x and y'],
    ['one coordinate', { x: 1 }, 'startTiles.tiny must have whole numbers x and y'],
    ['a tile behind the right edge', { x: 8, y: 5 }, 'startTiles.tiny (8, 5) is outside the room'],
    ['a tile behind the left edge', { x: 5, y: 7 }, 'startTiles.tiny (5, 7) is outside the room'],
    ['a negative tile', { x: -1, y: 5 }, 'startTiles.tiny (-1, 5) is outside the room'],
    ['a taken tile', { x: 4, y: 4 }, 'startTiles.strongman and startTiles.tiny are both (4, 4)'],
  ])('refuses %s as a starting tile', (_case, tiny, problem) => {
    expect(() => parseRoom('test-room', { ...valid, startTiles: { ...startTiles, tiny } })).toThrow(problem);
  });

  it('reads the objects in the order of the file', () => {
    const { objects } = parseRoom('test-room', { ...valid, objects: [shaft, crate, tree] });
    expect(objects.map(({ id }) => id)).toEqual(['shaft', 'crate', 'tree']);
    expect(objects[0]).toEqual({
      ...shaft,
      ...{ rules: [], name: null, closeUps: [], openWhen: null, lastWhen: null, place: null },
    });
  });

  it.each([
    ['no list of objects', undefined, 'objects must be a list'],
    ['an object instead of the list', { tree }, 'objects must be a list'],
    ['a text instead of an object', ['tree'], 'objects[0] must be an object'],
    ['no id', [{ ...tree, id: undefined }], 'objects[0].id must be a text that is not empty'],
    ['an empty id', [{ ...tree, id: ' ' }], 'objects[0].id must be a text that is not empty'],
    ['a number as the id', [{ ...tree, id: 5 }], 'objects[0].id must be a text that is not empty'],
    [
      'the same id twice',
      [tree, { ...crate, id: 'tree' }],
      'objects[0] and objects[1] have the same id "tree"',
    ],
    ['no look', [{ ...tree, look: undefined }], 'objects[0].look is not a known look: undefined'],
    ['an unknown look', [tree, { ...crate, look: 'box' }], 'objects[1].look is not a known look: "box"'],
    [
      'a look from the prototype',
      [{ ...tree, look: 'toString' }],
      'objects[0].look is not a known look: "toString"',
    ],
    ['no blocks', [{ ...tree, blocks: undefined }], 'objects[0].blocks must be true or false'],
    ['a text in blocks', [{ ...tree, blocks: 'yes' }], 'objects[0].blocks must be true or false'],
    ['no tiles', [{ ...tree, tiles: undefined }], 'objects[0].tiles must be a list that is not empty'],
    ['an empty list of tiles', [{ ...tree, tiles: [] }], 'objects[0].tiles must be a list that is not empty'],
    [
      'a fraction',
      [{ ...tree, tiles: [{ x: 0.5, y: 0 }] }],
      'objects[0].tiles[0] must have whole numbers x and y',
    ],
    [
      'a tile outside',
      [
        {
          ...tree,
          tiles: [
            { x: 0, y: 0 },
            { x: 8, y: 0 },
          ],
        },
      ],
      'objects[0].tiles[1] (8, 0) is outside the room',
    ],
    ['an empty useFrom', [{ ...tree, useFrom: [] }], 'objects[0].useFrom must be a list that is not empty'],
    [
      'a tile to use it from outside',
      [{ ...tree, useFrom: [{ x: 0, y: -1 }] }],
      'objects[0].useFrom[0] (0, -1) is outside the room',
    ],
    [
      'two blocking objects on one tile',
      [
        tree,
        {
          ...crate,
          tiles: [
            { x: 4, y: 5 },
            { x: 0, y: 0 },
          ],
        },
      ],
      'objects[0] and objects[1] both block (0, 0)',
    ],
    [
      'a blocking object on a starting tile',
      [tree, { ...crate, tiles: [{ x: 5, y: 5 }] }],
      'objects[1] blocks startTiles.tiny (5, 5)',
    ],
  ])('refuses %s', (_case, objects, problem) => {
    expect(() => parseRoom('test-room', { ...valid, objects })).toThrow(problem);
  });

  it('lets an object that does not block share a tile with another one and with an elf', () => {
    const rug = { ...shaft, id: 'rug', tiles: [startTiles.tiny] };
    expect(parseRoom('test-room', { ...valid, objects: [shaft, crate, rug] }).objects).toHaveLength(3);
  });

  describe('the name and the close-ups of an object', () => {
    const name = { pl: 'Skrzynia', en: 'Crate' };
    const closeUp = { conditions: [], title: name, lines: [{ text: name }] };
    const parse = (more: object) => parseRoom('test-room', { ...valid, objects: [{ ...crate, ...more }] });

    it('are read together', () => {
      const lines = [{ text: name, crossedOut: false }];
      expect(parse({ name, closeUps: [closeUp] }).objects[0]).toMatchObject({
        name,
        closeUps: [{ ...closeUp, lines, digit: null, helper: null, keypad: null }],
      });
    });

    it('can ask for a flag that a keypad sets', () => {
      const keypad = { code: '071', flag: 'x', message: name };
      const closeUps = [
        { ...closeUp, conditions: [{ type: 'flag', flag: 'x' }] },
        { ...closeUp, keypad },
      ];
      expect(parse({ name, closeUps }).objects[0]?.closeUps[1]).toMatchObject({ keypad });
    });

    it.each([
      ['a name alone', { name }, 'objects[0].closeUps is missing, but the object has a name'],
      [
        'close-ups alone',
        { closeUps: [closeUp] },
        'objects[0].name is missing, but the object has close-ups',
      ],
      [
        'a name without English',
        { name: { pl: 'Skrzynia' }, closeUps: [closeUp] },
        'objects[0].name: "en" is missing',
      ],
      [
        'an empty list of close-ups',
        { name, closeUps: [] },
        'objects[0].closeUps must be a list that is not empty',
      ],
      [
        'a flag that nothing sets',
        { name, closeUps: [{ ...closeUp, conditions: [{ type: 'flag', flag: 'x' }] }, closeUp] },
        'objects[0].closeUps[0].conditions[0]: no effect in the room sets the flag "x"',
      ],
    ])('refuse %s', (_case, more, problem) => {
      expect(() => parse(more)).toThrow(problem);
    });

    it('can ask for a flag that a rule sets', () => {
      const rules = [{ conditions: [], effects: [{ type: 'setFlag', flag: 'x' }] }];
      const closeUps = [{ ...closeUp, conditions: [{ type: 'flag', flag: 'x' }] }, closeUp];
      expect(parse({ name, closeUps, rules }).objects[0]?.closeUps).toHaveLength(2);
    });
  });

  describe('an effect that shows the close-up', () => {
    const text = { pl: 'Skrzynia', en: 'Crate' };
    const rules = [
      { conditions: [], effects: [{ type: 'message', text }] },
      { conditions: [], effects: [{ type: 'message', text }, { type: 'showCloseUp' }] },
    ];
    const parse = (more: object) =>
      parseRoom('test-room', { ...valid, objects: [tree, { ...crate, rules, ...more }] });

    it('is fine at an object with close-ups', () => {
      const closeUps = [{ conditions: [], title: text, lines: [{ text }] }];
      expect(parse({ name: text, closeUps }).objects[1]?.rules).toEqual(rules);
    });

    it('is refused at another one', () => {
      expect(() => parse({})).toThrow(
        'objects[1].closeUps is missing, but rules[1].effects[1] shows a close-up',
      );
    });
  });

  describe('an object that a rule pushes', () => {
    const text = { pl: 'Nie ma miejsca.', en: 'There is no room.' };
    const message = { type: 'message', text };
    const rules = [
      { conditions: [], effects: [message] },
      { conditions: [], effects: [message, { type: 'push', blockedText: text }] },
    ];
    const parse = (more: object) =>
      parseRoom('test-room', { ...valid, objects: [tree, { ...crate, rules, ...more }] });

    it('is fine when it blocks one tile and is used from the tiles next to it', () => {
      expect(parse({}).objects[1]?.rules).toEqual(rules);
    });

    it.each([
      ['does not block', { blocks: false }, 'objects[1].blocks must be true'],
      ['has two tiles', { tiles: [4, 3].map((x) => ({ x, y: 5 })) }, 'objects[1].tiles must be one tile'],
      [
        'has its own list of tiles to use it from',
        { useFrom: [{ x: 3, y: 5 }] },
        'objects[1].useFrom must be left out',
      ],
    ])('is refused when it %s', (_case, more, problem) => {
      expect(() => parse(more)).toThrow(`${problem}, because rules[1].effects[1] pushes the object`);
    });
  });

  describe('an object that opens or goes last with a flag', () => {
    const text = { pl: 'Sejf', en: 'Safe' };
    const keypad = { code: '071', flag: 'byKeypad', message: text };
    const safe = {
      ...{ ...crate, id: 'safe', look: 'safe', name: text },
      rules: [{ conditions: [], effects: [{ type: 'setFlag', flag: 'byRule' }] }],
      closeUps: [{ conditions: [], title: text, lines: [{ text }], keypad }],
    };
    const parse = (more: object) =>
      parseRoom('test-room', { ...valid, objects: [tree, { ...safe, ...more }] }).objects[1];

    it.each(['byKeypad', 'byRule'])('is read when the flag is set: %s', (flag) => {
      expect(parse({ openWhen: flag, lastWhen: flag })).toMatchObject({ openWhen: flag, lastWhen: flag });
    });

    it.each(['safe', 'door'])('can open with the look %s', (look) => {
      expect(parse({ look, openWhen: 'byRule' })?.openWhen).toBe('byRule');
    });

    it.each([
      ['openWhen that nothing sets', { openWhen: 'x' }, 'openWhen: no effect in the room sets the flag "x"'],
      ['lastWhen that nothing sets', { lastWhen: 'x' }, 'lastWhen: no effect in the room sets the flag "x"'],
      ['an empty openWhen', { openWhen: '' }, 'openWhen must be a text that is not empty'],
      ['a list in lastWhen', { lastWhen: ['byRule'] }, 'lastWhen must be a text that is not empty'],
      [
        'openWhen of a look without an open shape',
        { look: 'table', openWhen: 'byRule' },
        'openWhen is only for the looks safe, door',
      ],
    ])('is refused with %s', (_case, more, problem) => {
      expect(() => parse(more)).toThrow(`objects[1].${problem}`);
    });
  });

  describe('a condition on a flag', () => {
    const asksFor = (flag: string): object => ({
      ...tree,
      rules: [
        { conditions: [], effects: [{ type: 'setFlag', flag: 'other' }] },
        { conditions: [{ type: 'flag', flag }], effects: [{ type: 'setFlag', flag: 'seen' }] },
      ],
    });
    const lever = { ...crate, rules: [{ conditions: [], effects: [{ type: 'setFlag', flag: 'gateOpen' }] }] };

    it('that nothing in the room sets is refused', () => {
      expect(() => parseRoom('test-room', { ...valid, objects: [crate, asksFor('gateOpen')] })).toThrow(
        'objects[1].rules[1].conditions[0]: no effect in the room sets the flag "gateOpen"',
      );
    });

    it('is fine when another object sets it', () => {
      const room = parseRoom('test-room', { ...valid, objects: [asksFor('gateOpen'), lever] });
      expect(room.objects[1]?.rules).toEqual(lever.rules);
    });
  });
});
