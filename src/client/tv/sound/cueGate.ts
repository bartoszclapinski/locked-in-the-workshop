import type { SoundCue } from './soundCues';

/** Six elves walking at once still give a quiet patter, not a roll. */
export const STEP_GAP_MS = 80;
/** A few wrong codes typed fast are one bonk, never a series. */
export const MISTAKE_GAP_MS = 1000;

const GAPS: Partial<Record<SoundCue['kind'], number>> = { step: STEP_GAP_MS, mistake: MISTAKE_GAP_MS };

/** When each kind of cue last played, in ms. */
export type LastPlayed = Readonly<Partial<Record<SoundCue['kind'], number>>>;

/** Drops a step less than 80 ms and a bonk less than 1 s after the last one played; `now` in ms. */
export function passCues(
  cues: readonly SoundCue[],
  last: LastPlayed,
  now: number,
): { cues: readonly SoundCue[]; last: LastPlayed } {
  const passed = cues.filter(({ kind }) => {
    const gap = GAPS[kind];
    const before = last[kind];
    return gap === undefined || before === undefined || now - before >= gap;
  });
  if (passed.length === 0) return { cues: passed, last };
  const played = Object.fromEntries(passed.map(({ kind }) => [kind, now]));
  return { cues: passed, last: { ...last, ...played } };
}
