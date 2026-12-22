import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SILENT_NIGHT } from './carol';
import { createFilmPlayer } from './filmPlayer';
import { FILM_SOUNDS } from './filmSounds';
import { createMusicPlayer } from './musicPlayer';
import { TestOutput, type Played } from './testOutput';

/** On the clock of the page, in ms. */
const START = 70_000;

/** The page, the timers and the audio clock, which starts at its own number and may run a little slower. */
function stage(audioSpeed = 1) {
  const output = new TestOutput();
  output.time = 12.5;
  let now = START;
  const film = createFilmPlayer(output, () => now);
  const pass = (ms: number): void => {
    for (let i = 0; i < ms / 25; i++) {
      now += 25;
      output.time += 0.025 * audioSpeed;
      vi.advanceTimersByTime(25);
    }
  };
  /** The page stands still, and then goes on: no timer has come meanwhile. */
  const freeze = (ms: number): void => {
    now += ms;
    output.time += (ms / 1000) * audioSpeed;
  };
  /** The moment of the film at which a sound is heard, in ms. */
  const filmTimeOf = ({ at }: Played): number => ((at - 12.5) / audioSpeed) * 1000;
  return { output, film, pass, freeze, filmTimeOf };
}
const heard = (output: TestOutput): Played[] =>
  output.played.filter(({ stoppedAt, at }) => (stoppedAt ?? Infinity) > at);
const isFanfare = ({ notes }: Played): boolean => notes.some(({ wave }) => wave === 'sawtooth');

describe('the film player', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it.each([1, 0.99])('plays every sound once within 0.2 s of its moment, the audio clock at %d', (speed) => {
    const { output, film, pass, filmTimeOf } = stage(speed);
    film.follow(START);
    pass(26_000);
    film.follow(null);
    expect(heard(output)).toHaveLength(FILM_SOUNDS.length);
    output.played.forEach((sound, i) => {
      expect(Math.abs(filmTimeOf(sound) - (FILM_SOUNDS[i]?.at ?? 0))).toBeLessThan(200);
      expect(sound.bus).toBe('effects');
    });
  });

  it('changes nothing when told the same many times', () => {
    const { output, film, pass } = stage();
    for (let i = 0; i < 260; i++) {
      film.follow(START);
      pass(100);
    }
    expect(output.played).toHaveLength(FILM_SOUNDS.length);
  });

  it('stops everything when the film ends early, also what the browser already has', () => {
    const { output, film, pass } = stage();
    film.follow(START);
    pass(12_000);
    const waiting = output.played.filter(({ at }) => at > output.time);
    expect(waiting.length).toBeGreaterThan(0);
    film.follow(null);
    for (const { stoppedAt } of waiting) expect(stoppedAt).toBe(output.time);
    const count = output.played.length;
    pass(14_000);
    expect(output.played).toHaveLength(count);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('plays only what is still to come when the sound is turned on in the middle', () => {
    const { output, film, pass, filmTimeOf } = stage();
    output.running = false;
    film.follow(START);
    pass(15_000);
    expect(output.played).toEqual([]);
    output.start();
    film.follow(START);
    pass(11_000);
    const late = FILM_SOUNDS.filter(({ at }) => at >= 15_000);
    expect(output.played).toHaveLength(late.length);
    expect(filmTimeOf(output.played[0] as Played)).toBeCloseTo(late[0]?.at ?? 0);
  });

  it('still plays the fanfare when the sound is turned on just before it', () => {
    const { output, film, pass } = stage();
    output.running = false;
    film.follow(START);
    pass(21_900);
    output.start();
    film.follow(START);
    expect(output.played.map(isFanfare)).toEqual([true]);
    expect((output.played[0]?.at ?? 0) - output.time).toBeCloseTo(0.1);
  });

  it('plays no late bells after the page stood still', () => {
    const { output, film, pass, freeze, filmTimeOf } = stage();
    film.follow(START);
    pass(12_000);
    const count = output.played.length;
    freeze(3000);
    pass(11_000);
    const later = output.played.slice(count);
    expect(filmTimeOf(later[0] as Played)).toBeGreaterThanOrEqual(15_000);
    expect(later.filter(isFanfare)).toHaveLength(1);
  });

  it('plays everything again in a second film', () => {
    const { output, film, pass } = stage();
    film.follow(START);
    pass(26_000);
    film.follow(null);
    pass(4000);
    film.follow(START + 30_000);
    pass(26_000);
    expect(heard(output)).toHaveLength(2 * FILM_SOUNDS.length);
  });

  it('has at most 8 sounds at once together with the carol, which fades out at the take-off', () => {
    const { output, film, pass } = stage();
    const music = createMusicPlayer(output, SILENT_NIGHT);
    music.want(true);
    film.follow(START);
    pass(10_500);
    music.want(false);
    pass(15_500);
    for (const { at } of output.played) expect(output.soundingAt(at)).toBeLessThanOrEqual(8);
  });
});
