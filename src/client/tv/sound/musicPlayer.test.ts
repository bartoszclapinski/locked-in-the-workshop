import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Carol } from './carol';
import { createMusicPlayer } from './musicPlayer';
import { TestOutput } from './testOutput';

/** Two bars a round: 1.2 s of notes, then 1 s of silence. */
const CAROL: Carol = {
  eighthSeconds: 0.1,
  pauseSeconds: 1,
  melody: [
    ['G4', 3],
    ['A4', 3],
    ['E4', 6],
  ],
  bass: [
    ['C3', 6],
    ['G2', 6],
  ],
};

/** Moves the fake timers and the audio clock together. */
function passing(output: TestOutput, seconds: number): void {
  for (let i = 0; i < seconds * 20; i++) {
    output.time += 0.05;
    vi.advanceTimersByTime(50);
  }
}

describe('the music player', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('starts with the first note a second later, and never schedules more than 1.5 s ahead', () => {
    const output = new TestOutput();
    const music = createMusicPlayer(output, CAROL);
    music.want(true);
    expect(output.fades).toEqual([[1, 0.3]]);
    expect(Math.min(...output.played.map(({ at }) => at))).toBeCloseTo(1);
    for (let i = 0; i < 100; i++) {
      for (const { at } of output.played) expect(at).toBeLessThanOrEqual(output.time + 1.5 + 1e-9);
      passing(output, 0.05);
    }
    expect(output.played.every(({ bus }) => bus === 'music')).toBe(true);
  });

  it('plays at most 2 music sounds at once: the melody and the bass never overlap themselves', () => {
    const output = new TestOutput();
    createMusicPlayer(output, CAROL).want(true);
    passing(output, 10);
    for (const { at } of output.played) expect(output.soundingAt(at, 'music')).toBeLessThanOrEqual(2);
  });

  it('starts the next round after the pause', () => {
    const output = new TestOutput();
    createMusicPlayer(output, CAROL).want(true);
    passing(output, 5);
    const starts = [...new Set(output.played.map(({ at }) => Math.round(at * 1000) / 1000))];
    expect(starts).toContain(1);
    // 1.2 s of notes and 1 s of pause.
    expect(starts).toContain(3.2);
    expect(starts).toContain(5.4);
    expect(starts.filter((at) => at > 2.2 && at < 3.2)).toEqual([]);
  });

  it('fades out and schedules nothing more when not wanted', () => {
    const output = new TestOutput();
    const music = createMusicPlayer(output, CAROL);
    music.want(true);
    passing(output, 2);
    music.want(false);
    expect(output.fades.at(-1)).toEqual([0, 1.5]);
    const count = output.played.length;
    passing(output, 5);
    expect(output.played).toHaveLength(count);
  });

  it('starts from the first note again, and changes nothing when told twice', () => {
    const output = new TestOutput();
    const music = createMusicPlayer(output, CAROL);
    music.want(true);
    music.want(true);
    expect(output.fades).toHaveLength(1);
    passing(output, 2);
    music.want(false);
    passing(output, 2);
    const count = output.played.length;
    music.want(true);
    const again = output.played.slice(count);
    expect(again[0]?.at).toBeCloseTo(output.time + 1);
    expect(again[0]?.notes[0]?.freq).toBeCloseTo(392);
    expect(
      output.played
        .slice(0, count)
        .every(({ stoppedAt, endsAt }) => stoppedAt !== null || endsAt <= output.time),
    ).toBe(true);
  });
});
