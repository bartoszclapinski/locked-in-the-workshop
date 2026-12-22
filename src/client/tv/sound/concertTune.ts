import { frequencyOf as hz, type Note } from './notes';

// The fixed merry phrase of the concert: all four toys together, the same on every level. It is not the melody of the
// room: the TV does not know that melody and must not.

const SLOT = 0.25;
/** The music box, one note a slot; the last one lasts two. */
const BEAR = ['E5', 'G5', 'A5', 'G5', 'E5', 'D5', 'C5', 'D5', 'C5', 'G5', 'A5', 'C6', 'A5', 'G5', 'C6'];
/** Two pitches by turns, so that no beat is ever counted. */
const DRUM: readonly (readonly [number, string])[] = [
  [0, 'C3'],
  [2, 'G2'],
  [4, 'C3'],
  [6, 'G2'],
  [8, 'C3'],
  [10, 'G2'],
  [12, 'C3'],
  [13, 'C3'],
  [14, 'G2'],
];
/** The thud of the drum follows its pitch, so that it changes by turns too. */
const thud = (name: string): number => (name === 'C3' ? 200 : 150);
const DUCK = [3, 7, 10];
const TRAIN = 14;

const TUNE: readonly Note[] = [
  ...BEAR.map((name, slot): Note => ({
    ...{ at: slot * SLOT, wave: 'sine', freq: hz(name), attack: 0.003 },
    ...{ seconds: slot === 14 ? 0.5 : 0.24, gain: 0.2 },
  })),
  ...DRUM.flatMap(([slot, name]): Note[] => [
    {
      at: slot * SLOT,
      wave: 'sine',
      freq: hz(name),
      freqTo: hz(name) / 2,
      seconds: 0.3,
      gain: 0.3,
      attack: 0.005,
    },
    {
      ...{ at: slot * SLOT, wave: 'noise', freq: thud(name), seconds: 0.08, gain: 0.12, attack: 0.005 },
      filter: { type: 'lowpass', freq: thud(name) },
    },
  ]),
  ...DUCK.map((slot): Note => ({
    ...{ at: slot * SLOT, wave: 'square', freq: hz('A4'), freqTo: hz('C5'), seconds: 0.15, gain: 0.12 },
    ...{ attack: 0.005, filter: { type: 'bandpass', freq: 1200, q: 4 } },
  })),
  ...['D5', 'G5'].map((name): Note => ({
    at: TRAIN * SLOT,
    wave: 'triangle',
    freq: hz(name),
    seconds: 0.5,
    gain: 0.12,
    attack: 0.04,
  })),
];

/** The same notes on every call. */
export function concertTune(): readonly Note[] {
  return TUNE;
}
