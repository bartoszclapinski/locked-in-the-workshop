import type { ToySign } from '../../../shared/rooms/objects';
import { FLIGHT_MS } from '../endingFlight';
import { concertTune } from './concertTune';
import { frequencyOf as hz, type Note } from './notes';
import type { SoundCue } from './soundCues';

// The timbres of the TV, see plan 036. All pitches come from C major pentatonic (C D E G A), so that any melody of the
// toys sounds pleasant. The step is the quietest sound, quieter than the music.

/** A short note with a quick attack. */
const tone = (fields: Partial<Note> & Pick<Note, 'wave' | 'freq' | 'seconds' | 'gain'>): Note => ({
  at: 0,
  attack: 0.005,
  ...fields,
});

const STEP: readonly Note[] = [
  tone({ wave: 'noise', freq: 900, seconds: 0.025, gain: 0.04, filter: { type: 'lowpass', freq: 900 } }),
];

const SAFE: readonly Note[] = [
  tone({
    wave: 'noise',
    freq: 3000,
    seconds: 0.008,
    gain: 0.2,
    attack: 0.001,
    filter: { type: 'highpass', freq: 3000 },
  }),
  tone({ at: 0.06, wave: 'sine', freq: 90, freqTo: 55, seconds: 0.18, gain: 0.3 }),
  tone({
    at: 0.06,
    wave: 'noise',
    freq: 300,
    seconds: 0.12,
    gain: 0.2,
    filter: { type: 'lowpass', freq: 300 },
  }),
];

const DOOR: readonly Note[] = [
  tone({
    ...{ wave: 'sawtooth', freq: 180, freqTo: 340, seconds: 0.6, gain: 0.12, attack: 0.1 },
    filter: { type: 'bandpass', freq: 900, q: 6 },
  }),
];

const MISTAKE: readonly Note[] = [
  tone({ wave: 'sine', freq: hz('G3'), freqTo: hz('D3'), seconds: 0.25, gain: 0.2, attack: 0.01 }),
  tone({ wave: 'triangle', freq: hz('G2'), freqTo: hz('D2'), seconds: 0.25, gain: 0.1, attack: 0.01 }),
];

/** A short happy run up, held at the top, with a sparkle at the end. */
const ROOM_DONE: readonly Note[] = [
  ...['C5', 'E5', 'G5', 'A5', 'G5', 'C6'].flatMap((name, i) => {
    const seconds = i === 5 ? 0.9 : 0.15;
    const at = i * 0.15;
    return [
      tone({ at, wave: 'triangle', freq: hz(name), seconds, gain: 0.2, attack: 0.01 }),
      tone({ at, wave: 'sine', freq: hz(name) * 2, seconds, gain: 0.06, attack: 0.01 }),
    ];
  }),
  tone({
    at: 1.2,
    wave: 'noise',
    freq: 6000,
    seconds: 0.5,
    gain: 0.05,
    attack: 0.05,
    filter: { type: 'highpass', freq: 6000 },
  }),
];

/** The four toys: four timbres in four registers. */
export const TOY_NOTES: Record<ToySign, readonly Note[]> = {
  drum: [
    tone({ wave: 'sine', freq: hz('C3'), freqTo: 65, seconds: 0.3, gain: 0.35 }),
    tone({ wave: 'noise', freq: 200, seconds: 0.08, gain: 0.15, filter: { type: 'lowpass', freq: 200 } }),
  ],
  duck: [
    tone({
      ...{ wave: 'square', freq: hz('A4'), freqTo: hz('C5'), seconds: 0.15, gain: 0.15 },
      filter: { type: 'bandpass', freq: 1200, q: 4 },
    }),
  ],
  train: [
    tone({ wave: 'triangle', freq: hz('D5'), seconds: 0.6, gain: 0.15, attack: 0.04 }),
    tone({ wave: 'triangle', freq: hz('G5'), seconds: 0.6, gain: 0.15, attack: 0.04 }),
    tone({
      wave: 'noise',
      freq: 2000,
      seconds: 0.6,
      gain: 0.03,
      attack: 0.04,
      filter: { type: 'bandpass', freq: 2000 },
    }),
  ],
  bear: [
    tone({ wave: 'sine', freq: hz('E5'), seconds: 1.2, gain: 0.2, attack: 0.003 }),
    tone({ wave: 'sine', freq: hz('E5') * 4, seconds: 1.2, gain: 0.03, attack: 0.003 }),
  ],
};

