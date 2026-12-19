import { isPositiveInteger } from '../grid/tile';
import type { LocalizedText } from '../i18n/localizedText';
import { isElfId, type ElfId } from '../lobby/elves';
import { readConditions, type Condition } from './conditions';
import { isFields, readFields, readItems, readLocalized, type Fields } from './fields';
import { readKeypad, type Keypad } from './keypad';

export interface CloseUpLine {
  readonly text: LocalizedText;
  readonly crossedOut: boolean;
}

/** One digit of a code and its place in it, e.g. the first of four. */
export interface CodeDigit {
  readonly value: number;
  readonly place: number;
  readonly of: number;
}

export interface CloseUpContent {
  readonly title: LocalizedText;
  /** At least one. */
  readonly lines: readonly CloseUpLine[];
  readonly digit: CodeDigit | null;
  /** Who can help; `null` = the close-up is for this elf. */
  readonly helper: ElfId | null;
}

/** What the Magnifier shows to the elves that meet the conditions. */
export interface CloseUp extends CloseUpContent {
  readonly conditions: readonly Condition[];
  /** Never together with a digit or a helper. */
  readonly keypad: Keypad | null;
}

/** The last one is for everybody. Throws an `Error` that names the place and the problem. */
export function readCloseUps(value: unknown, place: string): CloseUp[] {
  const closeUps = readItems(value, place, readCloseUp);
  const last = closeUps.length - 1;
  if (closeUps[last]?.conditions.length !== 0) {
    throw new Error(`${place}[${last}].conditions must be empty, because the last close-up is for everybody`);
  }
  return closeUps;
}

/** `null` = a valid digit, otherwise the reason why it is not. */
export function digitProblem(value: unknown): string | null {
  if (!isFields(value)) return 'must be an object';
  const { value: digit, place, of } = value;
  if (!Number.isInteger(digit) || (digit as number) < 0 || (digit as number) > 9) {
    return 'value must be a whole number from 0 to 9';
  }
  if (!isPositiveInteger(of)) return 'of must be a positive whole number';
  if (!isPositiveInteger(place) || place > of) return `place must be a whole number from 1 to ${of}`;
  return null;
}

function readCloseUp(value: unknown, place: string): CloseUp {
  const fields = readFields(value, place, ['conditions', 'title', 'lines', 'digit', 'helper', 'keypad']);
  refuseMixedKeypad(fields, place);
  return {
    conditions: readConditions(fields.conditions, `${place}.conditions`),
    title: readLocalized(fields.title, `${place}.title`),
    lines: readItems(fields.lines, `${place}.lines`, readLine),
    digit: fields.digit === undefined ? null : readDigit(fields.digit, `${place}.digit`),
    helper: fields.helper === undefined ? null : readHelper(fields.helper, `${place}.helper`),
    keypad: fields.keypad === undefined ? null : readKeypad(fields.keypad, `${place}.keypad`),
  };
}

function refuseMixedKeypad(fields: Fields, place: string): void {
  if (fields.keypad === undefined) return;
  const other = ['digit', 'helper'].find((field) => fields[field] !== undefined);
  if (other !== undefined) throw new Error(`${place}.keypad cannot be together with ${other}`);
}

function readLine(value: unknown, place: string): CloseUpLine {
  const { text, crossedOut = false } = readFields(value, place, ['text', 'crossedOut']);
  if (typeof crossedOut !== 'boolean') throw new Error(`${place}.crossedOut must be true or false`);
  return { text: readLocalized(text, `${place}.text`), crossedOut };
}

function readDigit(value: unknown, place: string): CodeDigit {
  const problem = digitProblem(value);
  if (problem !== null) throw new Error(`${place}: ${problem}`);
  const { value: digit, place: position, of } = readFields(value, place, ['value', 'place', 'of']);
  return { value: digit as number, place: position as number, of: of as number };
}

function readHelper(value: unknown, place: string): ElfId {
  if (!isElfId(value)) throw new Error(`${place} is not a known elf: ${JSON.stringify(value)}`);
  return value;
}
