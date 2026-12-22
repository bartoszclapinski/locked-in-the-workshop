import { describe, expect, it } from 'vitest';
import { keyMeaning } from './tvKeys';

const press = (key: string, more: object = {}) => ({
  ...{ key, repeat: false, ctrlKey: false, altKey: false, metaKey: false },
  ...more,
});

describe('keyMeaning', () => {
  it.each(['none', 'starting', 'locked', 'on'] as const)(
    'switches the language with L whatever the sound: %s',
    (sound) => {
      expect(keyMeaning(press('l'), sound)).toEqual({ language: true, music: false });
    },
  );

  it('toggles the music with M while the sound is on', () => {
    expect(keyMeaning(press('M'), 'on')).toEqual({ language: false, music: true });
  });

  it.each(['locked', 'starting', 'none'] as const)(
    'does not toggle the music while the sound is %s',
    (sound) => {
      expect(keyMeaning(press('m'), sound).music).toBe(false);
    },
  );

  it.each([
    ['Ctrl+M', press('m', { ctrlKey: true })],
    ['a held M', press('m', { repeat: true })],
    ['another key', press('x')],
  ])('does nothing with %s', (_case, event) => {
    expect(keyMeaning(event, 'on')).toEqual({ language: false, music: false });
  });
});
