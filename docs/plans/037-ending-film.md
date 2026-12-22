# Plan 037. The ending film

- Spec: docs/specs/037-ending-film.md (story S-52)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-22) – to be confirmed by Bartosz
- Branch: night/2026-12-22 (night mode, rule 1; otherwise feat/037-ending-film)

_Verified_ means read in the code or run on 2026-12-22. _Not verified_ means expected, and checked in the step that names it.

## Approach

**One number decides everything: `TvModel.filmStartedAt`.** `applyMessage` (`src/client/tv/tvModel.ts`) already sees the view before, the new view and `now`, and already keeps `openedAt` in the same way. When an open room is replaced by its end with an `ending`, it writes down `now` (`performance.now()` of the TV page). The picture, the music, the bells, the fanfare and the mirror all count from this number, and nobody else has a clock of the film. Phaser's own `time` is not used.

**The film is a scene of its own, `FilmScene`.** `tvScreen` gives a `FilmView` (`scene: 'film'`) while `filmStartedAt` is set, and the `EndingView` of today when it is `null`. So the results stay a picture in which nothing moves, and `EndingScene` only loses its flight.

**The whole picture is one pure function**, `filmFrame(ms, elfCount)`: a list of things with place, size, angle and visibility. The scene makes all drawings once and then only applies this list. The tests ask the same function, so the numbers of the spec (40 things, no overlaps, chimneys, the moon) are checked without Phaser.

**The phone gets one optional field**, `film: true`, and hides its button with a timer in `phoneSession.ts`, which works like the one of the toast.

### When there is a film (TV)

```ts
// src/client/tv/tvModel.ts
/** When the film began, on the clock of `applyMessage`; `null` = no film, so an ending shows its results. */
readonly filmStartedAt: number | null;

function filmStart({ game, filmStartedAt }: TvModel, view: TvView, now: number): number | null {
  if (view.scene !== 'roomDone' || view.ending === null) return null;
  const isLive = game?.scene === 'room' && game.room.id === view.room.id;
  return isLive ? now : filmStartedAt;
}

/** The same model until the film is over. */
export function withoutOldFilm(model: TvModel, now: number): TvModel;
```

| Situation                                    | What happens                                                                                                                                                        |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the last room ends                           | `room` → `roomDone` with `ending`: the film starts at `now`                                                                                                         |
| page opened or reloaded in the ending        | `game` was `null`: stays `null`, results at once                                                                                                                    |
| connection lost in the film                  | `applyStatus` does not touch the number; the view after the reconnect follows a `roomDone`, so the number stays                                                     |
| connection lost before the end, page open    | the old `room` view is still in the model, so the film starts with the reconnect                                                                                    |
| another view in the film (host changes, nap) | `roomDone` after `roomDone`: the number stays                                                                                                                       |
| the same after the film                      | the number is `null` and stays `null`; no second film                                                                                                               |
| L, M, another window size                    | the model keeps the number; a scene that is made again reads the clock and is at the right moment                                                                   |
| the lobby opens                              | `lobbyInfo` sets `null`; the next ending starts a new film                                                                                                          |
| the TV saw only the map, never the last room | results at once, as the spec says "when the TV has shown the last room". This is also what `tests/e2e/fonts.spec.ts` does (map, then ending), so it stays unchanged |

`main.ts` gets `waitForFilm()`, built like `waitForFeedings()`: a timeout to the next moment of `nextFilmChange(ms)` (every shot, the wishes, the end), then `withoutOldFilm` and `refresh()`. When the browser fires a timeout a little early, the function finds the same moment again and waits the rest. A late timer (background tab) does no harm: `FilmScene` stays on the last picture until the results come.

### The times

```ts
// src/shared/game/film.ts – the only thing the TV and the phone share
/** How long the ending film lasts; the TV shows the results and the phones their button after it. */
export const FILM_MS = 26_000;

// src/client/tv/film/filmTimes.ts
export type Shot = 'goodbye' | 'presents' | 'takeOff' | 'roofs' | 'christmas';
export const SHOTS: readonly { readonly shot: Shot; readonly from: number }[];
export const TAKE_OFF_MS = 10_500;
export const WISHES_MS = 22_000;
export function shotAt(ms: number): Shot | 'results'; // before 0 = the first shot, from FILM_MS on = results
export function curtainAt(ms: number): number; // how dark the fade is, 0–1
export function nextFilmChange(ms: number): number | null;
```

All times are from the start of the film, in seconds.

