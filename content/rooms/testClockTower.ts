import { CLOCK_SIGNS, type ClockSign } from '../../src/shared/rooms/objects';

// For the tests of the Clock Tower: what the clues mean.

export const SMALL_CLOCKS = ['kitchen', 'stable', 'workshop'] as const;
export type SmallClockId = (typeof SMALL_CLOCKS)[number];
/** What the three small clocks show, in the order of `SMALL_CLOCKS`; `null` = not set. */
export type Setting = readonly (ClockSign | null)[];

/** Every way to leave the three small clocks, also not set. */
export const ALL_SETTINGS: readonly Setting[] = SMALL_CLOCKS.reduce<Setting[]>(
  (settings) => settings.flatMap((setting) => [null, ...CLOCK_SIGNS].map((sign) => [...setting, sign])),
  [[]],
);

type Times = Readonly<Record<SmallClockId, ClockSign>>;
export type Clue = (times: Times) => boolean;

/** Moves of the big clock from one time to the other; after the night comes the morning. */
export const movesBetween = (from: ClockSign, to: ClockSign): number =>
  (CLOCK_SIGNS.indexOf(to) - CLOCK_SIGNS.indexOf(from) + CLOCK_SIGNS.length) % CLOCK_SIGNS.length;
const differentTimes = (times: Times): number => new Set(Object.values(times)).size;

/** What each clue says, by all its lines in Polish; the reviewer checks that a text says what its predicate says. */
export const CLUE_MEANINGS: Readonly<Record<string, Clue>> = {
  '„Kuchnia wstaje w nocy, / bo piecze pierniki.”': ({ kitchen }) => kitchen === 'moon',
  '„Kuku! Stajnia wstaje rano.”': ({ stable }) => stable === 'bell',
  '„Warsztat wstaje w dzień.”': ({ workshop }) => workshop === 'sun',
  '„Zaraz po kuchni / wstaje stajnia.”': ({ kitchen, stable }) => movesBetween(kitchen, stable) === 1,
  '„Kuku! W dzień nie wstaje nikt, / a każdy o innej porze.”': (times) =>
    !Object.values(times).includes('sun') && differentTimes(times) === 3,
  '„Warsztat nie wstaje wieczorem.”': ({ workshop }) => workshop !== 'star',
  '„Kuchnia wstaje. / Wielki zegar rusza się 2 razy / i wstaje warsztat.”': ({ kitchen, workshop }) =>
    movesBetween(kitchen, workshop) === 2,
  '„Kuku! Dwa zegary dzwonią razem, / a trzeci o innej porze.”': (times) => differentTimes(times) === 2,
  '„Stajnia wstaje w nocy, / a kuchnia o innej porze.”': ({ kitchen, stable }) =>
    stable === 'moon' && kitchen !== 'moon',
};

/** The settings of clocks that are all set and that fit all the clues. */
export function settingsFor(clues: readonly Clue[]): Setting[] {
  return ALL_SETTINGS.filter(([kitchen, stable, workshop]) => {
    if (!kitchen || !stable || !workshop) return false;
    return clues.every((clue) => clue({ kitchen, stable, workshop }));
  });
}
