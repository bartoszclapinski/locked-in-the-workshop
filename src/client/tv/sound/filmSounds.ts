import { TAKE_OFF_MS, WISHES_MS } from '../film/filmTimes';
import { FALLS } from '../film/roofs';
import { PRESENTS_LAND, SACK_LANDS, SANTA_SITS, SANTA_STEPS } from '../film/yard';
import { frequencyOf as hz, tone, type Note } from './notes';

/** One sound of the ending film. */
export interface FilmSound {
  /** From the start of the film, in ms. */
  readonly at: number;
  readonly notes: readonly Note[];
}

/** A small bell with its octave. */
const bell = (name: string, seconds: number, gain: number, at = 0): Note[] => [
  tone({ at, wave: 'sine', freq: hz(name), seconds, gain, attack: 0.003 }),
  tone({ at, wave: 'sine', freq: hz(name) * 2, seconds: seconds * 0.6, gain: gain * 0.3, attack: 0.003 }),
];

// In front of the factory.

/** A boot in the snow. */
const CRUNCH: readonly Note[] = [
  tone({
    ...{ wave: 'noise', freq: 900, seconds: 0.09, gain: 0.1, attack: 0.02 },
    filter: { type: 'bandpass', freq: 900, q: 0.8 },
  }),
];
/** One for every present that lands on the sleigh: up the scale. */
const LANDINGS = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6'];
/** Something heavy and soft. */
const THUD: readonly Note[] = [
  tone({ wave: 'sine', freq: 150, freqTo: 70, seconds: 0.22, gain: 0.3 }),
  tone({ wave: 'triangle', freq: 420, freqTo: 200, seconds: 0.16, gain: 0.2, attack: 0.004 }),
];
/** Up into the air: quick bells before the take-off. */
const READY_MS = 420;
const READY: readonly Note[] = ['G4', 'C5', 'E5', 'G5', 'C6', 'E6'].flatMap((name, i) =>
  bell(name, 0.3, 0.13, i * 0.07),
);
const WHOOSH: readonly Note[] = [
  tone({
    ...{ wave: 'noise', freq: 1200, seconds: 1.4, gain: 0.12, attack: 0.5 },
    filter: { type: 'bandpass', freq: 1200, q: 0.7 },
  }),
];

// In the air: "Jingle Bells" (James Lord Pierpont, 1857) with the sleigh bells on every beat.

const BEAT = 0.35;
/** The chorus: the pitch and its length in beats, 8 bars of 4. */
const CHORUS: readonly (readonly [name: string, beats: number])[] = [
  ...([
    ['E5', 1],
    ['E5', 1],
    ['E5', 2],
    ['E5', 1],
    ['E5', 1],
    ['E5', 2],
  ] as const),
  ...([
    ['E5', 1],
    ['G5', 1],
    ['C5', 1.5],
    ['D5', 0.5],
    ['E5', 4],
  ] as const),
  ...([
    ['F5', 1],
    ['F5', 1],
    ['F5', 1.5],
    ['F5', 0.5],
  ] as const),
  ...([
    ['F5', 1],
    ['E5', 1],
    ['E5', 1],
    ['E5', 0.5],
    ['E5', 0.5],
  ] as const),
  ...([
    ['G5', 1],
    ['G5', 1],
    ['F5', 1],
    ['D5', 1],
    ['C5', 4],
  ] as const),
];
const BEATS = CHORUS.reduce((sum, [, beats]) => sum + beats, 0);
/** The bells get quieter as the sleigh gets smaller. */
const BELLS = { first: 0.14, last: 0.08 };

function melody(): FilmSound[] {
  let beat = 0;
  return CHORUS.map(([name, beats]) => {
    const at = TAKE_OFF_MS + beat * BEAT * 1000;
    beat += beats;
    return { at, notes: bell(name, Math.min(beats * BEAT + 0.15, 1.2), 0.2) };
  });
}

/** One beat of the sleigh bells: "jing" and, softer, "le". */
function shake(beat: number): FilmSound {
  const gain = BELLS.first + ((BELLS.last - BELLS.first) * beat) / BEATS;
  const jing = (at: number, loud: number): Note[] => [
    tone({
      ...{ at, wave: 'noise', freq: 7000, seconds: 0.09, gain: loud, attack: 0.004 },
      filter: { type: 'highpass', freq: 7000 },
    }),
    ...[3520, 4699].map((freq) =>
      tone({ at, wave: 'sine', freq, seconds: 0.15, gain: loud * 0.3, attack: 0.003 }),
    ),
  ];
  return { at: TAKE_OFF_MS + beat * BEAT * 1000, notes: [...jing(0, gain), ...jing(BEAT / 2, gain * 0.5)] };
}

// Over the roofs.

/** A whistle as long as the fall. */
const fall = (seconds: number): readonly Note[] => [
  tone({ wave: 'sine', freq: 1500, freqTo: 700, seconds, gain: 0.09, attack: 0.05 }),
];
/** Two bells when the windows of a house light up; they fit the bars of the melody that they fall into. */
const LIGHTS = [
  ['C6', 'E6'],
  ['D6', 'G6'],
  ['B5', 'D6'],
  ['E6', 'G6'],
] as const;

// With the wishes.

const brass = (at: number, name: string, seconds: number): Note =>
  tone({
    ...{ at, wave: 'sawtooth', freq: hz(name), seconds, gain: 0.12, attack: 0.02 },
    filter: { type: 'lowpass', freq: 2200 },
  });

/** Three steps up and a chord, and bells at the end. */
const FANFARE: readonly Note[] = [
  ...['G4', 'C5', 'E5'].map((name, i) => brass(i * 0.15, name, 0.15)),
  ...['C5', 'E5', 'G5'].map((name) => brass(0.45, name, 1.2)),
  ...['G5', 'C6', 'E6', 'G6'].flatMap((name, i) => bell(name, 0.8, 0.12, 1.5 + i * 0.13)),
];

/** Everything that is heard besides the carol; sorted by time. */
export const FILM_SOUNDS: readonly FilmSound[] = [
  ...SANTA_STEPS.map((at) => ({ at, notes: CRUNCH })),
  ...PRESENTS_LAND.map((at, i) => ({ at, notes: bell(LANDINGS[i % LANDINGS.length] ?? 'C5', 0.4, 0.2) })),
  ...[SACK_LANDS, SANTA_SITS].map((at) => ({ at, notes: THUD })),
  { at: TAKE_OFF_MS - READY_MS, notes: READY },
  { at: TAKE_OFF_MS, notes: WHOOSH },
  ...melody(),
  ...Array.from({ length: BEATS }, (_, beat) => shake(beat)),
  ...FALLS.map(({ from, to }) => ({ at: from, notes: fall((to - from) / 1000) })),
  ...FALLS.map(({ to }, i) => ({
    at: to,
    notes: (LIGHTS[i % LIGHTS.length] ?? []).flatMap((name, n) => bell(name, 0.6, 0.12, n * 0.09)),
  })),
  { at: WISHES_MS, notes: FANFARE },
].sort((a, b) => a.at - b.at);