| Shot        | From | To   | What moves when                                                                                                                                                                                                           |
| ----------- | ---- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 goodbye   | 0    | 6    | 0–0.25 out of the dark; 0.5–0.9 Santa appears in the open door; 0.9–4.8 he walks to the sleigh with the sack; elves wave from 0 to 10.5                                                                                   |
| 2 presents  | 6    | 10.5 | the same picture goes on, no cut; present `i` (0–7) starts at 6.2 + 0.33 · i and flies 0.7 (the last one lands at 9.21); the empty sack follows 9.0–9.6 as the sack of the sleigh; Santa hops 9.5–10.0 and sits from 10.0 |
| 3 take-off  | 10.5 | 16   | dark fade 10.25–10.75; the sleigh moves from the first moment of the shot; its box is over the middle of the moon from 14.2 to 14.7; one star every 0.09, each lives 1.5                                                  |
| 4 roofs     | 16   | 21.5 | dark fade 15.75–16.25; the sleigh crosses in 4.4 s; presents fall for 0.7 and land at 18.18, 19.04, 19.91 and 20.77; the windows get light in 0.3 after each landing                                                      |
| 5 christmas | 21.5 | 26   | dark fade 21.25–21.75; the sleigh only gets smaller, slower and slower; the wishes come at 22.0 (full after 0.3) and stay to the end: 4 s                                                                                 |
| results     | 26   | –    | a cut; the sky and the small sleigh are the same picture, so only the wishes give way to the texts                                                                                                                        |

The border 4/5 moves from 22 to 21.5 s (allowed: up to 1 s), so that the wishes, and the fanfare with them, come exactly at 22.0 on a picture that is already bright.

### The picture as a function

```ts
// src/client/tv/film/filmFrame.ts
export interface Sprite {
  /** The same in every frame of its shot: 'elf0', 'arm0', 'present3', 'star12' … */
  readonly id: string;
  readonly picture: FilmPicture; // which drawing; its size is in PICTURE_SIZE
  readonly x: number; // top left corner, in the layout of 1280×720
  readonly y: number;
  readonly scale: number;
  readonly angle: number; // only the arms turn
  readonly alpha: number; // 0 = not there now
}
/** Everything of the shot that may move, back to front. The same ids in the same order for the whole shot. */
export function filmFrame(ms: number, elfCount: number): readonly Sprite[];
export function boxOf(sprite: Sprite): Box;
```

`filmFrame` asks one small file for each place: `yard.ts` (shots 1 and 2), `takeOff.ts`, `roofs.ts`, `farewell.ts`. No state and no random numbers; whatever looks scattered comes from fixed tables or from the number of the thing.

**The yard, shots 1 and 2.** Factory on the left (x 60–470, door at x 345–435), the sleigh stands on the right from the first moment (box x 780–1230, y 385–520, scale 1.5). Two rows that never touch: Santa and the sleigh end above y 535, the elves (scale 1.3) are at y 558–660. Elf `i` of `n` has its middle at `640 − (n − 1) · 55 + 110 · i`, so two stand together in the middle (x 546–734) and six fit (x 326–954). `drawElf` stays as it is; the film adds one arm with a mitten for each elf, which turns by ±22° about once a second, each elf a little later than the one before. The body hops by 3 px.

**The take-off, shot 3.** Snow at the bottom, a moon of radius 170 at (880, 335). The middle of the sleigh (box 300×90) flies along the curve (230, 570) → (640, 560) → (1500, −60), with `t = u · (0.4 + 0.6u)`, `u = ms / 5500`. Calculated: it only goes right, passes 5 px from the middle of the moon, and has left the screen to the right at the end. Near the moon a dark copy of the sleigh in the same place gets visible over the colored one, so it is a dark shape on the moon and still seen against the sky. Star `k` is born at `k · 90 ms` behind the end of the sleigh, sinks a little, gets smaller and disappears in 1.5 s: at most 17 at once, from a fixed pool of 17.

**The roofs, shot 4.** Four houses at x 180, 490, 800 and 1110, chimneys 60 px to the right of them, wide enough for a present. The sleigh flies from x −320 with 0.36 px/ms at about y 120. A present leaves when the sack is above the chimney, falls straight down and ends in the middle of the chimney. Each house has dark windows in the still picture and one drawing with all its lit windows, which gets visible after the landing.

**Shot 5 and the results.** The background is `skyShapes()` of today. The sleigh starts at (60, 170) with scale 0.7 and ends at (560, 95) with scale 0.22, that is a box of 66×20 px: left of the moon, under the status (it ends at y 58) and far above `PICTURE_BOTTOM` = 330, where the texts begin. `EndingScene` takes the place from the same function at `FILM_MS`. The wishes are 110 px, bold, cream, centred at (640, 450) on the dark roofs.

**How many things move**, with 6 players, the whole cast of a shot counted, also what waits or has finished:

| Shot | Cast                                                                          | Sum |
| ---- | ----------------------------------------------------------------------------- | --- |
| 1, 2 | 6 elves, 6 arms, 8 presents, sack, Santa walking, Santa sitting, sleigh, fade | 25  |
| 3    | sleigh, its dark copy, 17 stars, fade                                         | 20  |
| 4    | sleigh, 4 presents, 4 lights, fade                                            | 10  |
| 5    | sleigh, wishes, fade                                                          | 3   |

### The scene and the cost

