import { describe, expect, it } from 'vitest';
import type { ErrorCode } from '../../shared/protocol';
import { expectCompleteTranslations } from '../common/stringsTesting';
import { strings } from './strings';

const errorCodes: Record<ErrorCode, true> = {
  badMessage: true,
  wrongRoom: true,
  roomFull: true,
  badName: true,
  alreadyJoined: true,
};

describe('phone strings', () => {
  it('exist in Polish and English', () => {
    expectCompleteTranslations(strings);
  });

  it.each(Object.keys(errorCodes) as ErrorCode[])('explain the error %s in both languages', (code) => {
    expect(strings.pl[code]).toBeTruthy();
    expect(strings.en[code]).toBeTruthy();
    expect(strings.en[code]).not.toBe(strings.pl[code]);
  });

  it('greet the player by name', () => {
    expect(strings.pl.greeting('Ola')).toBe('Cześć, Ola!');
  });
});
