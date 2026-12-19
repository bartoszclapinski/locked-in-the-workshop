import { describe, expect, it } from 'vitest';
import { digitProblem, readCloseUps } from './closeUps';

const title = { pl: 'Kartka', en: 'Note' };
const line = { text: { pl: 'Kod zaczyna się od:', en: 'The code starts with:' } };
const closeUp = { conditions: [], title, lines: [line] };
const digit = { value: 4, place: 1, of: 4 };
const keypad = { code: '071', flag: 'open', message: { pl: 'Klik!', en: 'Click!' } };
const forTiny = { ...closeUp, conditions: [{ type: 'skill', elf: 'tiny' }] };

describe('readCloseUps', () => {
  it('reads every field in the order of the file', () => {
    const lines = [{ ...line, crossedOut: true }, line, { ...line, crossedOut: false }];
    expect(
      readCloseUps(
        [
          { ...forTiny, lines, digit },
          { ...closeUp, helper: 'tiny' },
        ],
        'closeUps',
      ),
    ).toEqual([
      {
        conditions: [{ type: 'skill', elf: 'tiny' }],
        title,
        lines: [
          { ...line, crossedOut: true },
          { ...line, crossedOut: false },
          { ...line, crossedOut: false },
        ],
        digit,
        helper: null,
        keypad: null,
      },
      {
        ...{ conditions: [], title, lines: [{ ...line, crossedOut: false }] },
        ...{ digit: null, helper: 'tiny', keypad: null },
      },
    ]);
  });

  it('reads a keypad, also with a code that starts with 0', () => {
    expect(readCloseUps([{ ...closeUp, keypad }], 'closeUps')[0]).toMatchObject({
      keypad,
      digit: null,
      helper: null,
    });
  });

  const one = (more: object): unknown[] => [{ ...closeUp, ...more }];
  const badDigit = (more: object): unknown[] => one({ digit: { ...digit, ...more } });
  const badKeypad = (more: object): unknown[] => one({ keypad: { ...keypad, ...more } });
  const NOT_A_CODE = 'closeUps[0].keypad.code must be a text of 1 to 6 digits';
  const NOT_A_DIGIT = 'closeUps[0].digit: value must be a whole number from 0 to 9';
  const NOT_A_PLACE = 'closeUps[0].digit: place must be a whole number from 1 to 4';
  const NO_LINES = 'closeUps[0].lines must be a list that is not empty';

  it.each([
    ['an object instead of the list', closeUp, 'closeUps must be a list that is not empty'],
    ['an empty list', [], 'closeUps must be a list that is not empty'],
    ['a text instead of a close-up', ['note'], 'closeUps[0] must be an object'],
    ['an unknown field of a close-up', one({ code: 4719 }), 'closeUps[0].code is not a known field'],
    [
      'conditions of the last one',
      [closeUp, forTiny],
      'closeUps[1].conditions must be empty, because the last close-up is for everybody',
    ],
    ['no conditions', one({ conditions: undefined }), 'closeUps[0].conditions must be a list'],
    [
      'an unknown condition',
      [{ ...closeUp, conditions: [{ type: 'hasItem' }] }, closeUp],
      'closeUps[0].conditions[0].type is not a known condition: "hasItem"',
    ],
    [
      'an unknown field of a condition',
      [{ ...closeUp, conditions: [{ type: 'skill', elf: 'tiny', not: true }] }, closeUp],
      'closeUps[0].conditions[0].not is not a known field',
    ],
    ['no title', one({ title: undefined }), 'closeUps[0].title: must be an object'],
    ['a title without Polish', one({ title: { en: 'Note' } }), 'closeUps[0].title: "pl" is missing'],
    ['a title without English', one({ title: { pl: 'Kartka' } }), 'closeUps[0].title: "en" is missing'],
    ['no lines', one({ lines: undefined }), NO_LINES],
    ['an empty list of lines', one({ lines: [] }), NO_LINES],
    ['a text instead of a line', one({ lines: ['Kod'] }), 'closeUps[0].lines[0] must be an object'],
    [
      'a line without English',
      one({ lines: [line, { text: { pl: 'Kod' } }] }),
      'closeUps[0].lines[1].text: "en" is missing',
    ],
    [
      'a line without Polish',
      one({ lines: [{ text: { en: 'Code' } }] }),
      'closeUps[0].lines[0].text: "pl" is missing',
    ],
    [
      'an unknown field of a line',
      one({ lines: [{ ...line, crossed: true }] }),
      'closeUps[0].lines[0].crossed is not a known field',
    ],
    [
      'a text in crossedOut',
      one({ lines: [{ ...line, crossedOut: 'yes' }] }),
      'closeUps[0].lines[0].crossedOut must be true or false',
    ],
    ['a number instead of a digit', one({ digit: 4 }), 'closeUps[0].digit: must be an object'],
    ['the digit 10', badDigit({ value: 10 }), NOT_A_DIGIT],
    ['the digit -1', badDigit({ value: -1 }), NOT_A_DIGIT],
    ['half a digit', badDigit({ value: 1.5 }), NOT_A_DIGIT],
    ['a digit in a text', badDigit({ value: '4' }), NOT_A_DIGIT],
    ['the place 0', badDigit({ place: 0 }), NOT_A_PLACE],
    ['the place 5 of 4', badDigit({ place: 5 }), NOT_A_PLACE],
    ['a code of 0 digits', badDigit({ of: 0 }), 'closeUps[0].digit: of must be a positive whole number'],
    [
      'an unknown field of a digit',
      badDigit({ color: 'red' }),
      'closeUps[0].digit.color is not a known field',
    ],
    ['a code instead of a keypad', one({ keypad: '071' }), 'closeUps[0].keypad must be an object'],
    ['an empty code', badKeypad({ code: '' }), NOT_A_CODE],
    ['a code of 7 digits', badKeypad({ code: '1234567' }), NOT_A_CODE],
    ['a code with a letter', badKeypad({ code: '47a9' }), NOT_A_CODE],
    ['a number as the code', badKeypad({ code: 4719 }), NOT_A_CODE],
    ['a keypad without a code', badKeypad({ code: undefined }), NOT_A_CODE],
    ['a keypad with a digit', one({ keypad, digit }), 'closeUps[0].keypad cannot be together with digit'],
    [
      'a keypad with a helper',
      one({ keypad, helper: 'tiny' }),
      'closeUps[0].keypad cannot be together with helper',
    ],
    [
      'a keypad without a flag',
      badKeypad({ flag: undefined }),
      'closeUps[0].keypad.flag must be a text that is not empty',
    ],
    [
      'a keypad without a message',
      badKeypad({ message: undefined }),
      'closeUps[0].keypad.message: must be an object',
    ],
    [
      'a message of a keypad without English',
      badKeypad({ message: { pl: 'Klik!' } }),
      'closeUps[0].keypad.message: "en" is missing',
    ],
    [
      'a message of a keypad without Polish',
      badKeypad({ message: { en: 'Click!' } }),
      'closeUps[0].keypad.message: "pl" is missing',
    ],
    [
      'an unknown field of a keypad',
      badKeypad({ flags: ['open'] }),
      'closeUps[0].keypad.flags is not a known field',
    ],
    ['an unknown helper', one({ helper: 'santa' }), 'closeUps[0].helper is not a known elf: "santa"'],
  ])('refuses %s', (_case, value, problem) => {
    expect(() => readCloseUps(value, 'closeUps')).toThrow(problem);
  });
});

describe('digitProblem', () => {
  it.each([digit, { value: 0, place: 4, of: 4 }, { value: 9, place: 1, of: 1 }])('accepts %o', (value) => {
    expect(digitProblem(value)).toBeNull();
  });
});
