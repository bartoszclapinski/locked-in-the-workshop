import { describe, expect, it } from 'vitest';
import type { Tile } from '../grid/tile';
import {
  BOOK_SIGNS,
  CLOCK_SIGNS,
  COOKIE_SIGNS,
  DRAWERS_SIGNS,
  OBJECT_LOOKS,
  REINDEER_SIGNS,
  TOY_SIGNS,
  VALVE_SIGNS,
  readObjects,
} from './objects';

const size = { cols: 8, rows: 7 };

function useFromOf(tiles: Tile[]): string[] {
  const [object] = readObjects([{ id: 'thing', look: 'table', tiles, blocks: true }], size);
  return (object?.useFrom ?? []).map(({ x, y }) => `${x},${y}`).sort();
}

describe('an object without useFrom', () => {
  it.each([
    ['in the middle', [{ x: 2, y: 4 }], ['1,4', '2,3', '2,5', '3,4']],
    ['in a corner', [{ x: 7, y: 0 }], ['6,0', '7,1']],
    ['at an edge', [{ x: 0, y: 3 }], ['0,2', '0,4', '1,3']],
    [
      'on two tiles',
      [
        { x: 5, y: 2 },
        { x: 6, y: 2 },
      ],
      ['4,2', '5,1', '5,3', '6,1', '6,3', '7,2'],
    ],
    [
      'around a tile that is next to it twice',
      [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ],
      ['0,1', '1,0', '1,2', '2,1'],
    ],
  ])('%s is used from the tiles next to it', (_case, tiles, expected) => {
    expect(useFromOf(tiles)).toEqual(expected);
  });
});

describe('the sign of a reindeer', () => {
  const stall = { id: 'stall', look: 'reindeer', tiles: [{ x: 0, y: 0 }], blocks: true };
  const read = (change: object) => readObjects([{ ...stall, ...change }], size)[0];

  it.each(REINDEER_SIGNS)('is read as it is written: %s', (sign) => {
    expect(read({ sign })?.sign).toBe(sign);
  });

  it('may be left out, and then there is no such field', () => {
    expect(read({})).not.toHaveProperty('sign');
  });

  it.each(['sun', 'toString', '', null, 1, true])('is refused when it is %o', (sign) => {
    expect(() => read({ sign })).toThrow(
      new Error(`objects[0].sign is not a known sign: ${JSON.stringify(sign)}`),
    );
  });

  it.each(OBJECT_LOOKS.filter((look) => !['reindeer', 'valve', 'drawers', 'toy', 'cookie'].includes(look)))(
    'is refused on another look: %s',
    (look) => {
      expect(() => read({ look, sign: 'star' })).toThrow(
        new Error('objects[0].sign is only for the looks reindeer, valve, drawers, toy, cookie'),
      );
    },
  );

  it.each(['mitten', 'snowflake', 'heart'])(
    'is refused when it is only a sign of other looks: %s',
    (sign) => {
      expect(() => read({ sign })).toThrow(
        new Error(`objects[0].sign is not a known sign: ${JSON.stringify(sign)}`),
      );
    },
  );
});

describe('the sign of a valve', () => {
  const valve = { id: 'valve', look: 'valve', tiles: [{ x: 0, y: 0 }], blocks: true };
  const read = (change: object) => readObjects([{ ...valve, ...change }], size)[0];

  it.each(VALVE_SIGNS)('is read as it is written: %s', (sign) => {
    expect(read({ sign })?.sign).toBe(sign);
  });

  it.each(['nose', 'bell', 'fish', 'mitten', 'snowflake', null])('is refused when it is %o', (sign) => {
    expect(() => read({ sign })).toThrow(
      new Error(`objects[0].sign is not a known sign: ${JSON.stringify(sign)}`),
    );
  });
});

