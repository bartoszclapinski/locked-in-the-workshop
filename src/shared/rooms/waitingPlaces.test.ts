import { describe, expect, it } from 'vitest';
import { ELF_IDS } from '../lobby/elves';
import { LEVELS } from '../lobby/level';
import { parseRoom } from './room';

const both = (text: string) => ({ pl: `${text} (pl)`, en: `${text} (en)` });

const tooEarlyMessage = both('Too early');
const waits = (takesWhen: string) => ({ takesWhen, tooEarlyMessage });
const place = (id: string, x: number, more: object = {}) => ({
  ...{ id, look: 'shelf', tiles: [{ x, y: 0 }], blocks: true, waitsFor: [`for-${id}`] },
  ...{ completeFlag: `${id}Full`, completeMessage: both('Full'), wrongMessage: both('No'), ...more },
});
const lever = {
  ...{ id: 'lever', look: 'table', tiles: [{ x: 0, y: 0 }], blocks: true },
  rules: [{ conditions: [], effects: [{ type: 'setFlag', flag: 'byRule' }] }],
};
const closeUps = [
  {
    ...{ conditions: [], title: both('Safe'), lines: [{ text: both('Code') }] },
    keypad: { code: '1', flag: 'byKeypad', message: both('Click') },
  },
];
const safe = {
  id: 'safe',
  look: 'safe',
  tiles: [{ x: 2, y: 0 }],
  blocks: true,
  name: both('Safe'),
  closeUps,
};
const group = (more: object = {}) => ({
  ...{ id: 'power', tiles: [1, 3].map((x) => ({ x, y: 2 })), needed: { 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 } },
  ...{ way: { holdSeconds: 3 }, flag: 'byPlates', message: both('Power'), ...more },
});
const room = (objects: object[], plates: object[] = [group()]) => ({
  ...{ cols: 8, rows: 7, tileWidth: 96, plates },
  startTiles: Object.fromEntries(ELF_IDS.map((elf, x) => [elf, { x, y: 6 }])),
  objects: [lever, safe, ...objects],
  items: ['a', 'b'].map((id, x) => ({
    ...{ id: `for-${id}`, look: 'parcel', name: both(id), tile: { x, y: 4 } },
  })),
});
const placesOf = (data: object) => parseRoom('yard', data).objects.map((object) => object.place);

describe('takesWhen and tooEarlyMessage', () => {
  it.each(['byRule', 'byKeypad', 'byPlates', 'bFull'])('may be a flag of something else: %s', (flag) => {
    const places = placesOf(room([place('a', 4, waits(flag)), place('b', 6)]));
    expect(places[2]?.waits).toEqual({ flag, message: tooEarlyMessage });
  });

  it('may be a flag of a keypad of the same object', () => {
    const data = room([place('a', 4, { ...waits('gateOpen'), name: both('Gate'), closeUps: gateCloseUps })]);
    expect(placesOf(data)[2]?.waits?.flag).toBe('gateOpen');
  });

  it('do not exist in a place without them', () => {
    expect(placesOf(room([place('a', 4)]))[2]).not.toHaveProperty('waits');
  });

  const nothingElse = (flag: string) =>
    `objects[2].takesWhen: nothing else in the room sets the flag "${flag}"`;
  it.each([
    [
      'only takesWhen',
      place('a', 4, { takesWhen: 'byRule' }),
      'objects[2].tooEarlyMessage is missing, but the place has takesWhen',
    ],
    [
      'only tooEarlyMessage',
      place('a', 4, { tooEarlyMessage }),
      'objects[2].takesWhen is missing, but the place has tooEarlyMessage',
    ],
    [
      'takesWhen on an object that is no place',
      { ...lever, id: 'other', tiles: [{ x: 4, y: 0 }], ...waits('byRule') },
      'objects[2].takesWhen is only for a place with waitsFor',
    ],
    [
      'tooEarlyMessage on an object that is no place',
      { ...lever, id: 'other', tiles: [{ x: 4, y: 0 }], tooEarlyMessage },
      'objects[2].tooEarlyMessage is only for a place with waitsFor',
    ],
    ['an empty flag', place('a', 4, waits(' ')), 'objects[2].takesWhen must be a text that is not empty'],
    ['a flag that nothing sets', place('a', 4, waits('light')), nothingElse('light')],
    ['the flag of the place itself', place('a', 4, waits('aFull')), nothingElse('aFull')],
  ])('are refused with %s', (_case, object, problem) => {
    const data = room([object]);
    for (const level of LEVELS) expect(() => parseRoom('yard', data, level)).toThrow(new Error(problem));
  });

  it('need the message in both languages', () => {
    const data = room([place('a', 4, { takesWhen: 'byRule', tooEarlyMessage: { pl: 'Nie' } })]);
    expect(() => parseRoom('yard', data)).toThrow(/^objects\[2\]\.tooEarlyMessage/);
  });

  it('names the place without a flag, and not one that waits for this place', () => {
    const data = room([place('a', 4, waits('bFull')), place('b', 6, waits('light'))]);
    expect(() => parseRoom('yard', data)).toThrow(
      new Error('objects[3].takesWhen: nothing else in the room sets the flag "light"'),
    );
  });
});

