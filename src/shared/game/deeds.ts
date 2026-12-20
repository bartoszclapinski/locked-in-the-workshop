import type { Tile } from '../grid/tile';
import type { ElfId } from '../lobby/elves';
import { firstMet } from '../rooms/conditions';
import type { LocalizedText } from '../i18n/localizedText';
import type { RoomItem } from '../rooms/items';
import type { ItemPlace } from '../rooms/objects';
import { objectInReach, placesInReach, roomNow, type PlacedObject } from '../rooms/placedRoom';
import type { Room } from '../rooms/room';
import type { Rule } from '../rooms/rules';
import { finderOf } from './finder';
import type { GameState } from './gameState';
import { canLieOn, isComplete, itemOf, itemOn, itemsIn } from './items';
import { isInLight } from './light';

/** What Action of an elf does. */
export type Deed =
  | { readonly does: 'pickUp'; readonly item: RoomItem }
  /** `nth` = how many items were there before; `completes` = it is the last one. */
  | {
      readonly does: 'putIn';
      readonly item: RoomItem;
      readonly objectId: string;
      readonly place: ItemPlace;
      readonly nth: number;
      readonly completes: boolean;
    }
  /** The item does not belong to this place. */
  | { readonly does: 'refuse'; readonly place: ItemPlace }
  /** The place still waits for its flag, so it does not say whether the item belongs to it. */
  | { readonly does: 'tooEarly'; readonly message: LocalizedText }
  | { readonly does: 'use'; readonly object: PlacedObject; readonly rule: Rule }
  | { readonly does: 'putDown'; readonly item: RoomItem }
  | { readonly does: 'cannotLieHere' }
  /** In the dark an elf can only walk, whatever is next to it or in its hands. */
  | { readonly does: 'tooDark' }
  | { readonly does: 'nothing' };

/** What the big button on the phone is called. */
export const ACTION_NAMES = ['use', 'pickUp', 'putDown'] as const;
export type ActionName = (typeof ACTION_NAMES)[number];

/**
 * The only place that decides what Action does: the rules carry it out, and the phone takes the name of the button from
 * it.
 */
export function deedAt(game: GameState, room: Room, elf: ElfId, tile: Tile): Deed {
  if (!isInLight(game, room, tile)) return { does: 'tooDark' };
  const { objects } = roomNow(room, game);
  const carried = itemOf(game, room, elf);
  if (carried === null) {
    const item = itemOn(game, room, tile);
    return item === null
      ? (useAt(game, objects, elf, tile) ?? { does: 'nothing' })
      : { does: 'pickUp', item };
  }
  return (
    placeAt(game, objects, carried, tile) ??
    useAt(game, objects, elf, tile) ??
    (canLieOn(game, room, tile) ? { does: 'putDown', item: carried } : { does: 'cannotLieHere' })
  );
}

export function actionNameOf({ does }: Deed): ActionName {
  if (does === 'use' || does === 'nothing' || does === 'tooDark') return 'use';
  return does === 'pickUp' ? 'pickUp' : 'putDown';
}

/** The first rule that fits of the first object with rules; it does not go on to the next object. */
function useAt(game: GameState, objects: readonly PlacedObject[], elf: ElfId, tile: Tile): Deed | null {
  const object = objectInReach(objects, tile);
  const rule = object && firstMet(object.rules, finderOf(game, elf));
  return object && rule ? { does: 'use', object, rule } : null;
}

/** First the place that waits for the item, then one that waits for others. */
function placeAt(game: GameState, objects: readonly PlacedObject[], item: RoomItem, tile: Tile): Deed | null {
  const places = placesInReach(objects, tile);
  const right = places.find(({ place }) => place.items.includes(item.id));
  const chosen = right ?? places.find(({ id, place }) => !isComplete(game, id, place));
  if (chosen === undefined) return null;
  const { id: objectId, place } = chosen;
  if (place.waits !== undefined && !game.flags.includes(place.waits.flag)) {
    return { does: 'tooEarly', message: place.waits.message };
  }
  if (right !== undefined) {
    const nth = itemsIn(game, objectId);
    return { does: 'putIn', item, objectId, place, nth, completes: nth + 1 === place.items.length };
  }
  return { does: 'refuse', place };
}
