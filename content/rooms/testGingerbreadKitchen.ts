import { COOKIE_SIGNS, type CookieSign } from '../../src/shared/rooms/objects';

// For the tests of the Gingerbread Kitchen: players who only know what their phones and the TV have shown them.

/** Which cookies have icing: for every shape the four rows, counted from the oven. */
export type Pattern = Readonly<Record<CookieSign, readonly boolean[]>>;
export const ROWS = [1, 2, 3, 4] as const;

/** Every way to put icing on twelve cookies. */
export const ALL_PATTERNS: readonly Pattern[] = Array.from({ length: 2 ** 12 }, (_, number) => {
  const rowsOf = (shape: number): boolean[] => ROWS.map((_row, i) => ((number >> (4 * shape + i)) & 1) === 1);
  return { star: rowsOf(0), heart: rowsOf(1), moon: rowsOf(2) };
});

type Allows = (pattern: Pattern) => boolean;
/** Exactly these rows of the shape have icing; they are counted from 1, as in the texts. */
const onlyRows =
  (sign: CookieSign, ...rows: readonly number[]): Allows =>
  (pattern) =>
    pattern[sign].every((hasIcing, i) => hasIcing === rows.includes(i + 1));
/** How many cookies of the row have icing. */
const inRow = (pattern: Pattern, i: number): number =>
  COOKIE_SIGNS.filter((sign) => pattern[sign][i] === true).length;

/** What each clue says, by all its lines in Polish; the reviewer checks that a text says what its predicate says. */
export const CLUE_MEANINGS: Readonly<Record<string, Allows>> = {
  '„Wszystkie gwiazdki / mają lukier.”': onlyRows('star', 1, 2, 3, 4),
  '„Gwiazdki z lukrem: / tylko rząd pierwszy i czwarty.”': onlyRows('star', 1, 4),
  // Of the neighbours 1–2, 2–3 and 3–4 only the ones in the middle have no end row.
  '„Dwie gwiazdki mają lukier. / Są w sąsiednich rzędach, ale żadna w skrajnym.”': onlyRows('star', 2, 3),
  '„Z serc lukier ma / tylko to w pierwszym rzędzie.”': onlyRows('heart', 1),
  '„Serce ma lukier zawsze tam, gdzie gwiazdka w jego rzędzie go nie ma, / i tylko tam.”': ({
    star,
    heart,
  }) => heart.every((hasIcing, i) => hasIcing !== star[i]),
  '„Księżyc ma lukier, gdy gwiazdka i serce w jego rzędzie są takie same: / oba z lukrem albo oba bez. Inaczej nie.”':
    ({ star, heart, moon }) => moon.every((hasIcing, i) => hasIcing === (star[i] === heart[i])),
  'Świeci przepis: / „Księżyce z lukrem: tylko rząd drugi i trzeci.”': onlyRows('moon', 2, 3),
  'Świeci przepis: / „W każdym rzędzie dwa pierniki z lukrem, w ostatnim tylko jeden.”': (pattern) =>
    ROWS.every((row, i) => inRow(pattern, i) === (row === 4 ? 1 : 2)),
  '„Piec 8 minut. / Tylko jedno serce jest bez lukru: w ostatnim rzędzie, w którym gwiazdka też go nie ma.”':
    ({ star, heart }) => {
      const plainStar = star.lastIndexOf(false);
      return plainStar >= 0 && heart.every((hasIcing, i) => hasIcing === (i !== plainStar));
    },
};
