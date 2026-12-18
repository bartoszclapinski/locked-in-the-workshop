import { describe, expect, it } from 'vitest';
import { fitName } from './fitName';

const SIZES = [26, 23, 20];
/** Every character is half as wide as the font size. */
const measure = (text: string, size: number): number => [...text].length * size * 0.5;
const fit = (name: string, maxWidth: number) => fitName(name, maxWidth, SIZES, measure);

describe('fitName', () => {
  it('keeps the biggest size for a short name', () => {
    expect(fit('Ola', 130)).toEqual({ text: 'Ola', size: 26 });
  });

  it('shrinks a longer name before cutting it', () => {
    expect(fit('Aleksandra', 115)).toEqual({ text: 'Aleksandra', size: 23 });
    expect(fit('Maksymiliana', 120)).toEqual({ text: 'Maksymiliana', size: 20 });
  });

  it('shortens a name that is too long at the smallest size', () => {
    expect(fit('Maksymiliana', 100)).toEqual({ text: 'Maksymili…', size: 20 });
  });

  it('keeps the number that tells two players apart', () => {
    expect(fit('Maksymiliana 2', 110)).toEqual({ text: 'Maksymil… 2', size: 20 });
  });

  it('does not leave a space before the dots', () => {
    expect(fit('Babcia Krysia', 80)).toEqual({ text: 'Babcia…', size: 20 });
  });

  it('does not cut an emoji in half', () => {
    expect(fit('🎅🎅🎅🎅', 30)).toEqual({ text: '🎅🎅…', size: 20 });
  });
});
