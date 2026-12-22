import { describe, expect, it } from 'vitest';
import { MAX_EFFECTS, createEffects } from './effects';
import type { SoundCue } from './soundCues';
import { TestOutput } from './testOutput';

const KINDS: readonly SoundCue[] = [
  { kind: 'door' },
  { kind: 'safe' },
  { kind: 'strike' },
  { kind: 'chime' },
  { kind: 'roomDone' },
  { kind: 'toy', toy: 'bear' },
  { kind: 'concert' },
];

describe('effects', () => {
  it('never has more than 6 effects sounding, and stops the oldest first', () => {
    const output = new TestOutput();
    const effects = createEffects(output);
    for (let i = 0; i < 20; i++) {
      output.time = i * 0.005;
      effects.play([KINDS[i % KINDS.length] as SoundCue], output.time * 1000);
      expect(output.soundingAt(output.time)).toBeLessThanOrEqual(MAX_EFFECTS);
    }
    expect(MAX_EFFECTS).toBe(6);
    const stopped = output.played.filter(({ stoppedAt }) => stoppedAt !== null);
    expect(stopped).toEqual(output.played.slice(0, stopped.length));
    expect(stopped).toHaveLength(14);
  });

  it('keeps 8 sounds at most with the 2 lines of the music', () => {
    const output = new TestOutput();
    output.play([{ at: 0, seconds: 60, wave: 'triangle', freq: 440, gain: 0.1, attack: 0.05 }], 0, 'music');
    output.play([{ at: 0, seconds: 60, wave: 'sine', freq: 110, gain: 0.1, attack: 0.05 }], 0, 'music');
    const effects = createEffects(output);
    for (let i = 0; i < 20; i++) {
      output.time = i * 0.005;
      effects.play(KINDS, output.time * 1000);
      expect(output.soundingAt(output.time)).toBeLessThanOrEqual(8);
    }
    expect(output.soundingAt(output.time, 'music')).toBe(2);
  });

  it('plays nothing and keeps nothing for later while the sound is locked', () => {
    const output = new TestOutput();
    output.running = false;
    const effects = createEffects(output);
    effects.play([{ kind: 'door' }], 0);
    effects.tick(false);
    expect(output.played).toEqual([]);
    output.start();
    expect(output.played).toEqual([]);
    effects.play([{ kind: 'safe' }], 10);
    expect(output.played).toHaveLength(1);
  });

  it('plays one sound of each kind in one call, on the effects bus', () => {
    const output = new TestOutput();
    createEffects(output).play([{ kind: 'step' }, { kind: 'door' }, { kind: 'mistake' }], 0);
    expect(output.played.map(({ bus }) => bus)).toEqual(['effects', 'effects', 'effects']);
  });

  it('lets the gate thin the steps', () => {
    const output = new TestOutput();
    const effects = createEffects(output);
    for (const now of [0, 50, 100]) effects.play([{ kind: 'step' }], now);
    expect(output.played).toHaveLength(2);
  });

  it('ticks on the effects bus, tick and tock differently', () => {
    const output = new TestOutput();
    const effects = createEffects(output);
    effects.tick(false);
    effects.tick(true);
    const [tick, tock] = output.played;
    expect(tick?.notes[0]?.freq).not.toBe(tock?.notes[0]?.freq);
    expect(tick?.bus).toBe('effects');
  });
});
