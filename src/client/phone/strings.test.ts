import { describe, expect, it } from 'vitest';
import type { ErrorCode } from '../../shared/protocol';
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
  ] as const)('have the message %s', (code, pl, en) => {
    expect(strings.pl[code]).toBe(pl);
    expect(strings.en[code]).toBe(en);
  });

  it('greet the player by name', () => {
    expect(strings.pl.greeting('Ola')).toBe('Cześć, Ola!');
    expect(strings.en.greeting('Ola')).toBe('Hi, Ola!');
  });
});
