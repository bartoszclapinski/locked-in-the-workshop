import type { ScreenPoint } from '../../../shared/iso/iso';
import { WIDTH } from '../screen';
import { STANDING_HEAD } from '../sleighShapes';
import { DOOR } from './filmShapes';
import { between, progress, sprite, type Sprite } from './sprites';

// Shots 1 and 2, one picture without a cut. Two rows that never touch: Santa and the sleigh behind, the elves in front.

/** The sleigh and everything on it; the presents keep their own size. */
const SLEIGH = { x: 780, y: 385, scale: 1.5 };
const ELF = { scale: 1.3, y: 558, step: 110, width: 60, hop: 3 };
/** The shoulder in the drawing of the elf, and how the raised arm waves. */
const SHOULDER = { x: 42, y: 46 };
const WAVE = { middle: 40, swing: 22, everyMs: 1000, later: 170 };

/** Santa: in the door, and beside the sleigh, on the snow. */
const SANTA_Y = 407;
const SANTA_X = { door: DOOR.x + DOOR.width / 2 - 33, sleigh: 690 };
const APPEARS = { from: 500, to: 900 };
const WALKS = { from: 900, to: 4800 };
const STEP = { everyMs: 350, height: 5 };
/** The sack over his shoulder, from his own corner. */
const SACK_FROM_SANTA = { x: -41, y: 18 };

const PRESENT = { first: 6200, every: 330, flight: 700, half: 13 };
/** Where the presents end, in the drawing of the sleigh: all hidden behind its side. */
const SEATS = [52, 30, 72, 41, 62, 26, 78, 47];
const SEAT_Y = 62;
const SACK_FLIES = { from: 9000, to: 9600 };
const HOPS = { from: 9500, to: 10_000 };

/** For the sounds: what touches what, in ms from the start of the film. */
export const SANTA_STEPS: readonly number[] = Array.from(
  { length: Math.floor((WALKS.to - WALKS.from) / STEP.everyMs) },
  (_, i) => WALKS.from + (i + 1) * STEP.everyMs,
);
export const PRESENTS_LAND: readonly number[] = SEATS.map(
  (_, nth) => PRESENT.first + nth * PRESENT.every + PRESENT.flight,
);
export const SACK_LANDS = SACK_FLIES.to;
export const SANTA_SITS = HOPS.to;

export function yardSprites(ms: number, elfCount: number): Sprite[] {
  const isSitting = ms >= HOPS.to;
  const { scale } = SLEIGH;
  const appeared = progress(ms, APPEARS.from, APPEARS.to);
  return [
    sprite('sack', sackAt(ms), { scale, alpha: appeared }),
    sprite('santaSitting', SLEIGH, { scale, alpha: isSitting ? 1 : 0 }),
    // Also behind the side of the sleigh, into which he hops.
    sprite('santaWalking', santaAt(ms), { scale, alpha: isSitting ? 0 : appeared }),
    ...SEATS.map((seat, nth) => presentSprite(ms, seat, nth)),
    sprite('emptySleigh', SLEIGH, { scale }),
    ...Array.from({ length: elfCount }, (_, nth) => elfSprites(ms, nth, elfCount)).flat(),
  ];
}

/** Between two points, `height` above the straight line in the middle of the way. */
function arc(from: ScreenPoint, to: ScreenPoint, height: number, part: number): ScreenPoint {
  return {
    x: between(from.x, to.x, part),
    y: between(from.y, to.y, part) - 4 * height * part * (1 - part),
  };
}

function santaAt(ms: number): ScreenPoint {
  const x = between(SANTA_X.door, SANTA_X.sleigh, progress(ms, WALKS.from, WALKS.to));
  const isWalking = ms > WALKS.from && ms < WALKS.to;
  const lift = isWalking ? STEP.height * Math.abs(Math.sin((Math.PI * (ms - WALKS.from)) / STEP.everyMs)) : 0;
  // At the end of the hop his head is where the one of the sitting Santa is.
  const seat = { x: SLEIGH.x - STANDING_HEAD.x * SLEIGH.scale, y: SLEIGH.y - STANDING_HEAD.y * SLEIGH.scale };
  return arc({ x, y: SANTA_Y - lift }, seat, 60, progress(ms, HOPS.from, HOPS.to));
}

function sackAt(ms: number): ScreenPoint {
  const santa = santaAt(Math.min(ms, SACK_FLIES.from));
  const onBack = { x: santa.x + SACK_FROM_SANTA.x, y: santa.y + SACK_FROM_SANTA.y };
  return arc(onBack, SLEIGH, 90, progress(ms, SACK_FLIES.from, SACK_FLIES.to));
}

function presentSprite(ms: number, seat: number, nth: number): Sprite {
  const start = PRESENT.first + nth * PRESENT.every;
  // Out of the top of the sack, which Santa has beside the sleigh.
  const from = { x: SANTA_X.sleigh - 12, y: SANTA_Y + 20 };
  const to = {
    x: SLEIGH.x + seat * SLEIGH.scale - PRESENT.half,
    y: SLEIGH.y + SEAT_Y * SLEIGH.scale - PRESENT.half,
  };
  const place = arc(from, to, 110 + (nth % 3) * 25, progress(ms, start, start + PRESENT.flight));
  return sprite('present', place, { nth, alpha: ms < start ? 0 : 1 });
}

function elfSprites(ms: number, nth: number, elfCount: number): Sprite[] {
  const { scale, step, width, hop } = ELF;
  const phase = (2 * Math.PI * (ms - nth * WAVE.later)) / WAVE.everyMs;
  const middle = WIDTH / 2 + (nth - (elfCount - 1) / 2) * step;
  const place = { x: middle - (width * scale) / 2, y: ELF.y - (hop * (1 + Math.sin(phase))) / 2 };
  const shoulder = { x: place.x + SHOULDER.x * scale, y: place.y + SHOULDER.y * scale };
  const angle = WAVE.middle + WAVE.swing * Math.sin(phase);
  return [sprite('elf', place, { nth, scale }), sprite('arm', shoulder, { nth, scale, angle })];
}