- `create()` makes everything at once: four containers with the still picture of a place (yard, moon, roofs, sky) and the cast of every shot. A change of shot only shows one container and hides the others, so nothing is made in the middle of the film. The wishes are a texture; they are made in `create()`, too, and again only for another language or picture size.
- `update()` reads `performance.now() − view.startedAt`, calls `filmFrame` and sets position, scale, angle and alpha. It clears and draws nothing. Hidden things are skipped by Phaser.
- _Verified in Phaser 4.3_ (`GraphicsWebGLRenderer.js`): a `Graphics` is drawn once by us, but its commands are turned into triangles again in every frame. Rooms and the ending of today work like this. So each still picture gets a budget of at most 150 shapes (the ending of today has fewer than 200 together with the sleigh), checked by a test. If the playtest is not smooth, the fallback is one texture for each still picture, made in `create()` for the size of the picture; it is not built in advance, because four Full HD textures also cost memory.
- No particles, filters, masks or shaders. The fade is one dark rectangle.

### Sound

```ts
// src/client/tv/sound/filmSounds.ts – data
export interface FilmSound {
  readonly at: number; // ms of the film
  readonly notes: readonly Note[];
}
/** The shakes of the bells from TAKE_OFF_MS to WISHES_MS, then the fanfare at WISHES_MS. */
export const FILM_SOUNDS: readonly FilmSound[];

// src/client/tv/sound/filmPlayer.ts
/** `clock` is the clock of `filmStartedAt`, in ms. */
export function createFilmPlayer(
  output: SoundOutput,
  clock: () => number,
): { follow(filmStartedAt: number | null): void };
```

- **One time source.** Every 250 ms, and at every `follow`, the player looks 1.5 s ahead, as `musicPlayer.ts` does. A sound of the moment `at` is given to the browser for `output.now() + (at − (clock() − filmStartedAt)) / 1000`. The two clocks are compared again each time, so they cannot drift apart, and a sound is as exact as the audio clock.
- **The film ends early**: `follow(null)` stops the timer and calls `stop()` on everything already given to the browser. In `webAudioOutput.ts` this turns the volume of the group to 0 in 15 ms, also for a sound that has not begun (_verified_; the music player relies on it).
- **Sound turned on in the middle**: while `output.isRunning()` is false, only sounds whose moment has passed are skipped, not those that are still to come. `statechange` already calls `refresh()`, which calls `follow`, so a fanfare that starts a moment after the click is heard.
- **The bells**: `shake()` moves here from `recipes.ts`. The 29 gaps of today are used one and a half times: 44 shakes from 10.5 to 21.83 s, no two equal gaps in a row, also where the table starts again (calculated). They get slowly quieter, from 0.2 to 0.09. A shake lasts 0.06 s and the shortest gap is 0.13 s, so there is one at a time; with the two lines of the fading carol 3 sounds. The fanfare is the one of today as one sound.
- **The music**: `musicShouldPlay(model, now)` is false in an ending unless a film runs that is before `TAKE_OFF_MS`. `refresh()` at the take-off comes from `waitForFilm`; the player then fades out in 1.5 s as today. Notes that were already scheduled may still begin during the fade; at its end the music bus is at 0, so nothing is left of them.
- The cue `finale` goes away: `soundCues` gives nothing for the end with an `ending`, because the film brings its own sounds.

### The phone

```ts
// src/shared/game/phoneView.ts, PhoneView
/** Only on `done`: the TV shows a film for `FILM_MS` from now on; left out = there is none. */
readonly film?: true;
// viewForPhone, only in the branch of game.completed, not while walking:
// ...(!hasNextRoom && game.completed.ending ? { film: true } : {})

// src/client/phone/phoneModel.ts, PhoneModel
/** The TV shows the film, so there is no button yet. */
readonly filmPlaying: boolean;
function filmPlaying(model: PhoneModel, view: PhoneView): boolean {
  if (view.film === undefined) return false;
  const before = model.view;
  // The end has just come to a page that showed this player's game; a new page has no view before it.
  const isLive = before !== null && before.elf !== null && before.film === undefined;
  return isLive || model.filmPlaying;
}
export function endFilm(model: PhoneModel): PhoneModel;
```

- `phoneSession.ts` starts `setTimeout(() => update(endFilm(model)), FILM_MS)` in `update` when `filmPlaying` becomes true and clears it when it becomes false or the session closes. A repeated view, a new host or a reconnect does not change the value, so the timer goes on. The language is not in the model (`main.ts` only renders again), so it cannot touch it. `vi.useFakeTimers()` controls it.
- `stepBack` and a refused return set `filmPlaying: false`. `playAgain(model)` sends nothing while it is true.
- `main.ts` hides `playAgainButton` and `playAgainHint` also while `model.filmPlaying`. No new text, no change in `index.html` or `styles.css`.

### What goes away

| Gone                                                                             | Instead                                                     |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `src/client/tv/endingFlight.ts`, `endingFlight.test.ts`                          | `film/` with its tests; `SLEIGH` moves to `sleighShapes.ts` |
| `fly`, `openedAt`, `hasLanded` in `EndingScene.ts`                               | the small sleigh, drawn once                                |
| the cue `finale`, `finaleNotes()`, `SHAKE_GAPS`, `shake()` in `sound/recipes.ts` | `sound/filmSounds.ts`                                       |

## Files

