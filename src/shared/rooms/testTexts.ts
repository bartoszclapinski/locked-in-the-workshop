import type { LocalizedText } from '../i18n/localizedText';
import type { Room } from './room';

// How long the texts of a room can be on the smallest phone; `card-layout.spec.ts` measures the longest ones.

const MAX_MESSAGE = 70;
const MAX_ITEM_NAME = 24;
const MAX_LABEL = 40;
/** Only in a room with items: the name is then one more line of the card about the item. */
const MAX_OBJECT_NAME = 40;

/** Everything a phone can show as a message in this room. */
function messagesOf({ objects, plates }: Room): LocalizedText[] {
  const effects = objects.flatMap(({ rules }) => rules.flatMap((rule) => rule.effects));
  const keypads = objects.flatMap(({ closeUps }) => closeUps.flatMap(({ keypad }) => keypad ?? []));
  return [
    ...effects.flatMap((effect) => {
      if (effect.type === 'message') return [effect.text];
      return effect.type === 'push' ? [effect.blockedText] : [];
    }),
    ...[...keypads, ...plates].map(({ message }) => message),
    ...objects.flatMap(({ place }) =>
      place === null
        ? []
        : [place.message, place.wrongMessage, ...(place.waits === undefined ? [] : [place.waits.message])],
    ),
  ];
}

/** The texts, in either language, that do not fit the phone. */
export function textsTooLong(room: Room): string[] {
  const { items, objects } = room;
  const tooLong = (texts: readonly (LocalizedText | null)[], limit: number): string[] =>
    texts.flatMap((text) => (text === null ? [] : [text.pl, text.en].filter(({ length }) => length > limit)));
  return [
    ...tooLong(messagesOf(room), MAX_MESSAGE),
    ...tooLong(
      items.map(({ name }) => name),
      MAX_ITEM_NAME,
    ),
    ...tooLong(
      items.map(({ label }) => label),
      MAX_LABEL,
    ),
    ...(items.length === 0
      ? []
      : tooLong(
          objects.map(({ name }) => name),
          MAX_OBJECT_NAME,
        )),
  ];
}
