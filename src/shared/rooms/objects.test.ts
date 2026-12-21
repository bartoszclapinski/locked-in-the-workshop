import { describe, expect, it } from 'vitest';
import type { Tile } from '../grid/tile';
import {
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
