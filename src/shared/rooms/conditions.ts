import { isElfId, type ElfId } from '../lobby/elves';
import { readFields, readText, readType } from './fields';

export type Condition =
  | { readonly type: 'skill'; readonly elf: ElfId }
  /** Met when the flag is set. */
  | { readonly type: 'flag'; readonly flag: string };

/** Who uses an object, and what has already happened in the room. */
export interface Finder {
  /** The own one, and those nobody else on the floor has. */
  readonly skills: readonly ElfId[];
  readonly flags: readonly string[];
}

/** An empty list is always met. Throws an `Error` that names the place and the problem. */
export function readConditions(value: unknown, place: string): Condition[] {
  if (!Array.isArray(value)) throw new Error(`${place} must be a list`);
  return value.map((condition: unknown, i) => readCondition(condition, `${place}[${i}]`));
}

/** The first one whose conditions are all met. */
export function firstMet<T extends { readonly conditions: readonly Condition[] }>(
  items: readonly T[],
  by: Finder,
): T | null {
  const isMet = (condition: Condition): boolean =>
    condition.type === 'skill' ? by.skills.includes(condition.elf) : by.flags.includes(condition.flag);
  return items.find(({ conditions }) => conditions.every(isMet)) ?? null;
}

function readCondition(value: unknown, place: string): Condition {
  const type = readType(value, place);
  switch (type) {
    case 'skill': {
      const { elf } = readFields(value, place, ['type', 'elf']);
      if (!isElfId(elf)) throw new Error(`${place}.elf is not a known elf: ${JSON.stringify(elf)}`);
      return { type, elf };
    }
    case 'flag': {
      const { flag } = readFields(value, place, ['type', 'flag']);
      return { type, flag: readText(flag, `${place}.flag`) };
    }
    default:
      throw new Error(`${place}.type is not a known condition: ${JSON.stringify(type)}`);
  }
}
