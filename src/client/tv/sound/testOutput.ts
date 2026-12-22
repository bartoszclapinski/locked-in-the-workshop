import { lengthOf, type Note } from './notes';
import type { Bus, PlayingSound, SoundOutput } from './soundOutput';

export interface Played {
  readonly notes: readonly Note[];
  readonly at: number;
  readonly bus: Bus;
  readonly endsAt: number;
  stoppedAt: number | null;
}

/** A fake output for tests: a clock that the test moves, and everything that was played. */
export class TestOutput implements SoundOutput {
  time = 0;
  running = true;
  readonly played: Played[] = [];
  readonly fades: (readonly [to: 0 | 1, seconds: number])[] = [];
  unlocks = 0;
  private readonly listeners: (() => void)[] = [];

  now(): number {
    return this.time;
  }
  isRunning(): boolean {
    return this.running;
  }
  unlock(): void {
    this.unlocks++;
  }
  onStateChange(listener: () => void): void {
    this.listeners.push(listener);
  }
  /** As the browser does when it allows sound. */
  start(): void {
    this.running = true;
    for (const listener of this.listeners) listener();
  }
  play(notes: readonly Note[], at: number, bus: Bus): PlayingSound {
    const played: Played = { notes, at, bus, endsAt: at + lengthOf(notes), stoppedAt: null };
    this.played.push(played);
    return {
      endsAt: played.endsAt,
      stop: () => {
        played.stoppedAt ??= this.time;
      },
    };
  }
  fadeMusic(to: 0 | 1, seconds: number): void {
    this.fades.push([to, seconds]);
  }
  /** How many sounds sound at the moment `t`, on one bus or on both. */
  soundingAt(t: number, bus?: Bus): number {
    return this.played.filter(
      (one) => (bus === undefined || one.bus === bus) && one.at <= t && t < (one.stoppedAt ?? one.endsAt),
    ).length;
  }
}
