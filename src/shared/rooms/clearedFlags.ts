import type { RoomObject } from './objects';
import type { PlateGroup } from './plates';

/**
 * A rule may take back only what a rule has done. What a keypad, plates or a place have done stays done, and so does
 * everything that the room waits for, or players could get stuck. Throws an `Error` that names the effect and the
 * problem.
 */
export function refuseWrongClearFlags(
  objects: readonly RoomObject[],
  plates: readonly PlateGroup[],
  darkUntil: string | undefined,
): void {
  const setByRules = new Set(
    objects.flatMap(({ rules }) =>
      rules.flatMap(({ effects }) =>
        effects.flatMap((effect) => (effect.type === 'setFlag' ? [effect.flag] : [])),
      ),
    ),
  );
  const reasons = reasonsToStay(objects, plates, darkUntil);
  objects.forEach(({ rules }, i) =>
    rules.forEach(({ effects }, j) =>
      effects.forEach((effect, k) => {
        if (effect.type !== 'clearFlag') return;
        const { flag } = effect;
        const place = `objects[${i}].rules[${j}].effects[${k}]`;
        if (!setByRules.has(flag)) throw new Error(`${place}: no rule in the room sets the flag "${flag}"`);
        const reason = reasons.find((one) => one.flag === flag);
        if (reason === undefined) return;
        throw new Error(`${place}: the flag "${flag}" must stay set, because ${reason.because}`);
      }),
    ),
  );
}

interface Reason {
  readonly flag: string;
  readonly because: string;
}

function reasonsToStay(
  objects: readonly RoomObject[],
  plates: readonly PlateGroup[],
  darkUntil: string | undefined,
): Reason[] {
  const sets = (flag: string, name: string): Reason => ({ flag, because: `${name} sets it` });
  const waits = (flag: string | undefined, name: string): Reason[] =>
    flag === undefined ? [] : [{ flag, because: `${name} waits for it` }];
  return [
    ...waits(darkUntil, 'darkUntil'),
    ...objects.flatMap(({ closeUps, place }, i) => [
      ...closeUps.flatMap(({ keypad }, j) =>
        keypad === null ? [] : [sets(keypad.flag, `objects[${i}].closeUps[${j}].keypad`)],
      ),
      ...(place === null ? [] : [sets(place.flag, `objects[${i}].completeFlag`)]),
      ...waits(place?.waits?.flag, `objects[${i}].takesWhen`),
    ]),
    ...plates.flatMap(({ flag, shinesWhen }, i) => [
      sets(flag, `plates[${i}].flag`),
      ...waits(shinesWhen, `plates[${i}].shinesWhen`),
    ]),
  ];
}
