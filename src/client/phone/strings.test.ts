import { describe, expect, it } from 'vitest';
import type { ErrorCode } from '../../shared/protocol';
import { strings as common } from '../common/strings';
import { strings } from './strings';

const errorCodes: Record<ErrorCode, true> = {
  badMessage: true,
  wrongRoom: true,
  roomFull: true,
  badName: true,
  alreadyJoined: true,
  elfTaken: true,
  cannotStart: true,
  gameStarted: true,
  notAllowed: true,
  replaced: true,
};

describe('phone strings', () => {
  it.each(Object.keys(errorCodes) as ErrorCode[])('explain the error %s in both languages', (code) => {
    expect(strings.pl[code]).toBeTruthy();
    expect(strings.en[code]).toBeTruthy();
    expect(strings.en[code]).not.toBe(strings.pl[code]);
  });

  it('explain a lost race and a game that is already running', () => {
    expect(strings.pl.elfTaken).toBe('Ktoś był szybszy. Wybierz innego elfa.');
    expect(strings.en.elfTaken).toBe('Somebody was faster. Choose another elf.');
    expect(strings.pl.gameStarted).toBe('Elfy już grają. Gdy skończą, spróbuj jeszcze raz.');
    expect(strings.en.gameStarted).toBe('The elves are already playing. When they finish, try again.');
  });

  it.each([
    ['nothingHere', 'Tu nic nie da się zrobić.', 'There is nothing to do here.'],
    [
      'tryMagnifier',
      'Tu nic nie da się zrobić. Spróbuj Lupy.',
      'There is nothing to do here. Try the Magnifier.',
    ],
    ['moveCloser', 'Podejdź bliżej czegoś.', 'Move closer to something.'],
    ['itFits', 'Pasuje!', 'It fits!'],
    ['tooDark', 'Za ciemno! Trzymaj się blisko lampy.', 'Too dark! Stay close to the lantern.'],
    ['cannotLieHere', 'Tu tego nie położysz. Zrób krok dalej.', 'You cannot put it here. Take a step.'],
  ] as const)('have the message %s', (code, pl, en) => {
    expect(strings.pl[code]).toBe(pl);
    expect(strings.en[code]).toBe(en);
  });

  it('name the levels', () => {
    const namesIn = ({ easy, normal, hard }: (typeof common)['pl']): string[] => [easy, normal, hard];
    expect(namesIn(common.pl)).toEqual(['Łatwy', 'Normalny', 'Trudny']);
    expect(namesIn(common.en)).toEqual(['Easy', 'Normal', 'Hard']);
    expect(common.pl.levelIs(common.pl.hard)).toBe('Poziom: Trudny');
    expect(common.en.levelIs(common.en.hard)).toBe('Difficulty: Hard');
    expect([strings.pl.levelHeading, strings.en.levelHeading]).toEqual(['Poziom trudności', 'Difficulty']);
  });

  it('name the two games and say which room comes next', () => {
    const textsIn = ({ gameHeading, playOn, fromStart }: (typeof strings)['pl']): string[] => [
      ...[gameHeading, playOn, fromStart],
    ];
    expect(textsIn(strings.pl)).toEqual(['Zapisana gra', 'Gramy dalej', 'Od początku']);
    expect(textsIn(strings.en)).toEqual(['Saved game', 'Play on', 'From the start']);
    expect(common.pl.nextIs('Kotłownia', common.pl.normal)).toBe('Dalej: Kotłownia · Normalny');
    expect(common.en.nextIs('Boiler Room', common.en.normal)).toBe('Next: Boiler Room · Normal');
  });

  it('tell the player in the dark what to do', () => {
    const textsIn = ({ darkTitle, darkText }: (typeof strings)['pl']): string[] => [darkTitle, darkText];
    expect(textsIn(strings.pl)).toEqual(['Ciemno tu!', 'Trzymaj się blisko lampy.']);
    expect(textsIn(strings.en)).toEqual(['It is dark here!', 'Stay close to the lantern.']);
  });

  it('tell the player on a plate what to do', () => {
    expect([strings.pl.plateTitle, strings.en.plateTitle]).toEqual([
      'Stoisz na płycie',
      'You are on a plate',
    ]);
    expect([strings.pl.plateText, strings.en.plateText]).toEqual([
      'Zostań tu! Liczy się dopiero, gdy wszystkie świecące są zajęte.',
      'Stay here! It only counts when all the shining ones are taken.',
    ]);
    expect([strings.pl.goneOutTitle, strings.en.goneOutTitle]).toEqual(['Za wcześnie!', 'Too early!']);
    expect([strings.pl.goneOutText, strings.en.goneOutText]).toEqual([
      'Zejdź z płyty. Umówcie się i wejdźcie wszyscy naraz.',
      'Step off. Agree on a signal and all step on at once.',
    ]);
  });

  it('name the button after what it will do', () => {
    const namesIn = ({ use, pickUp, putDown }: (typeof strings)['pl']): string[] => [use, pickUp, putDown];
    expect(namesIn(strings.pl)).toEqual(['Akcja', 'Podnieś', 'Połóż']);
    expect(namesIn(strings.en)).toEqual(['Action', 'Pick up', 'Put down']);
  });

  it.each([
    ['carryingHeading', 'Niesiesz', 'You are carrying'],
    [
      'labelHint',
      'Tylko ty to widzisz. Powiedz innym, zanim to położysz.',
      'Only you can see this. Tell the others before you put it down.',
    ],
    ['carryingHint', 'Zanieś to we właściwe miejsce.', 'Take it to the right place.'],
    ['itemHereHeading', 'Tu leży', 'Lying here'],
    ['itemHereHint', 'Naciśnij Podnieś, żeby to zabrać.', 'Press Pick up to take it.'],
  ] as const)('tell the player about an item: %s', (key, pl, en) => {
    expect(strings.pl[key]).toBe(pl);
    expect(strings.en[key]).toBe(en);
  });

  it('name the object next to an elf that carries something', () => {
    expect(strings.pl.alsoNearby('Stół z kartką')).toBe('Obok ciebie: Stół z kartką');
    expect(strings.en.alsoNearby('Table with a note')).toBe('Next to you: Table with a note');
  });

  it('greet the player by name', () => {
    expect(strings.pl.greeting('Ola')).toBe('Cześć, Ola!');
    expect(strings.en.greeting('Ola')).toBe('Hi, Ola!');
  });
});
