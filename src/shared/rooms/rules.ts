import type { LocalizedText } from '../i18n/localizedText';
import { readConditions, type Condition } from './conditions';
import { readFields, readItems, readLocalized, readText, readType } from './fields';

export type Effect =
  /** Only for the player who pressed Action. */
  | { readonly type: 'message'; readonly text: LocalizedText }
  | { readonly type: 'setFlag'; readonly flag: string }
  /** Takes back what `setFlag` of another rule did; see `clearedFlags.ts` for the flags that must stay set. */
  | { readonly type: 'clearFlag'; readonly flag: string }
  /**
   * Moves the object of the rule one tile away from the elf. When the way is blocked, the player gets `blockedText` and
   * the effects after this one are not applied.
   */
  | { readonly type: 'push'; readonly blockedText: LocalizedText }
  /** Does what the Magnifier does at the object of the rule. */
  | { readonly type: 'showCloseUp' }
  /** Counts one public mistake; the TV only hears that the count grew. */
  | { readonly type: 'mistake' }
  /**
   * Ends the game for everybody, so the effects after this one are not applied; `title` is for the end screen. `ending`
   * are the sentences with which the story ends when this is the last room; left out = there are none.
   */
  | {
      readonly type: 'completeRoom';
      readonly title: LocalizedText;
      readonly ending?: readonly LocalizedText[];
    };

/** The TV has place for this many sentences of an ending, and for so many characters in one. */
export const MAX_ENDING_SENTENCES = 3;
export const MAX_ENDING_CHARACTERS = 60;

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
    case 'setFlag':
    case 'clearFlag': {
      const { flag } = readFields(value, place, ['type', 'flag']);
      return { type, flag: readText(flag, `${place}.flag`) };
    }
    case 'push': {
      const { blockedText } = readFields(value, place, ['type', 'blockedText']);
      return { type, blockedText: readLocalized(blockedText, `${place}.blockedText`) };
    }
    case 'showCloseUp':
    case 'mistake':
      readFields(value, place, ['type']);
      return { type };
    case 'completeRoom': {
      const { title, ending } = readFields(value, place, ['type', 'title', 'ending']);
      return {
        ...{ type, title: readLocalized(title, `${place}.title`) },
        ...(ending === undefined ? {} : { ending: readEnding(ending, `${place}.ending`) }),
      };
    }
    default:
      throw new Error(`${place}.type is not a known effect: ${JSON.stringify(type)}`);
  }
}

function readEnding(value: unknown, place: string): LocalizedText[] {
  const sentences = readItems(value, place, readLocalized);
  if (sentences.length > MAX_ENDING_SENTENCES) {
    throw new Error(`${place} has ${sentences.length} sentences, and the most is ${MAX_ENDING_SENTENCES}`);
  }
  sentences.forEach((sentence, i) => {
    for (const language of ['pl', 'en'] as const) {
      const { length } = sentence[language];
      if (length <= MAX_ENDING_CHARACTERS) continue;
      const name = `${place}[${i}].${language}`;
      throw new Error(`${name} has ${length} characters, and the most is ${MAX_ENDING_CHARACTERS}`);
    }
  });
  return sentences;
}
