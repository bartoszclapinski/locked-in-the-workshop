import { describe, expect, it } from 'vitest';
import { LEVELS, type Level } from '../lobby/level';
import { firstMet } from './conditions';
import { objectToInspect, roomNow, type PlacedObject } from './placedRoom';
import { parseRoom } from './room';

const startTiles = {
  ...{ strongman: { x: 4, y: 4 }, handyman: { x: 3, y: 4 }, tiny: { x: 2, y: 4 } },
  ...{ uvTorch: { x: 1, y: 4 }, runeReader: { x: 0, y: 4 }, keenEar: { x: 0, y: 3 } },
};
const both = (text: string) => ({ pl: `${text} (pl)`, en: `${text} (en)` });
const everybody = { conditions: [], title: both('Plain'), lines: [{ text: both('Nothing here') }] };
const forTiny = { ...everybody, conditions: [{ type: 'skill', elf: 'tiny' }], title: both('Small print') };
const message = (text: string) => ({ conditions: [], effects: [{ type: 'message', text: both(text) }] });
const opens = { conditions: [], effects: [{ type: 'completeRoom', title: both('Open') }] };

/** Objects that the Packing Room does not have, so nothing here can lean on it. */
const gate = { id: 'gate', look: 'door', tiles: [{ x: 4, y: 0 }], blocks: false, rules: [opens] };
const lamp = {
  ...{ id: 'lamp', look: 'tree', tiles: [{ x: 1, y: 1 }], blocks: true },
  ...{ name: both('Lamp'), closeUps: [everybody] },
};
const room = { cols: 5, rows: 5, tileWidth: 96, startTiles, objects: [gate, lamp] };

const levels = {
  easy: { lamp: { name: both('Bright lamp'), closeUps: [forTiny, everybody] } },
  hard: { lamp: { useFrom: [{ x: 1, y: 2 }] }, gate: { rules: [message('Stuck'), opens] } },
};

const objectOf = (data: object, level: Level, id: string): PlacedObject => {
  const { objects } = roomNow(parseRoom('yard', data, level), { movedTiles: {}, flags: [], seed: 0 });
  const object = objects.find((one) => one.id === id);
  if (!object) throw new Error(`no object ${id}`);
  return object;
};

describe('a room with data for the levels', () => {
  const data = { ...room, levels };

  it('is on Normal the room itself', () => {
    expect(parseRoom('yard', data)).toEqual(parseRoom('yard', room));
    expect(parseRoom('yard', data, 'normal')).toEqual(parseRoom('yard', room));
  });

  it('has whole fields replaced, and everything else as on Normal', () => {
    const normal = parseRoom('yard', room);
    const easy = parseRoom('yard', data, 'easy');
    expect(easy.objects[0]).toEqual(normal.objects[0]);
    expect(easy.objects[1]).toEqual({
      ...normal.objects[1],
      name: both('Bright lamp'),
      closeUps: [
        expect.objectContaining({ title: both('Small print') }),
        expect.objectContaining({ title: both('Plain') }),
      ],
    });
    const hard = parseRoom('yard', data, 'hard');
    expect(hard.objects[0]).toEqual({ ...normal.objects[0], rules: [message('Stuck'), opens] });
    expect(hard.objects[1]).toEqual({ ...normal.objects[1], useFrom: [{ x: 1, y: 2 }] });
    for (const { cols, rows, tileWidth, startTiles: tiles } of [easy, hard]) {
      expect({ cols, rows, tileWidth, startTiles: tiles }).toEqual({
        ...{ cols: 5, rows: 5, tileWidth: 96, startTiles },
      });
    }
  });

  it('is used from the changed tiles, and does and shows what the level says', () => {
    const at = { x: 0, y: 1 };
    expect(objectToInspect([objectOf(data, 'normal', 'lamp')], at)?.id).toBe('lamp');
    expect(objectToInspect([objectOf(data, 'hard', 'lamp')], at)).toBeNull();
    expect(objectToInspect([objectOf(data, 'hard', 'lamp')], { x: 1, y: 2 })?.id).toBe('lamp');

    const tiny = { skills: ['tiny' as const], flags: [] };
    expect(firstMet(objectOf(data, 'easy', 'lamp').closeUps, tiny)?.title).toEqual(both('Small print'));
    expect(firstMet(objectOf(data, 'normal', 'lamp').closeUps, tiny)?.title).toEqual(both('Plain'));
    expect(firstMet(objectOf(data, 'hard', 'gate').rules, tiny)?.effects[0]?.type).toBe('message');
    expect(firstMet(objectOf(data, 'normal', 'gate').rules, tiny)?.effects[0]?.type).toBe('completeRoom');
  });

  it('may have other flags for opening and going last', () => {
    const flags = { openWhen: 'up', lastWhen: 'up' };
    const rules = [{ conditions: [], effects: [{ type: 'setFlag', flag: 'up' }] }];
    const hard = parseRoom('yard', { ...room, levels: { hard: { gate: { ...flags, rules } } } }, 'hard');
    expect(hard.objects[0]).toMatchObject(flags);
  });

  it('does not change the data', () => {
    const before = JSON.stringify(data);
    for (const level of LEVELS) parseRoom('yard', data, level);
    expect(JSON.stringify(data)).toBe(before);
  });
});

