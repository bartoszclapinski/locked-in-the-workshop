import { describe, expect, it, vi } from 'vitest';
import { createWebAudioOutput } from './webAudioOutput';

const param = () => ({
  value: 1,
  setValueAtTime: vi.fn(),
  linearRampToValueAtTime: vi.fn(),
  exponentialRampToValueAtTime: vi.fn(),
  cancelScheduledValues: vi.fn(),
});
const node = () => ({
  connect: vi.fn(),
  disconnect: vi.fn(),
  start: vi.fn(),
  stop: vi.fn(),
  addEventListener: vi.fn(),
  gain: param(),
  frequency: param(),
  Q: param(),
  type: '',
  buffer: null,
  loop: false,
});

/** Just enough of an `AudioContext` that the browser has not allowed to play yet. */
class FakeContext {
  static last: FakeContext | null = null;
  static made = 0;
  state = 'suspended';
  currentTime = 0;
  sampleRate = 100;
  destination = node();
  resume = vi.fn(() => Promise.resolve());
  createBuffer = vi.fn(() => ({ getChannelData: () => new Float32Array(100) }));
  createGain = vi.fn(node);
  createOscillator = vi.fn(node);
  createBufferSource = vi.fn(node);
  createBiquadFilter = vi.fn(node);
  addEventListener = vi.fn();
  constructor() {
    FakeContext.made++;
    FakeContext.last = this;
  }
}

function created() {
  FakeContext.made = 0;
  const output = createWebAudioOutput({ AudioContext: FakeContext as unknown as typeof AudioContext });
  const context = FakeContext.last;
  if (output === null || context === null) throw new Error('no output');
  return { output, context };
}

describe('createWebAudioOutput', () => {
  it('is null without Web Audio', () => {
    expect(createWebAudioOutput({})).toBeNull();
  });

  it('is null when the browser refuses to make a context, so the game stays silent and goes on', () => {
    const Refusing = function (): never {
      throw new DOMException('no audio', 'NotSupportedError');
    };
    expect(createWebAudioOutput({ AudioContext: Refusing as unknown as typeof AudioContext })).toBeNull();
  });

  it('makes one context, asks to resume it at once, and is not running while suspended', () => {
    const { output, context } = created();
    expect(FakeContext.made).toBe(1);
    expect(context.resume).toHaveBeenCalledTimes(1);
    expect(output.isRunning()).toBe(false);
  });

  it('asks the browser to allow sound on unlock, and not when it is running', () => {
    const { output, context } = created();
    output.unlock();
    expect(context.resume).toHaveBeenCalledTimes(2);
    context.state = 'running';
    output.unlock();
    expect(context.resume).toHaveBeenCalledTimes(2);
    expect(output.isRunning()).toBe(true);
  });

  it('tells about a change of the state of the context', () => {
    const { output, context } = created();
    const listener = vi.fn();
    output.onStateChange(listener);
    expect(context.addEventListener).toHaveBeenCalledWith('statechange', listener);
  });

  it('makes the noise buffer once, however many sounds play', () => {
    const { output, context } = created();
    const noisy = [{ at: 0, seconds: 0.1, wave: 'noise', freq: 900, gain: 0.1, attack: 0.01 }] as const;
    for (let i = 0; i < 50; i++) output.play(noisy, 0, 'effects');
    expect(context.createBuffer).toHaveBeenCalledTimes(1);
    expect(context.createBufferSource).toHaveBeenCalledTimes(50);
  });

  it('ends a sound at the end of its last note', () => {
    const { output } = created();
    const notes = [
      { at: 0, seconds: 0.2, wave: 'sine', freq: 440, gain: 0.1, attack: 0.01 },
      { at: 0.5, seconds: 0.3, wave: 'triangle', freq: 220, freqTo: 330, gain: 0.1, attack: 0.01 },
    ] as const;
    expect(output.play(notes, 2, 'music').endsAt).toBeCloseTo(2.8);
  });
});
