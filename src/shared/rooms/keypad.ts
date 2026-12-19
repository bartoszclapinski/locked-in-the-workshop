import type { LocalizedText } from '../i18n/localizedText';
import { readFields, readLocalized, readText } from './fields';

/** A keypad in a close-up. Its code never leaves the server. */
export interface Keypad {
  /** 1 to `MAX_CODE_LENGTH` digits. */
  readonly code: string;
  /** Set by the right code. */
  readonly flag: string;
  /** For the player who has typed the right code. */
  readonly message: LocalizedText;
}

/** In the room file: opened by a drawn code of the room, see `drawnCodes.ts`. */
export interface DrawnKeypad extends Omit<Keypad, 'code'> {
  /** The name of the code. */
  readonly drawnCode: string;
}

export const MAX_CODE_LENGTH = 6;
const DIGITS = new RegExp(`^[0-9]{1,${MAX_CODE_LENGTH}}$`);

/** Whether it can be a code: a text, because a number would lose a 0 at the start. */
export function isDigits(value: unknown): value is string {
  return typeof value === 'string' && DIGITS.test(value);
}

/** Throws an `Error` that names the place and the problem. */
export function readKeypad(value: unknown, place: string): Keypad | DrawnKeypad {
  const { code, drawnCode, flag, message } = readFields(value, place, [
    'code',
    'drawnCode',
    'flag',
    'message',
  ]);
  return {
    ...(drawnCode === undefined
      ? { code: readCode(code, place) }
      : readDrawnCodeName(drawnCode, code, place)),
    flag: readText(flag, `${place}.flag`),
    message: readLocalized(message, `${place}.message`),
  };
}

function readCode(code: unknown, place: string): string {
  if (!isDigits(code)) throw new Error(`${place}.code must be a text of 1 to ${MAX_CODE_LENGTH} digits`);
  return code;
}

function readDrawnCodeName(drawnCode: unknown, code: unknown, place: string): { drawnCode: string } {
  if (code !== undefined) throw new Error(`${place} cannot have both drawnCode and code`);
  return { drawnCode: readText(drawnCode, `${place}.drawnCode`) };
}
