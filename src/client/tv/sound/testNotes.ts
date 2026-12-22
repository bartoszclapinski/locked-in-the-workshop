import type { Note } from './notes';

// For tests: the rules that every sound of the TV keeps.

/** The loudest note of the music: its peak on the music bus. */
export const MUSIC_PEAK = 0.18 * 0.4;

export const peak = (notes: readonly Note[]): number => Math.max(...notes.map(({ gain }) => gain));

/** The most notes that sound at one moment. */
export function mostAtOnce(notes: readonly Note[]): number {
  return Math.max(
    ...notes.map(({ at: t }) => notes.filter(({ at, seconds }) => at <= t && t < at + seconds).length),
  );
}
