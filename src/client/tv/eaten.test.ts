import { describe, expect, it } from 'vitest';
import type { TvItem } from '../../shared/game/tvView';
import { eatenBy } from './eaten';

const bell = { id: 'bell', look: 'reindeer' } as const;
const item = (look: TvItem['look'], at: TvItem['at']): TvItem => ({ look, color: null, hasLabel: false, at });

describe('what a reindeer has eaten', () => {
  it('is nothing at first', () => {
    expect(eatenBy(bell, [])).toEqual([]);
  });

  it('is in the order in which it came, also when the items are in another one', () => {
    const items = [
      item('appleBucket', { object: 'bell', nth: 1 }),
      item('mossBucket', { object: 'rudolf', nth: 0 }),
      item('hayBucket', { object: 'bell', nth: 0 }),
    ];
    expect(eatenBy(bell, items)).toEqual(['hayBucket', 'appleBucket']);
    expect(eatenBy({ ...bell, id: 'rudolf' }, items)).toEqual(['mossBucket']);
  });

  it('is never a bucket on the floor or in the hands, nor something else than a bucket', () => {
    const items = [
      item('hayBucket', { tile: { x: 1, y: 1 } }),
      item('appleBucket', { elf: 'tiny' }),
      item('parcel', { object: 'bell', nth: 0 }),
    ];
    expect(eatenBy(bell, items)).toEqual([]);
  });

  it('is nothing for a table with a bucket on it', () => {
    const items = [item('hayBucket', { object: 'table', nth: 0 })];
    expect(eatenBy({ id: 'table', look: 'table' }, items)).toEqual([]);
  });
});
