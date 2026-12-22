# Plan 036. Sound, music and vibration

- Spec: docs/specs/036-sound-and-vibration.md (story S-26)
- Status: Done <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-22) – to be confirmed by Bartosz
- Branch: night/2026-12-21 (night mode, rule 1; otherwise feat/036-sound-and-vibration)

No spoilers beyond what the spec and the room files already say: rule numbers below point into the room files, they do not explain the puzzles.

_Verified_ means read in the code on 2026-12-22. _Not verified_ means expected, and checked in the step that names it.

## Approach

**The server counts, the TV listens.** `GameState.mistakes` grows by one for every wrong code and for every new room effect `{ "type": "mistake" }`; the TV view of an open room carries the number (ADR 0005). Everything else the TV hears it derives from two views it already gets: one pure function, `soundCues(before, after)`, compares the view before with the view now, in the same way `feedingsAfter` already does for the reindeer (`src/client/tv/feedings.ts`). It looks only at fields the TV draws (tiles of elves, `open`, `sign`, `scene`, `ending`) plus `mistakes`, so no sound can tell more than the picture, and the function is short enough to review line by line.

**Sounds are data.** Every sound is a list of `Note`s (wave, pitch, envelope, optional filter): pure data in `recipes.ts`, `concertTune.ts` and `carol.ts`, tested without audio (pitches, lengths, "nothing counted"). Exactly one file, `webAudioOutput.ts`, turns notes into Web Audio nodes. Between them sit a small voice pool (at most 6 effects + 2 music lines = 8 sounds at once, the oldest effect ends first), a cue gate (one step per 80 ms, one bonk per second), a 1-second ticker and a look-ahead music player. All of these take a `SoundOutput` interface, so their unit tests use a fake output and fake timers. Phaser gets `audio: { noAudio: true }`, so there is exactly one `AudioContext`.

**The phone compares two models.** `isPrivateNews(before, after)` in `src/client/phone/vibration.ts` says whether something only for this player has just appeared; `phoneSession.ts` calls it in its `update` (where it already sees `model` and `next`) and throttles the vibration to one in 300 ms. Nothing goes to the server.

### The count of mistakes (shared)

```ts
// src/shared/game/gameState.ts
export interface GameState {
  // …
  /** Wrong codes and rules with the effect `mistake` in this room; public, never saved. */
  readonly mistakes: number;
}
// gameAfterLobbyChange(null, …) → mistakes: 0   (Start, next room, "Play again", playing on: all go through it; verified)

// src/shared/rooms/rules.ts
export type Effect = /* … */ { readonly type: 'mistake' };
// readEffect: case 'mistake': readFields(value, place, ['type']); return { type };   (as `showCloseUp`)

// src/shared/game/reduceGame.ts
// typeCode: a wrong code → { ...game, wrongCodes: …, mistakes: game.mistakes + 1 }
// applyEffect: case 'mistake': return { ...game, mistakes: game.mistakes + 1 };

// src/shared/game/tvView.ts
// scene 'room' only: { scene: 'room', elapsedMs, mistakes: game.mistakes, ...parts }

// src/shared/protocol.ts, readTvView, scene 'room':
// if (mistakes !== 0 && !isPositiveInteger(mistakes)) return invalidField(m.t, 'mistakes');
```

`SavedGame` is built field by field (`savedAfter`, verified), so the count is never saved. `PROTOCOL_VERSION` stays 0 (ADR 0005, option C1).

### Where the effect goes (verified in the room files)

Rule numbers are indexes into `rules`, counted from 0. Normal is `objects[…]`; Easy and Hard are `levels.<level>.<id>.rules` (whole `rules` fields that replace those of Normal). In every listed rule `{ "type": "mistake" }` is added as the **last** effect. Total: 42 rules.

| Room, level         | Object  | Rules      | Message (pl)                                                     |
| ------------------- | ------- | ---------- | ---------------------------------------------------------------- |
| Toy Workshop Normal | `drum`  | 2, 3, 4, 6 | „To nie ten dźwięk. Gramy od początku!”                          |
|                     | `drum`  | 7          | „Melodia zaczyna się inaczej.”                                   |
|                     | `duck`  | 2, 4, 5, 6 | „To nie ten dźwięk. Gramy od początku!”                          |
|                     | `train` | 2, 3, 5, 6 | „To nie ten dźwięk. Gramy od początku!”                          |
|                     | `train` | 7          | „Melodia zaczyna się inaczej.”                                   |
|                     | `bear`  | 3, 4, 5    | „To nie ten dźwięk. Gramy od początku!”                          |
|                     | `bear`  | 7          | „Melodia zaczyna się inaczej.”                                   |
| Toy Workshop Easy   | `drum`  | 2, 3       | „Jeszcze nie teraz. Kto zna następny dźwięk?”                    |
|                     | `drum`  | 5          | „Melodia zaczyna się inaczej.”                                   |
|                     | `duck`  | 2, 4       | „Jeszcze nie teraz. Kto zna następny dźwięk?”                    |
|                     | `duck`  | 5          | „Melodia zaczyna się inaczej.”                                   |
|                     | `train` | 3, 4       | „Jeszcze nie teraz. Kto zna następny dźwięk?”                    |
|                     | `train` | 5          | „Melodia zaczyna się inaczej.”                                   |
|                     | `bear`  | 2, 3, 4    | „Jeszcze nie teraz. Kto zna następny dźwięk?”                    |
| Toy Workshop Hard   | `drum`  | 2          | „Coś się nie zgadzało. Gramy od początku!”                       |
|                     | `drum`  | 8          | „Melodia zaczyna się inaczej.”                                   |
|                     | `duck`  | 2          | „Coś się nie zgadzało. Gramy od początku!”                       |
|                     | `duck`  | 8          | „Melodia zaczyna się inaczej.”                                   |
|                     | `train` | 2          | „Coś się nie zgadzało. Gramy od początku!”                       |
|                     | `bear`  | 2          | „Coś się nie zgadzało. Gramy od początku!”                       |
|                     | `bear`  | 9          | „Melodia zaczyna się inaczej.”                                   |
| Clock Tower Normal  | `crank` | 2          | „Zgrzyt! Któryś mały zegar dzwoni o złej porze.”                 |
| Clock Tower Easy    | `crank` | 2, 3, 4    | „Zgrzyt! Zegar warsztatu / stajni / kuchni dzwoni o złej porze.” |
| Clock Tower Hard    | `crank` | 2          | „Zgrzyt! Któryś mały zegar dzwoni o złej porze.”                 |

Counts per level: Toy Workshop 18 / 12 / 7 (Normal / Easy / Hard), Clock Tower 1 / 3 / 1. Not tagged (spec: "nothing else"): „Ta zabawka właśnie grała. Teraz inna!”, every „Gra! …” (also the Hard ones that set the flag `mistake`: they look right on purpose), the concert, the repairs, „Wieża działa! Tego zegara…”, „Wielki zegar stoi…”, and every other room.

The Hard Toy Workshop already has a **flag** named `mistake` (rules like `drum` 3 set it, `bear` 2 asks for it). Flags and effect types are different namespaces; both stay, and `content/rooms/README.md` says so.

### The cue function (TV, pure)

```ts
// src/client/tv/sound/soundCues.ts (new)
export type SoundCue =
  | { readonly kind: 'step' }
  | { readonly kind: 'safe' }
  | { readonly kind: 'door' }
  | { readonly kind: 'mistake' }
  | { readonly kind: 'roomDone' }
  | { readonly kind: 'toy'; readonly toy: ToySign }
  | { readonly kind: 'concert' }
  | { readonly kind: 'strike' }
  | { readonly kind: 'chime' }
  | { readonly kind: 'finale' };

/** What the TV hears when `after` replaces `before`; at most one cue of each kind. Nothing for a first view. */
export function soundCues(before: TvView | null, after: TvView): readonly SoundCue[];
```

Rules, in this order (each one small function with a comment naming the picture change it follows):