describe('the drawn codes on a level', () => {
  const digit = (place: number) => ({ ...everybody, digit: { drawnCode: 'gate', place } });
  const keypad = { ...everybody, keypad: { drawnCode: 'gate', flag: 'up', message: both('Click') } };
  const showing = (place: number) => ({ ...lamp, id: `lamp${place}`, closeUps: [digit(place)] });
  const data = {
    ...{ ...room, startTiles },
    drawnCodes: { gate: { length: 1 } },
    objects: [{ ...gate, name: both('Gate'), closeUps: [keypad] }, showing(1)],
  };
  const codes = (level: Level, changes?: object) =>
    parseRoom('yard', { ...data, levels: { hard: changes } }, level).drawnCodes;

  it('replace all those of Normal', () => {
    const harder = { drawnCodes: { gate: { length: 1, without: [3, 5] } } };
    expect(codes('normal', harder)).toEqual([{ name: 'gate', length: 1, without: [] }]);
    expect(codes('hard', harder)).toEqual([{ name: 'gate', length: 1, without: [3, 5] }]);
    const fixed = {
      drawnCodes: {},
      gate: { closeUps: [{ ...keypad, keypad: { code: '7', flag: 'up', message: both('Click') } }] },
      lamp1: { closeUps: [everybody] },
    };
    expect(codes('hard', fixed)).toEqual([]);
  });

  it('are those of Normal when the level does not say anything about them', () => {
    const changes = { lamp1: { name: both('Bright lamp') } };
    expect(codes('hard', changes)).toEqual(codes('normal', changes));
    expect(codes('easy', changes)).toEqual(codes('normal', changes));
  });
});

describe('a room without data for a level', () => {
  it.each<[string, object, Level]>([
    ['no levels, on Easy', room, 'easy'],
    ['no levels, on Hard', room, 'hard'],
    ['no level at all in the list', { ...room, levels: {} }, 'hard'],
    ['only Easy, on Hard', { ...room, levels: { easy: levels.easy } }, 'hard'],
    ['only Hard, on Easy', { ...room, levels: { hard: levels.hard } }, 'easy'],
    ['a level without changes', { ...room, levels: { hard: {} } }, 'hard'],
  ])('is as on Normal: %s', (_case, data, level) => {
    expect(parseRoom('yard', data, level)).toEqual(parseRoom('yard', room));
  });
});

