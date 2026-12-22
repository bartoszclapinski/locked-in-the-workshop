import { describe, expect, it } from 'vitest';
import { FILM_MS } from '../../../shared/game/film';
import { TAKE_OFF_MS, WISHES_MS } from '../film/filmTimes';
import { FALLS } from '../film/roofs';
import { PRESENTS_LAND, SACK_LANDS, SANTA_SITS, SANTA_STEPS } from '../film/yard';
import { FILM_SOUNDS, type FilmSound } from './filmSounds';
import { frequencyOf, lengthOf, type Note } from './notes';
import { MUSIC_PEAK, mostAtOnce, peak } from './testNotes';

const isFanfare = ({ notes }: FilmSound): boolean => notes.some(({ wave }) => wave === 'sawtooth');
const shakes = FILM_SOUNDS.filter(({ notes }) => notes.some(({ filter }) => filter?.type === 'highpass'));
const startsAt = (ms: number): FilmSound[] => FILM_SOUNDS.filter(({ at }) => at === ms);
/** All notes of the film on one line of time, in seconds. */
const all: Note[] = FILM_SOUNDS.flatMap(({ at, notes }) =>
  notes.map((note) => ({ ...note, at: note.at + at / 1000 })),
);

describe('the sounds of the film', () => {
  it('go with what is seen: boots, presents, the sack, Santa, every fall and every light', () => {
    const seen = [
      ...[...SANTA_STEPS, ...PRESENTS_LAND, SACK_LANDS, SANTA_SITS],
      ...FALLS.flatMap(({ from, to }) => [from, to]),
    ];
    expect(seen).toHaveLength(11 + 8 + 2 + 8);
    for (const ms of seen) expect(startsAt(ms), `${ms} ms`).not.toHaveLength(0);
  });

  it('ring the bells in one steady beat from the take-off to the wishes', () => {
    expect(shakes[0]?.at).toBe(TAKE_OFF_MS);
    for (const [i, { at }] of shakes.entries()) expect(at).toBeCloseTo(TAKE_OFF_MS + i * 350);
    const silence = WISHES_MS - (shakes.at(-1)?.at ?? 0);
    expect(silence).toBeGreaterThan(0);
    expect(silence).toBeLessThan(1000);
  });

  it('play the tune of "Jingle Bells" on the beats, over before the fanfare', () => {
    const tune = FILM_SOUNDS.filter(
      ({ at, notes }) =>
        at >= TAKE_OFF_MS && at < WISHES_MS && notes[0]?.wave === 'sine' && notes[0].gain === 0.2,
    );
    const names = ['C5', 'D5', 'E5', 'F5', 'G5'];
    const nameOf = (freq = 0) => names.find((name) => Math.abs(frequencyOf(name) - freq) < 0.01)?.[0];
    expect(tune.map(({ notes }) => nameOf(notes[0]?.freq)).join('')).toBe('EEEEEEEGCDEFFFFFEEEEGGFDC');
    const last = tune.at(-1);
    expect((last?.at ?? 0) + lengthOf(last?.notes ?? []) * 1000).toBeLessThan(WISHES_MS);
  });

  it('have one fanfare, with the wishes', () => {
    expect(FILM_SOUNDS.filter(isFanfare).map(({ at }) => at)).toEqual([WISHES_MS]);
  });

  it('are sorted by time and end before the results', () => {
    const moments = FILM_SOUNDS.map(({ at }) => at);
    expect(moments).toEqual([...moments].sort((a, b) => a - b));
    expect(lengthOf(all) * 1000).toBeLessThan(FILM_MS);
  });

  it('let the bells get quieter as the sleigh gets smaller', () => {
    const loudness = shakes.map(({ notes }) => peak(notes));
    for (let i = 1; i < loudness.length; i++) expect(loudness[i]).toBeLessThan(loudness[i - 1] ?? 1);
  });

  it('are soft notes, louder than the music and heard from the speakers of a TV', () => {
    for (const { notes } of FILM_SOUNDS) {
      for (const { seconds, gain, attack } of notes) {
        expect(gain).toBeGreaterThan(0);
        expect(gain).toBeLessThanOrEqual(0.35);
        expect(attack).toBeLessThan(seconds);
      }
      expect(peak(notes.filter(({ freq }) => freq >= 350))).toBeGreaterThan(MUSIC_PEAK);
    }
    expect(mostAtOnce(all)).toBeLessThanOrEqual(12);
  });
});
