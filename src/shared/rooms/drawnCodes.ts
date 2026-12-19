import { isPositiveInteger } from '../grid/tile';
import type { CloseUpInFile } from './closeUps';
import { isFields, readFields, readText } from './fields';
import { MAX_CODE_LENGTH } from './keypad';
import type { RoomObject } from './objects';

/** A code that is different in every game, as the room file describes it. */
export interface DrawnCode {
  /** Unique in the room. */
  readonly name: string;
  /** 1 to `MAX_CODE_LENGTH` digits. */
  readonly length: number;
  /** Digits that are never drawn. */
  readonly without: readonly number[];
}

/** A seed is a whole number from 0 to this one. */
export const MAX_SEED = 2 ** 32 - 1;

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** The digits that can be drawn. */
function allowedDigits(without: readonly number[]): number[] {
  return DIGITS.filter((digit) => !without.includes(digit));
}

/**
 * The codes of the room by their names. The digits of one code are all different. The same seed always gives the same
 * codes; another algorithm would change the codes of every saved game.
 */
export function drawCodes(
  roomId: string,
  codes: readonly DrawnCode[],
  seed: number,
): ReadonlyMap<string, string> {
  return new Map(codes.map((code) => [code.name, drawCode(`${seed}/${roomId}/${code.name}`, code)]));
}

function drawCode(text: string, { length, without }: DrawnCode): string {
  const random = randomFrom(hash(text));
  const left = allowedDigits(without);
  return Array.from({ length }, () => left.splice(Math.floor(random() * left.length), 1)[0]).join('');
}

/** FNV-1a: 32 bits that change completely with every character. */
function hash(text: string): number {
  let bits = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) bits = Math.imul(bits ^ text.charCodeAt(i), 0x01000193);
  return bits >>> 0;
}

/** Mulberry32: numbers from 0 to below 1, always the same ones after the same start. */
function randomFrom(start: number): () => number {
  let state = start;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let bits = Math.imul(state ^ (state >>> 15), state | 1);
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61);
    return ((bits ^ (bits >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** The codes as the room file has them; `undefined` = none. Throws an `Error` that names the place and the problem. */
export function readDrawnCodes(value: unknown): DrawnCode[] {
  if (value === undefined) return [];
  if (!isFields(value)) throw new Error('drawnCodes must be an object');
  return Object.entries(value).map(([name, code]) =>
    readDrawnCode(code, readText(name, 'the name of a code in drawnCodes')),
  );
}

function readDrawnCode(value: unknown, name: string): DrawnCode {
  const place = `drawnCodes.${name}`;
  const { length, without = [] } = readFields(value, place, ['length', 'without']);
  if (!isPositiveInteger(length) || length > MAX_CODE_LENGTH) {
    throw new Error(`${place}.length must be a whole number from 1 to ${MAX_CODE_LENGTH}`);
  }
  const forbidden = readWithout(without, `${place}.without`);
  const left = allowedDigits(forbidden).length;
  if (length > left)
    throw new Error(`${place}.length is ${length}, but only ${left} digits are left to draw`);
  return { name, length, without: forbidden };
}

function readWithout(value: unknown, place: string): number[] {
  if (!Array.isArray(value)) throw new Error(`${place} must be a list`);
  return value.map((digit: unknown, i) => {
    if (typeof digit !== 'number' || !DIGITS.includes(digit)) {
      throw new Error(`${place}[${i}] must be a whole number from 0 to 9`);
    }
    if (value.indexOf(digit) !== i) throw new Error(`${place} has ${digit} twice`);
    return digit;
  });
}

/**
 * Every digit and keypad must belong to a code of the room, and the players must be able to find out every code and use
 * it. Throws an `Error` that names the place and the problem.
 */
export function refuseWrongUses(codes: readonly DrawnCode[], objects: readonly RoomObject[]): void {
  objects.forEach(({ closeUps }, i) =>
    closeUps.forEach((closeUp, j) => refuseWrongCloseUp(codes, closeUp, `objects[${i}].closeUps[${j}]`)),
  );
  const closeUps = objects.flatMap((object) => object.closeUps);
  for (const { name, length } of codes) {
    if (!closeUps.some(({ keypad }) => drawnCodeOf(keypad) === name)) {
      throw new Error(`drawnCodes.${name}: no keypad in the room uses this code`);
    }
    const shown = closeUps.flatMap(({ digit }) => (drawnCodeOf(digit) === name ? digit?.place : []));
    for (let place = 1; place <= length; place++) {
      if (!shown.includes(place)) {
        throw new Error(`drawnCodes.${name}: no close-up in the room shows the digit at place ${place}`);
      }
    }
  }
}

function refuseWrongCloseUp(
  codes: readonly DrawnCode[],
  { digit, keypad }: CloseUpInFile,
  place: string,
): void {
  const find = (name: string, user: string): DrawnCode => {
    const code = codes.find((one) => one.name === name);
    if (code === undefined) {
      throw new Error(`${place}.${user}.drawnCode is not a code of the room: ${JSON.stringify(name)}`);
    }
    return code;
  };
  if (digit !== null && 'drawnCode' in digit) {
    const { name, length } = find(digit.drawnCode, 'digit');
    if (digit.place > length) {
      throw new Error(`${place}.digit.place is ${digit.place}, but the code "${name}" has length ${length}`);
    }
  }
  if (keypad !== null && 'drawnCode' in keypad) find(keypad.drawnCode, 'keypad');
}

/** `null` = it has none, or a fixed one. */
function drawnCodeOf(user: CloseUpInFile['digit'] | CloseUpInFile['keypad']): string | null {
  return user !== null && 'drawnCode' in user ? user.drawnCode : null;
}