describe('a mistake in the levels', () => {
  const same = 'must be the same on every level';
  const badKeypad = { ...everybody, keypad: { code: 846, flag: 'up', message: both('Click') } };
  const asksForFlag = { ...everybody, conditions: [{ type: 'flag', flag: 'up' }] };

  it.each<[string, unknown, string]>([
    ['another level', { medium: {} }, 'levels.medium is not a known field'],
    ['Normal', { normal: {} }, 'levels.normal is not a known field'],
    ['a list of levels', [], 'levels must be an object'],
    ['null', null, 'levels must be an object'],
    ['a level that is a list', { hard: [] }, 'levels.hard must be an object'],
    ['a level that is null', { hard: null }, 'levels.hard must be an object'],
    ['an object that is a text', { hard: { lamp: 'x' } }, 'levels.hard.lamp must be an object'],
    ['an object that is not there', { hard: { sofa: {} } }, 'levels.hard.sofa is not an object of the room'],
    ['the size', { hard: { cols: 9 } }, 'levels.hard.cols is not an object of the room'],
    ['starting tiles', { easy: { startTiles } }, 'levels.easy.startTiles is not an object of the room'],
    ['another id', { hard: { lamp: { id: 'sun' } } }, `levels.hard.lamp.id ${same}`],
    ['another look', { hard: { lamp: { look: 'safe' } } }, `levels.hard.lamp.look ${same}`],
    ['a sign', { hard: { lamp: { sign: 'star' } } }, `levels.hard.lamp.sign ${same}`],
    [
      'a changing sign',
      { hard: { lamp: { signWhen: { star: 'up' } } } },
      `levels.hard.lamp.signWhen ${same}`,
    ],
    [
      'another time of a clock',
      { easy: { lamp: { signWhen: { bell: 'up' } } } },
      `levels.easy.lamp.signWhen ${same}`,
    ],
    ['a decoration', { easy: { lamp: { decor: 'presents' } } }, `levels.easy.lamp.decor ${same}`],
    ['no decoration', { hard: { lamp: { decor: null } } }, `levels.hard.lamp.decor ${same}`],
    ['other tiles', { hard: { lamp: { tiles: [] } } }, `levels.hard.lamp.tiles ${same}`],
    ['other blocks', { easy: { lamp: { blocks: true } } }, `levels.easy.lamp.blocks ${same}`],
    ['an unknown field', { easy: { lamp: { nmae: 1 } } }, 'levels.easy.lamp.nmae is not a known field'],
  ])('is found on every level: %s', (_case, wrong, problem) => {
    for (const level of LEVELS) {
      expect(() => parseRoom('yard', { ...room, levels: wrong }, level)).toThrow(new Error(problem));
    }
  });

  it.each<[string, object, string]>([
    [
      'a wrong code',
      { lamp: { closeUps: [everybody, badKeypad] } },
      'objects[1].closeUps[1].keypad.code must be a text of 1 to 6 digits',
    ],
    [
      'a flag nobody sets',
      { lamp: { closeUps: [asksForFlag, everybody] } },
      'objects[1].closeUps[0].conditions[0]: no effect in the room sets the flag "up"',
    ],
    [
      'close-ups without a name',
      { gate: { closeUps: [everybody] } },
      'objects[0].name is missing, but the object has close-ups',
    ],
  ])('in the room of one level names the level: %s', (_case, changes, problem) => {
    const data = { ...room, levels: { easy: changes } };
    expect(() => parseRoom('yard', data, 'easy')).toThrow(new Error(`levels.easy: ${problem}`));
    expect(parseRoom('yard', data)).toEqual(parseRoom('yard', room));
    expect(parseRoom('yard', data, 'hard')).toEqual(parseRoom('yard', room));
  });

  it('in the rules of a book names the level: they no longer set a flag of its signs', () => {
    const opens = { conditions: [], effects: [{ type: 'setFlag', flag: 'star' }] };
    const book = {
      ...{ id: 'book', look: 'book', tiles: [{ x: 2, y: 2 }], blocks: true },
      ...{ signWhen: { star: 'star' }, rules: [opens] },
    };
    const data = { ...room, objects: [gate, book], levels: { hard: { book: { rules: [message('No')] } } } };
    expect(() => parseRoom('yard', data, 'hard')).toThrow(
      new Error('levels.hard: objects[1].signWhen.star: no effect in the room sets the flag "star"'),
    );
    expect(parseRoom('yard', data).objects[1]?.signWhen).toEqual([{ sign: 'star', flag: 'star' }]);
  });

  it('in the room itself is never blamed on a level', () => {
    const closeUps = [{ ...everybody, title: undefined }];
    const data = { ...room, objects: [gate, { ...lamp, closeUps }], levels: { medium: {} } };
    for (const level of LEVELS) {
      expect(() => parseRoom('yard', data, level)).toThrow(
        new Error('objects[1].closeUps[0].title: must be an object with the texts "pl" and "en"'),
      );
    }
  });
});