describe('a cabinet of drawers', () => {
  const cabinet = { id: 'cabinet', look: 'drawers', tiles: [{ x: 2, y: 0 }], blocks: true, sign: 'star' };
  const read = (change: object) => readObjects([{ ...cabinet, ...change }], size)[0];

  it.each(DRAWERS_SIGNS)('has the sign as it is written: %s', (sign) => {
    expect(read({ sign })?.sign).toBe(sign);
  });

  it('has eight signs, two of them its own', () => {
    expect(DRAWERS_SIGNS).toHaveLength(8);
    expect(
      DRAWERS_SIGNS.filter((sign) => ![...REINDEER_SIGNS, ...VALVE_SIGNS].some((other) => other === sign)),
    ).toEqual(['mitten', 'snowflake']);
  });

  it('needs a sign', () => {
    expect(() => readObjects([{ ...cabinet, sign: undefined }], size)).toThrow(
      new Error('objects[0].sign is missing, and the look drawers needs one'),
    );
  });

  it.each(['nose', 'fish', null, ''])('is refused with the sign %o', (sign) => {
    expect(() => read({ sign })).toThrow(
      new Error(`objects[0].sign is not a known sign: ${JSON.stringify(sign)}`),
    );
  });

  it('can be opened by a flag', () => {
    const rules = [{ conditions: [], effects: [{ type: 'setFlag', flag: 'found' }] }];
    expect(read({ openWhen: 'found', rules })?.openWhen).toBe('found');
  });
});

describe('a big toy', () => {
  const toy = { id: 'thing', look: 'toy', tiles: [{ x: 2, y: 3 }], blocks: true, sign: 'drum' };
  const read = (change: object) => readObjects([{ ...toy, ...change }], size)[0];

  it.each(['drum', 'duck', 'train', 'bear'])('has the sign as it is written: %s', (sign) => {
    expect(read({ sign })?.sign).toBe(sign);
  });

  it('has four signs, which no other look has', () => {
    expect(TOY_SIGNS).toEqual(['drum', 'duck', 'train', 'bear']);
    for (const look of ['drawers', 'valve', 'reindeer']) {
      expect(() => read({ look })).toThrow(new Error('objects[0].sign is not a known sign: "drum"'));
    }
  });

  it('needs a sign', () => {
    expect(() => read({ sign: undefined })).toThrow(
      new Error('objects[0].sign is missing, and the look toy needs one'),
    );
  });

  it.each(['star', 'nose', '', null])('is refused with the sign %o', (sign) => {
    expect(() => read({ sign })).toThrow(
      new Error(`objects[0].sign is not a known sign: ${JSON.stringify(sign)}`),
    );
  });

  it('can be opened by a flag', () => {
    const rules = [{ conditions: [], effects: [{ type: 'setFlag', flag: 'plays' }] }];
    expect(read({ openWhen: 'plays', rules })?.openWhen).toBe('plays');
  });
});

describe('a big cookie', () => {
  const cookie = { id: 'thing', look: 'cookie', tiles: [{ x: 2, y: 3 }], blocks: false, sign: 'star' };
  const read = (change: object) => readObjects([{ ...cookie, ...change }], size)[0];

  it.each(['star', 'heart', 'moon'])('has the sign as it is written: %s', (sign) => {
    expect(read({ sign })?.sign).toBe(sign);
  });

  it('has three signs', () => {
    expect(COOKIE_SIGNS).toEqual(['star', 'heart', 'moon']);
  });

  it('needs a sign', () => {
    expect(() => read({ sign: undefined })).toThrow(
      new Error('objects[0].sign is missing, and the look cookie needs one'),
    );
  });

  it.each(['bell', 'drum', '', null])('is refused with the sign %o', (sign) => {
    expect(() => read({ sign })).toThrow(
      new Error(`objects[0].sign is not a known sign: ${JSON.stringify(sign)}`),
    );
  });

  it('can be opened by a flag', () => {
    const rules = [{ conditions: [], effects: [{ type: 'setFlag', flag: 'iced' }] }];
    expect(read({ openWhen: 'iced', rules })?.openWhen).toBe('iced');
  });
});

describe('a tray', () => {
  const tiles = [2, 3, 4].map((x) => ({ x, y: 3 }));
  const tray = { id: 'row', look: 'tray', tiles, blocks: false };
  const read = (change: object) => readObjects([{ ...tray, ...change }], size)[0];

  it('is only a look on some tiles: nobody can use it, look at it or bump into it', () => {
    expect(read({})).toMatchObject({ look: 'tray', tiles, blocks: false, rules: [], closeUps: [] });
    expect(read({})).toMatchObject({ openWhen: null, place: null });
    for (const field of ['sign', 'signWhen', 'decor']) expect(read({})).not.toHaveProperty(field);
  });

  it.each([
    ['sign', { sign: 'star' }],
    ['signWhen', { signWhen: [{ sign: 'star', flag: 'on' }] }],
    ['decor', { decor: 'presents' }],
    ['openWhen', { openWhen: 'on' }],
  ])('is refused with the field %s', (field, change) => {
    expect(() => read(change)).toThrow(`objects[0].${field}`);
    expect(() => read(change)).toThrow('is only for the look');
  });
});

