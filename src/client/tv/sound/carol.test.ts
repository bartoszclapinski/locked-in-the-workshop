import { describe, expect, it } from 'vitest';
import { SILENT_NIGHT } from './carol';
import { frequencyOf } from './notes';

const eighths = (line: readonly (readonly [string, number])[]): number =>
  line.reduce((sum, [, length]) => sum + length, 0);

describe('Silent Night', () => {
  it('has 24 bars of 6 eighths in the melody and one bass note a bar', () => {
    expect(eighths(SILENT_NIGHT.melody)).toBe(144);
    expect(SILENT_NIGHT.bass).toHaveLength(24);
    expect(SILENT_NIGHT.bass.every(([, length]) => length === 6)).toBe(true);
  });

  it('has only known notes', () => {
    for (const [name] of [...SILENT_NIGHT.melody, ...SILENT_NIGHT.bass])
      expect(frequencyOf(name)).toBeGreaterThan(0);
  });

  it('starts G A G E and ends on C', () => {
    expect(SILENT_NIGHT.melody.slice(0, 4).map(([name]) => name)).toEqual(['G4', 'A4', 'G4', 'E4']);
    expect(SILENT_NIGHT.melody.at(-1)?.[0]).toBe('C4');
  });

  it('lasts about 43 seconds a round, with a pause of a few seconds', () => {
    expect(144 * SILENT_NIGHT.eighthSeconds).toBeCloseTo(43.2);
    expect(SILENT_NIGHT.pauseSeconds).toBeGreaterThanOrEqual(3);
  });
});
