import { FILM_MS } from '../../../shared/game/film';

// When what happens in the ending film. All times are in ms from its start.

export type Shot = 'goodbye' | 'presents' | 'takeOff' | 'roofs' | 'christmas';

/** The carol fades out in 1.5 s, so that it is gone when the tune of the flight begins. */
export const CAROL_ENDS_MS = 9000;
/** The sleigh leaves the ground, with bells and a tune. */
export const TAKE_OFF_MS = 10_500;
export const ROOFS_MS = 16_000;
export const CHRISTMAS_MS = 21_500;
/** „Wesołych Świąt!” and the fanfare. */
export const WISHES_MS = 22_000;

export const SHOTS: readonly { readonly shot: Shot; readonly from: number }[] = [
  { shot: 'goodbye', from: 0 },
  { shot: 'presents', from: 6000 },
  { shot: 'takeOff', from: TAKE_OFF_MS },
  { shot: 'roofs', from: ROOFS_MS },
  { shot: 'christmas', from: CHRISTMAS_MS },
];

/** Here the picture changes behind the dark; the presents fly in the picture of the goodbye. */
const FADES = SHOTS.filter(({ shot }) => shot !== 'presents').map(({ from }) => from);
/** From the picture to the dark, or back. */
const FADE_MS = 250;

export function shotAt(ms: number): Shot | 'results' {
  if (ms >= FILM_MS) return 'results';
  return SHOTS.findLast(({ from }) => from <= ms)?.shot ?? 'goodbye';
}

/** How dark the fade is, from 0 to 1. */
export function curtainAt(ms: number): number {
  return Math.max(0, ...FADES.map((border) => 1 - Math.abs(ms - border) / FADE_MS));
}

const CHANGES = [CAROL_ENDS_MS, ...SHOTS.slice(1).map(({ from }) => from), WISHES_MS, FILM_MS].sort(
  (a, b) => a - b,
);

/** The next moment at which the TV shows something else than a movement; `null` = the film is over. */
export function nextFilmChange(ms: number): number | null {
  return CHANGES.find((moment) => moment > ms) ?? null;
}