| Cue        | When (all need: `before` and `after` are `room`/`roomDone` views of the same `room.id`; otherwise `[]`)                                                                 |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `step`     | some player id has a tile in both views (`tile !== null`) and the tiles differ. A tile `null` → tile (return from a nap) or tile → `null` (leaves the floor) is no step |
| `safe`     | an object of look `safe` is `open: false` before and `open: true` after, and is seen (below)                                                                            |
| `door`     | the same for look `door`                                                                                                                                                |
| `mistake`  | both views `room`, `after.mistakes > before.mistakes`                                                                                                                   |
| `roomDone` | `before.scene === 'room'`, `after.scene === 'roomDone'`, `after.hasNextRoom`                                                                                            |
| `finale`   | `before.scene === 'room'`, `after.scene === 'roomDone'`, `after.ending !== null` (exactly when `endingView` shows the sleigh)                                           |
| `toy`      | exactly one seen object of look `toy` goes from `open: false` to `open: true`; its `sign` is the toy                                                                    |
| `concert`  | two or more seen toys go from closed to open in this view; then no `toy` cue                                                                                            |
| `strike`   | a seen `bigClock` has another `sign` after than before, and has one after (also `undefined` → a sign: the clock starts)                                                 |
| `chime`    | a seen object of look `valve` opens while the view has a `bigClock` (the crank of the tower; look-based, no room id)                                                    |

**Seen** = not hidden by the dark: `lightIn(after)` (`src/client/tv/darkness.ts`) is `null`, or `isWithin(light, tile)` (`src/shared/game/light.ts`) for at least one tile of the object. Steps need no light (the caps are drawn). Toys that go dark, a pushed crate, items, plates, valves of other rooms, drawers, books, cookies, reindeer, the map and the lobby give nothing.

