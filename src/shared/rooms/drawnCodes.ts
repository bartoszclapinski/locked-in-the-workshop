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