| File                                                                                                                  | Change                                                                     |
| --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `src/shared/game/film.ts`, `src/shared/index.ts`                                                                      | new – `FILM_MS`; export                                                    |
| `src/shared/game/phoneView.ts` + test                                                                                 | change – `film`                                                            |
| `src/shared/protocol.ts` + test                                                                                       | change – `readPhoneView` checks `film` like `inDark`                       |
| `src/server/santasBedroom.test.ts`, `src/server/adventure.test.ts`                                                    | change – `film` over a real WebSocket                                      |
| `src/client/tv/film/filmTimes.ts` + test                                                                              | new – shots, fades, moments                                                |
| `src/client/tv/film/yard.ts`, `takeOff.ts`, `roofs.ts`, `farewell.ts` + tests                                         | new – positions                                                            |
| `src/client/tv/film/filmFrame.ts` + test                                                                              | new – all sprites of a moment                                              |
| `src/client/tv/film/filmShapes.ts` + test                                                                             | new – still pictures: yard, big moon, houses; arm, star, present, lights   |
| `src/client/tv/sleighShapes.ts` + test                                                                                | new – the figures out of `endingShapes.ts`, in parts; Santa standing       |
| `src/client/tv/endingShapes.ts` + test                                                                                | change – only the sky                                                      |
| `src/client/tv/endingFlight.ts` + test                                                                                | removed                                                                    |
| `src/client/tv/filmView.ts` + test                                                                                    | new – `FilmView`: language, status, sound line, `startedAt`, elves, wishes |
| `src/client/tv/FilmScene.ts`                                                                                          | new – makes the drawings, applies `filmFrame`                              |
| `src/client/tv/EndingScene.ts`                                                                                        | change – nothing moves; the small sleigh                                   |
| `src/client/tv/sceneParts.ts`                                                                                         | change – `fillShapes`, today the private `fill` of `EndingScene.ts`        |
| `src/client/tv/tvModel.ts`, `roomView.ts` + tests                                                                     | change – `filmStartedAt`; `tvScreen` gives the film                        |
| `src/client/tv/mirror.ts`, `strings.ts`, `main.ts`                                                                    | change – `tv-film`, `tv-film-wishes`; `merryChristmas`; wiring             |
| `src/client/tv/sound/filmSounds.ts`, `filmPlayer.ts` + tests                                                          | new                                                                        |
| `src/client/tv/sound/soundCues.ts`, `recipes.ts`, `soundState.ts` + tests                                             | change – no `finale`; `musicShouldPlay(model, now)`                        |
| `src/client/phone/phoneModel.ts`, `phoneSession.ts`, `main.ts` + tests                                                | change – `filmPlaying`                                                     |
| `tests/e2e/ending.spec.ts`, `adventure-end.spec.ts`, `card-layout.spec.ts`, `sound-allowed.spec.ts`                   | change                                                                     |
| `GDD.md`, `PROTOCOL.md`, `ARCHITECTURE.md`, READMEs of `tests/e2e`, `src/client/tv`, `src/client/phone`, `BACKLOG.md` | change – step 14                                                           |

Not touched: `docs/design/`, `content/`, `GameState`, `tvView`, `package.json`, `playwright.config.ts`, `scripts/`. The boundaries stay: `src/shared/game/film.ts` imports nothing, the clients import only shared and common.

## Steps

Each step: tests first and see them fail, then code, `npm run check`, tick, commit. The number is the size of a step on the scale of 15–60 minutes from the workflow, not a forecast for the night run. The game can be played to its end after every step.

- [x] 1. **The phone view says that there is a film** (30) — criteria 23–25 (unit). Commit `feat(037): the phones know that the end has a film`.
  - `phoneView.test.ts`: "says that a film comes only after the end of a last room with an ending" (`film: true` for every player); without `ending`, with `hasNextRoom`, before the end and on the way the key is missing.
  - `protocol.test.ts`: a round trip of `done` with `film: true`; `film` of `false`, `1`, `'true'` and `null` is refused with `invalid field film in phoneView`; without it the message has no such key.
  - Code: `film.ts`, `index.ts`, `phoneView.ts`, `protocol.ts`.
- [x] 2. **The same over a real WebSocket** (20) — criterion 25. Commit `test(037): no message before the end says that a film will come`.
  - `santasBedroom.test.ts`: every phone gets `film: true` with `done`; in the raw frames of every phone before this message, from the end of the Packing Room on, there is no `"film"`; also not in any frame of the TV; the first room of the next game is without it.
  - `adventure.test.ts` "tells the phones at the end of a room whether there is a next one": no `film` at the end of the three small rooms, which have no `ending`.
- [x] 3. **The clock of the film** (45) — criteria 1, 2, 9, 12, 13, 15, 17 (unit). Commit `feat(037): when the film starts and which shot it shows`.
  - `film/filmTimes.test.ts`: every ms from 0 to 27 000 has one shot, in the order of the table, borders at most 1 s from the spec, results from exactly 26 000; a time before 0 is the first shot; `curtainAt` is 1 only at a border, 0 at 0.25 s from it, and never jumps by more than 0.1 in 25 ms; `nextFilmChange` goes through all moments and ends with `null`, also from 0.4 ms before one.
  - `tvModel.test.ts`: one test for every line of the table "When there is a film"; `withoutOldFilm` at 25 999 and 26 000 ms; the literal initial model gets `filmStartedAt: null`.
  - Code: `filmTimes.ts`, `tvModel.ts`. Nothing uses it yet.
