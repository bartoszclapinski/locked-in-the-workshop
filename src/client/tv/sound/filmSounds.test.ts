import { describe, expect, it } from 'vitest';
import { FILM_MS } from '../../../shared/game/film';
import { TAKE_OFF_MS, WISHES_MS } from '../film/filmTimes';
import { FILM_SOUNDS } from './filmSounds';
import { equalRuns, lengthOf, type Note } from './notes';
import { MUSIC_PEAK, mostAtOnce, peak } from './testNotes';

const isFanfare = ({ notes }: { notes: readonly Note[] }): boolean =>
  notes.some(({ wave }) => wave === 'sawtooth');
const shakes = FILM_SOUNDS.filter((sound) => !isFanfare(sound));
/** All notes of the film on one line of time, in seconds. */
const all: Note[] = FILM_SOUNDS.flatMap(({ at, notes }) =>
  notes.map((note) => ({ ...note, at: note.at + at / 1000 })),
);

describe('the sounds of the film', () => {
  it('are bells from the take-off to the wishes, and one fanfare with the wishes', () => {
    expect(shakes[0]?.at).toBe(TAKE_OFF_MS);
    for (const { at } of shakes) expect(at >= TAKE_OFF_MS && at < WISHES_MS).toBe(true);
    expect(WISHES_MS - (shakes.at(-1)?.at ?? 0)).toBeLessThan(500);
    expect(FILM_SOUNDS.filter(isFanfare).map(({ at }) => at)).toEqual([WISHES_MS]);
  });

  it('are sorted by time and end before the results', () => {
    const moments = FILM_SOUNDS.map(({ at }) => at);
    expect(moments).toEqual([...moments].sort((a, b) => a - b));
    expect(lengthOf(all) * 1000).toBeLessThan(FILM_MS);
  });

  it('have nothing to count: never two equal gaps between the shakes in a row', () => {
    const gaps = shakes.slice(1).map(({ at }, i) => Math.round(at - (shakes[i]?.at ?? 0)));
    expect(gaps.length).toBeGreaterThan(30);
    for (let i = 1; i < gaps.length; i++) expect(gaps[i], `gap ${i}`).not.toBe(gaps[i - 1]);
    expect(equalRuns(all)).toBe(0);
  });

  it('get quieter as the sleigh gets smaller', () => {
    const loudness = shakes.map(({ notes }) => peak(notes));
    for (let i = 1; i < loudness.length; i++) expect(loudness[i]).toBeLessThan(loudness[i - 1] ?? 1);
  });

  it('are short, soft notes, louder than the music and heard from the speakers of a TV', () => {
    for (const { notes } of FILM_SOUNDS) {
      for (const { seconds, gain, attack } of notes) {
        expect(gain).toBeGreaterThan(0);
        expect(gain).toBeLessThanOrEqual(0.35);
        expect(attack).toBeLessThan(seconds);
      }
      expect(peak(notes.filter(({ freq }) => freq >= 350))).toBeGreaterThan(MUSIC_PEAK);
    }
    expect(mostAtOnce(all)).toBeLessThanOrEqual(6);
  });
});
