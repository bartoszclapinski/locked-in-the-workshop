import { describe, expect, it } from 'vitest';
import { ELF_IDS } from '../lobby/elves';
import { LEVELS } from '../lobby/level';
import { parseRoom } from './room';

const both = (text: string) => ({ pl: `${text} (pl)`, en: `${text} (en)` });

const rule = (...effects: object[]) => ({ conditions: [], effects });
const set = (flag: string) => ({ type: 'setFlag', flag });
const clear = (flag: string) => ({ type: 'clearFlag', flag });
const object = (id: string, x: number, more: object) => ({
  ...{ id, look: 'shelf', tiles: [{ x, y: 0 }], blocks: true, ...more },
});
/** Sets and clears `x`. */
const valve = object('valve', 0, { rules: [rule(clear('x')), rule(set('x'))] });
const keypad = (flag: string) =>
  object('safe', 2, {
    name: both('Safe'),
    closeUps: [
      { conditions: [{ type: 'skill', elf: 'tiny' }], title: both('Tiny'), lines: [{ text: both('No') }] },
      {
        ...{ conditions: [], title: both('Safe'), lines: [{ text: both('Code') }] },
        keypad: { code: '1', flag, message: both('Click') },
      },
    ],
  });
const place = (completeFlag: string, more: object = {}) =>
  object('rack', 4, {
    ...{ waitsFor: ['hay'], completeFlag, completeMessage: both('Full'), wrongMessage: both('No') },
    ...more,
  });
const plates = (flag: string, more: object = {}) => [
  {
    ...{ id: 'power', tiles: [1, 3].map((x) => ({ x, y: 2 })), needed: { 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 } },
    ...{ way: { holdSeconds: 3 }, flag, message: both('Power'), ...more },
  },
];
const room = (objects: object[], more: object = {}) => ({
  ...{ cols: 8, rows: 7, tileWidth: 96 },
  startTiles: Object.fromEntries(ELF_IDS.map((elf, x) => [elf, { x, y: 6 }])),
  objects: [valve, ...objects],
  items: [{ id: 'hay', look: 'parcel', name: both('Hay'), tile: { x: 0, y: 4 } }],
  ...more,
});

describe('clearFlag in a room file', () => {
  it('is read with its flag', () => {
    const { objects } = parseRoom('yard', room([]));
    expect(objects[0]?.rules[0]?.effects).toEqual([{ type: 'clearFlag', flag: 'x' }]);
  });

  it('may clear a flag that another object sets, next to other ways to set other flags', () => {
    const other = object('other', 6, { rules: [rule(clear('y'))] });
    const setsY = object('lever', 7, { rules: [rule(set('y'))] });
    const data = room([keypad('byKeypad'), place('byPlace'), other, setsY], { plates: plates('byPlates') });
    expect(parseRoom('yard', data).objects).toHaveLength(5);
  });

  it.each([
    ['without a flag', { type: 'clearFlag' }, 'objects[0].rules[0].effects[0].flag must be a text that is'],
    ['with an unknown field', { ...clear('x'), to: 1 }, 'objects[0].rules[0].effects[0].to is not a known'],
  ])('is refused %s', (_case, effect, problem) => {
    const data = { ...room([]), objects: [{ ...valve, rules: [rule(effect), rule(set('x'))] }] };
    expect(() => parseRoom('yard', data)).toThrow(problem);
  });

  const stays = (because: string) =>
    `objects[0].rules[0].effects[0]: the flag "x" must stay set, because ${because}`;
  it.each([
    [
      'that nothing sets',
      room([object('other', 6, { rules: [rule({ type: 'message', text: both('Hm') }, clear('z'))] })]),
      'objects[1].rules[0].effects[1]: no rule in the room sets the flag "z"',
    ],
    [
      'that only a keypad sets',
      room([keypad('z'), object('other', 6, { rules: [rule(clear('z'))] })]),
      'objects[2].rules[0].effects[0]: no rule in the room sets the flag "z"',
    ],
    ['of a keypad', room([keypad('x')]), stays('objects[1].closeUps[1].keypad sets it')],
    ['of plates', room([], { plates: plates('x') }), stays('plates[0].flag sets it')],
    ['of a place', room([place('x')]), stays('objects[1].completeFlag sets it')],
    [
      'for which plates wait',
      room([], { plates: plates('done', { shinesWhen: 'x' }) }),
      stays('plates[0].shinesWhen waits for it'),
    ],
    [
      'for which a place waits',
      room([place('full', { takesWhen: 'x', tooEarlyMessage: both('Wait') })]),
      stays('objects[1].takesWhen waits for it'),
    ],
  ])('is refused for a flag %s', (_case, data, problem) => {
    for (const level of LEVELS) expect(() => parseRoom('yard', data, level)).toThrow(new Error(problem));
  });

  it('is also checked on a level', () => {
    const rules = [rule(clear('z')), rule(set('x'))];
    const data = room([], { levels: { hard: { valve: { rules } } } });
    expect(parseRoom('yard', data).objects).toHaveLength(1);
    expect(() => parseRoom('yard', data, 'hard')).toThrow(
      new Error('levels.hard: objects[0].rules[0].effects[0]: no rule in the room sets the flag "z"'),
    );
  });
});
