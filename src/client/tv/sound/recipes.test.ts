import { describe, expect, it } from 'vitest';
import { TOY_SIGNS } from '../../../shared/rooms/objects';
import { concertTune } from './concertTune';
import { equalRuns, frequencyOf, lengthOf, type Note } from './notes';
import { FLIGHT_MS } from '../endingFlight';
import { TOY_NOTES, finaleNotes, recipeFor, tickNotes } from './recipes';
import type { SoundCue } from './soundCues';

const CUES: readonly SoundCue[] = [
  { kind: 'step' },
  { kind: 'safe' },
  { kind: 'door' },
  { kind: 'mistake' },
  { kind: 'roomDone' },
  ...TOY_SIGNS.map((toy): SoundCue => ({ kind: 'toy', toy })),
  { kind: 'concert' },
  { kind: 'strike' },
  { kind: 'chime' },
  { kind: 'finale' },
];
const ALL: readonly (readonly [string, readonly Note[]])[] = [
  ...CUES.map((cue) => [cue.kind === 'toy' ? cue.toy : cue.kind, recipeFor(cue)] as const),
  ['tick', tickNotes(false)],
  ['tock', tickNotes(true)],
];
/** The loudest note of the music: its peak on the music bus. */
const MUSIC_PEAK = 0.18 * 0.4;
const peak = (notes: readonly Note[]): number => Math.max(...notes.map(({ gain }) => gain));
/** The most notes that sound at one moment. */
function mostAtOnce(notes: readonly Note[]): number {
  return Math.max(
    ...notes.map(({ at: t }) => notes.filter(({ at, seconds }) => at <= t && t < at + seconds).length),
  );
}
const PENTATONIC = ['C', 'D', 'E', 'G', 'A'].flatMap((letter) =>
  [2, 3, 4, 5, 6].map((octave) => `${letter}${octave}`),
);
const isPentatonic = (freq: number): boolean =>
  PENTATONIC.some((name) => Math.abs(frequencyOf(name) - freq) < 0.01);

describe('the sounds of the TV', () => {
  it.each(ALL)('%s is a finite list of short, soft notes', (_name, notes) => {
    expect(notes.length).toBeGreaterThan(0);
    for (const note of notes) {
      expect(note.seconds).toBeGreaterThan(0);
      expect(note.gain).toBeGreaterThan(0);
      expect(note.gain).toBeLessThanOrEqual(0.35);
      expect(note.attack).toBeLessThan(note.seconds);
      expect(Number.isFinite(lengthOf(notes))).toBe(true);
    }
  });

  it.each(ALL)('%s never has more than 6 notes at once', (_name, notes) => {
    expect(mostAtOnce(notes)).toBeLessThanOrEqual(6);
  });

  it.each(ALL)('%s has nothing to count', (_name, notes) => {
    expect(equalRuns(notes)).toBe(0);
  });

  it('has the step as the quietest effect, but heard over the music', () => {
    const step = peak(recipeFor({ kind: 'step' }));
    expect(step).toBeGreaterThan(MUSIC_PEAK);
    for (const [name, notes] of ALL) if (name !== 'step') expect(peak(notes), name).toBeGreaterThan(step);
  });

  it.each(ALL)(
    '%s is heard from the small speakers of a TV, which hardly play below 300 Hz',
    (_name, notes) => {
      const heard = notes.filter(({ freq, freqTo }) => Math.max(freq, freqTo ?? 0) >= 350);
      expect(peak(heard)).toBeGreaterThan(MUSIC_PEAK);
    },
  );

  it('gives each toy its own timbre', () => {
    const timbres = TOY_SIGNS.map((toy) =>
      [...new Set(TOY_NOTES[toy].map(({ wave, filter }) => `${wave}:${filter?.type ?? ''}`))].sort().join(),
    );
    expect(new Set(timbres).size).toBe(4);
  });

  it('gives the toys their pentatonic pitches: drum C3, duck A4 up to C5, train D5 and G5, bear E5', () => {
    const tonal = (toy: (typeof TOY_SIGNS)[number]) => TOY_NOTES[toy].filter(({ wave }) => wave !== 'noise');
    expect(tonal('drum')[0]?.freq).toBeCloseTo(frequencyOf('C3'));
    const quack = [frequencyOf('A4'), frequencyOf('C5')];
    expect(tonal('duck').map(({ freq, freqTo }) => [freq, freqTo])).toEqual([quack, quack]);
    expect(tonal('train').map(({ freq }) => freq)).toEqual([frequencyOf('D5'), frequencyOf('G5')]);
    expect(tonal('bear')[0]?.freq).toBeCloseTo(frequencyOf('E5'));
    for (const toy of TOY_SIGNS) expect(isPentatonic(tonal(toy)[0]?.freq ?? 0), toy).toBe(true);
  });

  it('chimes four bells of four different pitches', () => {
    const chime = recipeFor({ kind: 'chime' });
    const bells = [...new Set(chime.map(({ at }) => at))].map((at) =>
      Math.min(...chime.filter((note) => note.at === at).map(({ freq }) => freq)),
    );
    expect(bells).toHaveLength(4);
    expect(new Set(bells).size).toBe(4);
  });

  it('strikes the big clock once: all its notes start together', () => {
    expect(new Set(recipeFor({ kind: 'strike' }).map(({ at }) => at))).toEqual(new Set([0]));
  });

  it('plays the jingle for about 2 seconds', () => {
    const length = lengthOf(recipeFor({ kind: 'roomDone' }));
    expect(length).toBeGreaterThanOrEqual(1.5);
    expect(length).toBeLessThanOrEqual(2.5);
  });
});

