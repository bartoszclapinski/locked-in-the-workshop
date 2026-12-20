import type { TvView } from '../../shared/game/tvView';
import type { BucketLook } from '../../shared/rooms/items';
import { REINDEER_SIGNS, type ObjectSign, type ReindeerSign } from '../../shared/rooms/objects';
import { eatenBy } from './eaten';

/** A reindeer has just eaten, and the TV says so for a while. */
export interface Feeding {
  readonly sign: ReindeerSign;
  readonly look: BucketLook;
  /** When its sentence goes away. */
  readonly until: number;
}

const SHOWN_MS = 8000;
const AT_MOST = 3;

/**
 * The feedings to show after a new view, the newest at the end. Only two views of the same open room can be compared;
 * after any other change nothing is shown, also of the earlier ones.
 */
export function feedingsAfter(
  feedings: readonly Feeding[],
  before: TvView | null,
  after: TvView,
  now: number,
): readonly Feeding[] {
  if (before?.scene !== 'room' || after.scene !== 'room' || before.room.id !== after.room.id) return [];
  const added = after.objects.flatMap((object): Feeding[] => {
    const { sign } = object;
    if (!isReindeerSign(sign)) return [];
    // Nothing ever leaves a trough, so everything behind the earlier ones is new.
    const eatenBefore = eatenBy(object, before.items).length;
    return eatenBy(object, after.items)
      .slice(eatenBefore)
      .map((look) => ({ sign, look, until: now + SHOWN_MS }));
  });
  return [...currentFeedings(feedings, now), ...added].slice(-AT_MOST);
}

export function currentFeedings(feedings: readonly Feeding[], now: number): readonly Feeding[] {
  return feedings.filter(({ until }) => until > now);
}

/** When the first of them goes away; `null` = there are none. */
export function nextEnd(feedings: readonly Feeding[]): number | null {
  return feedings.length === 0 ? null : Math.min(...feedings.map(({ until }) => until));
}

function isReindeerSign(sign: ObjectSign | undefined): sign is ReindeerSign {
  return (REINDEER_SIGNS as readonly (ObjectSign | undefined)[]).includes(sign);
}
