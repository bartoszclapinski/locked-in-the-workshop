import { describe, expect, it } from 'vitest';
import { localize, localizedTextProblem } from './localizedText';

describe('localizedTextProblem', () => {
  it('accepts a text in both languages', () => {
    expect(localizedTextProblem({ pl: 'Paczkarnia', en: 'Packing room' })).toBeNull();
  });

  it.each([
    [{ en: 'Packing room' }, 'pl'],
    [{ pl: 'Paczkarnia' }, 'en'],
    [{ pl: '', en: 'Packing room' }, 'pl'],
    [{ pl: 'Paczkarnia', en: '  ' }, 'en'],
    [{ pl: 5, en: 'Packing room' }, 'pl'],
    [{ pl: 'Paczkarnia', en: null }, 'en'],
    [{ pl: 'Paczkarnia', en: 'Packing room', de: 'Packraum' }, 'de'],
  ])('names the wrong key in %j', (value, key) => {
    expect(localizedTextProblem(value)).toContain(`"${key}"`);
  });

  it.each([[[]], [['Paczkarnia', 'Packing room']], [null], [undefined], ['Paczkarnia'], [5]])(
    'rejects %j, which is not an object with two texts',
    (value) => {
      expect(localizedTextProblem(value)).toBeTruthy();
    },
  );
});

describe('localize', () => {
  it('gives the text in the asked language', () => {
    const text = { pl: 'Paczkarnia', en: 'Packing room' };
    expect(localize(text, 'pl')).toBe('Paczkarnia');
    expect(localize(text, 'en')).toBe('Packing room');
  });
});
