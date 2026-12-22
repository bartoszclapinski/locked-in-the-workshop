// Sounds as pure data: no Web Audio here, so they are tested and reviewed without a browser.

export type Wave = 'sine' | 'triangle' | 'square' | 'sawtooth' | 'noise';

export interface Note {
  /** Seconds from the start of the sound. */
  readonly at: number;
  /** Attack and decay; the note is silent after it. */
  readonly seconds: number;
  readonly wave: Wave;
  /** Hz; for noise the frequency of its filter. */
  readonly freq: number;
  /** A straight ramp of the pitch over the note. */
  readonly freqTo?: number;
  /** The peak, 0–1, before the bus. */
  readonly gain: number;
  /** Seconds. */
  readonly attack: number;
  readonly filter?: {
    readonly type: 'lowpass' | 'highpass' | 'bandpass';
    readonly freq: number;
    readonly q?: number;
  };
}

/** A short note with a quick attack. */
export const tone = (fields: Partial<Note> & Pick<Note, 'wave' | 'freq' | 'seconds' | 'gain'>): Note => ({
  at: 0,
  attack: 0.005,
  ...fields,
});

export const lengthOf = (notes: readonly Note[]): number =>
  Math.max(0, ...notes.map(({ at, seconds }) => at + seconds));

const STEPS: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };

/** 'C3', 'G#4' …: equal temperament, A4 = 440 Hz. */
export function frequencyOf(name: string): number {
  const match = /^([A-G])(#?)([0-8])$/.exec(name);
  const step = match?.[1] === undefined ? undefined : STEPS[match[1]];
  if (match === null || step === undefined) throw new Error(`not a note: ${JSON.stringify(name)}`);
  const semitones = step + (match[2] === '#' ? 1 : 0) + (Number(match[3]) - 4) * 12;
  return 440 * 2 ** (semitones / 12);
}

/**
 * How many times three notes of the same wave and pitch come in a row of that wave at equal gaps: something a child
 * could count. Every sound of the TV has none.
 */
export function equalRuns(notes: readonly Note[]): number {
  const waves = new Set(notes.map(({ wave }) => wave));
  let runs = 0;
  for (const wave of waves) {
    const line = notes.filter((note) => note.wave === wave).sort((a, b) => a.at - b.at || a.freq - b.freq);
    for (let i = 2; i < line.length; i++) {
      const [a, b, c] = [line[i - 2], line[i - 1], line[i]] as [Note, Note, Note];
      const isSame = a.freq === b.freq && b.freq === c.freq;
      if (isSame && Math.abs(b.at - a.at - (c.at - b.at)) < 1e-6) runs++;
    }
  }
  return runs;
}
