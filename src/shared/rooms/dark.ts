import type { ItemInFile } from './items';
import { flagsOfRulesAndKeypads, type RoomObject } from './objects';
import type { PlateGroup } from './plates';

/** What belongs to the dark in a room; `darkUntil` is the flag that ends it, `undefined` = the room is never dark. */
interface DarkParts {
  readonly darkUntil: string | undefined;
  readonly objects: readonly RoomObject[];
  readonly plates: readonly PlateGroup[];
  /** Also those that are not in the room on this level. */
  readonly items: readonly ItemInFile[];
}

/**
 * A dark room has exactly one lantern, which is there on every level and cannot be lost, and it gets light at some time.
 * Throws an `Error` that names the place and the problem.
 */
export function refuseWrongDark({ darkUntil, objects, plates, items }: DarkParts): void {
  const lanterns = items.flatMap(({ look }, i) => (look === 'lantern' ? [i] : []));
  const [first, second] = lanterns;
  if (darkUntil === undefined) {
    if (first === undefined) return;
    throw new Error(`items[${first}].look is lantern, but the room has no darkUntil`);
  }
  const set = [...flagsOfRulesAndKeypads(objects), ...objects.flatMap(({ place }) => place?.flag ?? [])];
  if (!set.includes(darkUntil)) {
    throw new Error(`darkUntil: no effect in the room sets the flag "${darkUntil}"`);
  }
  const lantern = first === undefined ? undefined : items[first];
  if (lantern === undefined) throw new Error('darkUntil needs an item with the look lantern');
  if (second !== undefined) {
    throw new Error(`items[${first}] and items[${second}] are both a lantern, and a dark room has only one`);
  }
  if (!lantern.inRoom) throw new Error(`items[${first}].inRoom must be true for a lantern`);
  objects.forEach(({ place }, i) => {
    const j = place?.items.indexOf(lantern.id) ?? -1;
    if (j === -1) return;
    throw new Error(`objects[${i}].waitsFor[${j}] is the lantern, which would take the light away`);
  });
  if (plates.length > 0) throw new Error('plates must be left out in a room with darkUntil');
}