describe('a book', () => {
  const setting = (...flags: string[]) => ({
    rules: [{ conditions: [], effects: flags.map((flag) => ({ type: 'setFlag', flag })) }],
  });
  const book = {
    ...{ id: 'book', look: 'book', tiles: [{ x: 2, y: 3 }], blocks: true },
    ...setting('a', 'b', 'c', 'd'),
  };
  const read = (change: object) => readObjects([{ ...book, ...change }], size)[0];
  const place = 'objects[0].signWhen';

  it('has four signs', () => {
    expect(BOOK_SIGNS).toEqual(['star', 'moon', 'heart', 'drop']);
  });

  it('keeps the signs and their flags in the order of the file', () => {
    expect(read({ signWhen: { star: 'a', moon: 'b', heart: 'c', drop: 'd' } })?.signWhen).toEqual([
      { sign: 'star', flag: 'a' },
      { sign: 'moon', flag: 'b' },
      { sign: 'heart', flag: 'c' },
      { sign: 'drop', flag: 'd' },
    ]);
    expect(read({ signWhen: { drop: 'b', star: 'a' } })?.signWhen).toEqual([
      { sign: 'drop', flag: 'b' },
      { sign: 'star', flag: 'a' },
    ]);
  });

  it('has no fixed sign, and the other looks have no field for a changing one', () => {
    expect(read({ signWhen: { star: 'a' } })).not.toHaveProperty('sign');
    expect(read({ look: 'crate' })).not.toHaveProperty('signWhen');
  });

  it.each<[string, object, string]>([
    ['no signWhen', {}, `${place} is missing, and the look book needs one`],
    ['no sign at all', { signWhen: {} }, `${place} must have at least one sign`],
    ['an unknown sign', { signWhen: { sun: 'a' } }, `${place} has an unknown sign: "sun"`],
    ['a sign of the clocks', { signWhen: { bell: 'a' } }, `${place} has an unknown sign: "bell"`],
    ['a sign of every object', { signWhen: { toString: 'a' } }, `${place} has an unknown sign: "toString"`],
    [
      'a flag that nothing sets',
      { signWhen: { star: 'x' } },
      `${place}.star: no effect in the room sets the flag "x"`,
    ],
    [
      'the same flag twice',
      { signWhen: { star: 'a', moon: 'a' } },
      `${place}.star and ${place}.moon have the same flag "a"`,
    ],
    ['an empty flag', { signWhen: { star: '' } }, `${place}.star must be a text that is not empty`],
    ['a list', { signWhen: ['star'] }, `${place} must be an object`],
    ['null', { signWhen: null }, `${place} must be an object`],
    [
      'a fixed sign',
      { signWhen: { star: 'a' }, sign: 'star' },
      'objects[0].sign is only for the looks reindeer, valve, drawers, toy, cookie',
    ],
    [
      'openWhen',
      { signWhen: { star: 'a' }, openWhen: 'b' },
      'objects[0].openWhen is only for the looks safe, door, bed, reindeer, boiler, valve, drawers, toy, cookie',
    ],
  ])('is refused with %s', (_case, change, problem) => {
    expect(() => read(change)).toThrow(new Error(problem));
  });

  const CHANGING: readonly string[] = ['book', 'bigClock', 'smallClock'];
  it.each(OBJECT_LOOKS.filter((look) => !CHANGING.includes(look)))(
    'only a book and the clocks of the tower have a changing sign, not another look: %s',
    (look) => {
      const sign = { drawers: 'star', toy: 'drum', cookie: 'star' }[look as string];
      expect(() => read({ look, ...(sign && { sign }), signWhen: { star: 'a' } })).toThrow(
        new Error(`${place} is only for the looks book, bigClock, smallClock`),
      );
    },
  );
});

describe('the clocks of the tower', () => {
  it('have the four times of the day in their order', () => {
    expect(CLOCK_SIGNS).toEqual(['bell', 'sun', 'star', 'moon']);
  });
});

