import { describe, expect, it } from 'vitest';
import { LEVELS } from '../lobby/level';
import { parseRoom } from './room';

const both = (text: string) => ({ pl: `${text} (pl)`, en: `${text} (en)` });
const startTiles = {
  ...{ strongman: { x: 2, y: 5 }, handyman: { x: 3, y: 5 }, tiny: { x: 4, y: 5 } },
  ...{ uvTorch: { x: 5, y: 5 }, runeReader: { x: 3, y: 6 }, keenEar: { x: 4, y: 6 } },
};
const group = (id: string, y: number, shinesWhen?: unknown) => ({
  ...{ id, tiles: [1, 3].map((x) => ({ x, y })), needed: { 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 } },
  ...{ way: { holdSeconds: 3 }, flag: `${id}Done`, message: both(id) },
  ...(shinesWhen === undefined ? {} : { shinesWhen }),
});
const lever = {
  ...{ id: 'lever', look: 'table', tiles: [{ x: 0, y: 0 }], blocks: true },
  rules: [{ conditions: [], effects: [{ type: 'setFlag', flag: 'byRule' }] }],
};
const safe = {
  ...{ id: 'safe', look: 'safe', tiles: [{ x: 2, y: 0 }], blocks: true, name: both('Safe') },
  closeUps: [
    {
      ...{ conditions: [], title: both('Safe'), lines: [{ text: both('Code') }] },
      keypad: { code: '1', flag: 'byKeypad', message: both('Click') },
    },
  ],
};
const shelf = {
  ...{ id: 'shelf', look: 'shelf', tiles: [{ x: 4, y: 0 }], blocks: true, waitsFor: ['ball'] },
  ...{ completeFlag: 'byItems', completeMessage: both('Full'), wrongMessage: both('No') },
};
const ball = { id: 'ball', look: 'parcel', name: both('Ball'), tile: { x: 6, y: 4 } };
const room = (...plates: object[]) => ({
  ...{ cols: 8, rows: 7, tileWidth: 96, startTiles, plates },
  ...{ objects: [lever, safe, shelf], items: [ball] },
});

describe('shinesWhen', () => {
  it.each(['byRule', 'byKeypad', 'byItems'])('may be a flag that an object sets: %s', (flag) => {
    const bed = group('bed', 2, flag);
    expect(parseRoom('yard', room(bed)).plates).toEqual([bed]);
  });

  it('may be the flag of another group, in any order', () => {
    const bed = group('bed', 2, 'powerDone');
    const power = group('power', 3);
    expect(parseRoom('yard', room(bed, power)).plates).toEqual([bed, power]);
    expect(parseRoom('yard', room(power, bed)).plates).toEqual([power, bed]);
  });

  it('does not exist in a group without it', () => {
    expect(parseRoom('yard', room(group('bed', 2))).plates[0]).not.toHaveProperty('shinesWhen');
  });

  const nothingElse = (flag: string) =>
    `plates[1].shinesWhen: nothing else in the room sets the flag "${flag}"`;
  it.each([
    ['a flag that nothing sets', 'clockOn', nothingElse('clockOn')],
    ['the flag of the group itself', 'bedDone', nothingElse('bedDone')],
    ['an empty text', ' ', 'plates[1].shinesWhen must be a text that is not empty'],
    ['not a text', true, 'plates[1].shinesWhen must be a text that is not empty'],
  ])('is refused when it is %s', (_case, flag, problem) => {
    const data = room(group('power', 3), group('bed', 2, flag));
    for (const level of LEVELS) expect(() => parseRoom('yard', data, level)).toThrow(new Error(problem));
  });

  it('is the same on every level', () => {
    const data = {
      ...room(group('bed', 2, 'byRule')),
      levels: { hard: { plates: { bed: { shinesWhen: 'byRule' } } } },
    };
    expect(() => parseRoom('yard', data)).toThrow(
      new Error('levels.hard.plates.bed.shinesWhen must be the same on every level'),
    );
  });

  it('is checked on every level, because a level can take away what sets the flag', () => {
    const message = { conditions: [], effects: [{ type: 'message', text: both('Nothing') }] };
    const data = {
      ...room(group('bed', 2, 'byRule')),
      levels: { easy: { lever: { rules: [message] } } },
    };
    expect(parseRoom('yard', data, 'hard').plates).toHaveLength(1);
    expect(() => parseRoom('yard', data, 'easy')).toThrow(
      new Error('levels.easy: plates[0].shinesWhen: nothing else in the room sets the flag "byRule"'),
    );
  });
});
