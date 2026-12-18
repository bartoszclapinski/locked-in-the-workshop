import { describe, expect, it } from 'vitest';
import { createLanguageSetting } from './languageSetting';

type FakeStorage = Pick<Storage, 'getItem' | 'setItem'>;

function fakeStorage(saved: Record<string, string> = {}): FakeStorage & { saved: Map<string, string> } {
  const map = new Map(Object.entries(saved));
  return {
    saved: map,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
  };
}

function blocked(): never {
  throw new Error('storage is blocked');
}

describe('createLanguageSetting', () => {
  it('starts in Polish when nothing was chosen', () => {
    expect(createLanguageSetting('phone', () => fakeStorage()).current).toBe('pl');
  });

  it.each([
    ['en', 'en'],
    ['pl', 'pl'],
    ['de', 'pl'],
  ])('with "%s" saved it starts in %s', (saved, expected) => {
    const storage = fakeStorage({ 'language-phone': saved });
    expect(createLanguageSetting('phone', () => storage).current).toBe(expected);
  });

  it('switches there and back and saves only the language', () => {
    const storage = fakeStorage();
    const setting = createLanguageSetting('phone', () => storage);
    setting.toggle();
    expect(setting.current).toBe('en');
    expect([...storage.saved]).toEqual([['language-phone', 'en']]);
    setting.toggle();
    expect(setting.current).toBe('pl');
    expect([...storage.saved]).toEqual([['language-phone', 'pl']]);
  });

  it('is remembered by the next page in the same browser', () => {
    const storage = fakeStorage();
    createLanguageSetting('tv', () => storage).toggle();
    expect(createLanguageSetting('tv', () => storage).current).toBe('en');
  });

  it('keeps the TV and the phone page apart', () => {
    const storage = fakeStorage();
    createLanguageSetting('phone', () => storage).toggle();
    expect(createLanguageSetting('tv', () => storage).current).toBe('pl');
  });

  it.each<[string, () => FakeStorage]>([
    ['storage', blocked],
    ['reading', () => ({ ...fakeStorage(), getItem: blocked })],
    ['writing', () => ({ ...fakeStorage(), setItem: blocked })],
  ])('works until the page is closed when %s is blocked', (_, storage) => {
    const setting = createLanguageSetting('phone', storage);
    expect(setting.current).toBe('pl');
    setting.toggle();
    expect(setting.current).toBe('en');
    setting.toggle();
    expect(setting.current).toBe('pl');
  });
});
