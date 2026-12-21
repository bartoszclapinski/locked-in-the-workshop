import { BOOK_SIGNS, type BookSign } from '../../src/shared/rooms/objects';

// For the tests of the Rune Library: what the clues mean.

export const BOOKS = ['book1', 'book2', 'book3', 'book4'] as const;
export type BookId = (typeof BOOKS)[number];
/** What the four books show, from the first to the fourth; `null` = closed. */
export type Setting = readonly (BookSign | null)[];

/** Every way to leave the four books, also closed. */
export const ALL_SETTINGS: readonly Setting[] = BOOKS.reduce<Setting[]>(
  (settings) => settings.flatMap((setting) => [null, ...BOOK_SIGNS].map((sign) => [...setting, sign])),
  [[]],
);
const OPEN_SETTINGS = ALL_SETTINGS.filter((setting) => !setting.includes(null));

const WORDS = ['snow', 'fire', 'song', 'sleep'] as const;
type Word = (typeof WORDS)[number];
/** What every rune means. */
type Dictionary = Readonly<Record<BookSign, Word>>;

/** Every way to give the four words to the four runes. */
const ALL_DICTIONARIES: readonly Dictionary[] = WORDS.flatMap((star) =>
  WORDS.flatMap((moon) =>
    WORDS.flatMap((heart) => WORDS.map((drop): Dictionary => ({ star, moon, heart, drop }))),
  ),
).filter((dictionary) => new Set(Object.values(dictionary)).size === WORDS.length);

export type Clue = (dictionary: Dictionary, setting: Setting) => boolean;
/** The books show these words, from the first to the fourth. */
const spell =
  (...words: readonly Word[]): Clue =>
  (dictionary, setting) =>
    setting.every((sign, i) => sign !== null && dictionary[sign] === words[i]);

/** What each clue says, by all its lines in Polish; the reviewer checks that a text says what its predicate says. */
export const CLUE_MEANINGS: Readonly<Record<string, Clue>> = {
  '„Sen, śnieg, pieśń, ogień.” / Każda księga pokaże jedno słowo.': spell('sleep', 'snow', 'song', 'fire'),
  '„Śnieg, ogień, śnieg, pieśń.” / Są cztery runy: śnieg, ogień, pieśń i sen.': spell(
    ...(['snow', 'fire', 'snow', 'song'] as const),
  ),
  '„Pieśń zaczyna i pieśń kończy. / Drugi jest sen, a po nim ogień.” / Są cztery runy: śnieg, ogień, pieśń i sen.':
    spell('song', 'sleep', 'fire', 'song'),
  '„Gwiazda to śnieg… / Księżyc to sen…”': ({ star, moon }) => star === 'snow' && moon === 'sleep',
  '„Serce to sen… / Kropla to nie ogień…”': ({ heart, drop }) => heart === 'sleep' && drop !== 'fire',
  '„Gwiazda to ani śnieg, / ani ogień…”': ({ star }) => star !== 'snow' && star !== 'fire',
  'Świeci napis: / „Serce to ogień. Kropla to pieśń.”': ({ heart, drop }) =>
    heart === 'fire' && drop === 'song',
  'Świeci napis: / „Śnieg to księżyc albo serce.”': ({ moon, heart }) => moon === 'snow' || heart === 'snow',
  '„Strona 6. / Sen to kropla albo serce. / Śnieg to gwiazda albo serce.”': ({ star, heart, drop }) =>
    (drop === 'sleep' || heart === 'sleep') && (star === 'snow' || heart === 'snow'),
};

/** The settings of open books that fit all the clues with at least one dictionary. */
export function settingsFor(clues: readonly Clue[]): Setting[] {
  return OPEN_SETTINGS.filter((setting) =>
    ALL_DICTIONARIES.some((dictionary) => clues.every((clue) => clue(dictionary, setting))),
  );
}
