import type { Carol } from './carol';
import { frequencyOf, type Note } from './notes';
import type { PlayingSound, SoundOutput } from './soundOutput';

const EVERY_MS = 250;
const AHEAD_SECONDS = 1.5;
const START_SECONDS = 1;
const FADE_IN_SECONDS = 0.3;
const FADE_OUT_SECONDS = 1.5;
/** A note sounds for this part of its length, so that two notes of one line never overlap. */
const HELD = 0.9;

/** The notes of one round, sorted, with `at` from the start of the round. */
function roundOf({ eighthSeconds, melody, bass }: Carol): Note[] {
  const line = (notes: Carol['melody'], fields: Pick<Note, 'wave' | 'gain' | 'attack'>): Note[] => {
    let at = 0;
    return notes.map(([name, eighths]) => {
      const note = { ...fields, at, seconds: eighths * eighthSeconds * HELD, freq: frequencyOf(name) };
      at += eighths * eighthSeconds;
      return note;
    });
  };
  const notes = [
    ...line(melody, { wave: 'triangle', gain: 0.18, attack: 0.05 }),
    ...line(bass, { wave: 'sine', gain: 0.12, attack: 0.1 }),
  ];
  return notes.sort((a, b) => a.at - b.at);
}

/** The carol in a loop: every 250 ms the notes of the next 1.5 s are scheduled on the audio clock. */
export function createMusicPlayer(output: SoundOutput, carol: Carol): { want(on: boolean): void } {
  const round = roundOf(carol);
  const roundSeconds = carol.melody.reduce((sum, [, eighths]) => sum + eighths, 0) * carol.eighthSeconds;
  const loopSeconds = roundSeconds + carol.pauseSeconds;
  let timer: ReturnType<typeof setInterval> | null = null;
  let origin = 0;
  let next = 0;
  let sounding: PlayingSound[] = [];

  function schedule(): void {
    const horizon = output.now() + AHEAD_SECONDS;
    sounding = sounding.filter(({ endsAt }) => endsAt > output.now());
    for (;;) {
      const note = round[next % round.length];
      if (note === undefined) return;
      const at = origin + Math.floor(next / round.length) * loopSeconds + note.at;
      if (at > horizon) return;
      sounding.push(output.play([{ ...note, at: 0 }], at, 'music'));
      next++;
    }
  }

  return {
    want(on) {
      if (on === (timer !== null)) return;
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
        output.fadeMusic(0, FADE_OUT_SECONDS);
        return;
      }
      for (const sound of sounding) sound.stop();
      sounding = [];
      output.fadeMusic(1, FADE_IN_SECONDS);
      origin = output.now() + START_SECONDS;
      next = 0;
      schedule();
      timer = setInterval(schedule, EVERY_MS);
    },
  };
}
