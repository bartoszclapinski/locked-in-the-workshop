import { passCues, type LastPlayed } from './cueGate';
import type { Note } from './notes';
import { recipeFor, tickNotes } from './recipes';
import type { SoundCue } from './soundCues';
import type { PlayingSound, SoundOutput } from './soundOutput';

/** With the 2 lines of the music, never more than 8 sounds at once. */
export const MAX_EFFECTS = 6;

export interface Effects {
  /** `nowMs` on any clock in milliseconds that only goes forward. */
  play(cues: readonly SoundCue[], nowMs: number): void;
  tick(isTock: boolean): void;
}

/**
 * While the browser does not allow sound everything is dropped: a suspended context would play a queue all at once on
 * the first click.
 */
export function createEffects(output: SoundOutput): Effects {
  let last: LastPlayed = {};
  let sounding: PlayingSound[] = [];

  function start(notes: readonly Note[]): void {
    if (notes.length === 0) return;
    const now = output.now();
    sounding = sounding.filter(({ endsAt }) => endsAt > now);
    while (sounding.length >= MAX_EFFECTS) sounding.shift()?.stop();
    sounding.push(output.play(notes, now, 'effects'));
  }

  return {
    play(cues, nowMs) {
      if (!output.isRunning()) return;
      const passed = passCues(cues, last, nowMs);
      last = passed.last;
      for (const cue of passed.cues) start(recipeFor(cue));
    },
    tick(isTock) {
      if (output.isRunning()) start(tickNotes(isTock));
    },
  };
}
