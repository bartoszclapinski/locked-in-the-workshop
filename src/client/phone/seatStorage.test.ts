import { describe, expect, it } from 'vitest';
import { createSeatStorage, newPageId, type SeatStorage } from './seatStorage';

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
const open = (storage: () => FakeStorage, page = 'page 1'): SeatStorage => createSeatStorage(storage, page);

describe('createSeatStorage', () => {
  it('has nothing in a new browser', () => {
    expect(open(() => fakeStorage()).read()).toBeNull();
  });

  it('gives the saved seat to the next page in the same browser', () => {
    const storage = fakeStorage();
    open(() => storage).save(seat);
    expect(open(() => storage, 'page 2').read()).toEqual(seat);
  });

  it('writes only the token, the room and the id of the page', () => {
    const storage = fakeStorage();
    const withName = { ...seat, name: 'Ola' };
    open(() => storage).save(withName);
    expect([...storage.saved]).toEqual([['seat', JSON.stringify({ ...seat, page: 'page 1' })]]);
  });

  it.each([
    'not json',
    'null',
    '5',
    '[]',
    '{}',
    '{"token":"secret","page":"page 1"}',
    '{"room":"MROZ","page":"page 1"}',
    '{"token":"secret","room":"MROZ"}',
    '{"token":"","room":"MROZ","page":"page 1"}',
    '{"token":"secret","room":"","page":"page 1"}',
    '{"token":5,"room":"MROZ","page":"page 1"}',
  ])('treats the damaged value %s as nothing', (value) => {
    expect(open(() => fakeStorage({ seat: value })).read()).toBeNull();
  });

  it('forgets only the seat with this token', () => {
    const storage = fakeStorage();
    const seats = open(() => storage);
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
    const seats = open(storage);
    seats.save(seat);
    seats.forget('secret');
    expect(seats.read()).toBeNull();
    expect(seats.isWithAnotherPage('MROZ')).toBe(false);
  });

  it('knows that the last page that saved a seat in this room was another one', () => {
    const storage = fakeStorage();
    const first = open(() => storage);
    const second = open(() => storage, 'page 2');
    expect(first.isWithAnotherPage('MROZ')).toBe(false);
    first.save(seat);
    expect(first.isWithAnotherPage('MROZ')).toBe(false);
    second.save({ token: 'newer', room: 'mróz' });
    expect(first.isWithAnotherPage('MROZ')).toBe(true);
    expect(first.isWithAnotherPage('ZIMA')).toBe(false);
    expect(second.isWithAnotherPage('MROZ')).toBe(false);
  });
});

describe('newPageId', () => {
  it('is different for every page', () => {
    const ids = Array.from({ length: 100 }, newPageId);
    expect(new Set(ids).size).toBe(100);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{16}$/);
  });
});
