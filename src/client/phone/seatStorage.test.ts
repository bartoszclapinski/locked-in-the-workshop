import { describe, expect, it } from 'vitest';
import { createSeatStorage } from './seatStorage';

type FakeStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function fakeStorage(saved: Record<string, string> = {}): FakeStorage & { saved: Map<string, string> } {
  const map = new Map(Object.entries(saved));
  return {
    saved: map,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}

function blocked(): never {
  throw new Error('storage is blocked');
}

const seat = { token: 'secret', room: 'MROZ' };

describe('createSeatStorage', () => {
  it('has nothing in a new browser', () => {
    expect(createSeatStorage(() => fakeStorage()).read()).toBeNull();
  });

  it('gives the saved seat to the next page in the same browser', () => {
    const storage = fakeStorage();
    createSeatStorage(() => storage).save(seat);
    expect(createSeatStorage(() => storage).read()).toEqual(seat);
  });

  it('writes only the token and the room', () => {
    const storage = fakeStorage();
    const withName = { ...seat, name: 'Ola' };
    createSeatStorage(() => storage).save(withName);
    expect([...storage.saved]).toEqual([['seat', JSON.stringify(seat)]]);
  });

  it.each([
    'not json',
    'null',
    '5',
    '[]',
    '{}',
    '{"token":"secret"}',
    '{"room":"MROZ"}',
    '{"token":"","room":"MROZ"}',
    '{"token":"secret","room":""}',
    '{"token":5,"room":"MROZ"}',
  ])('treats the damaged value %s as nothing', (value) => {
    expect(createSeatStorage(() => fakeStorage({ seat: value })).read()).toBeNull();
  });

  it('forgets only the seat with this token', () => {
    const storage = fakeStorage();
    const seats = createSeatStorage(() => storage);
    seats.save(seat);
    seats.forget('an older one');
    expect(seats.read()).toEqual(seat);
    seats.forget('secret');
    expect([...storage.saved]).toEqual([]);
  });

  it.each<[string, () => FakeStorage]>([
    ['storage', blocked],
    ['every operation', () => ({ getItem: blocked, setItem: blocked, removeItem: blocked })],
  ])('does not fail when %s is blocked', (_case, storage) => {
    const seats = createSeatStorage(storage);
    seats.save(seat);
    seats.forget('secret');
    expect(seats.read()).toBeNull();
  });
});
