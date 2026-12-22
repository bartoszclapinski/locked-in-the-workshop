// The background music: „Cicha noc” / "Silent Night" (Franz Xaver Gruber, 1818), in the public domain. Another carol is
// a change of this one file.

export interface Carol {
  /** Seconds. */
  readonly eighthSeconds: number;
  /** Silence between two rounds, in seconds. */
  readonly pauseSeconds: number;
  /** [note, eighths]; one line, never two notes at once. */
  readonly melody: readonly (readonly [string, number])[];
  /** [note, eighths]; one note a bar. */
  readonly bass: readonly (readonly [string, number])[];
}

const bar = (name: string): readonly [string, number] => [name, 6];

/** In C major, 6/8, slow and quiet enough to talk over: one round lasts about 43 seconds. */
export const SILENT_NIGHT: Carol = {
  eighthSeconds: 0.3,
  pauseSeconds: 6,
  melody: [
    ['G4', 3],
    ['A4', 1],
    ['G4', 2],
    ['E4', 6],
    ['G4', 3],
    ['A4', 1],
    ['G4', 2],
    ['E4', 6],
    ['D5', 4],
    ['D5', 2],
    ['B4', 6],
    ['C5', 4],
    ['C5', 2],
    ['G4', 6],
    ['A4', 4],
    ['A4', 2],
    ['C5', 3],
    ['B4', 1],
    ['A4', 2],
    ['G4', 3],
    ['A4', 1],
    ['G4', 2],
    ['E4', 6],
    ['A4', 4],
    ['A4', 2],
    ['C5', 3],
    ['B4', 1],
    ['A4', 2],
    ['G4', 3],
    ['A4', 1],
    ['G4', 2],
    ['E4', 6],
    ['D5', 4],
    ['D5', 2],
    ['F5', 3],
    ['D5', 1],
    ['B4', 2],
    ['C5', 6],
    ['E5', 6],
    ['C5', 3],
    ['G4', 1],
    ['E4', 2],
    ['G4', 3],
    ['F4', 1],
    ['D4', 2],
    ['C4', 12],
  ],
  // C C C C | G G | C C | F F | C C | F F | C C | G G | C C | C G | C C
  bass: ['C3', 'C3', 'C3', 'C3', 'G2', 'G2', 'C3', 'C3', 'F2', 'F2', 'C3', 'C3']
    .concat(['F2', 'F2', 'C3', 'C3', 'G2', 'G2', 'C3', 'C3', 'C3', 'G2', 'C3', 'C3'])
    .map(bar),
};