- [x] 4. **The figures in parts** (45) — criterion 8 (budget). Commit `refactor(037): Santa, the sack and the sleigh as separate shapes`.
  - `sleighShapes.test.ts`: takes over "stays in its box and fills it"; the parts together are exactly `sleighShapes()` of today; Santa standing stays in his box; the dark copy has the same points and one dark color.
  - `filmShapes.test.ts`: each still picture has at most 150 shapes and is equal on every call; the windows of the houses are dark; the lights lie exactly on the windows. The places of the houses and their chimneys are constants here, and `roofs.ts` reads them in step 6.
  - `endingShapes.test.ts`: the test of the sleigh moves away, the rest stays.
  - The flight of today still runs, with the same picture.
- [x] 5. **Positions of shots 1 and 2** (60) — criteria 3, 4 (unit). Commit `feat(037): the elves say goodbye and the presents fly to the sleigh`.
  - `film/yard.test.ts`, every 50 ms from 0 to 10 500, for 2–6 players: exactly one elf and one arm for each; no box of an elf (with its arm at the widest) touches another one, Santa or the sleigh; all inside 1280×720 and above the sound line at y 696; the group is centred.
  - Santa starts in the door and has the sack with him until 6 s; every present starts at the sack, rises above both ends of its way and ends inside the box of the sleigh; the sack, too; Santa's box is in the sleigh from 10.0 s, before the take-off, and he is never there twice.
- [x] 6. **Positions of shots 3, 4 and 5** (60) — criteria 5, 6, 7, 11 (unit). Commit `feat(037): over the moon and the roofs`.
  - `takeOff.test.ts`: the sleigh never goes back; at some moment its box contains the middle of the moon, and then the dark copy is fully visible; it has moved 100 ms after the take-off; every star is left of the sleigh, is gone after 1.5 s, and at most 17 live.
  - `roofs.test.ts`: at least 3 presents; each ends in the opening of its chimney; until it lands the lights of its house have alpha 0, 0.3 s later 1, and never less again; the last house is lit before the fade.
  - `farewell.test.ts`: the scale never grows; the end is the same for every ms from 26 000 on; the small box is above `PICTURE_BOTTOM`, under the status, left of the moon, and touches no row of `endingLayout`.
- [x] 7. **All together in one function** (30) — criteria 8, 9 (unit). Commit `feat(037): one function says where everything is at a moment`.
  - `filmFrame.test.ts`: every 50 ms, with 2 and 6 players: at most 40 sprites, and at most 40 whose place, size, angle or alpha is different 16 ms later; the ids and their order do not change inside a shot; a frame asked for after a gap of 3 s is equal to the frame of that moment asked for alone.
- [ ] 8a. **What the film says** (30) — criterion 7. Commit `feat(037): the wishes and the view of the film`. Nothing uses it yet, the flight still runs.
  - `strings.ts`: `merryChristmas` „Wesołych Świąt!” / "Merry Christmas!" (`translations.test.ts` checks both).
  - `filmView.test.ts`: all fields in both languages; the status and the sound line; elves of napping players, too; the wishes at 110 px fit between the paddings with 0.6 em for a letter, at least 80 px, and are shown for at least 3 s.
  - Code: `filmView.ts`, `strings.ts`, `sceneParts.ts` (`fillShapes`, used by `EndingScene`).
- [ ] 8b. **The film on the TV** (60) — criteria 1, 10–16. Commit `feat(037): the ending film on the TV`.
  - `roomView.test.ts`: a live end is `film`, with the status when the connection is lost; after `withoutOldFilm`, or as a first view, it is the `EndingView` of today; without an `ending` the card. Changed on purpose, see "Existing tests".
  - Code: `FilmScene.ts`, `EndingScene.ts`, `roomView.ts`, `mirror.ts` (`tv-film` with `data-shot`, and `tv-film-wishes` only from 22 s, read from `performance.now()` like the timer of the HUD), `main.ts` (`waitForFilm`, the scene).
  - `ending.spec.ts` and the end of `adventure-end.spec.ts` are adapted in the same commit, so that no commit has red E2E files; run both. Look at one picture of each shot. The old finale sound still plays from the start of the film until step 9.
