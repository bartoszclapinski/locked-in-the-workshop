import { describe, expect, it } from 'vitest';
import { passCues, type LastPlayed } from './cueGate';
import type { SoundCue } from './soundCues';

/** The moments at which a cue played, when one comes at each of these moments. */
function playedAt(cue: SoundCue, moments: readonly number[]): number[] {
  let last: LastPlayed = {};
  return moments.flatMap((now) => {
    const passed = passCues([cue], last, now);
    last = passed.last;
    return passed.cues.length > 0 ? [now] : [];
  });
}

describe('passCues', () => {
  it('lets a step through at most once in 80 ms', () => {
    expect(playedAt({ kind: 'step' }, [0, 50, 79, 80, 200])).toEqual([0, 80, 200]);
  });

  it('lets the bonk through at most once in a second', () => {
    expect(playedAt({ kind: 'mistake' }, [0, 500, 999, 1000])).toEqual([0, 1000]);
  });

  it.each<SoundCue>([
    { kind: 'door' },
    { kind: 'toy', toy: 'duck' },
    { kind: 'strike' },
    { kind: 'roomDone' },
  ])('never drops a $kind', (cue) => {
    expect(playedAt(cue, [0, 1, 2])).toEqual([0, 1, 2]);
  });

  it('keeps the other cues of a view in which the step is dropped', () => {
    const { last } = passCues([{ kind: 'step' }], {}, 0);
    expect(passCues([{ kind: 'step' }, { kind: 'safe' }], last, 10).cues).toEqual([{ kind: 'safe' }]);
  });

  it('gives a new object only when something played', () => {
    const { last } = passCues([{ kind: 'step' }], {}, 0);
    expect(passCues([{ kind: 'step' }], last, 10).last).toBe(last);
    expect(passCues([], last, 500).last).toBe(last);
    expect(passCues([{ kind: 'step' }], last, 100).last).toEqual({ step: 100 });
  });
});
