import { describe, expect, it } from 'vitest';
import { createMusicSetting } from './musicSetting';

function memory(values: Record<string, string> = {}) {
  return {
    values,
    getItem: (key: string) => values[key] ?? null,
    setItem: (key: string, value: string) => {
      values[key] = value;
    },
  };
}

describe('the music setting', () => {
  it('starts on', () => {
    expect(createMusicSetting(() => memory()).isOn).toBe(true);
  });

  it('remembers off and on under music-tv', () => {
    const storage = memory();
    const setting = createMusicSetting(() => storage);
    setting.toggle();
    expect([setting.isOn, storage.values['music-tv']]).toEqual([false, 'off']);
    setting.toggle();
    expect([setting.isOn, storage.values['music-tv']]).toEqual([true, 'on']);
  });

  it('reads a stored off back', () => {
    expect(createMusicSetting(() => memory({ 'music-tv': 'off' })).isOn).toBe(false);
  });

  it('is on with a storage that throws, and still toggles for the page', () => {
    const setting = createMusicSetting(() => {
      throw new Error('blocked');
    });
    expect(setting.isOn).toBe(true);
    setting.toggle();
    expect(setting.isOn).toBe(false);
  });
});
