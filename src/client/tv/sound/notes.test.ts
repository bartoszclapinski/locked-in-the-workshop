import { describe, expect, it } from 'vitest';
import { equalRuns, frequencyOf, lengthOf, type Note } from './notes';

const note = (at: number, freq: number, wave: Note['wave'] = 'sine'): Note => ({
  ...{ at, seconds: 0.1, wave, freq, gain: 0.1, attack: 0.01 },
});

describe('frequencyOf', () => {
  it.each([
    ['A4', 440],
    ['C4', 261.63],
    ['G#4', 415.3],
    ['B4', 493.88],
    ['C3', 130.81],
    ['G2', 98],
  ])('gives %s as %d Hz', (name, hz) => {
    expect(frequencyOf(name)).toBeCloseTo(hz, 1);
  });

  it.each(['H4', 'C', '', 'Cb4', 'A44'])('refuses %o', (name) => {
    expect(() => frequencyOf(name)).toThrow(name === '' ? /""/ : name);
  });
});

describe('lengthOf', () => {
  it('is the end of the last note, and 0 without notes', () => {
    expect(lengthOf([note(0, 100), { ...note(0.5, 100), seconds: 0.2 }])).toBeCloseTo(0.7);
    expect(lengthOf([])).toBe(0);
  });
});

describe('equalRuns', () => {
  it('finds three notes of one wave and pitch at equal gaps', () => {
    expect(equalRuns([note(0, 100), note(0.5, 100), note(1, 100)])).toBe(1);
  });

  it.each([
    ['two only', [note(0, 100), note(0.5, 100)]],
    ['other gaps', [note(0, 100), note(0.5, 100), note(1.2, 100)]],
    ['another pitch between', [note(0, 100), note(0.5, 200), note(1, 100), note(1.5, 100)]],
    ['another wave', [note(0, 100), note(0.5, 100, 'triangle'), note(1, 100)]],
  ])('finds nothing with %s', (_case, notes) => {
    expect(equalRuns(notes)).toBe(0);
  });
});
