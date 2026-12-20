import type { TvItem, TvObject } from '../../shared/game/tvView';
import { BUCKET_LOOKS, type BucketLook, type ItemLook } from '../../shared/rooms/items';

/** What this reindeer has eaten, as it came (`nth`); empty for every other look. */
export function eatenBy({ id, look }: Pick<TvObject, 'id' | 'look'>, items: readonly TvItem[]): BucketLook[] {
  if (look !== 'reindeer') return [];
  return items
    .flatMap(({ look, at }) =>
      'object' in at && at.object === id && isBucketLook(look) ? [{ look, nth: at.nth }] : [],
    )
    .sort((a, b) => a.nth - b.nth)
    .map(({ look }) => look);
}

function isBucketLook(look: ItemLook): look is BucketLook {
  return (BUCKET_LOOKS as readonly ItemLook[]).includes(look);
}