- [ ] 9. **The sounds of the film** (60) — criteria 17–20 (unit). Commit `feat(037): the carol, the bells and the fanfare go with the film`.
  - `filmSounds.test.ts`: bells only from 10 500 to 22 000, the fanfare once at 22 000; no two equal gaps in a row; the first shake at the take-off, the last less than 0.5 s before the wishes; the rules of `recipes.test.ts` for all notes (gain, at most 6 notes at once, `equalRuns` = 0, above 350 Hz and louder than the music).
  - `filmPlayer.test.ts` (`TestOutput`, fake timers, both clocks moved together): every sound within 0.2 s of its moment, also when the audio clock starts at another number and runs 1 % slower; each once, also with many `follow` calls; `follow(null)` at 12 s stops all that is given, and nothing comes later; sound on at 15 s → only later sounds, sound on 0.1 s before 22 s → the fanfare; after a gap of 3 s no late bells; a second film plays all again; with a music player at most 8 sounds at once.
  - `soundState.test.ts`: music in the film at 0 and 10 499 ms, silent from 10 500 on, in the results and after a reload; muted stays muted. `soundCues.test.ts`: the end with an `ending` gives no cue.
  - Code: also remove `finale` and `endingFlight.ts` with its test (its last user was `recipes.ts`).
- [ ] 10. **The phones wait** (45) — criteria 21–24 (unit). Commit `feat(037): no button on the phone during the film`.
  - `phoneModel.test.ts`: a `done` with `film` after the pad or the walk → `filmPlaying`; after no view, or after a view without an elf → not; the same view again and another host → unchanged; after `endFilm` the same view does not start it again; the lobby ends it, and the next end starts it again; `replaced` and a refused return clear it; `playAgain` sends nothing during it and is sent after it.
  - `phoneSession.test.ts`: `filmPlaying` until 25 999 ms and not at 26 000; a view and a reconnect at 10 s do not move the end; the lobby at 10 s leaves no timer; `close()` leaves no timer.
  - Code: `phoneModel.ts`, `phoneSession.ts`, `main.ts`.
- [ ] 11. **E2E of the film with a jumping clock** (60) — criteria 1, 10, 12, 14–17. Commit `test(037): the ending film in a real browser`. Scenarios below.
- [ ] 12. **E2E of the phones and the sound** (45) — criteria 21, 22, 18 (no errors). Commit `test(037): the phones during the film`. Scenarios below.
- [ ] 13. **Breakages and the full run** (30). All E2E files, then each breakage below by hand, once, and back. Commit `docs(037): the breakages and the full run`: only the results in the night log and the tick, no broken code.
- [ ] 14. **Documents** (45). Test: `npm run check`. Commit `docs(037): the ending film in the documents`.
  - `GDD.md`: section 8 (the film and then the results, instead of the flight of 8 seconds), section 8a (carol until the take-off, bells, fanfare with the wishes), and the phone during the film.
  - `PROTOCOL.md`: `film` in the table of `phoneView`, missing in every other case; the sentence at `ending` ("the TV then shows …"). `v` stays 0.
  - `ARCHITECTURE.md`: "The ending" (film, `filmStartedAt`, only live), "Sound" (film player, one time source, no cue), the table of modules if it names the scenes.
  - `tests/e2e/README.md`: `ending.spec.ts`, the jumping clock and when not to use it, the new length of `adventure-end.spec.ts`. READMEs of the TV and the phone. `BACKLOG.md`: status and links of S-52.

### E2E without waiting 26 seconds many times

Playwright can replace the clock of a page: `page.clock.install()` before `goto`, then `page.clock.fastForward(ms)`. It is a tool of the test and lives in the test process, so the game gets no parameter, no short film and no test message. _Verified_ with a script against the built TV page and the current ending: with the installed clock Phaser runs at the usual 60 frames a second, a jump of 26 s takes 6 ms, moves the sleigh to its end, fires the timers, and there are no page errors. The audio clock does not jump; `filmPlayer` compares the clocks again, so this is fine.

| File                    | Scenario                                                                                                                                                                                                                                                                      | Clock   |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| `ending.spec.ts`        | the room, then its end: within 1 s `tv-film` with `goodbye` and no `tv-done-heading`; jumps show the five shots in order; L at about 5 s does not go back to the start, and the wishes are in English; at 26 s all texts, no `tv-film`, two pictures 1.5 s apart are equal    | jumping |
|                         | a reload in the film: the results at once, `tv-film` never seen; the small sleigh stands still                                                                                                                                                                                | jumping |
|                         | the connection closes in shot 2 and comes back with the same view: the status is there meanwhile, the shot goes on. Then the lobby: `tv-film` is gone within 1 s. Then a room and its end: `goodbye` again                                                                    | jumping |
|                         | `?picture=720` and `2160` in a 4K window: `drawingSize` during the film; another window size in the film: the drawing follows, the shot stays                                                                                                                                 | jumping |
| `adventure-end.spec.ts` | **the one real film**: 1 TV, 2 phones and the real server. Film within 1 s; both phones have „Brawo, elfy!” and „Spójrz na telewizor.” and neither button nor line; after 25–28 s (measured) the results, the button of Ola and the line of Kuba; then playing again as today | real    |
| `card-layout.spec.ts`   | the pad, then `done` with `film`: no button and no line, the text fits; 26 s later the button (host) or the line (others), measured as today. The existing test sends no `film` and stays                                                                                     | jumping |
| `sound-allowed.spec.ts` | a film with sound allowed, with jumps to just before the take-off and the wishes: no page errors, still one `AudioContext`                                                                                                                                                    | jumping |

