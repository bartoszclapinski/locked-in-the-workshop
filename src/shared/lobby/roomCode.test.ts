import { describe, expect, it } from 'vitest';
import { chooseRoomCode, normalizeRoomCode, parseRoomCodes, pickRoomCode, sameRoomCode } from './roomCode';

describe('sameRoomCode', () => {
  it.each([
    ['mroz', 'MRÓZ'],
    ['MROZ', 'MRÓZ'],
    ['Mróz', 'MRÓZ'],
    [' mróz ', 'MRÓZ'],
    ['MRO\u0301Z', 'MRÓZ'],
    ['igla', 'IGŁA'],
    ['igła', 'IGŁA'],
    ['zubr', 'ŻUBR'],
  ])('%j matches %s', (typed, code) => {
    expect(sameRoomCode(typed, code)).toBe(true);
  });

  it.each(['', ' ', 'MROZY', 'MRO', 'ZIMA'])('%j does not match MRÓZ', (typed) => {
    expect(sameRoomCode(typed, 'MRÓZ')).toBe(false);
  });
});

describe('normalizeRoomCode', () => {
  it('gives plain upper-case letters for the address', () => {
    expect(normalizeRoomCode(' mróz ')).toBe('MROZ');
    expect(normalizeRoomCode('igła')).toBe('IGLA');
  });
});

describe('parseRoomCodes', () => {
  it('returns a valid list', () => {
    expect(parseRoomCodes(['MRÓZ', 'IGŁA'])).toEqual(['MRÓZ', 'IGŁA']);
  });

  it.each([
    ['a non-array', { codes: ['MRÓZ'] }],
    ['an empty list', []],
    ['a non-string', ['MRÓZ', 5]],
    ['3 letters', ['MRÓ']],
    ['5 letters', ['MROZY']],
    ['lower case', ['mróz']],
    ['a digit', ['MR0Z']],
    ['letters outside the Latin alphabet', ['ЗИМА']],
    ['two codes equal without diacritics', ['MRÓZ', 'MROZ']],
  ])('rejects %s', (_name, data) => {
    expect(() => parseRoomCodes(data)).toThrow(/room code/i);
  });
});

describe('pickRoomCode', () => {
  const codes = ['MRÓZ', 'ZIMA', 'ELFY'];

  it('covers the whole list and depends only on the random source', () => {
    expect(pickRoomCode(codes, () => 0)).toBe('MRÓZ');
    expect(pickRoomCode(codes, () => 0.999)).toBe('ELFY');
    expect(pickRoomCode(codes, () => 0.5)).toBe(pickRoomCode(codes, () => 0.5));
  });

  it('refuses an empty list', () => {
    expect(() => pickRoomCode([], () => 0)).toThrow(/room code/i);
  });
});

describe('chooseRoomCode', () => {
  const codes = ['MRÓZ', 'ZIMA', 'ELFY'];

  it('keeps the code of the saved game', () => {
    expect(chooseRoomCode(codes, 'ZIMA', () => 0)).toBe('ZIMA');
  });

  it.each([null, 'IGŁA', 'MROZ', ''])(
    'draws one when the saved one is %j, which is not on the list',
    (saved) => {
      expect(chooseRoomCode(codes, saved, () => 0.999)).toBe('ELFY');
    },
  );
});
