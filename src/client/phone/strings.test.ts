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
};

describe('phone strings', () => {
  it.each(Object.keys(errorCodes) as ErrorCode[])('explain the error %s in both languages', (code) => {
    expect(strings.pl[code]).toBeTruthy();
    expect(strings.en[code]).toBeTruthy();
    expect(strings.en[code]).not.toBe(strings.pl[code]);
  });

  it('greet the player by name', () => {
    expect(strings.pl.greeting('Ola')).toBe('Cześć, Ola!');
    expect(strings.en.greeting('Ola')).toBe('Hi, Ola!');
  });
});