**The price:** about 27 s for the one real film, and about 15–20 s for the new scenarios with the jumping clock, of which the 8 s flight of the old test is saved: roughly 40 s more in a serial run, and about 30 s in the part of `npm run test:e2e` that has `adventure-end.spec.ts`. `adventure-end.spec.ts` grows from about 2.7 to about 3.2 minutes. That is just under the 3:15 at which the README asks for a split, so its `test.setTimeout` goes from 240 to 300 s, and step 13 measures it; over 3:15 it is split with a later `familyFrom`, as the README says.

**Other files that reach the end of the last room** (_verified_ by a search for „Zagraj jeszcze raz”, `playAgain` and `ending`): `adventure`, `warehouse`, `safe`, `difficulty`, `sharp-picture` and `saving` play rooms without an `ending`, so their button comes at once and no limit changes. `fonts.spec.ts` shows the ending after the map, so it gets the results.

### Breakages

| Breakage                                               | Must be noticed by                           |
| ------------------------------------------------------ | -------------------------------------------- |
| `film: true` also with a next room                     | `phoneView.test.ts`, `santasBedroom.test.ts` |
| the film on the first view                             | `tvModel.test.ts`, `ending.spec.ts`          |
| a second view of the end starts the film again         | `tvModel.test.ts`, `ending.spec.ts`          |
| `FilmScene` counts from its first frame                | `ending.spec.ts` (lost connection, jumps)    |
| six elves with a step of 80 px                         | `yard.test.ts`                               |
| the moon 150 px lower                                  | `takeOff.test.ts`                            |
| windows light when the present starts to fall          | `roofs.test.ts`                              |
| stars that never end                                   | `takeOff.test.ts`, `filmFrame.test.ts`       |
| `follow(null)` only stops the timer                    | `filmPlayer.test.ts`                         |
| sounds of the next 1.5 s dropped while sound is locked | `filmPlayer.test.ts`                         |
| music silent from the start of the film                | `soundState.test.ts`                         |
| the phone timer starts again with every view           | `phoneSession.test.ts`                       |
| the button hidden after a reload                       | `phoneModel.test.ts`                         |

### Criteria

| Criterion | Step(s)       | Test                                                                                        |
| --------- | ------------- | ------------------------------------------------------------------------------------------- |
| 1         | 3, 8b, 11, 12 | `tvModel.test.ts`, `roomView.test.ts`; `ending.spec.ts`, `adventure-end.spec.ts`            |
| 2         | 3             | `filmTimes.test.ts`                                                                         |
| 3         | 5             | `yard.test.ts`                                                                              |
| 4         | 5             | `yard.test.ts`                                                                              |
| 5         | 6             | `takeOff.test.ts`; **playtest** (the look)                                                  |
| 6         | 6             | `roofs.test.ts`                                                                             |
| 7         | 6, 8a         | `farewell.test.ts`, `filmView.test.ts`                                                      |
| 8         | 4, 7          | `filmFrame.test.ts`, `filmShapes.test.ts`; review of `FilmScene.update`                     |
| 9         | 7, 9          | `filmFrame.test.ts`, `filmPlayer.test.ts`                                                   |
| 10        | 8b, 11        | `endingView.test.ts`, `endingLayout.test.ts` (unchanged); `ending.spec.ts`                  |
| 11        | 6             | `farewell.test.ts`                                                                          |
| 12        | 3, 9, 11      | `tvModel.test.ts`, `soundState.test.ts`; `ending.spec.ts`                                   |
| 13        | 3, 8b         | `tvModel.test.ts`, `roomView.test.ts`; `adventure.spec.ts`, `warehouse.spec.ts`             |
| 14        | 11            | `ending.spec.ts`                                                                            |
| 15        | 3, 11         | `tvModel.test.ts`; `ending.spec.ts`                                                         |
| 16        | 11            | `ending.spec.ts` (`drawingSize`); **playtest**                                              |
| 17        | 3, 9, 11      | `tvModel.test.ts`, `filmPlayer.test.ts`; `ending.spec.ts`                                   |
| 18        | 9             | `filmPlayer.test.ts`; **playtest**                                                          |
| 19        | 9             | `soundState.test.ts`, `musicPlayer.test.ts` (existing fade)                                 |
| 20        | 9             | `filmSounds.test.ts`, `filmPlayer.test.ts`                                                  |
| 21        | 10, 12        | `phoneModel.test.ts`; `adventure-end.spec.ts`, `card-layout.spec.ts`                        |
| 22        | 10, 12        | `phoneSession.test.ts`; `adventure-end.spec.ts`, `card-layout.spec.ts`                      |
| 23        | 10            | `phoneModel.test.ts`                                                                        |
| 24        | 1, 10         | `phoneView.test.ts`; `card-layout.spec.ts`, `adventure.spec.ts`, `safe.spec.ts` (unchanged) |
| 25        | 2             | `santasBedroom.test.ts`                                                                     |
| 26–28     | –             | **playtest**                                                                                |

### Existing tests

