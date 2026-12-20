import { flagsOfRulesAndKeypads, type RoomObject } from './objects';
import type { PlateGroup } from './plates';

/** A group of plates or a place for items, which sets one flag and may wait for another one. */
interface Waiting {
  /** Of the field with the awaited flag. */
  readonly name: string;
  readonly sets: string;
  readonly waitsFor: string | undefined;
}

/**
 * Whatever waits for a flag must get it from something else that does not wait for ever itself, or the room could not be
 * completed. The conditions of rules and keypads are not looked at.
 */
export function refuseEndlessWaiting(plates: readonly PlateGroup[], objects: readonly RoomObject[]): void {
  let left: Waiting[] = [
    ...plates.map(({ flag, shinesWhen }, i) => ({
      ...{ name: `plates[${i}].shinesWhen`, sets: flag, waitsFor: shinesWhen },
    })),
    ...objects.flatMap(({ place }, i) =>
      place === null
        ? []
        : [{ name: `objects[${i}].takesWhen`, sets: place.flag, waitsFor: place.waits?.flag }],
    ),
  ];
  const canBeSet = new Set(flagsOfRulesAndKeypads(objects));
  for (;;) {
    const ready = left.filter(({ waitsFor }) => waitsFor === undefined || canBeSet.has(waitsFor));
    if (ready.length === 0) break;
    ready.forEach(({ sets }) => canBeSet.add(sets));
    left = left.filter((one) => !ready.includes(one));
  }
  const alone = left.find((one) => !left.some((other) => other !== one && other.sets === one.waitsFor));
  if (alone !== undefined) {
    throw new Error(`${alone.name}: nothing else in the room sets the flag "${alone.waitsFor}"`);
  }
  const [first] = left;
  if (first !== undefined) {
    throw new Error(`${first.name}: what sets the flag "${first.waitsFor}" waits for ever, too`);
  }
}
