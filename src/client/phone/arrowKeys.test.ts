import { describe, expect, it } from 'vitest';
import { directionOfKey } from './arrowKeys';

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