- **Changed on purpose, the flight is gone**: `endingFlight.test.ts` is removed; what it protected (never over the texts, the status and the moon; stands still at the end; nothing before its time) is in `farewell.test.ts` and `filmTimes.test.ts`. `ending.spec.ts`: the first test becomes the film; texts, a still picture and the language switch are still checked. The end of `adventure-end.spec.ts` waits for the film.
- **Changed on purpose, the sounds**: in `recipes.test.ts` the block "the finale" and the cue in `CUES` move to `filmSounds.test.ts`; in `soundCues.test.ts` "plays the finale and no jingle…" expects nothing; in `soundState.test.ts` `musicShouldPlay` gets `now`, and "is silent in the ending, until the lobby" splits into the film and the results.
- **Changed on purpose, a live end is now the film**: in `roomView.test.ts` the `'ending'` in "reminds of full screen only in the lobby" and "is a screen of its own, with the status". The spec does not name this file.
- **Mechanical**: `filmStartedAt: null` in the literal model of `tvModel.test.ts`.
- **Unchanged and must stay green**: `endingView.test.ts`, `endingLayout.test.ts`, `doneView.test.ts`, `phoneView.test.ts` "is the end for everybody, with nothing from the room" (its room has no `ending`), `fonts.spec.ts`, and all E2E files not named above.

## Risks and questions

### Risks

- **Smoothness on the Christmas laptop** can only be proved there (criterion 26). What the plan does for it: one still picture at a time, at most 25 moving things, nothing made during the film. Fallbacks in this order: fewer stars, a texture for each still picture, `?picture=720`.
- **The change from the room to the film** makes all drawings in one frame. It happens behind the dark start of the film; the clock runs meanwhile, so a slow laptop loses a little of the first second and nothing else.
- **The delay of the TV speakers** (HDMI, picture processing) is outside our clock. The 0.2 s of criterion 18 are measured on our side; the rest is for the playtest.
- **A sleeping phone** may stop its timers, so the host's button can come later than 26 s after the end. The spec accepts this; reloading the page gives the button at once.
- **The film is a matter of taste**: the figures are new drawings in numbers. The tests check places, not beauty. Look at one picture of each shot in step 8b and again in the review.
- **The jumping clock** also replaces the timers of the reconnect; in the scenario of the lost connection the test lets the clock run normally. `card-layout.spec.ts` needs the clock before `goto`; its `openPad` has no way to do that yet (_verified_), so step 12 gives it one optional argument.

### Decisions of this plan

| #   | Question                                | Chosen                                            | Why                                                                                 | Cost to change later |
| --- | --------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------- | -------------------- |
| 1   | One scene for film and results, or two? | two: `film` and `ending`                          | the results never have a frame loop, the film never has their texts                 | small                |
| 2   | Who starts the film?                    | `applyMessage`, not the scene and not a sound cue | pure, tested, survives everything but a reload                                      | medium               |
| 3   | Bells as one long cue, as today?        | single sounds, 1.5 s ahead                        | they can be stopped and joined in the middle                                        | small                |
| 4   | A trail also over the roofs?            | no, only in shot 3                                | the spec asks for it there                                                          | one line             |
| 5   | Falling snow in shot 1?                 | no, snow on the ground and the roof               | "in the snow" is met; more moving things for a weak laptop                          | small                |
| 6   | When does a phone count as live?        | the view before had an elf and no `film`          | covers the pad, the walk and a phone that slept; a new page gets its button at once | one line             |

### Open questions

Answered by Claude in night mode on 2026-12-22 with the recommendation in each case, to be confirmed by Bartosz (`docs/night-log/2026-12-22.md`). None of them changes the protocol or the order of the steps.

1. [x] **"Silent from the take-off on" (criterion 19) and "fades out at the take-off" (Sounds) are not the same.** Chosen: the fade of today starts at the take-off and ends 1.5 s later under the bells, and nothing of the carol is heard after it. The other reading ends the carol before the take-off, against "it plays until the take-off".
2. [x] **Shots 1 and 2 in one picture?** The table shows the sleigh only in shot 2, but criterion 3 speaks of the sleigh in both. Chosen: it stands beside the factory from the start, and shot 2 goes on without a cut. Nobody has to find the own elf twice, and there is one still picture less.
3. [x] **"The elves are the ones from the lobby" but have no arms** (_verified_ in `drawElf.ts`), so they cannot wave. Chosen: one arm with a mitten in the color of the elf, only in the film; `drawElf` does not change.
4. [x] **"Santa looks like the one of today"**, but today he is only the upper half behind the edge of the sleigh. Chosen: the same head, beard, hat and colors on a new body with legs for shot 1; in the sleigh he is exactly the one of today.
5. [x] **"What does not move is drawn once"**: our code draws it once, Phaser turns it into triangles in every frame, as in all other scenes. Chosen: read it as in the rest of the TV, with the budget of 150 shapes, and use textures only if the laptop is not smooth.

## ADR

Needed? **No.** No new dependency (the clock is a part of the installed Playwright 1.66), no change in the structure of the modules, no new message. `film` is an optional field like `inDark` and `saved`, which came without an ADR, and `PROTOCOL_VERSION` stays 0; the spec says the same.
