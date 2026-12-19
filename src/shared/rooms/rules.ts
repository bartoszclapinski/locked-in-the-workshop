import { localizedTextProblem, type LocalizedText } from '../i18n/localizedText';
import { isElfId, type ElfId } from '../lobby/elves';
import { isFields, readFields, readItems, readText } from './fields';

export type Condition =
  | { readonly type: 'skill'; readonly elf: ElfId }
  /** Met when the flag is set. */
  | { readonly type: 'flag'; readonly flag: string };

export type Effect =
  /** Only for the player who pressed Action. */
  | { readonly type: 'message'; readonly text: LocalizedText }
  | { readonly type: 'setFlag'; readonly flag: string };

export interface Rule {
  /** All must be met; an empty list always is. */
  readonly conditions: readonly Condition[];
  /** At least one; applied in this order. */
  readonly effects: readonly Effect[];
}

/** Throws an `Error` that names the place and the problem. */
export function readRules(value: unknown, place: string): Rule[] {
  return readItems(value, place, (item, rulePlace) => {
    const { conditions, effects } = readFields(item, rulePlace, ['conditions', 'effects']);
    if (!Array.isArray(conditions)) throw new Error(`${rulePlace}.conditions must be a list`);
    return {
      conditions: conditions.map((condition: unknown, i) =>
        readCondition(condition, `${rulePlace}.conditions[${i}]`),
      ),
      effects: readItems(effects, `${rulePlace}.effects`, readEffect),
    };
  });
}

/** The first rule whose conditions are all met. */
export function firstRuleMet(
  rules: readonly Rule[],
  by: { readonly elf: ElfId; readonly flags: readonly string[] },
): Rule | null {
  const isMet = (condition: Condition): boolean =>
    condition.type === 'skill' ? condition.elf === by.elf : by.flags.includes(condition.flag);
  return rules.find(({ conditions }) => conditions.every(isMet)) ?? null;
}

function readCondition(value: unknown, place: string): Condition {
  const type = readType(value, place);
  switch (type) {
    case 'skill': {
      const { elf } = readFields(value, place, ['type', 'elf']);
      if (!isElfId(elf)) throw new Error(`${place}.elf is not a known elf: ${JSON.stringify(elf)}`);
      return { type, elf };
    }
    case 'flag':
      return { type, flag: readFlag(value, place) };
    default:
      throw new Error(`${place}.type is not a known condition: ${JSON.stringify(type)}`);
  }
}

function readEffect(value: unknown, place: string): Effect {
  const type = readType(value, place);
  switch (type) {
    case 'message': {
      const { text } = readFields(value, place, ['type', 'text']);
      const problem = localizedTextProblem(text);
      if (problem !== null) throw new Error(`${place}.text: ${problem}`);
      return { type, text: text as LocalizedText };
    }
    case 'setFlag':
      return { type, flag: readFlag(value, place) };
    default:
      throw new Error(`${place}.type is not a known effect: ${JSON.stringify(type)}`);
  }
}

function readType(value: unknown, place: string): unknown {
  if (!isFields(value)) throw new Error(`${place} must be an object`);
  return value.type;
}

function readFlag(value: unknown, place: string): string {
  const { flag } = readFields(value, place, ['type', 'flag']);
  return readText(flag, `${place}.flag`);
}
