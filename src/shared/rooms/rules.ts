import type { LocalizedText } from '../i18n/localizedText';
import { readConditions, type Condition } from './conditions';
import { readFields, readItems, readLocalized, readText, readType } from './fields';

export type Effect =
  /** Only for the player who pressed Action. */
  | { readonly type: 'message'; readonly text: LocalizedText }
  | { readonly type: 'setFlag'; readonly flag: string }
  /**
   * Moves the object of the rule one tile away from the elf. When the way is blocked, the player gets `blockedText` and
   * the effects after this one are not applied.
   */
  | { readonly type: 'push'; readonly blockedText: LocalizedText }
  /** Does what the Magnifier does at the object of the rule. */
  | { readonly type: 'showCloseUp' }
  /** Ends the game for everybody, so the effects after this one are not applied; `title` is for the end screen. */
  | { readonly type: 'completeRoom'; readonly title: LocalizedText };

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
    return {
      conditions: readConditions(conditions, `${rulePlace}.conditions`),
      effects: readItems(effects, `${rulePlace}.effects`, readEffect),
    };
  });
}

function readEffect(value: unknown, place: string): Effect {
  const type = readType(value, place);
  switch (type) {
    case 'message': {
      const { text } = readFields(value, place, ['type', 'text']);
      return { type, text: readLocalized(text, `${place}.text`) };
    }
    case 'setFlag': {
      const { flag } = readFields(value, place, ['type', 'flag']);
      return { type, flag: readText(flag, `${place}.flag`) };
    }
    case 'push': {
      const { blockedText } = readFields(value, place, ['type', 'blockedText']);
      return { type, blockedText: readLocalized(blockedText, `${place}.blockedText`) };
    }
    case 'showCloseUp':
      readFields(value, place, ['type']);
      return { type };
    case 'completeRoom': {
      const { title } = readFields(value, place, ['type', 'title']);
      return { type, title: readLocalized(title, `${place}.title`) };
    }
    default:
      throw new Error(`${place}.type is not a known effect: ${JSON.stringify(type)}`);
  }
}