**Spoiler review of this function** (a checklist for the reviewer, kept as the file's header comment):

1. Every input field except `mistakes` is drawn by the TV (`roomView.ts`, `RoomScene.ts`, `EndingScene.ts`).
2. No cue depends on a rule, a flag, a code, a level or a room id.
3. A toy cue names only the toy that the picture lights at that moment; the concert tune is fixed.
4. No cue repeats a number of times that depends on the state (one cue of each kind per view; the gate below thins steps and bonks).

### Gate, state and ticking (TV, pure)

```ts
// src/client/tv/sound/cueGate.ts (new)
export const STEP_GAP_MS = 80;
export const MISTAKE_GAP_MS = 1000;
export type LastPlayed = Readonly<Partial<Record<SoundCue['kind'], number>>>;
/** Drops a step less than 80 ms and a bonk less than 1 s after the last one played; `now` in ms. */
export function passCues(
  cues: readonly SoundCue[],
  last: LastPlayed,
  now: number,
): { cues: readonly SoundCue[]; last: LastPlayed };

// src/client/tv/sound/soundState.ts (new)
/** Connected, scene `room`, and a `bigClock` with a sign. */
export function isTicking(model: TvModel): boolean;
/** Sound is on, the music is not muted, and the ending is not on the screen. */
export function musicShouldPlay(model: TvModel): boolean;
/** The note after M while it lasts, else the request to turn on the sound while it is needed, else ''. */
export function soundLine(model: TvModel, language: Language): string;
```

`TvModel` (`tvModel.ts`) gets three fields, changed only by small pure functions there:

```ts
readonly sound: 'none' | 'starting' | 'locked' | 'on';   // none = no Web Audio; starting = the first 500 ms
readonly musicOn: boolean;                                // from the setting
readonly musicNote: { readonly on: boolean; readonly until: number } | null;  // 2 s after M
```

`soundLine` is a new field `soundLine: string` of `LobbyView`, `RoomView`, `FactoryView` and `EndingView`; `LobbyView` also gets `musicKey: string` („M: muzyka” / "M: music", empty when `sound === 'none'`).

### The engine (TV)

```ts
// src/client/tv/sound/notes.ts (new) – pure data, no DOM types
export type Wave = 'sine' | 'triangle' | 'square' | 'sawtooth' | 'noise';
export interface Note {
  readonly at: number; // seconds from the start of the sound
  readonly seconds: number; // attack + decay; the note is silent after it
  readonly wave: Wave;
  readonly freq: number; // Hz; for noise the centre of the filter
  readonly freqTo?: number; // a linear ramp of the pitch over the note
  readonly gain: number; // peak, 0–1, before the bus
  readonly attack: number; // seconds
  readonly filter?: {
    readonly type: 'lowpass' | 'highpass' | 'bandpass';
    readonly freq: number;
    readonly q?: number;
  };
}
export const lengthOf = (notes: readonly Note[]): number =>
  Math.max(0, ...notes.map(({ at, seconds }) => at + seconds));
export function frequencyOf(name: string): number; // 'C3', 'G#4' … equal temperament, A4 = 440

// src/client/tv/sound/soundOutput.ts (new)
export type Bus = 'effects' | 'music';
export interface PlayingSound {
  readonly endsAt: number;
  stop(): void;
} // stop = 15 ms fade, then disconnect
export interface SoundOutput {
  now(): number; // the audio clock, seconds
  isRunning(): boolean;
  unlock(): void; // resume() when suspended; harmless otherwise
  onStateChange(listener: () => void): void;
  play(notes: readonly Note[], at: number, bus: Bus): PlayingSound;
  fadeMusic(to: 0 | 1, seconds: number): void;
}

// src/client/tv/sound/webAudioOutput.ts (new) – the only file that touches Web Audio
export function createWebAudioOutput(win: { AudioContext?: typeof AudioContext }): SoundOutput | null;
// one AudioContext, created at page load; master gain → destination; effects gain 1.0, music gain 0.4;
// one noise buffer of 1 s white noise, made once in the constructor; no convolver, no worklet.

// src/client/tv/sound/effects.ts (new)
export const MAX_EFFECTS = 6; // + 2 music lines = 8 sounds at once
export interface Effects {
  play(cues: readonly SoundCue[], nowMs: number): void;
  tick(isTock: boolean): void;
}
export function createEffects(output: SoundOutput): Effects;
// drops everything while !output.isRunning() (a suspended context would play the queue at once on resume);
// passCues → recipeFor → output.play(…, 'effects'); a 7th sounding effect stops the oldest first.

// src/client/tv/sound/ticker.ts (new)
export function createTicker(tick: (isTock: boolean) => void): { update(isTicking: boolean): void };
// setInterval 1000 ms; the first tick at once when it starts; tick and tock alternate; stops at once.

// src/client/tv/sound/musicPlayer.ts (new)
export function createMusicPlayer(output: SoundOutput, carol: Carol): { want(on: boolean): void };
// every 250 ms schedules the notes of the next 1.5 s on the audio clock; loop with carol.pauseSeconds;
// want(false): fadeMusic(0, 1.5) and stop scheduling; want(true): fadeMusic(1, 0.3), start from the first note after 1 s.
```

**Timbres** (final; all pitches from C major pentatonic C D E G A, so every melody of the room sounds pleasant):

| Cue      | Notes                                                                                                                                            | Peak | Length |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---- | ------ |
| step     | noise, lowpass 900 Hz, 25 ms                                                                                                                     | 0.04 | 0.03 s |
| safe     | click: noise highpass 3 kHz 8 ms; clunk at +60 ms: sine 90 → 55 Hz 180 ms + noise lowpass 300 Hz 120 ms                                          | 0.3  | 0.25 s |
| door     | sawtooth 180 → 340 Hz through bandpass 900 Hz q 6, attack 0.1 s                                                                                  | 0.12 | 0.6 s  |
| mistake  | sine G3 → D3 (196 → 147 Hz) 250 ms + triangle an octave lower at half gain                                                                       | 0.2  | 0.3 s  |
| roomDone | triangle C5 E5 G5 A5 G5 (0.15 s each) then C6 0.9 s, each with a sine an octave up at 0.3 of the gain; a noise sparkle highpass 6 kHz at the end | 0.2  | ~2 s   |
| drum     | sine C3 → 65 Hz 300 ms + noise lowpass 200 Hz 80 ms                                                                                              | 0.35 | 0.35 s |
| duck     | square A4 → C5 (440 → 523 Hz) 150 ms through bandpass 1200 Hz q 4                                                                                | 0.15 | 0.15 s |
| train    | two triangles D5 + G5 together 600 ms, + noise bandpass 2 kHz at 0.2 of the gain (breath)                                                        | 0.15 | 0.6 s  |
| bear     | sine E5 + sine at 4× E5 at 0.15 of the gain, attack 3 ms, decay 1.2 s (music box)                                                                | 0.2  | 1.2 s  |
| concert  | `concertTune.ts`, below                                                                                                                          | 0.2  | 4 s    |
| tick     | noise bandpass 3200 Hz 12 ms (tock: 2400 Hz)                                                                                                     | 0.05 | 0.02 s |
| strike   | sine G2 (98 Hz) + partials 2×, 2.4×, 3× at 0.5 / 0.3 / 0.2, decay 3 s                                                                            | 0.2  | 3 s    |
| chime    | four bells E5, C5, D5, G4, 0.4 s apart; each sine + 2.76× partial at 0.3, decay 1.5 s (a melody, four different pitches)                         | 0.18 | ~2.7 s |
| finale   | sleigh bells 0–8 s, fanfare from 8 s; below                                                                                                      | 0.2  | ~9.7 s |
| music    | melody triangle, attack 50 ms, 90 % of its length; bass sine; on the music bus (0.4)                                                             | 0.18 | loop   |

Steps (0.04) are quieter than the music (0.18 × 0.4 = 0.072), which is quieter than every effect.

**The concert tune** (`concertTune.ts`): 16 slots of 0.25 s = 4 s, the same on every level.

- bear: E5 G5 A5 G5 · E5 D5 C5 D5 · E5 G5 A5 C6 · A5 G5 · C6 (two slots);
- drum, never more than two equal beats in a row: C3 at slots 0, 4, 8, 12, 13; G2 at 2, 6, 10, 14;
- duck quacks at slots 3, 7 and 10;
- train whistle (D5 + G5) at slot 14 with the last note.

**The finale** (`recipes.ts`, `finaleNotes()`): the bells are a fixed, irregular table of 30 shakes between 0 and 7.8 s (gaps of 0.12–0.45 s, no two equal gaps in a row), each shake noise highpass 6 kHz 40 ms + sines 2637 / 3136 / 3520 Hz 60 ms, getting quieter towards 8 s as the sleigh lands; the fanfare at `FLIGHT_MS / 1000` (8 s, from `endingFlight.ts`): sawtooth through lowpass 2200 Hz G4 C5 E5 (0.15 s each), then C5 + E5 + G5 together for 1.2 s.

### The music

`carol.ts` holds "Silent Night" (Gruber, 1818, public domain) in C major, 6/8, in eighths (one eighth = 0.3 s, one bar = 1.8 s, 24 bars ≈ 43 s), then a pause of 6 s:

```ts
export interface Carol {
  readonly eighthSeconds: number;
  readonly pauseSeconds: number;
  /** [note, eighths]; one line, never two notes at once. */
  readonly melody: readonly (readonly [string, number])[];
  readonly bass: readonly (readonly [string, number])[];
}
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
  // One note a bar: C C C C | G G | C C | F F | C C | F F | C C | G G | C C | C G | C C
  bass: [/* 24 entries of ['C3' | 'G2' | 'F2', 6] following the line above */],
};
```

Another carol is a change of this one file. One bass note a bar is not a series to count: it never stops at a number.

### Turning the sound on, the key M (TV)

- `createWebAudioOutput` runs at page load. Without `window.AudioContext`: `sound: 'none'`, no line, no „M: muzyka”, M does nothing, nothing plays.
- With it: `sound: 'starting'`; the output calls `resume()` at once (allowed when the browser allows sound). Running → `'on'`. Still not running after `LOCK_GRACE_MS = 500` → `'locked'` and the line appears. The grace keeps a browser that starts the context a moment later from flashing the line (criterion 24).
- `window` listens to `pointerdown` (capture) and `keydown`. Both call `output.unlock()`. `statechange` to `running` → `'on'`: the line disappears, the music starts if wanted, the ticker starts if the clock ticks.
- **Keys** (`tvKeys.ts`, pure): `keyMeaning(event, sound) → { language: boolean; music: boolean }`. `language` = `isLanguageKey` (unchanged). `music` = `isMusicKey` (new `musicKey.ts`: `m`/`M`, not `repeat`, no Ctrl/Alt/Meta, like `isLanguageKey`) **and** `sound === 'on'` at the moment of the key, so the key that unlocks never mutes, and without Web Audio M does nothing.
- **The setting**: `createMusicSetting(storage)` (`musicSetting.ts`, like `createLanguageSetting`): key `music-tv`, values `on`/`off`, default on; blocked storage → lasts until the page is closed.
- **The note**: `withMusic(model, on, now)` sets `musicOn` and `musicNote = { on, until: now + 2000 }`; a timer in `main.ts` clears it, like `waitForFeedings`.
- **Where the lines are drawn** (`docs/design/` has no screen for it; existing fonts and colours):
  - lobby: the row of the F11 line (`LEFT`, `LEVEL_TOP`) becomes `[fullScreen, musicKey]` joined by „ · ” (fits 560 px: about 430 px at 24 px, _not verified_); `soundLine` under it at `LEVEL_TOP + 32`, size 20, `palette.soft`;
  - room, map, ending: `soundLine` centred at y 704, size 16, `palette.muted`, via a new `addSoundLine(scene, text)` in `sceneParts.ts`. The strip of the room ends at y 696 (`PILL`, verified), so it covers nothing.
  - redraw: `sameTexts` (`roomView.ts`) and `sameFactory` (`factoryView.ts`) compare `soundLine`; `sameEnding` compares the JSON of the view, so it is included; the lobby draws everything on every change (_not verified_; step 15 checks it).
- **Mirror** (`mirror.ts`): `tv-sound-line` in every scene (text, may be empty); in the lobby `tv-music-key` with `data-music="on|off"`.

### Vibration (phone)

```ts
// src/client/phone/vibration.ts (new)
export const VIBRATION_MS = 50;
export const VIBRATION_GAP_MS = 300;
/**
 * Something only for this player has just appeared: a new message (another `toast.number`), a close-up that opens or is
 * replaced (another `look` or `title`), an item with a label in the hands. Never for the first view after joining or a
 * reload (`before.view === null` or `before.joining`), never off the pad (`after.view.screen !== 'pad'`).
 */
export function isPrivateNews(before: PhoneModel, after: PhoneModel): boolean;
```

`phoneSession.ts`: `PhoneSessionOptions.vibrate?: (ms: number) => void`. In `update(next)`, before `model = next`: `if (isPrivateNews(model, next)) buzz();` where `buzz` calls `options.vibrate?.(VIBRATION_MS)` unless the last call was less than 300 ms ago (`Date.now()`, so `vi.useFakeTimers()` controls it). `main.ts` passes `(ms) => { if (typeof navigator.vibrate === 'function') navigator.vibrate(ms); }`, checked at every call, so a browser without it does nothing and E2E can replace it after the page has loaded.

"Next to you" (`nearby`), the name of Action, the lobby, the elf choice, `done`, `onTheWay`, a typed digit (local `entry`) and a wrong code (only `closeUp.keypad.wrongCodes` changes) never vibrate by construction.

## Files

| File                                                                                                | Change                                                                            |
| --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `docs/architecture/adr/0005-public-mistake-count.md`, `adr/README.md`                               | new (written with this plan), index                                               |
| `src/shared/game/gameState.ts`                                                                      | change – `mistakes`, 0 in a new room                                              |
| `src/shared/game/reduceGame.ts`                                                                     | change – wrong code and effect `mistake` add one                                  |
| `src/shared/rooms/rules.ts`                                                                         | change – effect `mistake`                                                         |
| `src/shared/game/tvView.ts`                                                                         | change – `mistakes` in scene `room`                                               |
| `src/shared/protocol.ts`                                                                            | change – validate `mistakes`                                                      |
| `src/shared/game/*.test.ts`, `src/shared/rooms/rules.test.ts`, `src/shared/protocol.test.ts`        | change – new tests; `mistakes: 0` in literal states and views                     |
| `content/rooms/toy-workshop.json`, `content/rooms/clock-tower.json`                                 | change – 37 and 5 rules get `{ "type": "mistake" }`                               |
| `content/rooms/toy-workshop.test.ts`, `clock-tower.test.ts`, `rooms.test.ts`                        | change – which rules count, the count at every press                              |
| `src/server/safe.test.ts`, `src/server/roomTime.test.ts`                                            | change on purpose – the TV now sees wrong codes (see "Existing tests")            |
| `src/server/toyWorkshop.test.ts`, `src/server/clockTower.test.ts`                                   | change – `mistakes` taken out of `fixed()` and checked on its own                 |
| `src/server/mistakes.test.ts`                                                                       | new – the count over a real WebSocket                                             |
| `src/client/tv/sound/soundCues.ts` + test                                                           | new – two views → cues                                                            |
| `src/client/tv/sound/cueGate.ts` + test                                                             | new – 80 ms steps, 1 s bonk                                                       |
| `src/client/tv/sound/soundState.ts` + test                                                          | new – `isTicking`, `musicShouldPlay`, `soundLine`                                 |
| `src/client/tv/sound/notes.ts`, `recipes.ts`, `concertTune.ts` + tests                              | new – sounds as data                                                              |
| `src/client/tv/sound/soundOutput.ts`, `testOutput.ts`                                               | new – the interface and a fake for tests                                          |
| `src/client/tv/sound/webAudioOutput.ts` + test                                                      | new – the only Web Audio code                                                     |
| `src/client/tv/sound/effects.ts` + test                                                             | new – gate, recipes, pool of 6                                                    |
| `src/client/tv/sound/ticker.ts` + test                                                              | new – one tick a second                                                           |
| `src/client/tv/sound/carol.ts`, `musicPlayer.ts` + tests                                            | new – the carol and its scheduler                                                 |
| `src/client/tv/sound/musicSetting.ts`, `musicKey.ts`, `tvKeys.ts` + tests                           | new – M, remembered                                                               |
| `src/client/tv/tvModel.ts` + test                                                                   | change – `sound`, `musicOn`, `musicNote`                                          |
| `src/client/tv/lobbyView.ts`, `roomView.ts`, `factoryView.ts`, `endingView.ts` + tests              | change – `soundLine`, `musicKey`; the `same*` functions                           |
| `src/client/tv/LobbyScene.ts`, `RoomScene.ts`, `FactoryScene.ts`, `EndingScene.ts`, `sceneParts.ts` | change – draw the lines                                                           |
| `src/client/tv/mirror.ts`                                                                           | change – `tv-sound-line`, `tv-music-key`                                          |
| `src/client/tv/strings.ts`                                                                          | change – four texts in both languages                                             |
| `src/client/tv/main.ts`                                                                             | change – wiring; `audio: { noAudio: true }`; keys through `keyMeaning`            |
| `src/client/tv/*.test.ts` (literal views)                                                           | change – `mistakes: 0` where a room view is written out                           |
| `src/client/phone/vibration.ts` + test                                                              | new – `isPrivateNews`                                                             |
| `src/client/phone/phoneSession.ts` + test, `main.ts`                                                | change – `vibrate` option, throttle, wiring                                       |
| `playwright.config.ts`                                                                              | change – `--autoplay-policy=document-user-activation-required` for every E2E test |
| `tests/e2e/hud.spec.ts`, `plates.spec.ts`                                                           | change – `mistakes: 0` in their fake room views                                   |
| `tests/e2e/sound.spec.ts`, `sound-allowed.spec.ts`, `vibration.spec.ts`                             | new                                                                               |
| documents                                                                                           | see step 21                                                                       |

No new dependency. Nothing in `docs/design/`, `.claude/`, `CLAUDE.md`, `scripts/`. `src/shared/` imports nothing new. Player-facing texts only in `src/client/tv/strings.ts` and the family guide.

## Steps

Each step: tests first and see them fail, then code, `npm run check`, tick, commit. The minutes are the size of a step.

- [x] 1. **ADR 0005** (15) — written together with this plan, status `Proposed`, index updated. Test: `npm run check` (documents only). If the plan commit did not include it, commit `docs(036): ADR 0005, a public count of mistakes`.
- [x] 2. **The game counts wrong codes** (60) — criteria 8, 11 (unit). Commit `feat(036): the game counts wrong codes`.
  - `reduceGame.test.ts`: "counts every wrong code at any keypad as one mistake" (1, 2, 3 after three wrong codes of two players); "does not count a right code"; "counts nothing in a completed room". The existing `toEqual({ ...typing, wrongCodes: { p1: 1 } })` (lines 720–723) become `{ …, wrongCodes: { p1: n }, mistakes: n }` (stronger).
  - `gameState.test.ts`: "opens a room with no mistakes"; "keeps the count when a player leaves, returns or loses the seat".
  - `nextRoom.test.ts`: "opens the next room with no mistakes" (a finished room with `mistakes: 4`). `savedGame.test.ts`: "saves no count of mistakes" (`Object.keys(savedAfter(…))` are exactly `version, room, level, seed, lastRoomId, seconds`) and "plays on with no mistakes" (`playOn(…).mistakes === 0`). These may pass at once (the reset comes from `gameAfterLobbyChange(null)`); they guard it.
  - Code: `gameState.ts`, `reduceGame.ts` `typeCode`. Every literal `GameState` in tests gets `mistakes: 0` (`tsc` lists them: `gameState.test.ts`, `phoneView.test.ts`, `playAgain.test.ts`, `reduceGame.test.ts`, `nextRoom.test.ts`, `tvView.test.ts`, `content/rooms/rooms.test.ts`, verified by `grep wrongCodes: {`).
- [x] 3. **The effect `mistake`** (30) — criterion 9 (unit). Commit `feat(036): the room effect mistake`.
  - `rules.test.ts`: "reads the effect mistake without fields" (`{ type: 'mistake' }`); "refuses mistake with any other field" (`{ type: 'mistake', text: … }` throws an error that names `….effects[0]` and the field, in the format of the existing field check).
  - `reduceGame.test.ts`, with a small room of `testKeypadRoom.ts`-style or an inline room: "counts one mistake for every rule with the effect that runs" (two presses → 2); "gives the message of the same rule too"; "a rule without it counts nothing".
  - Code: `rules.ts` (type, reader), `reduceGame.ts` `applyEffect`.
- [x] 4. **The TV view carries the count** (60) — criteria 8, 12 (unit, integration). Commit `feat(036): the TV view has the count of mistakes`.
  - `tvView.test.ts`: "sends the count of mistakes in an open room" (0, then 3); "has no count after the end" (`roomDone` has no key `mistakes`). The full-view `toEqual` (line 60) gets `mistakes: 0`.
  - `protocol.test.ts`: "reads the count of mistakes of an open room" (0 and 7); "refuses a room view without it, or with -1, 1.5, '1', null" (`invalid field mistakes in tvView`); the existing round trips of room views get `mistakes`.
  - Code: `tvView.ts`, `protocol.ts`. Literal room views in `src/client/tv/*.test.ts` (`doneView`, `feedings`, `hudView`, `roomView`, `tvModel`) and `tests/e2e/hud.spec.ts`, `plates.spec.ts` get `mistakes: 0`.
  - **Changed on purpose** in the same commit, because the spec makes the TV see a wrong code (ADR 0005):
    - `src/server/safe.test.ts` "answers every wrong code only on this phone, also the same one again" → "answers every wrong code on this phone, and the TV only counts it": the TV gets exactly one `tvView` per wrong code, with `mistakes` 1 and then 2 and otherwise equal to the view before (compare without `mistakes`), Kuba gets nothing, and the phone part stays as it is.
    - `src/server/roomTime.test.ts` "starts at 0 and costs no message while nothing changes on the TV": the wrong code becomes a request that changes only one phone (Kuba's Action that only gives a message, or the Magnifier with nothing in reach → `moveCloser`; _not verified_ which one gives only a message in `test-cellar`); `tv.got` stays `[]`. A new part after it: the wrong code gives the TV exactly one view, with `mistakes: 1` and one `elapsedMs`.
  - Then `npx vitest run src/server` in full; any other server test that reads the TV in order after a wrong code gets the new view explicitly (_not verified_ that there is one; `adventure.test.ts` types '99' and then waits with predicates).
- [x] 5. **The Toy Workshop counts wrong notes** (60) — criteria 10, 12 (playthrough, integration). Commit `feat(036): wrong notes count as mistakes`.
  - `toy-workshop.test.ts`, new: "marks exactly the wrong notes as mistakes on %s": over every rule of every object on the level, `effects` contains `mistake` exactly when its message is `WRONG_FIRST` or `WRONG_LATER[level]`, and the counts are 18 / 12 / 7. So a copy forgotten on a level is found (criterion 10 "on every level").
  - `toy-workshop.test.ts`, "does what the spec says after every press in every state that can be reached": the test model `pressed(…)` also says whether the press is a mistake (its message is one of the wrong ones); every press checks `game.mistakes - before.game.mistakes` is 1 or 0 accordingly; the comparison for an unchanged model takes `mistakes` out like `toasts` (it is checked on the line before).
  - `toy-workshop.test.ts`, "comes back from the $wrong after $i right notes": the count is 0 before the wrong note, 1 right after it on Easy and Normal (and at `i === 0` on Hard), and on Hard stays 0 through the later notes and becomes 1 exactly at the seventh. "is completed by %i players who play one wrong note": `mistakes === 1` at the end.
  - `src/server/toyWorkshop.test.ts` `openToys`/`fixed`: `mistakes` is taken out of `rest` and returned next to the open toys; new check: over the room views it never goes down, grows exactly once, by one, and in the view where the wrong note is answered: on Normal the view where all toys go dark after the wrong note, on Easy a view in which nothing else changes, on Hard the view after the seventh note (the `''` after index 6 of `PLAYED.hard`). Everything else of `fixed()` stays.
  - Code: `toy-workshop.json`, the rules of the table above.
- [x] 6. **The Clock Tower counts a wrong crank** (40) — criteria 10, 12. Commit `feat(036): a wrong crank counts as a mistake`.
  - `clock-tower.test.ts`, new: "marks exactly the crunches as mistakes on %s" (rules of `crank` whose message starts with „Zgrzyt!”, counts 1 / 3 / 1). "turned by %s starts the tower only with three right clocks": every setting at every time checks `play.game.mistakes` is 0 for `RUNNING` and 1 otherwise (the game is reset in the loop, verified).
  - `rooms.test.ts`: "uses the effect mistake only in the Toy Workshop and the Clock Tower" over every room file and level.
  - `src/server/clockTower.test.ts` `fixed`: `mistakes` out; it grows exactly once, at the wrong attempt (`attempts[0]`), and nowhere else.
  - Code: `clock-tower.json`.
- [x] 7. **The count over a real WebSocket** (45) — criteria 8, 11. Commit `test(036): the count of mistakes on the server`.
  - `src/server/mistakes.test.ts` (helpers of `testPlayers.ts`, `testServer.ts`): in the test adventure (cellar, hall): two wrong codes → the TV gets `mistakes` 1 and 2, Kuba nothing; a TV opened later gets 2 at once; the right code opens the safe, still 2; the next room opens with 0; after the last room and „Zagraj jeszcze raz” the first room opens with 0; a saved game played on starts with 0 (with the saves helper of `savedGame.test.ts`).
  - Should pass at once after steps 2–4; it is the integration test the workflow asks for.
- [x] 8. **The cue function** (60) — criteria 1–6, 13–16, 18 (unit). Commit `feat(036): the TV knows which sound a change makes`.
  - `soundCues.test.ts`, views built from a small `TvRoomView` helper:
    - a step of one elf → `[step]`; three elves step in one view → one `step`; return from a nap, leaving the floor, a refused step (same tile) → nothing (1, 2);
    - a `safe` or `door` that opens → its cue once; a `valve`, `drawers`, `book`, `crate` that opens or moves → nothing; an open door in both views → nothing (3);
    - `before === null`, a `map` before, a view of another room before, and a first view in which the safe is already open → `[]` (4);
    - `room` → `roomDone` with `hasNextRoom` → `[roomDone]`; with `ending` → `[finale]` and no `roomDone`; without either → `[]` (5);
    - a dark view: a door that opens outside the light → nothing, inside → `door`; an elf that steps in the dark → `step` (6);
    - one toy opens → `toy` with its sign, for each of the four; one shining, all four after → `[concert]` without `toy`; all go dark → `[]`; with `mistakes` + 1 → `[mistake]` only (13–15);
    - every cue depends only on drawn fields: the same pair of views with different `id`s of the room objects, other room names and other `elapsedMs` gives the same cues (16);
    - `bigClock` `undefined` → `sun` → `[strike]`; `sun` → `star` → `[strike]`; the same sign → nothing; the `valve` opens with a `bigClock` in the view → `[chime]`, without one → nothing (18);
    - a view with a step, a door and a mistake → exactly one of each.
- [x] 9. **Gate and state** (30) — criteria 1, 17, 19 (unit). Commit `feat(036): when steps, bonks and ticking may sound`.
  - `cueGate.test.ts`: steps at 0, 50, 79, 80, 200 ms → played at 0, 80, 200; bonks at 0, 500, 999, 1000 → 0 and 1000; other kinds are never dropped; `last` is a new object only when something played.
  - `soundState.test.ts`: `isTicking` true in a room with a `bigClock` that has a sign; false with a clock without a sign, with `roomDone`, while `disconnected` or `connecting`, in the lobby and on the map (17). `musicShouldPlay` false with `sound` other than `on`, with `musicOn: false`, and on a `roomDone` view with `ending`; true in the lobby, a room, `roomDone` with a next room and the map (19, 20). `soundLine`: `locked` → the request; `starting`, `none`, `on` → ''; a note → its text, also while locked; both languages.
- [x] 10. **Sounds as data** (60) — criteria 7, 13, 18 (unit). Commit `feat(036): the sounds of the TV as notes`.
  - `notes.test.ts`: `frequencyOf('A4') === 440`, `'C4'` ≈ 261.63, `'G#4'`, `'B4'`; an unknown name throws.
  - `recipes.test.ts`: every cue but `finale` has a recipe; every note has `seconds > 0`, `0 < gain ≤ 0.35`, `attack < seconds`, a finite length; at most 6 oscillators sound at once inside one recipe; the step is the quietest recipe but louder than the music peak, and every sound has a note of at least 350 Hz above that peak (changed on 2026-12-22 after Bartosz listened: the first version was too quiet for a TV speaker); the four toys differ in wave or filter, and their base pitches are C3, A4, D5 + G5, E5, all pentatonic (13); the chime has four notes of four different pitches (18); the strike is one note group; the jingle lasts 1.5–2.5 s; **nothing counted**: no recipe has three or more notes in a row of the same wave and pitch at equal gaps (helper `equalRuns(notes)`), which also holds for `concertTune.ts` (drum C3/G2 alternate).
  - `concertTune.test.ts`: lasts 4 s ± 0.25; uses all four toy timbres; is the same object on every call (no level, no state).
- [x] 11. **The engine** (60) — criterion 7 (unit with a fake output). Commit `feat(036): a small synthesizer for the TV`.
  - `testOutput.ts`: a fake `SoundOutput` with a settable clock; records every `play` as `{ notes, at, bus, endsAt, stoppedAt }`; `soundingAt(t)` counts what sounds at time `t`.
  - `effects.test.ts`: 20 cues of different kinds within 0.1 s → never more than 6 effects sounding, and the first ones are stopped first (oldest first); with 2 music sounds playing → never more than 8 in all; nothing is played and nothing is queued while `isRunning()` is false, and after unlocking only new cues play; one `play` per kind per call.
  - `webAudioOutput.test.ts`: `createWebAudioOutput({})` is `null`; with a minimal fake `AudioContext` class (state `suspended`, `resume` spy, `createBuffer`, `createGain`): `isRunning()` false, `unlock()` calls `resume`, the noise buffer is created exactly once even after 50 `play` calls. The nodes themselves are checked in the browser (step 18, real Chromium).
  - Code: `soundOutput.ts`, `testOutput.ts`, `effects.ts`, `webAudioOutput.ts`. Not wired yet.
- [x] 12. **Effects and ticking on the TV** (45) — criteria 1–7, 17, 18, 25. Commit `feat(036): the TV plays its effects`.
  - `ticker.test.ts` (`vi.useFakeTimers()`): `update(true)` ticks at once and then every 1000 ms, alternating tick and tock; `update(false)` stops at once; `update(true)` twice does not double the ticks (17).
  - `tvModel.test.ts`: `sound` starts `starting`; `withSound` changes it; the other fields are untouched.
  - Code: `main.ts` creates the output, `effects`, `ticker`; in `onMessage`, for a `tvView`, `effects.play(soundCues(model.game, msg), performance.now())` with the game **before** `applyMessage`; after every model change `ticker.update(isTicking(model))`; `pointerdown` (capture) and `keydown` on `window` call `output.unlock()`; `statechange` and the 500 ms grace set `sound`. Phaser config gets `audio: { noAudio: true }` (verified in Phaser's `AudioConfig` type).
  - Test: `npm run check`; then `npx playwright test lobby room safe language` (the TV still works; sound locked in E2E from step 15 on, and here as Chromium decides).
- [x] 13. **The carol and its player** (60) — criteria 19, 20 (unit). Commit `feat(036): Silent Night in the background`.
  - `carol.test.ts`: the melody has 24 bars of 6 eighths (sum 144), the bass 24 entries of 6; every name is known to `frequencyOf`; the melody starts G4 A4 G4 E4 and ends C4.
  - `musicPlayer.test.ts` (fake output, fake timers): `want(true)` schedules the first note 1 s later on the audio clock and never more than 1.5 s ahead; melody and bass never overlap themselves, so at most 2 music sounds at once; after the last note the next round starts `pauseSeconds` later; `want(false)` calls `fadeMusic(0, 1.5)` and schedules nothing more; `want(true)` again starts from the first note; `want(true)` twice changes nothing.
  - Code: `carol.ts`, `musicPlayer.ts`; `main.ts`: after every model change `music.want(musicShouldPlay(model))`.
- [x] 14. **The key M** (45) — criteria 21, 22 (unit). Commit `feat(036): M mutes the music`.
  - `musicKey.test.ts` (like `languageKey.test.ts`): `m`, `M` yes; `n`, `Enter`, `''` no; with `repeat`, Ctrl, Alt, Meta no.
  - `tvKeys.test.ts`: L switches the language whatever the sound; M toggles the music only when `sound === 'on'`; M while `locked`, `starting` or `none` → `music: false` (the key that unlocks never mutes); Ctrl+M, a held M → nothing.
  - `musicSetting.test.ts` (like `languageSetting.test.ts`): starts on; `toggle` stores `off`/`on` under `music-tv`; a stored `off` is read back; a throwing storage → on, and `toggle` still works for the page.
  - `tvModel.test.ts`: `withMusic(model, false, 1000)` → `musicOn: false`, note until 3000; `withoutOldMusicNote` at 2999 keeps it, at 3000 clears it.
  - Code: `musicKey.ts`, `tvKeys.ts`, `musicSetting.ts`, `tvModel.ts`; `main.ts` uses `keyMeaning` instead of `isLanguageKey` alone, and a timer for the note.
- [x] 15. **The lines on the TV** (60) — criteria 21, 23, 24 (unit, E2E of the existing suite). Commit `feat(036): the TV asks for a click to turn on the sound`.
  - `strings.ts`: `soundLocked` „Kliknij albo naciśnij klawisz, żeby włączyć dźwięk.” / "Click or press a key to turn on the sound."; `musicKey` „M: muzyka” / "M: music"; `musicOff` „Muzyka wyłączona” / "Music off"; `musicOn` „Muzyka włączona” / "Music on" (`tests/tooling/translations.test.ts` checks both languages).
  - `lobbyView.test.ts`: `soundLine` and `musicKey` for `none` (both empty), `locked` (request + key), `on` (key only), with a note (note); in English. `roomView.test.ts`, `factoryView.test.ts`, `endingView.test.ts`: `soundLine` in each; `sameTexts` and `sameFactory` are false when only `soundLine` differs.
  - Code: the views, `addSoundLine` in `sceneParts.ts`, the four scenes, `mirror.ts`.
  - `playwright.config.ts`: `launchOptions.args` = `['--enable-gpu', '--autoplay-policy=document-user-activation-required']`, so every existing E2E test runs with sound locked until something is clicked (criterion 25 as written).
  - Test: `npm run check`; then **all** E2E files. Any existing test that compares the full list of drawn or mirrored texts now sees the line: it is extended with the line, never relaxed (_not verified_ that one exists; `fonts.spec.ts` and `hud.spec.ts` are the candidates).
- [x] 16. **The finale** (30) — criterion 19 (unit). Commit `feat(036): sleigh bells and a fanfare at the end`.
  - `recipes.test.ts`: `finaleNotes()` has bell notes only in [0, 8) s and fanfare notes only from `FLIGHT_MS / 1000`; the gaps between shakes are never three equal in a row; the bells get quieter towards 8 s; the fanfare ends before 10 s.
  - `soundState.test.ts` already covers the silent music from the first `roomDone` with `ending` until the lobby (`model.game === null`); one more case: a TV reloaded into the ending → no `finale` cue (`before === null`) and no music.
  - Code: `finaleNotes()` in `recipes.ts`, `recipeFor('finale')`.
- [x] 17. **Vibration** (45) — criteria 26–29 (unit). Commit `feat(036): the phone buzzes when something only for you appears`.
  - `vibration.test.ts`: true for a new `toast.number`, a text and a code toast alike; a close-up from `null`; another `look` or `title`; an item with a label from empty hands; false for the first view (`before.view === null`), the first view after a rejoin (`before.joining`), a view off the pad (lobby, `chooseElf`, `done`, `onTheWay`), a new `nearby`, a new `action`, a wrong code (`wrongCodes` + 1), a typed digit (only `entry`), the same toast again (same `number`), an item without a label, the toast hidden by the phone (only `model.toast`).
  - `phoneSession.test.ts` (fake socket, fake timers, `vibrate` spy): a `phoneView` with a new message → `vibrate(50)` once; a second one 299 ms later → no call; 300 ms later → one more; the first `phoneView` after `welcome` → no call; without `vibrate` in the options the same messages throw nothing.
  - Code: `vibration.ts`, `phoneSession.ts`, `main.ts`.
- [x] 18. **E2E on the TV** (60) — criteria 7, 21–25. Commit `test(036): sound on the TV in a real browser`.
  - `tests/e2e/sound.spec.ts` (policy from the config: a gesture is needed):
    - **the line** (23): an open TV shows `tv-sound-line` „Kliknij albo naciśnij klawisz, żeby włączyć dźwięk.”; after `L` it is in English (that key also unlocks, so: first check the Polish line, then `page.keyboard.press('l')`, and check the English line is gone because the key turned the sound on; a second TV page checks the English line after `localStorage` language `en` was set before loading). A click on the page → the line is empty and stays empty for 2 s; `tv-music-key` „M: muzyka”.
    - **M** (21, 22): after the click, `M` → „Muzyka wyłączona” for about 2 s (visible at once, gone after 2.5 s), `tv-music-key` `data-music="off"`; `M` again → „Muzyka włączona”; `Control+M` and `keyboard.down('m')` twice (the second one a repeat) change nothing more; a reload → `data-music="off"`, the unlock line again; the first `M` only unlocks (`data-music` stays `off`, no note); the next `M` → „Muzyka włączona”.
    - **no Web Audio**: a TV page with `delete window.AudioContext` in an init script shows no line and no „M: muzyka”, and has no page errors.
  - `tests/e2e/sound-allowed.spec.ts`, top-level `test.use({ launchOptions: { args: ['--enable-gpu', '--autoplay-policy=no-user-gesture-required'] } })` (a worker option cannot be changed inside a `describe`):
    - **never the line** (24): the lobby for 3 s, `tv-sound-line` stays empty (polled every 100 ms).
    - **a short game with sound** (7, 25): an init script counts `new AudioContext` calls; `startedPair`, Ola walks to the safe (steps), types a wrong code (bonk), the right code (safe), goes out (jingle); then exactly one `AudioContext` was made (Phaser has none), and `expectNoProblems` on the TV and both phones.
- [x] 19. **E2E of the vibration** (45) — criteria 26, 27, 29. Commit `test(036): vibration on real phones`.
  - `tests/e2e/vibration.spec.ts`, shared server, `startedPlayers(browser, tv, [Ola strongman, Kuba tiny, Ada keenEar], beforeStart)`; `beforeStart` replaces `Navigator.prototype.vibrate` on Ola's and Kuba's pages with a recorder (`window.vibrations`) and deletes it on Ada's page:
    - after Start: no calls; Ola walks to the safe: none ("Next to you" changes);
    - Ola opens the keypad with the Magnifier: Ola `[50]` once, Kuba none;
    - after 400 ms Ola types `0000` and OK (a wrong code) and digits: still one call;
    - Ola closes, Kuba presses Action at his place (a message): Kuba `[50]`, Ola still one;
    - Ada presses Action: her message is on the screen, no page error;
    - `expectNoProblems` on all pages.
- [x] 20. **Breakages and the full run** (30) — no commit; results into the night log. All E2E files with nothing else running; then each breakage below by hand, once, and back.
- [x] 21. **Documents** (45). Test: `npm run check` (`tests/tooling/familyGuide.test.ts` counts the points of both guides). Commit `docs(036): sound, music and vibration in the documents`.
  - `GDD.md`: a new section "8a. Sound and vibration" (what plays when, the toys, the carol and M, the click, the vibration, "sound follows the picture"); open question 9 is answered there and marked answered with a link.
  - `ARCHITECTURE.md`: `GameState.mistakes`, the effect `mistake` in the list of effects ("today `message`, `setFlag`, …"), a short section "Sound" (cue function from two views, notes as data, one `AudioContext`, Phaser without audio, vibration on the phone), `src/client/tv/sound/` in the table of modules.
  - `PROTOCOL.md`: `mistakes` in the `tvView` fields (with `room`), a paragraph on its meaning, and "Who gets what": after a wrong code also `tvView`.
  - `content/rooms/README.md`: a row `mistake` in the table of effects ("counts one public mistake; only where the family should hear it"), the note on the Hard flag of the same name.
  - Family guide, one new point in „## Gdy coś nie działa” / "## When something does not work": „Jeśli telewizor milczy, kliknij raz w jego stronę albo naciśnij klawisz. Klawisz M wycisza muzykę.” / "If the TV is silent, click its page once or press a key. The M key mutes the music." (M not in bold: the guide test allows only phone strings, F11 and `family-night.cmd` in bold).
  - `src/client/tv/README.md` (the sound folder), `src/client/phone/README.md` (`vibration.ts`), `tests/e2e/README.md` (the three files, the autoplay flag).
  - `docs/backlog/BACKLOG.md`: S-26 status as the workflow says for the end of implementation, link to this plan.

### Breakages

| Breakage                                           | Must be noticed by                                                              |
| -------------------------------------------------- | ------------------------------------------------------------------------------- |
| a right code also counts                           | `reduceGame.test.ts`; `mistakes.test.ts`                                        |
| the count kept into the next room                  | `nextRoom.test.ts`; `mistakes.test.ts`                                          |
| `{ "type": "mistake" }` removed from one Easy rule | `toy-workshop.test.ts` "marks exactly the wrong notes"                          |
| `mistake` added to a Hard „Gra! …” rule            | `toy-workshop.test.ts`; `src/server/toyWorkshop.test.ts` (count before the end) |
| `mistakes` sent with `roomDone`                    | `tvView.test.ts`                                                                |
| a step played for a return from a nap              | `soundCues.test.ts`                                                             |
| cues for a first view                              | `soundCues.test.ts`                                                             |
| a door in the dark plays                           | `soundCues.test.ts`                                                             |
| steps gate 50 ms                                   | `cueGate.test.ts`                                                               |
| effects queued while locked                        | `effects.test.ts`                                                               |
| pool of 7                                          | `effects.test.ts`                                                               |
| drum of the concert C3 three times in a row        | `concertTune.test.ts` / `recipes.test.ts` (`equalRuns`)                         |
| M toggles while locked                             | `tvKeys.test.ts`; `sound.spec.ts` (first M after a reload)                      |
| Phaser audio not switched off                      | `sound-allowed.spec.ts` (two `AudioContext`s)                                   |
| vibration on a new `nearby`                        | `vibration.test.ts`; `vibration.spec.ts`                                        |
| throttle 200 ms                                    | `phoneSession.test.ts`                                                          |

### Criteria

| Criterion | Step(s)    | Test                                                                                                     |
| --------- | ---------- | -------------------------------------------------------------------------------------------------------- |
| 1, 2      | 8, 9       | `soundCues.test.ts`, `cueGate.test.ts`                                                                   |
| 3, 4, 6   | 8          | `soundCues.test.ts`                                                                                      |
| 5         | 8          | `soundCues.test.ts`                                                                                      |
| 7         | 8, 11, 18  | `soundCues.test.ts` (one per kind), `effects.test.ts` (fake output), `sound-allowed.spec.ts`             |
| 8         | 2, 4, 7, 8 | `reduceGame.test.ts`, `tvView.test.ts`, `safe.test.ts`, `mistakes.test.ts`, `soundCues.test.ts`          |
| 9         | 3          | `rules.test.ts`, `reduceGame.test.ts`                                                                    |
| 10        | 5, 6       | `toy-workshop.test.ts`, `clock-tower.test.ts`, `src/server/toyWorkshop.test.ts`, `clockTower.test.ts`    |
| 11        | 2, 7       | `gameState.test.ts`, `nextRoom.test.ts`, `savedGame.test.ts`, `mistakes.test.ts`                         |
| 12        | 4–6        | existing frame tests (`safe.test.ts`, `items.test.ts`, `familyAdventure.test.ts`, room tests) stay green |
| 13–16     | 8, 10      | `soundCues.test.ts`, `recipes.test.ts`; review of `soundCues.ts`; **playtest** (13)                      |
| 17        | 9, 12      | `soundState.test.ts`, `ticker.test.ts`                                                                   |
| 18        | 8, 10      | `soundCues.test.ts`, `recipes.test.ts`                                                                   |
| 19        | 9, 16      | `soundState.test.ts`, `recipes.test.ts`; **playtest**                                                    |
| 20        | 13         | `musicPlayer.test.ts`; **playtest**                                                                      |
| 21        | 14, 18     | `musicKey.test.ts`, `tvKeys.test.ts`; `sound.spec.ts`                                                    |
| 22        | 14, 18     | `musicSetting.test.ts`; `sound.spec.ts`                                                                  |
| 23, 24    | 15, 18     | view tests; `sound.spec.ts`, `sound-allowed.spec.ts`                                                     |
| 25        | 15, 20     | the whole existing E2E suite under `document-user-activation-required`; all playthroughs                 |
| 26–28     | 17         | `vibration.test.ts`, `phoneSession.test.ts`                                                              |
| 29        | 17, 19     | `phoneSession.test.ts`; `vibration.spec.ts` (Ada without `vibrate`)                                      |
| 30–33     | –          | **playtest**                                                                                             |

### Existing tests

- **Changed on purpose** (the spec makes the TV see wrong codes): `src/server/safe.test.ts` "answers every wrong code only on this phone, also the same one again" and the wrong-code part of `src/server/roomTime.test.ts` "starts at 0 and costs no message while nothing changes on the TV" (step 4). Each keeps what it protected (the phone's answer; no TV message for a phone-only change) and gains a check of the new TV message.
- **Made stronger**: `reduceGame.test.ts` lines 720–723 (`mistakes` too); `toy-workshop.test.ts` explore and "comes back" tests (the count at every press); `clock-tower.test.ts` crank loop; `src/server/toyWorkshop.test.ts` and `clockTower.test.ts` `fixed()`: `mistakes` leaves the "always the same" comparison and gets its own, stricter sequence check.
- **Mechanical**: `mistakes: 0` in literal `GameState`s and room views (`tsc` finds them).
- **Unchanged and must stay green**: `gingerbreadKitchen.test.ts` and `runeLibrary.test.ts` `fixed()` (their solvers type only right codes, verified, so `mistakes` stays 0); every frame test; every E2E file.

## Risks and questions

### Where the spec looks wrong or cannot be met as written

The spec is not changed.

1. **"another object's close-up replaces the open one"**: `phoneView.closeUp` has no object id (verified: `{look, open, title, lines, digit, helper, keypad}`), and the spec forbids changes of the phone messages. The plan uses "another `look` or another `title`". A same-object close-up whose title changes because another player set a flag (e.g. the door opens) also buzzes once; two objects with the same look and title replacing each other do not. Decision 9.
2. **"At most 8 sounds at once"** does not say whether the music counts. The plan counts it: 6 effects + 2 music lines. Decision 10.
3. **Criterion 25** ("sound that never turns on … the existing E2E pass as before") depends on Chromium's autoplay default, which Playwright does not set (verified: no `autoplay-policy` in `playwright-core`; it adds `--mute-audio`). The plan sets `document-user-activation-required` for the whole suite so that criterion 25 is tested as written. Decision 19.
4. **The ending after a reload**: "nothing is heard on the first view" and "the ending scene begins" disagree for a TV reloaded into the ending. The plan plays nothing then (first view). Decision 8.
5. **"The crank turns golden"**: the crank is an object of look `valve` with `openWhen: towerOn` (verified); the TV knows it only as a `valve` that opens in a room with a `bigClock`. Valves elsewhere stay silent, as the spec wants.
6. **A wrong note on Easy** („Jeszcze nie teraz…”) did not change the TV view before; now it does, by the count only. This is what the spec asks (the bonk), and on Hard nothing changes before the end.

### Decisions

Every choice was taken by Claude in night mode on 2026-12-22 with the recommended option, to be confirmed by Bartosz. ⚠️ = risky or harder to reverse.

| #     | Question                                 | Options                                                                                                                                                                                                                                                                                                                                                  | Chosen | Why                                                                                                                                        | Cost to change later               |
| ----- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| 1 ⚠️  | How the TV learns of a mistake           | a) public count in the room view, b) a one-off message, c) per player, d) derive on the TV                                                                                                                                                                                                                                                               | a      | spec answer 1; a snapshot, survives a reload, says nothing but "some mistake" (ADR 0005)                                                   | medium: protocol, two rooms, tests |
| 2 ⚠️  | `PROTOCOL_VERSION`                       | a) stays 0, b) 1                                                                                                                                                                                                                                                                                                                                         | a      | "version 0, draft"; every field since S-41 was added without a bump; TV and server always come from one build                              | one line + one test                |
| 3     | Count in `roomDone` too?                 | a) only `scene: 'room'`, b) also `roomDone`                                                                                                                                                                                                                                                                                                              | a      | the spec names the open room; nothing can go wrong after the end                                                                           | small                              |
| 4     | Where the effect goes in a rule          | a) last effect, b) first                                                                                                                                                                                                                                                                                                                                 | a      | reads as "…and it was a mistake"; no effect in these rules ends a rule early                                                               | none                               |
| 5     | The Hard flag `mistake` vs the effect    | a) both stay, documented, b) rename the flag                                                                                                                                                                                                                                                                                                             | a      | renaming touches spec 029's content and tests for nothing; separate namespaces                                                             | small                              |
| 6 ⚠️  | Two server tests that assert a silent TV | a) change them on purpose, keeping what they protect, b) keep and skip                                                                                                                                                                                                                                                                                   | a      | the spec makes the TV see wrong codes; never skip a test                                                                                   | none                               |
| 7     | Changes after a reconnect                | a) play the diff of the old and the new view, b) treat as a first view                                                                                                                                                                                                                                                                                   | a      | it is not a reload; the TV draws the change at that moment, and one cue per kind keeps it short                                            | one line                           |
| 8     | Finale after a reload into the ending    | a) nothing (first view), b) bells and fanfare                                                                                                                                                                                                                                                                                                            | a      | "nothing is heard on the first view of a room"                                                                                             | one line                           |
| 9     | "Another object's close-up" on the phone | a) another `look` or `title`, b) add an object id to `phoneView`, c) only `null` → close-up                                                                                                                                                                                                                                                              | a      | no protocol change (spec), catches the real case of Action opening a neighbour's close-up                                                  | one function                       |
| 10    | What the 8 sounds include                | a) 6 effects + 2 music lines, b) 8 effects + music apart, c) one pool of 8 for all                                                                                                                                                                                                                                                                       | a      | 8 in all, as written; the music is never cut by steps                                                                                      | one constant                       |
| 11    | Effects while sound is locked            | a) dropped, b) queued                                                                                                                                                                                                                                                                                                                                    | a      | a suspended context would play the whole queue at once on the click                                                                        | none                               |
| 12    | Where the sound code lives               | a) `src/client/tv/sound/`, b) flat in `src/client/tv/`                                                                                                                                                                                                                                                                                                   | a      | 14 files with one theme; the TV folder already has over 100                                                                                | a move                             |
| 13    | How sounds are described                 | a) notes as pure data + one Web Audio adapter, b) code per sound on `AudioContext`                                                                                                                                                                                                                                                                       | a      | testable without audio, reviewable for "nothing counted"                                                                                   | medium                             |
| 14    | Pitches of the toys                      | C major pentatonic: drum C3, duck A4 ↑ C5, train D5 + G5, bear E5                                                                                                                                                                                                                                                                                        | –      | four clearly different registers and timbres; any melody of the room is pleasant                                                           | data                               |
| 15    | The concert tune                         | the 4-s phrase above                                                                                                                                                                                                                                                                                                                                     | –      | merry, all four toys, the drum alternates two pitches so nothing is counted                                                                | data                               |
| 16    | Tempo and loop of the carol              | eighth 0.3 s (~43 s), pause 6 s, triangle + one sine bass note a bar                                                                                                                                                                                                                                                                                     | –      | slow and quiet enough to talk over                                                                                                         | data                               |
| 17    | Music after M on or after the lobby      | a) from the first note after 1 s, b) resume where it stopped                                                                                                                                                                                                                                                                                             | a      | simplest scheduler; nobody notices                                                                                                         | small                              |
| 18    | Without Web Audio                        | a) no line, no „M: muzyka”, M does nothing, b) show the key anyway                                                                                                                                                                                                                                                                                       | a      | a key that does nothing should not be offered                                                                                              | small                              |
| 19 ⚠️ | Autoplay in E2E                          | a) `document-user-activation-required` for all, `no-user-gesture-required` in one file, b) leave to Chromium                                                                                                                                                                                                                                             | a      | deterministic, and criterion 25 is tested as written                                                                                       | one line in the config             |
| 20    | One audio context                        | a) Phaser `audio: { noAudio: true }`, b) give Phaser our context                                                                                                                                                                                                                                                                                         | a      | Phaser's sound is not used at all                                                                                                          | one line                           |
| 21 ⚠️ | When the context is created              | a) at page load, with a 500 ms grace before the line, b) only after the first gesture                                                                                                                                                                                                                                                                    | a      | only (a) can know that sound is allowed at once (criterion 24); Chrome logs a warning (not an error) for a blocked context, _not verified_ | small: fallback in "Risks"         |
| 22    | Ticking                                  | a) `setInterval` 1 s, tick/tock alternate, b) scheduled on the audio clock                                                                                                                                                                                                                                                                               | a      | simplest; a second of drift is inaudible                                                                                                   | small                              |
| 23    | Where the phone throttles                | a) in `phoneSession` with `Date.now()`, b) in `main.ts`                                                                                                                                                                                                                                                                                                  | a      | the session already sees `model` and `next` and is tested with a fake clock                                                                | small                              |
| 24    | The music setting                        | localStorage `music-tv`, `on`/`off`, default on                                                                                                                                                                                                                                                                                                          | –      | like `language-tv`                                                                                                                         | none                               |
| 25    | Place of the lines                       | in a room, on the map and in the ending centred at y 704, size 16, in `muted`; in the lobby (changed in the implementation) above the tagline at y 24, size 18, „M: muzyka”, or instead of it the request or the note (the margins under both columns belong to the F11 reminder and the level alone, in `soft`: `full-screen.spec.ts`, `lobby.spec.ts`) | –      | covers nothing; the room strip ends at 696                                                                                                 | layout                             |
| 26    | The note and the request together        | the note wins for its 2 s                                                                                                                                                                                                                                                                                                                                | –      | the note can only come after the sound is on                                                                                               | none                               |
| 27    | Where in the family guide                | a new point in "When something does not work", M not bold                                                                                                                                                                                                                                                                                                | –      | fits the section; the guide test allows no other bold word                                                                                 | text                               |
| 28    | How many rules get `mistake`             | 42 (Toy Workshop 18/12/7, Clock Tower 1/3/1), by their message                                                                                                                                                                                                                                                                                           | –      | exactly the spec's list; a data test guards every level                                                                                    | data                               |

