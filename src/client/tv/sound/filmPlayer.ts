import { FILM_SOUNDS } from './filmSounds';
import type { PlayingSound, SoundOutput } from './soundOutput';

const EVERY_MS = 250;
const AHEAD_MS = 1500;

export interface FilmPlayer {
  /** When the film began, on the `clock`; `null` = there is none. Told again and again, also when nothing changed. */
  follow(filmStartedAt: number | null): void;
}

/**
 * The sounds of the ending film: every 250 ms those of the next 1.5 s are given to the audio clock. `clock` is the clock
 * of the picture, in ms; the two are compared each time anew, so the sound never runs away from the picture.
 */
export function createFilmPlayer(output: SoundOutput, clock: () => number): FilmPlayer {
  let startedAt: number | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  let next = 0;
  let sounding: PlayingSound[] = [];

  function schedule(start: number): void {
    const now = clock() - start;
    sounding = sounding.filter(({ endsAt }) => endsAt > output.now());
    for (let sound = FILM_SOUNDS[next]; sound !== undefined; sound = FILM_SOUNDS[next]) {
      if (sound.at > now + AHEAD_MS) return;
      // Too late is never played. What is still to come waits until the browser allows sound.
      if (sound.at >= now) {
        if (!output.isRunning()) return;
        sounding.push(output.play(sound.notes, output.now() + (sound.at - now) / 1000, 'effects'));
      }
      next++;
    }
  }

  return {
    follow(filmStartedAt) {
      if (filmStartedAt !== startedAt) {
        clearInterval(timer);
        for (const sound of sounding) sound.stop();
        sounding = [];
        startedAt = filmStartedAt;
        next = 0;
        if (filmStartedAt !== null) timer = setInterval(() => schedule(filmStartedAt), EVERY_MS);
      }
      if (filmStartedAt !== null) schedule(filmStartedAt);
    },
  };
}
