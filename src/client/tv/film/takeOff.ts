import type { ScreenPoint } from '../../../shared/iso/iso';
import { SLEIGH } from '../sleighShapes';
import { BIG_MOON } from './filmShapes';
import { ROOFS_MS, TAKE_OFF_MS } from './filmTimes';
import { between, sprite, type Sprite } from './sprites';

// Shot 3: up from the snow, over the moon and away, with a trail of stars.

const FLIGHT_MS = ROOFS_MS - TAKE_OFF_MS;
/** The middle of the sleigh flies along a curve: from the first point to the last one, towards the middle one. */
const FROM = { x: 230, y: 570 };
const OVER = { x: 640, y: 560 };
const TO = { x: 1500, y: -60 };

/** The dark copy is whole up to this distance from the middle of the moon, and gone at the second one. */
const DARK = { whole: 170, gone: 250 };

const STAR = { everyMs: 90, lifeMs: 1500, half: 10, sinks: 46, smallest: 0.15 };
/** So many live at once; a star that is gone gives its place to a new one. */
const STARS = Math.ceil(STAR.lifeMs / STAR.everyMs);
/** How far above or below the runners a star is born. */
const SCATTER = [6, -14, 18, -4, 26, -20, 12];

export function takeOffSprites(ms: number): Sprite[] {
  const middle = middleAt(ms);
  const place = { x: middle.x - SLEIGH.width / 2, y: middle.y - SLEIGH.height / 2 };
  const distance = Math.hypot(middle.x - BIG_MOON.x, middle.y - BIG_MOON.y);
  const dark = Math.min(Math.max((DARK.gone - distance) / (DARK.gone - DARK.whole), 0), 1);
  return [
    ...Array.from({ length: STARS }, (_, slot) => starSprite(ms - TAKE_OFF_MS, slot)),
    sprite('sleigh', place),
    sprite('darkSleigh', place, { alpha: dark }),
  ];
}

function middleAt(ms: number): ScreenPoint {
  const u = Math.min(Math.max((ms - TAKE_OFF_MS) / FLIGHT_MS, 0), 1);
  // Faster and faster.
  const t = u * (0.4 + 0.6 * u);
  const on = (axis: 'x' | 'y'): number =>
    (1 - t) ** 2 * FROM[axis] + 2 * t * (1 - t) * OVER[axis] + t ** 2 * TO[axis];
  return { x: on('x'), y: on('y') };
}

/** The youngest star of its place, `elapsed` ms after the take-off. */
function starSprite(elapsed: number, slot: number): Sprite {
  const round = Math.floor((elapsed / STAR.everyMs - slot) / STARS);
  const star = slot + round * STARS;
  const born = star * STAR.everyMs;
  const age = (elapsed - born) / STAR.lifeMs;
  if (round < 0 || age >= 1) return sprite('star', { x: 0, y: 0 }, { nth: slot, scale: 0, alpha: 0 });
  const scale = between(1, STAR.smallest, age);
  const from = middleAt(TAKE_OFF_MS + born);
  return sprite(
    'star',
    {
      x: from.x - SLEIGH.width / 2 - 2 * STAR.half + (1 - scale) * STAR.half,
      y: from.y + (SCATTER[star % SCATTER.length] ?? 0) + STAR.sinks * age ** 2 - scale * STAR.half,
    },
    { nth: slot, scale, alpha: 1 - age ** 2 },
  );
}
