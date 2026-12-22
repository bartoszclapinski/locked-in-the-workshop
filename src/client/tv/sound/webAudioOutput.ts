import { lengthOf, type Note } from './notes';
import type { Bus, PlayingSound, SoundOutput } from './soundOutput';

// The only file that touches Web Audio. One context, one noise buffer made once, a few oscillators per sound; no
// convolver and no worklet, so that a laptop with weak graphics does not notice it.

const VOLUME: Record<Bus, number> = { effects: 1, music: 0.4 };
const STOP_SECONDS = 0.015;
const SILENT = 0.0001;

/** `null` when the browser has no Web Audio or refuses a context: the game then simply stays silent. */
export function createWebAudioOutput(win: { AudioContext?: typeof AudioContext }): SoundOutput | null {
  const context = contextOf(win.AudioContext);
  if (context === null) return null;
  const master = context.createGain();
  master.connect(context.destination);
  const buses: Record<Bus, GainNode> = {
    effects: busOf(context, master, 'effects'),
    music: busOf(context, master, 'music'),
  };
  const noise = noiseBuffer(context);
  const resume = (): void => {
    if (context.state === 'suspended') context.resume().catch(() => undefined);
  };
  // Allowed at once when the browser allows sound without a click.
  resume();

  return {
    now: () => context.currentTime,
    isRunning: () => context.state === 'running',
    unlock: resume,
    onStateChange: (listener) => context.addEventListener('statechange', listener),
    play: (notes, at, bus) => playNotes(context, buses[bus], noise, notes, at),
    fadeMusic(to, seconds) {
      const { gain } = buses.music;
      const now = context.currentTime;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(gain.value, now);
      gain.linearRampToValueAtTime(to * VOLUME.music, now + seconds);
    },
  };
}

function contextOf(Context: typeof AudioContext | undefined): AudioContext | null {
  if (Context === undefined) return null;
  try {
    return new Context();
  } catch {
    return null;
  }
}

function busOf(context: AudioContext, master: GainNode, bus: Bus): GainNode {
  const gain = context.createGain();
  gain.gain.value = VOLUME[bus];
  gain.connect(master);
  return gain;
}

/** One second of white noise; every noisy note plays a part of it through a filter. */
function noiseBuffer(context: AudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function playNotes(
  context: AudioContext,
  bus: GainNode,
  noise: AudioBuffer,
  notes: readonly Note[],
  at: number,
): PlayingSound {
  const group = context.createGain();
  group.connect(bus);
  const endsAt = at + lengthOf(notes);
  let left = notes.length;
  const onEnded = (): void => {
    left--;
    if (left === 0) group.disconnect();
  };
  for (const note of notes) playNote(context, group, noise, note, at).addEventListener('ended', onEnded);
  let stopped = false;
  return {
    endsAt,
    stop() {
      if (stopped) return;
      stopped = true;
      const now = context.currentTime;
      group.gain.cancelScheduledValues(now);
      group.gain.setValueAtTime(group.gain.value, now);
      group.gain.linearRampToValueAtTime(0, now + STOP_SECONDS);
    },
  };
}

function playNote(
  context: AudioContext,
  group: GainNode,
  noise: AudioBuffer,
  note: Note,
  at: number,
): AudioScheduledSourceNode {
  const start = at + note.at;
  const end = start + note.seconds;
  const source = sourceOf(context, noise, note, start, end);
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0, start);
  envelope.gain.linearRampToValueAtTime(note.gain, start + note.attack);
  envelope.gain.exponentialRampToValueAtTime(SILENT, end);
  let last: AudioNode = source;
  if (note.filter !== undefined) {
    const filter = context.createBiquadFilter();
    filter.type = note.filter.type;
    filter.frequency.value = note.filter.freq;
    if (note.filter.q !== undefined) filter.Q.value = note.filter.q;
    last.connect(filter);
    last = filter;
  }
  last.connect(envelope);
  envelope.connect(group);
  source.start(start);
  source.stop(end + STOP_SECONDS);
  return source;
}

function sourceOf(
  context: AudioContext,
  noise: AudioBuffer,
  note: Note,
  start: number,
  end: number,
): AudioScheduledSourceNode {
  if (note.wave === 'noise') {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    return source;
  }
  const oscillator = context.createOscillator();
  oscillator.type = note.wave;
  oscillator.frequency.setValueAtTime(note.freq, start);
  if (note.freqTo !== undefined) oscillator.frequency.linearRampToValueAtTime(note.freqTo, end);
  return oscillator;
}
