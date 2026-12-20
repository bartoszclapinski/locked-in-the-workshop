import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  checkContentLetters,
  checkSourceLetters,
  checkStringsLetters,
  DEVICE_SIGNS,
  letterProblems,
  withoutComments,
} from './gameLetters';

const fromRepo = (folder: string): string => fileURLToPath(new URL(`../../${folder}`, import.meta.url));

describe('letterProblems', () => {
  it('accepts the checked letters and the basic signs', () => {
    expect(letterProblems('a.json', '„Zażółć gęślą jaźń” – 10 s… (OK!)\n')).toEqual([]);
  });

  it('names the file and every unknown letter once', () => {
    expect(letterProblems('a.json', 'café é ñ')).toEqual([
      'a.json: "é" is not in CHECKED_LETTERS',
      'a.json: "ñ" is not in CHECKED_LETTERS',
    ]);
  });

  it('accepts the signs of the device only when asked', () => {
    expect(letterProblems('card.ts', DEVICE_SIGNS, DEVICE_SIGNS)).toEqual([]);
    expect(letterProblems('strings.ts', DEVICE_SIGNS)).toHaveLength(5);
  });
});

describe('withoutComments', () => {
  it('leaves the code and the addresses', () => {
    const source = "/* é */ const a = 'https://x'; // ñ\n<!-- ö\nö --><p>ü</p>";
    expect(withoutComments(source)).toBe(" const a = 'https://x'; \n<p>ü</p>");
  });
});

describe('every character of the game was checked in the fonts', () => {
  it('in the texts of every strings.ts', async () => {
    const { files, problems } = await checkStringsLetters(fromRepo('src/client'));
    expect(files).toEqual(expect.arrayContaining(['common/strings.ts', 'phone/strings.ts', 'tv/strings.ts']));
    expect(problems).toEqual([]);
  });

  it('in every JSON file of content', () => {
    const { files, problems } = checkContentLetters(fromRepo('content'));
    expect(files).toEqual(expect.arrayContaining(['room-codes.json', 'rooms/packing-room-v1.json']));
    expect(problems).toEqual([]);
  });

  it('in the sources of the TV and the phone', () => {
    const { files, problems } = checkSourceLetters(fromRepo('src/client'));
    expect(files).toEqual(expect.arrayContaining(['phone/card.ts', 'phone/styles.css', 'tv/index.html']));
    expect(problems).toEqual([]);
  });
});