/** One deep strike of the big clock. */
const STRIKE: readonly Note[] = [1, 2, 2.4, 3].map((partial, i) =>
  tone({
    wave: 'sine',
    freq: hz('G2') * partial,
    seconds: 3,
    gain: [0.2, 0.1, 0.06, 0.04][i] ?? 0,
    attack: 0.005,
  }),
);

/** Four different bells: a short melody, never equal strikes; at most three ring at once. */
const CHIME: readonly Note[] = ['E5', 'C5', 'D5', 'G4'].flatMap((name, i) => [
  tone({ at: i * 0.4, wave: 'sine', freq: hz(name), seconds: 1.2, gain: 0.18, attack: 0.003 }),
  tone({ at: i * 0.4, wave: 'sine', freq: hz(name) * 2.76, seconds: 1.2, gain: 0.054, attack: 0.003 }),
]);

/** The quiet ticking of the tower: tick and tock differ, so it is a clock and not a count. */
export function tickNotes(isTock: boolean): readonly Note[] {
  const freq = isTock ? 2400 : 3200;
  return [
    tone({
      wave: 'noise',
      freq,
      seconds: 0.012,
      gain: 0.05,
      attack: 0.001,
      filter: { type: 'bandpass', freq },
    }),
  ];
}

/** The gaps between the shakes of the sleigh bells: irregular, never two equal ones in a row, so nothing is counted. */
const SHAKE_GAPS = [
  0.21, 0.34, 0.17, 0.28, 0.4, 0.15, 0.26, 0.31, 0.19, 0.37, 0.23, 0.14, 0.29, 0.33, 0.18,
].concat([0.42, 0.22, 0.27, 0.16, 0.35, 0.24, 0.3, 0.2, 0.38, 0.25, 0.13, 0.32, 0.21, 0.36]);
const FLIGHT_SECONDS = FLIGHT_MS / 1000;

/** One shake of the sleigh bells, quieter as the sleigh comes down. */
function shake(at: number): Note[] {
  const gain = 0.2 - 0.13 * (at / FLIGHT_SECONDS);
  return [
    tone({
      at,
      wave: 'noise',
      freq: 6000,
      seconds: 0.04,
      gain,
      attack: 0.002,
      filter: { type: 'highpass', freq: 6000 },
    }),
    ...[2637, 3136, 3520].map((freq) =>
      tone({ at, wave: 'sine', freq, seconds: 0.06, gain: gain * 0.4, attack: 0.002 }),
    ),
  ];
}

/** Sleigh bells during the flight, then a short fanfare when the sleigh stands still. */
export function finaleNotes(): readonly Note[] {
  const shakes = SHAKE_GAPS.reduce<number[]>(
    (moments, gap) => [...moments, (moments.at(-1) ?? 0) + gap],
    [0],
  );
  const brass = (at: number, name: string, seconds: number): Note =>
    tone({
      ...{ at, wave: 'sawtooth', freq: hz(name), seconds, gain: 0.12, attack: 0.02 },
      filter: { type: 'lowpass', freq: 2200 },
    });
  const start = FLIGHT_SECONDS;
  return [
    ...shakes.flatMap(shake),
    ...['G4', 'C5', 'E5'].map((name, i) => brass(start + i * 0.15, name, 0.15)),
    ...['C5', 'E5', 'G5'].map((name) => brass(start + 0.45, name, 1.2)),
  ];
}

/** The notes of a cue. */
export function recipeFor(cue: SoundCue): readonly Note[] {
  switch (cue.kind) {
    case 'step':
      return STEP;
    case 'safe':
      return SAFE;
    case 'door':
      return DOOR;
    case 'mistake':
      return MISTAKE;
    case 'roomDone':
      return ROOM_DONE;
    case 'toy':
      return TOY_NOTES[cue.toy];
    case 'concert':
      return concertTune();
    case 'strike':
      return STRIKE;
    case 'chime':
      return CHIME;
    case 'finale':
      return finaleNotes();
  }
}
