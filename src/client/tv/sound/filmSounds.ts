import { TAKE_OFF_MS, WISHES_MS } from '../film/filmTimes';
import { frequencyOf as hz, tone, type Note } from './notes';

/** One sound of the ending film. */
export interface FilmSound {
  /** From the start of the film, in ms. */
  readonly at: number;
  readonly notes: readonly Note[];
}

/**
 * The gaps between the shakes of the sleigh bells, in seconds: irregular, never two equal ones in a row, also when the
 * table starts again, so nothing is counted.
 */
const SHAKE_GAPS = [
  0.21, 0.34, 0.17, 0.28, 0.4, 0.15, 0.26, 0.31, 0.19, 0.37, 0.23, 0.14, 0.29, 0.33, 0.18,
].concat([0.42, 0.22, 0.27, 0.16, 0.35, 0.24, 0.3, 0.2, 0.38, 0.25, 0.13, 0.32, 0.21, 0.36]);
const LOUDNESS = { first: 0.2, last: 0.09 };

function shakeMoments(): number[] {
  const moments: number[] = [];
  let at = TAKE_OFF_MS;
  for (let i = 0; at < WISHES_MS; i++) {
    moments.push(at);
    at += Math.round((SHAKE_GAPS[i % SHAKE_GAPS.length] ?? 1) * 1000);
  }
  return moments;
}

/** One shake of the sleigh bells, quieter as the sleigh gets smaller. */
function shake(at: number): readonly Note[] {
  const part = (at - TAKE_OFF_MS) / (WISHES_MS - TAKE_OFF_MS);
  const gain = LOUDNESS.first + (LOUDNESS.last - LOUDNESS.first) * part;
  return [
    tone({
      ...{ wave: 'noise', freq: 6000, seconds: 0.04, gain, attack: 0.002 },
      filter: { type: 'highpass', freq: 6000 },
    }),
    ...[2637, 3136, 3520].map((freq) =>
      tone({ wave: 'sine', freq, seconds: 0.06, gain: gain * 0.4, attack: 0.002 }),
    ),
  ];
}

const brass = (at: number, name: string, seconds: number): Note =>
  tone({
    ...{ at, wave: 'sawtooth', freq: hz(name), seconds, gain: 0.12, attack: 0.02 },
    filter: { type: 'lowpass', freq: 2200 },
  });

/** Three steps up and a chord. */
const FANFARE: readonly Note[] = [
  ...['G4', 'C5', 'E5'].map((name, i) => brass(i * 0.15, name, 0.15)),
  ...['C5', 'E5', 'G5'].map((name) => brass(0.45, name, 1.2)),
];

/** The bells from the take-off to the wishes, then the fanfare with the wishes; sorted by time. */
export const FILM_SOUNDS: readonly FilmSound[] = [
  ...shakeMoments().map((at) => ({ at, notes: shake(at) })),
  { at: WISHES_MS, notes: FANFARE },
];
