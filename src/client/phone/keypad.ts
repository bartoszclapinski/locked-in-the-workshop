import type { KeypadView } from '../../shared/game/phoneView';

/** What the player has typed. It stays on this phone until OK. */
export interface KeypadEntry {
  readonly digits: string;
  /** The last code was wrong; until the next digit. */
  readonly isWrong: boolean;
}

export const DIGIT_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] as const;
export type KeypadKey = (typeof DIGIT_KEYS)[number] | 'clear' | 'ok';

export const EMPTY_ENTRY: KeypadEntry = { digits: '', isWrong: false };

/** The entry after a view from the server; `null` = no keypad is open. */
export function entryAfter(
  entry: KeypadEntry,
  before: KeypadView | null,
  after: KeypadView | null,
): KeypadEntry {
  if (before === null || after === null) return EMPTY_ENTRY;
  if (after.wrongCodes === before.wrongCodes) return entry;
  return { digits: '', isWrong: after.wrongCodes > before.wrongCodes };
}

/**
 * `code` is what to send, `null` = nothing. The digits are gone at OK and not at the answer, so a double tap sends one
 * code. The same entry object when the key does nothing.
 */
export function pressKeypadKey(
  entry: KeypadEntry,
  { length }: KeypadView,
  key: KeypadKey,
): { entry: KeypadEntry; code: string | null } {
  const isFull = isFilled(entry, length);
  if (key === 'clear') return { entry: EMPTY_ENTRY, code: null };
  if (key === 'ok') return isFull ? { entry: EMPTY_ENTRY, code: entry.digits } : { entry, code: null };
  return { entry: isFull ? entry : { digits: entry.digits + key, isWrong: false }, code: null };
}

/** Whether OK works. */
export function isFilled({ digits }: KeypadEntry, length: number): boolean {
  return digits.length >= length;
}