describe('the finale', () => {
  const notes = finaleNotes();
  const flight = FLIGHT_MS / 1000;
  const bells = notes.filter(({ wave }) => wave !== 'sawtooth');
  const fanfare = notes.filter(({ wave }) => wave === 'sawtooth');

  it('rings the sleigh bells only during the flight, and the fanfare only after it', () => {
    expect(bells.length).toBeGreaterThan(0);
    for (const { at } of bells) expect(at >= 0 && at < flight).toBe(true);
    expect(fanfare.length).toBeGreaterThan(0);
    for (const { at } of fanfare) expect(at).toBeGreaterThanOrEqual(flight);
  });

  it('shakes the bells irregularly: never three equal gaps in a row', () => {
    const shakes = [...new Set(bells.map(({ at }) => at))];
    expect(shakes).toHaveLength(30);
    const gaps = shakes.slice(1).map((at, i) => Math.round((at - (shakes[i] ?? 0)) * 1000));
    for (let i = 1; i < gaps.length; i++) expect(gaps[i], `gap ${i}`).not.toBe(gaps[i - 1]);
  });

  it('gets quieter as the sleigh comes down', () => {
    const loudness = bells.filter(({ wave }) => wave === 'noise').map(({ gain }) => gain);
    for (let i = 1; i < loudness.length; i++) expect(loudness[i]).toBeLessThan(loudness[i - 1] ?? 1);
  });

  it('ends before 10 seconds', () => {
    expect(lengthOf(notes)).toBeLessThan(10);
  });

  it('is what the finale cue plays', () => {
    expect(recipeFor({ kind: 'finale' })).toEqual(notes);
  });
});

describe('the concert tune', () => {
  it('lasts about 4 seconds', () => {
    expect(Math.abs(lengthOf(concertTune()) - 4)).toBeLessThanOrEqual(0.25);
  });

  it('uses the timbres of all four toys', () => {
    const timbres = new Set(concertTune().map(({ wave }) => wave));
    expect(timbres).toEqual(new Set(['sine', 'noise', 'square', 'triangle']));
    const pitches = concertTune().map(({ freq }) => freq);
    expect(pitches).toContain(frequencyOf('C3'));
    expect(pitches).toContain(frequencyOf('A4'));
    expect(pitches).toContain(frequencyOf('D5'));
    expect(pitches).toContain(frequencyOf('E5'));
  });

  it('is the same object on every call: no level, no state', () => {
    expect(concertTune()).toBe(concertTune());
    expect(recipeFor({ kind: 'concert' })).toBe(concertTune());
  });
});
