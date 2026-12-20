import { describe, expect, it } from 'vitest';
import { ROOM_DATA } from '../game/testItemRoom';
import { parseRoom } from './room';
import { textsTooLong } from './testTexts';

const closeUps = [{ conditions: [], title: { pl: 'x', en: 'x' }, lines: [{ text: { pl: 'x', en: 'x' } }] }];

const long = (length: number): string => 'x'.repeat(length);

/** The room with the text in one language of one item or object. */
function roomWith(change: { item?: object; object?: object }) {
  const [item, ...items] = ROOM_DATA.items;
  const objects = ROOM_DATA.objects.map((object) =>
    object.id === 'chest' ? { ...object, ...change.object } : object,
  );
  return parseRoom('depot', { ...ROOM_DATA, objects, items: [{ ...item, ...change.item }, ...items] });
}

describe('textsTooLong', () => {
  it.each([
    ['the name of an item', 24, (pl: string) => ({ item: { name: { pl, en: 'x' } } })],
    ['a label', 40, (en: string) => ({ item: { label: { pl: 'x', en } } })],
    ['the name of an object', 40, (pl: string) => ({ object: { name: { pl, en: 'x' }, closeUps } })],
    ['a message of a complete place', 70, (en: string) => ({ object: { completeMessage: { pl: 'x', en } } })],
    ['a message of a wrong item', 70, (pl: string) => ({ object: { wrongMessage: { pl, en: 'x' } } })],
    [
      'a message of a place that waits',
      70,
      (en: string) => ({ object: { takesWhen: 'safeOpen', tooEarlyMessage: { pl: 'x', en } } }),
    ],
    [
      'a message of a rule',
      70,
      (en: string) => ({
        object: { rules: [{ conditions: [], effects: [{ type: 'message', text: { pl: 'x', en } }] }] },
      }),
    ],
  ])('allows %s of at most %i characters', (_what, limit, change) => {
    expect(textsTooLong(roomWith(change(long(limit))))).toEqual([]);
    expect(textsTooLong(roomWith(change(long(limit + 1))))).toEqual([long(limit + 1)]);
  });

  it('does not limit the names of objects in a room without items', () => {
    const name = { pl: long(41), en: 'x' };
    const { cols, rows, tileWidth, startTiles } = ROOM_DATA;
    const objects = [{ id: 'table', look: 'table', tiles: [{ x: 1, y: 2 }], blocks: true, name, closeUps }];
    expect(textsTooLong(parseRoom('depot', { cols, rows, tileWidth, startTiles, objects }))).toEqual([]);
  });
});
