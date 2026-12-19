import { describe, expect, it } from 'vitest';
import { directionOfKey, isActionKey, isCloseKey, isMagnifierKey } from './padKeys';

const press = (key: string, modifiers: object = {}) => ({
  key,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  shiftKey: false,
  ...modifiers,
});

describe('directionOfKey', () => {
  it.each([
    ['ArrowUp', 'ne'],
    ['ArrowRight', 'se'],
    ['ArrowDown', 'sw'],
    ['ArrowLeft', 'nw'],
  ])('%s is %s', (key, dir) => {
    expect(directionOfKey(press(key))).toBe(dir);
  });

  it.each(['w', ' ', 'Enter', 'Tab', 'toString'])('%j is not a direction', (key) => {
    expect(directionOfKey(press(key))).toBeNull();
  });

  it.each(['ctrlKey', 'altKey', 'metaKey', 'shiftKey'])(
    'leaves arrows with %s to the browser',
    (modifier) => {
      expect(directionOfKey(press('ArrowLeft', { [modifier]: true }))).toBeNull();
    },
  );
});

describe('isActionKey', () => {
  it('is true for Space', () => {
    expect(isActionKey(press(' '))).toBe(true);
  });

  it.each(['Enter', 'ArrowUp', 'a', 'Spacebar', ''])('is false for %j', (key) => {
    expect(isActionKey(press(key))).toBe(false);
  });

  it.each(['ctrlKey', 'altKey', 'metaKey', 'shiftKey'])('leaves Space with %s to the browser', (modifier) => {
    expect(isActionKey(press(' ', { [modifier]: true }))).toBe(false);
  });
});

describe.each([
  ['isMagnifierKey', isMagnifierKey, 'Enter', 'Escape'],
  ['isCloseKey', isCloseKey, 'Escape', 'Enter'],
] as const)('%s', (_name, isKey, key, other) => {
  it(`is true only for ${key}`, () => {
    expect(isKey(press(key))).toBe(true);
    for (const wrong of [other, ' ', 'ArrowUp', 'l', '']) expect(isKey(press(wrong))).toBe(false);
  });

  it.each(['ctrlKey', 'altKey', 'metaKey', 'shiftKey'])('leaves it with %s to the browser', (modifier) => {
    expect(isKey(press(key, { [modifier]: true }))).toBe(false);
  });
});