describe.each(['bigClock', 'smallClock'])('a %s', (look) => {
  const effects = ['a', 'b', 'c', 'd'].map((flag) => ({ type: 'setFlag', flag }));
  const clock = {
    ...{ id: 'tower', look, tiles: [{ x: 2, y: 3 }], blocks: true },
    rules: [{ conditions: [], effects }],
  };
  const read = (change: object) => readObjects([{ ...clock, ...change }], size)[0];
  const place = 'objects[0].signWhen';

  it('keeps the signs and their flags in the order of the file, also only some of them', () => {
    expect(read({ signWhen: { bell: 'a', sun: 'b', star: 'c', moon: 'd' } })?.signWhen).toEqual([
      { sign: 'bell', flag: 'a' },
      { sign: 'sun', flag: 'b' },
      { sign: 'star', flag: 'c' },
      { sign: 'moon', flag: 'd' },
    ]);
    expect(read({ signWhen: { moon: 'b', bell: 'a' } })?.signWhen).toEqual([
      { sign: 'moon', flag: 'b' },
      { sign: 'bell', flag: 'a' },
    ]);
  });

  it('has no fixed sign and is never open', () => {
    expect(read({ signWhen: { bell: 'a' } })).not.toHaveProperty('sign');
    expect(read({ signWhen: { bell: 'a' } })?.openWhen).toBeNull();
  });

  it.each<[string, object, string]>([
    ['no signWhen', {}, `${place} is missing, and the look ${look} needs one`],
    ['no sign at all', { signWhen: {} }, `${place} must have at least one sign`],
    ['a sign of a book', { signWhen: { heart: 'a' } }, `${place} has an unknown sign: "heart"`],
    ['a sign of every object', { signWhen: { toString: 'a' } }, `${place} has an unknown sign: "toString"`],
    [
      'a flag that nothing sets',
      { signWhen: { bell: 'x' } },
      `${place}.bell: no effect in the room sets the flag "x"`,
    ],
    [
      'the same flag twice',
      { signWhen: { bell: 'a', sun: 'a' } },
      `${place}.bell and ${place}.sun have the same flag "a"`,
    ],
    ['an empty flag', { signWhen: { bell: '' } }, `${place}.bell must be a text that is not empty`],
    ['a list', { signWhen: ['bell'] }, `${place} must be an object`],
    ['null', { signWhen: null }, `${place} must be an object`],
    [
      'a fixed sign',
      { signWhen: { bell: 'a' }, sign: 'bell' },
      'objects[0].sign is only for the looks reindeer, valve, drawers, toy, cookie',
    ],
    [
      'openWhen',
      { signWhen: { bell: 'a' }, openWhen: 'b' },
      'objects[0].openWhen is only for the looks safe, door, bed, reindeer, boiler, valve, drawers, toy, cookie',
    ],
  ])('is refused with %s', (_case, change, problem) => {
    expect(() => read(change)).toThrow(new Error(problem));
  });
});

describe('the decorations of an object', () => {
  const conveyor = { id: 'belt', look: 'conveyor', tiles: [{ x: 1, y: 0 }], blocks: true };
  const table = { id: 'desk', look: 'table', tiles: [{ x: 3, y: 3 }], blocks: true };
  const read = (object: object) => readObjects([object], size)[0];

  it.each([
    ['presents', conveyor],
    ['noteAndCandle', table],
  ])('are read as they are written: %s', (decor, object) => {
    expect(read({ ...object, decor })?.decor).toBe(decor);
  });

  it('may be left out, and then there is no such field', () => {
    expect(read(conveyor)).not.toHaveProperty('decor');
  });

  it.each(['flowers', 'toString', '', null, 1, true, ['presents']])(
    'are refused when they are %o',
    (decor) => {
      expect(() => read({ ...conveyor, decor })).toThrow(
        new Error(`objects[0].decor is not a known decoration: ${JSON.stringify(decor)}`),
      );
    },
  );

  it.each(OBJECT_LOOKS.filter((look) => look !== 'conveyor'))(
    'presents are refused on another look: %s',
    (look) => {
      expect(() => read({ ...conveyor, look, decor: 'presents' })).toThrow(
        new Error('objects[0].decor "presents" is only for the look conveyor'),
      );
    },
  );

  it.each(OBJECT_LOOKS.filter((look) => look !== 'table'))(
    'a note is refused on another look: %s',
    (look) => {
      expect(() => read({ ...table, look, decor: 'noteAndCandle' })).toThrow(
        new Error('objects[0].decor "noteAndCandle" is only for the look table'),
      );
    },
  );

  it('are refused on a place for items', () => {
    const place = {
      ...{ waitsFor: ['letter'], completeFlag: 'done' },
      ...{ completeMessage: { pl: 'Jest', en: 'Done' }, wrongMessage: { pl: 'Nie', en: 'No' } },
    };
    expect(() => read({ ...table, ...place, decor: 'noteAndCandle' })).toThrow(
      new Error('objects[0].decor must be left out, because the object is a place for items'),
    );
  });
});
