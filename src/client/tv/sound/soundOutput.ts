import type { Note } from './notes';

/** Effects are louder than the music; each has its own volume. */
export type Bus = 'effects' | 'music';

export interface PlayingSound {
  /** On the audio clock, in seconds. */
  readonly endsAt: number;
  /** Fades out in 15 ms, then lets go of its nodes. */
  stop(): void;
}

/** What the sound part needs of the browser; only `webAudioOutput.ts` implements it with Web Audio. */
export interface SoundOutput {
  /** The audio clock, in seconds. */
  now(): number;
  isRunning(): boolean;
  /** Asks the browser to allow sound; harmless when it already does. */
  unlock(): void;
  onStateChange(listener: () => void): void;
  /** `at` on the audio clock. */
  play(notes: readonly Note[], at: number, bus: Bus): PlayingSound;
  /** Fades the music bus to silence or back to its volume. */
  fadeMusic(to: 0 | 1, seconds: number): void;
}
