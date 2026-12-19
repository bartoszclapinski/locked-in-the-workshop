import { describe, expect, it } from 'vitest';
import { hintLines } from './hintLines';

/** Every character is 10 wide, a bold one 12. */
const measure = (text: string, bold: boolean): number => [...text].length * (bold ? 12 : 10);
const lines = (text: string, maxWidth: number) => hintLines(text, 'Start', maxWidth, measure);

describe('hintLines', () => {
  it('keeps a short text in one line', () => {
    expect(lines('Ola is ready', 200)).toEqual([[{ text: 'Ola is ready', bold: false, x: 0 }]]);
  });

  it('puts the bold word between normal ones with a space on both sides', () => {
    // "Ola presses" is 110 wide, the space 10, "Start" 60.
    expect(lines('Ola presses Start on the phone', 400)).toEqual([
      [
        { text: 'Ola presses', bold: false, x: 0 },
        { text: 'Start', bold: true, x: 120 },
        { text: 'on the phone', bold: false, x: 190 },
      ],
    ]);
  });

  it('breaks the line before the word that does not fit', () => {
    expect(lines('Ola presses Start now', 179)).toEqual([
      [{ text: 'Ola presses', bold: false, x: 0 }],
      [
        { text: 'Start', bold: true, x: 0 },
        { text: 'now', bold: false, x: 70 },
      ],
    ]);
    expect(lines('Ola presses Start now', 180)[0]).toHaveLength(2);
  });

  it('gives a word wider than the line its own line', () => {
    expect(lines('a Maksymiliana b', 50).map((line) => line.map(({ text }) => text))).toEqual([
      ['a'],
      ['Maksymiliana'],
      ['b'],
    ]);
  });

  it('has no lines for an empty text', () => {
    expect(lines('', 100)).toEqual([]);
  });
});
