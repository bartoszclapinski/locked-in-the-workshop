import type { ScreenPoint } from '../../../shared/iso/iso';
import { HOUSES, PRESENT, openingOf, type House } from './filmShapes';
import { ROOFS_MS } from './filmTimes';
import { between, progress, sprite, type Sprite } from './sprites';

// Shot 4: a present for every house, down its chimney, and then a light in its windows.

const SLEIGH = { x: -320, y: 110, perMs: 0.36, sway: 8, swayMs: 2600 };
/** The middle of the sack in the drawing of the sleigh. */
const SACK = { x: 28, y: 36 };
const FALL_MS = 700;
const LIGHT_MS = 300;

export function roofsSprites(ms: number): Sprite[] {
  return [
    ...HOUSES.map((house, nth) => lightsSprite(ms, house, nth)),
    ...HOUSES.map((house, nth) => presentSprite(ms, house, nth)),
    sprite('sleigh', sleighAt(ms)),
  ];
}

function sleighAt(ms: number): ScreenPoint {
  const elapsed = ms - ROOFS_MS;
  return {
    x: SLEIGH.x + SLEIGH.perMs * elapsed,
    y: SLEIGH.y + SLEIGH.sway * Math.sin((2 * Math.PI * elapsed) / SLEIGH.swayMs),
  };
}

const chimneyX = (house: House): number => {
  const { x, width } = openingOf(house);
  return x + width / 2;
};
/** When the sack is above the chimney. */
const dropsAt = (house: House): number => ROOFS_MS + (chimneyX(house) - SACK.x - SLEIGH.x) / SLEIGH.perMs;
const landsAt = (house: House): number => dropsAt(house) + FALL_MS;

/** For the sounds: when the present of every house falls and when it is in the chimney. */
export const FALLS: readonly { readonly from: number; readonly to: number }[] = HOUSES.map((house) => ({
  from: dropsAt(house),
  to: landsAt(house),
}));

/** Drawn right on the windows of the still picture. */
function lightsSprite(ms: number, house: House, nth: number): Sprite {
  const land = landsAt(house);
  return sprite('lights', { x: 0, y: 0 }, { nth, alpha: progress(ms, land, land + LIGHT_MS) });
}

/** Straight down, faster and faster, into the middle of the opening; before and after it is not seen. */
function presentSprite(ms: number, house: House, nth: number): Sprite {
  const [drop, land] = [dropsAt(house), landsAt(house)];
  const opening = openingOf(house);
  const y = between(sleighAt(drop).y + SACK.y, opening.y + opening.height / 2, progress(ms, drop, land) ** 2);
  const place = { x: chimneyX(house) - PRESENT.width / 2, y: y - PRESENT.height / 2 };
  return sprite('present', place, { nth, alpha: ms >= drop && ms < land ? 1 : 0 });
}
