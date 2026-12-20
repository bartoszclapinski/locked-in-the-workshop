import { describe, expect, it } from 'vitest';
import { stripPills } from './stripLayout';

/** Every letter is half as wide as the size of the font, and bold ones are 1 px wider. */
const measure = (text: string, size: number, bold: boolean): number =>
  text.length * (size / 2 + (bold ? 1 : 0));

const pills = (...names: string[]) =>
  stripPills(
    names.map((name) => ({ name, skill: 'Mały' })),
    measure,
  );

describe('stripPills', () => {
  it('is empty without players', () => {
    expect(stripPills([], measure)).toEqual([]);
  });

  it('centres two pills as wide as their longer text', () => {
    const [first, second] = stripPills(
      [
        { name: 'Ola', skill: 'Siłacz' }, // the skill: 6 · 10 = 60 px
        { name: 'Zuzia', skill: 'Mały' }, // the name: 5 · 13 = 65 px
      ],
      measure,
    );
    expect(first).toEqual({
      x: 515,
      width: 118,
      name: { text: 'Ola', size: 24 },
      skill: { text: 'Siłacz', size: 20 },
    });
    expect(second).toMatchObject({ x: 641, width: 123, name: { text: 'Zuzia', size: 24 } });
  });

  it('fits six of the widest pills without touching', () => {
    const row = pills(...Array<string>(6).fill('WWWWWWWWWWWW'));
    expect(row).toHaveLength(6);
    expect(row[0]?.x).toBeGreaterThanOrEqual(40);
    row.forEach(({ x, width }, i) => {
      const next = row[i + 1]?.x ?? 1240 + 8;
      expect(x + width + 8).toBeLessThanOrEqual(next);
    });
  });

  it('shows six long names whole in the fonts of the game', () => {
    // „Maksymiliana” in Fredoka 600 at 22 px, measured in Chromium; wider than every skill at 20 px.
    const real = (text: string, size: number): number =>
      text === 'Maksymiliana' ? (134.4 * size) / 22 : 100;
    const row = stripPills(Array(6).fill({ name: 'Maksymiliana', skill: 'Złota rączka' }), real);
    for (const { name } of row) expect(name).toEqual({ text: 'Maksymiliana', size: 22 });
    expect(row[0]?.x).toBeGreaterThanOrEqual(40);
    expect((row[5]?.x ?? NaN) + (row[5]?.width ?? NaN)).toBeLessThanOrEqual(1240);
  });

  it('makes a long name smaller and then cuts it', () => {
    const names = pills('1234567890', '12345678901', '123456789012', '1234567890123').map(({ name }) => name);
    expect(names).toEqual([
      { text: '1234567890', size: 24 },
      { text: '12345678901', size: 22 },
      { text: '123456789012', size: 20 },
      { text: '12345678901…', size: 20 },
    ]);
  });

  it('keeps the number at the end of a cut name', () => {
    expect(pills('Maksymiliana 2')[0]?.name).toEqual({ text: 'Maksymili… 2', size: 20 });
  });
});