const gateCloseUps = [{ ...closeUps[0], keypad: { code: '2', flag: 'gateOpen', message: both('Click') } }];

describe('things that wait for each other', () => {
  const inRing = (where: string, flag: string) =>
    new Error(`${where}: what sets the flag "${flag}" waits for ever, too`);

  it('may wait in a chain, in any order of the file', () => {
    const chain = room(
      [place('a', 4, waits('bFull')), place('b', 6, waits('byPlates'))],
      [group({ shinesWhen: 'byKeypad' })],
    );
    expect(placesOf(chain)).toHaveLength(4);
  });

  it('are refused when they are two places', () => {
    const ring = room([place('a', 4, waits('bFull')), place('b', 6, waits('aFull'))]);
    expect(() => parseRoom('yard', ring)).toThrow(inRing('objects[2].takesWhen', 'bFull'));
  });

  it('are refused when they are a place and a group of plates', () => {
    const ring = room([place('a', 4, waits('byPlates'))], [group({ shinesWhen: 'aFull' })]);
    expect(() => parseRoom('yard', ring)).toThrow(inRing('plates[0].shinesWhen', 'aFull'));
  });

  it('are refused when they are two groups of plates', () => {
    const tiles = [5, 7].map((x) => ({ x, y: 2 }));
    const other = group({ id: 'other', tiles, flag: 'otherDone', shinesWhen: 'byPlates' });
    const ring = room([], [group({ shinesWhen: 'otherDone' }), other]);
    expect(() => parseRoom('yard', { ...ring, items: [] })).toThrow(
      inRing('plates[0].shinesWhen', 'otherDone'),
    );
  });
});

describe('on a level', () => {
  const data = room([place('a', 4, waits('byRule'))]);

  it('only the message may differ', () => {
    const hard = { a: { tooEarlyMessage: both('No') } };
    const { objects } = parseRoom('yard', { ...data, levels: { hard } }, 'hard');
    expect(objects[2]?.place?.waits).toEqual({ flag: 'byRule', message: both('No') });
    expect(() => parseRoom('yard', { ...data, levels: { hard: { a: { takesWhen: 'byRule' } } } })).toThrow(
      new Error('levels.hard.a.takesWhen must be the same on every level'),
    );
  });

  it('the flag must still be set', () => {
    const message = { conditions: [], effects: [{ type: 'message', text: both('Nothing') }] };
    const levels = { easy: { lever: { rules: [message] } } };
    expect(() => parseRoom('yard', { ...data, levels }, 'easy')).toThrow(
      new Error('levels.easy: objects[2].takesWhen: nothing else in the room sets the flag "byRule"'),
    );
  });
});