### Risks

- **Chrome's message for a blocked `AudioContext`** is expected to be a console warning; `expectNoProblems` counts only errors (verified in `tests/e2e/pages.ts`). If it is an error in this Chromium, step 15's full E2E run shows it at once; the fallback is to create the context in the first gesture and read `navigator.userActivation.hasBeenActive` plus a probe context only when `navigator.getAutoplayPolicy?.('audiocontext')` says `allowed` (decision 21 b), logged as a deviation.
- **The initial state of the context** may be `suspended` for a moment even when sound is allowed (_not verified_ in Chromium); the 500 ms grace hides that. If `sound-allowed.spec.ts` sees the line, the grace grows, not the test's patience.
- **`test.use({ launchOptions })` inside a `describe`** is refused by Playwright for worker options, so the allowed policy has its own file.
- **Existing E2E tests that read every drawn text** may now see the request line on the TV; they are extended with it (step 15).
- **Server tests that read the TV in order after a wrong code** now get one more `tvView`; found in step 4 by the full server run.
- **Performance on the Christmas laptop** (criterion 30): the scheduler runs every 250 ms and the ticker every second; nothing runs per frame. Only the playtest shows the real cost.
- **A phone reloaded mid-game** has not been tapped yet, so Chrome blocks its first `navigator.vibrate` with an "intervention" message; harmless, and it happens before any tap only.
- **A tab in the background** throttles timers to once a second: the music may stutter there; the TV page is in front during play.
- **The toy pitches and the concert** may sound worse than on paper; the data is in two files and the tests check structure, not taste. Playtest (criteria 13, 32).

### Open questions

None for the spec. Decisions 1, 2, 6, 19 and 21 are the ones Bartosz may want to see first.

## ADR

Needed? **Yes.** `docs/architecture/adr/0005-public-mistake-count.md` – "A public count of mistakes in the TV view, and the room effect `mistake`", status `Proposed` (night mode rule 4). It decides that `PROTOCOL_VERSION` stays 0. Web Audio is part of the browser, so there is no new dependency and no ADR for it.
