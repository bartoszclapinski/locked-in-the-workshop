# Plan 006. Phone pad and movement

- Spec: `docs/specs/006-phone-pad.md` (story S-05)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Branch: `night/2026-12-18` (night mode, rule 1; otherwise `feat/006-phone-pad`)

## Approach

One pure function in `src/shared/game` decides about a move. The hub routes `move` to it and sends the new `tvView` to the TVs only.
The phone gets a pad of four buttons that send `move` and never guess the result. The TV already shows the tile from the last
`tvView`, so it works (as a jump) as soon as the server does. The slide is added last, as pure functions of time that `RoomScene` draws.
No new dependency, no ADR, `v` stays `0`.

### Shared

- **`Direction` lives in a new file `grid/direction.ts`**, because `ARCHITECTURE.md` gives directions to `grid`. It has the list, the check for
  the protocol and the neighbouring tile. Pixels are not here: `iso` already turns tiles into pixels.
- **`reduceGame` in `game/reduceGame.ts` is the twin of `reduceLobby`**: same kind of arguments, same kind of result. It also decides about
  `notAllowed` (no game, unknown player, or an elf without a tile), so the hub contains no rule.
- **A blocked move is accepted and returns the same `game` object** (`{ ok: true, state: game }`), like a repeated tap in the lobby.
- **Collisions are one private function**, `isFree(game, room, tile)`: inside the room and no elf on the tile. S-07 adds its objects there as one
  more condition. Nothing is prepared for them now: no field, no parameter, no exported hook.
- **Who was first** is simply the order of calls; the hub handles one message at a time.
- **A trap from review 005 (N3)**: when S-06 lets a player return, an elf without a tile gets `notAllowed` here instead of a crash.

### Server and protocol

- **Routing is a `switch` on `msg.t`** in `Hub.onPhoneMessage`: `join` → `join`, `move` → `play`, `default` → `act` (the lobby). A future game
  message that is forgotten here does not compile, because `act` takes only a `LobbyAction`.
- **`reduceLobby` does not change**, so `chooseElf`, `ready` and `start` after Start still answer `gameStarted`.
- **`play` sends nothing when the state is the same object.** Otherwise it stores the new state and sends `tvView` to every TV. Phones get
  nothing. The loop over the TVs moves from `updateLobby` to a private `sendToTvs()`, used by both.
- **Order of checks for `move`**: wrong `dir` → `badMessage`; not joined → `notAllowed`; before Start → `notAllowed`.

### Phone: input

| Case                                      | How it gives exactly one step                                                                                                                           |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finger or mouse                           | `pointerdown` with `button === 0`. It comes at the touch, not at the release                                                                            |
| Two fingers on two arrows                 | two `pointerdown` events. `click` would not work: a second finger gives none (checked in Chromium)                                                      |
| The `click` that follows a tap            | ignored, because its `detail` is 1                                                                                                                      |
| Enter, Space, screen reader               | a `click` without a pointer has `detail === 0` and is a step                                                                                            |
| Held finger                               | one `pointerdown`, however long it lasts                                                                                                                |
| Held arrow key                            | `event.repeat` is ignored                                                                                                                               |
| Held Enter on an arrow that has the focus | Chromium repeats the `click`, so the D-pad calls `preventDefault` on a repeated `keydown` (checked)                                                     |
| Arrow keys                                | one `keydown` listener on `window`, only while the pad is shown; `preventDefault` also for repeats and blocked moves, so the page does not scroll       |
| Arrow keys with Ctrl, Alt, Shift or Meta  | left to the browser (Alt+Left = back)                                                                                                                   |
| Arrow keys before Start                   | the listener does nothing, not even `preventDefault`, so the cursor in the form still moves; `move` in the model also refuses every screen except `pad` |
| First 400 ms of the pad                   | `inert` stops fingers but not a listener on `window`, so that one checks `pad.inert`. The key is swallowed and not remembered                           |
| No connection, or joining again           | the model returns `send: null`, and the buttons are `disabled`. `Connection.send` has no queue, so nothing is sent later                                |

- **Pressed look**: `pointerdown` sets `data-pressed`, `lostpointercapture` removes it. With `setPointerCapture` that event comes after a release
  anywhere and after a cancelled touch, for every finger separately. `:active` is not used, because it is not reliable on iOS and with two
  fingers. The look does not depend on the answer of the server, so a blocked move looks the same. Order in the listener: send the
  move, `setPointerCapture`, then the look; if the capture throws, the step has been sent and no arrow stays pressed. A disabled arrow
  also loses the look. Keys of the computer do not change the look.
- **No zoom, scroll, selection or menu**: `touch-action: none` on the D-pad, also between the arrows; `touch-action: manipulation` on the rest
  of the pad screen (no double-tap zoom, but it can still be scrolled in landscape); `-webkit-user-select: none` (Safari does not know the
  version without the prefix, which is all `body` has today), `-webkit-touch-callout: none`, and `contextmenu` cancelled on the D-pad.
  The arrow is an SVG shape, not a character that can be selected or turned into an emoji.

### Phone: layout

At 360×640 the page has 20 px above, 24 px below and at the sides, a header of 48 px and a gap of 16 px. The pad screen gets **312×532 px**.

| Part, from the top                                       | Height, usual | Height, longest text       |
| -------------------------------------------------------- | ------------- | -------------------------- |
| picture of the elf, 72×94 (on the waiting screen 96×125) | 94            | 94                         |
| color and name, 22 px                                    | 30            | 59 (two lines, wider font) |
| what the elf can do, 18 px                               | 24            | 49 (two lines, wider font) |
| instruction, 20 px, two lines                            | 54            | 54                         |
| three gaps of 10 px                                      | 30            | 30                         |
| D-pad                                                    | 180           | 180                        |
| **Together, of 532**                                     | **412**       | **466**                    |

- Measured in Chromium in the system font of this laptop: the widest label, „Pomarańczowy · Złota rączka”, has 289 of 312 px, the widest skill
  246 px, the instruction 338 px (Polish) and 366 px (English), so two lines.
- The smaller picture leaves room for browsers with tall bars: about 553 px of height still give 445 px for the pad.
- The pad screen has `min-height: 100dvh` (with `100vh` before it, as on the choice screen), and not `height`, so landscape can scroll. The elf and the
  texts are centred in the space above; the D-pad is at the bottom left and does not move with the texts.

**The D-pad** is a 180×180 box. Every arrow is a 60×60 square, placed on its own and rotated; its icon always points up before the rotation:

| `dir` | `left`, `top` | rotation |
| ----- | ------------- | -------- |
| `ne`  | 107, 13       | 45°      |
| `se`  | 107, 107      | 135°     |
| `sw`  | 13, 107       | 225°     |
| `nw`  | 13, 13        | 315°     |

- The centres are 47 px from the middle of the box in x and y, so 66.5 px along the rotated axis. Between an arrow and the middle square
  (60×60, only a decoration) there are 6.5 px. Every arrow reaches from 0.6 to 179.4 px, so nothing sticks out of the box.
- **Hit areas do not overlap.** The browser tests a touch against the rotated square, not against the bigger box around it. The squares are
  cells of one rotated cross, so neighbours do not even touch. `getBoundingClientRect` gives 85×85 px and would hide a too small arrow,
  so the test measures `offsetWidth` and `offsetHeight`.
- **Space for S-07 and S-08**: the D-pad takes x 24–204 of 360, so 132×180 px are free on the right. The circles from the design fit: the
  Magnifier (74 px) at the top and Action (100 px) at the bottom right, with 12 px left of the Magnifier.
- Look: from the design, outer corners 14 px and inner 6 px, the colors of the palette; pressed = the color of the elf (`--elf`);
  disabled = opacity 0.4, as the other buttons.

### TV: the slide

- **One picture per elf stays alive** in its own container `elves`, between the room and the texts. It is made once, moved in every `update`, and
  destroyed when the elf is not in the view any more. The key is the elf, as in `GameState`, so a picture always has the right color.
- **The position is a pure function of time**: `slide.ts` keeps for every elf `from`, `to` and `startedAt`, and `positionAt` gives a tile with
  fractions. `tileCentre` already accepts fractions, and a straight line in tiles is a straight line in pixels.
- **A new view in the middle of a slide** starts a new slide of full length from the place where the elf is drawn now to the newest tile.
  Nothing is queued, so after quick presses the elf is never more than one slide late. It can cut a corner then.
- **A view that does not move this elf** (another elf moved, `L`, the connection status) returns the same slide object, so its time does not start
  again.
- **`SLIDE_MS = 130`, not 150.** A view waits up to one frame (17 ms) before the slide starts, and the last picture comes in the first frame after
  its end. At 60 frames per second 130 ms are 8 frames, so the elf stands on its tile at most 150 ms after the view (14).
- **No slide from the starting tiles**: an elf that has no slide yet stands on its tile at once. That covers a reload and a new game,
  because `create()` forgets all slides. After a lost connection the elves slide from the last known tile to the current one.
- **Drawing order** is `inDrawingOrder` with the positions of this moment, in every frame (`bringToTop` in this order). Elves that change places in
  the order are then beside each other, at least 48 px apart, so nothing jumps to the front.
- **The strip, the label and the status are drawn again only when they change.** Today every view creates up to 13 text textures. With six
  players walking this would happen many times per second, in the middle of the slides. `sameTexts(a, b)` compares everything except tiles.
- **The mirror does not change**: `renderMirror` runs when the message comes, so `data-tile` shows the tile of the server at once and never the slide.
- The time is the argument of Phaser's `update(time)`, the timestamp of the frame.

### Types and signatures

```ts
// src/shared/grid/direction.ts – imports ./tile
export const DIRECTIONS = ['ne', 'se', 'sw', 'nw'] as const; // clockwise from the upper right
export type Direction = (typeof DIRECTIONS)[number];
export function isDirection(value: unknown): value is Direction;
/** The next tile in this direction; it may be outside the room. ne: y − 1, se: x + 1, sw: y + 1, nw: x − 1. */
export function neighbour(tile: Tile, dir: Direction): Tile;

// src/shared/game/reduceGame.ts
export type GameAction = { t: 'move'; dir: Direction };
export type GameResult =
  /** The same state object when nothing changed. */
  { ok: true; state: GameState } | { ok: false; code: 'notAllowed' };
/** `game` is `null` before Start, `id` is `undefined` for a phone that has not joined. */
export function reduceGame(
  game: GameState | null,
  lobby: LobbyState, // which elf the player has
  id: PlayerId | undefined,
  action: GameAction,
  room: Room,
): GameResult;

// src/shared/protocol.ts
export type PhoneMessage =
  | { v: Version; t: 'join'; room: string; name: string }
  | ({ v: Version } & LobbyAction)
  | ({ v: Version } & GameAction);

// src/client/phone/arrowKeys.ts – no DOM, like languageKey.ts of the TV
type KeyPress = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'altKey' | 'metaKey' | 'shiftKey'>;
export function directionOfKey(event: KeyPress): Direction | null; // `repeat` is the caller's business

// src/client/phone/phoneModel.ts, phoneSession.ts
export function move(model: PhoneModel, dir: Direction): PhoneStep; // only on the screen `pad`
interface PhoneSession {
  /* … */ move(dir: Direction): void;
}

// src/client/phone/dpad.ts – like elfList.ts: the buttons are made once, the result updates them
export function createDpad(
  container: Element,
  onMove: (dir: Direction) => void,
): (language: Language, enabled: boolean) => void;

// src/client/tv/slide.ts – no Phaser
export const SLIDE_MS = 130;
export interface Slide {
  readonly from: Tile; // may have fractions
  readonly to: Tile;
  readonly startedAt: number; // ms
}
export type Slides = ReadonlyMap<ElfId, Slide>;
/** New elves stand at once, moved ones start from where they are now, the others keep the same object, missing ones are gone. */
export function slidesAfter(slides: Slides, players: readonly TvPlayer[], now: number): Slides;
export function positionAt(slide: Slide, now: number): Tile; // exactly `to` from the end of the slide on

// src/client/tv/roomView.ts
/** Whether the strip, the language label and the status look the same; tiles are ignored. */
export function sameTexts(a: RoomView, b: RoomView): boolean;
```

### Texts and test ids

| Before                      | After                                                                                               |
| --------------------------- | --------------------------------------------------------------------------------------------------- |
| key `started`               | key `walk`: „Chodź strzałkami i patrz na telewizor.” / "Walk with the arrows and look at the TV."   |
| –                           | `neArrow` „w prawo w górę” / "up right", `seArrow` „w prawo w dół” / "down right"                   |
| –                           | `swArrow` „w lewo w dół” / "down left", `nwArrow` „w lewo w górę” / "up left"; used as `aria-label` |
| `data-testid="started"`     | `pad`                                                                                               |
| `data-testid="started-elf"` | `pad-elf`                                                                                           |
| –                           | `arrow-ne`, `arrow-se`, `arrow-sw`, `arrow-nw`                                                      |

Only `tests/e2e/elf-choice.spec.ts` uses the old ones, in three tests: the double tap, "only the host starts" and "every new screen switches its
language". `language.spec.ts` and `room.spec.ts` do not.

## Files

| File                                                                                                                  | Change                                                 |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `src/shared/grid/direction.ts` + `.test.ts`                                                                           | new – directions and the neighbouring tile             |
| `src/shared/iso/iso.test.ts`                                                                                          | change – pixels of a step                              |
| `src/shared/game/reduceGame.ts` + `.test.ts`                                                                          | new – rules of movement                                |
| `src/shared/protocol.ts` + `.test.ts`, `src/shared/index.ts`                                                          | change – `move`, exports                               |
| `src/server/hub.ts`                                                                                                   | change – `play`, `sendToTvs`, routing                  |
| `src/server/testPlayers.ts`                                                                                           | new – helpers moved out of `elfChoice.test.ts`         |
| `src/server/elfChoice.test.ts`                                                                                        | change – imports only                                  |
| `src/server/move.test.ts`                                                                                             | new – moves over a real WebSocket                      |
| `src/client/phone/arrowKeys.ts` + `.test.ts`, `dpad.ts`                                                               | new – keys, the four buttons                           |
| `src/client/phone/phoneModel.ts` + `.test.ts`, `phoneSession.ts`, `strings.ts`, `main.ts`, `index.html`, `styles.css` | change – the pad instead of the start screen           |
| `src/client/tv/slide.ts` + `.test.ts`                                                                                 | new – position in time                                 |
| `src/client/tv/roomView.ts` + `.test.ts`, `RoomScene.ts`                                                              | change – `sameTexts`, elves that stay and slide        |
| `tests/e2e/pad.spec.ts`                                                                                               | new – scenarios of this story                          |
| `tests/e2e/pages.ts`, `elf-choice.spec.ts`, `room.spec.ts`                                                            | change – helpers, new ids and text, tiles after a move |
| `PROTOCOL.md`, `ARCHITECTURE.md`, `GDD.md`, READMEs, `BACKLOG.md`                                                     | change – see step 11                                   |

## Steps

Each step: test first (red), then code (green), `npm run check`, tick the box, commit. `npm run test:e2e` is also green after steps 4
and 6–10. A step that turns out bigger than 60 minutes is split and noted under "Deviations".

### Shared

- [x] 1. **Directions** — tests: `grid/direction.test.ts`: the four neighbours of a tile in the middle as in the table of the spec (2); a
      neighbour may be outside the room; the input is not changed; `isDirection` accepts the four and refuses `'up'`, `'NE'`, `''`, `null`, `0`,
      `['ne']`. `iso/iso.test.ts`: with 96 px tiles `tileCentre` of the neighbour minus `tileCentre` of the tile is (48, −24), (48, 24),
      (−48, 24), (−48, −24) for `ne`, `se`, `sw`, `nw` (3).
      Code: `direction.ts`, export in `index.ts`.
      Commit `feat(006): directions on the grid`.
- [x] 2. **Rules of movement** — test: `game/reduceGame.test.ts` with an 8×7 room: each direction moves the elf of the player by one tile and the
      others keep their tiles (2); at each of the four edges the elf stays and the result is the same object (5); an elf next to another one
      stays, for both of them, also the same object (6); two elves with one free tile between them: the first action wins (7); the tile that an elf left,
      or that belonged to a player who left (`gameAfterLobbyChange`), is free (16); 2000 random moves of 6 players: after every move all elves are
      inside and on different tiles (8), from a small seeded generator in the test file and with the seed in the message of a failure;
      `notAllowed` for `null` instead of a game, for an unknown or missing id and for an elf without a tile (13); frozen input.
      Code: `reduceGame.ts`, export in `index.ts`. Nothing uses it yet.
      Commit `feat(006): rules of moving an elf`.

### Server and protocol

- [x] 3. **Shared helpers for tests with players** — test: `elfChoice.test.ts` stays green with the same number of tests.
      Code: `receive`, `send`, `choose`, `ready`, `start`, `joinRoom`, `openPhone`, `openTv`, `joined`, `readyPlayer`, `startedPair`, `watchingTv`,
      `SILENCE_MS`, `ROOM` and `START_TILES` move to `testPlayers.ts`. No behavior changes.
      Commit `test(006): helpers for tests with several players`.
- [x] 4. **The message `move`** — tests: `protocol.test.ts`: `move` with each `dir` is accepted and extra fields are dropped; without `dir`, with `'up'`,
      `null` or a number it is rejected.
      `move.test.ts` (real WebSocket): a move gives the TV a `tvView` with the new tile within 1 s, and both phones stay silent (4); a second TV
      gets it too; a move into the wall and one into another elf give nobody a message (5, 6); the Strongman (4, 4) goes `se` and Tiny (5, 5) goes
      `ne` at the same moment: both want (5, 4), exactly one is there, the other is on its old tile, and there is one `tvView` (7); a phone that
      has not joined and one before Start get `notAllowed`, a missing or unknown `dir` gets `badMessage` also before joining, and the TV
      stays silent (13); Kuba leaves: Ola keeps the tile she walked to, and can enter the tile of Tiny (16); a TV opened after a move gets the
      current tiles (15).
      `elfChoice.test.ts` is unchanged, so `gameStarted` for lobby requests after Start is still checked.
      Code: `protocol.ts`, `hub.ts`. One step, because the hub does not compile without handling the new message.
      Commit `feat(006): server moves the elves`.

### Phone

- [x] 5. **Model and keys** — tests: `phoneModel.test.ts`: `move` on the pad sends `{ v: 0, t: 'move', dir }` and does not change the view;
      before Start (form, choice, waiting) it sends nothing (11); while disconnected, joining again and after that nothing is sent, and the step
      after reconnecting contains only the `join` (12).
      `arrowKeys.test.ts`: the four keys as in the table (11); other keys, also `'w'`, Space and Enter, and an arrow with Ctrl, Alt, Shift or Meta
      give `null`.
      Code: `move` in the model (`act` also takes a `GameAction`), `move` in the session, `arrowKeys.ts`.
      Commit `feat(006): phone can ask for a move`.
- [x] 6. **Pad screen** — tests: `pad.spec.ts`, 1 TV + 2 phones: (a) after Start the pad shows the color, the name and the skill of the elf, the
      instruction and exactly four buttons with their names for screen readers, in both languages (1); (b) one tap on ↗: within 1 s `data-tile` of
      Ola is `4,3` and of Kuba still `5,5`, and the red is around the pixel (664, 428) (4); (c) at 360×640, with the Handyman (the longest
      label), in both languages: the page is not higher or wider than the screen, every arrow has `offsetWidth` and `offsetHeight` of at least 56
      and lies inside the screen, the D-pad is in the left part with at least 130 px free on its right, `elementFromPoint` at the centre of every
      arrow is this arrow (17).
      `elf-choice.spec.ts`: the three tests use `pad`, `pad-elf` and the new text.
      `pages.ts`: `startedPair(browser, tv)` (`readyPair`, Start, pad ready after the pause), `elfPlace` exported.
      Code: `strings.ts`, `index.html`, `styles.css`, `dpad.ts` with `pointerdown` and the pressed look, `main.ts`. The translation check finds the new
      texts by itself.
      Commit `feat(006): pad with four arrows on the phone`.
- [x] 7. **One press = one step** — tests in `pad.spec.ts`: (a) 4 quick taps on ↖ lead from (4, 4) to (0, 4), then 5 quick taps on ↘ to (5, 4); the
      page has scale 1, scroll 0 and no selection (9); (b) at the wall the arrow gets `data-pressed` while the finger is on it and loses it
      afterwards, `data-tile` stays and no page has an error (5); (c) two fingers on ↗ and ↘, as real touches through CDP
      (`Input.dispatchTouchEvent`), give two steps; (d) a finger held for 3 s gives one step, an arrow key held with repeats one step (10);
      (e) the four arrow keys move the elf as in the table and do not scroll; arrows pressed in the form, on the choice and on the waiting screen
      send nothing (11); (f) an arrow with the focus: Enter one step, Space one step, held Enter one step; (g) a key pressed in the first
      400 ms of the pad sends nothing. The number of steps is also checked in `socketActivity(phone).sent`.
      Code: `click` with `detail === 0` and the repeated `keydown` in `dpad.ts`, the listener on `window` in `main.ts`.
      Commit `feat(006): one press is one step, also from the keyboard`.

### TV

- [x] 8. **Position in time** — tests: `slide.test.ts`: a new elf stands on its tile at once (15); halfway after half of the time, exactly `to` at
      `SLIDE_MS` and later, never outside `from`–`to`, also for a time before the start (14); a new tile in the middle of a slide starts from the
      current position without a jump and ends `SLIDE_MS` after that view; 5 views 20 ms apart end `SLIDE_MS` after the last one (14); the same
      tiles again → the same slide objects, also in the middle of a slide (15); an elf missing in the view is gone and the others keep their
      slides (16); `SLIDE_MS` plus one frame at 60 per second is at most 150; the Strongman walking from (4, 4) to (5, 4) stays behind Tiny on
      (5, 5) in `inDrawingOrder` the whole time.
      `roomView.test.ts`: `sameTexts` is true when only tiles differ, and false for another language, status, list, order, name or elf.
      Code: `slide.ts`, `sameTexts`.
      Commit `feat(006): position of a sliding elf`.
- [x] 9. **Elves that slide** — tests in `room.spec.ts`: the scenario "language, leaving, reload" begins with Ola's step to (4, 3); then `L` keeps
      `data-tile` and the same picture of the room (15), after Kuba leaves Ola is still there (16), and after the reload the red is at the new
      place and there is none at the starting one (15); the lobby and a second game: the red is at the starting place again.
      Code: `RoomScene.ts`: container `elves`, a picture for every slide, `placeElves` in every `update`, texts only when `sameTexts` is false;
      `create()` also forgets the slides and the pictures.
      Commit `feat(006): elves slide to the next tile on the tv`.

### Look and documents

- [x] 10. **Look at the screenshots** (criteria 1, 14, 17) — a throwaway Playwright script outside the repository with made-up messages
      (`page.routeWebSocket`). Phone: 360×640, 375×553 and 412×915, both languages, all six elves, pressed, disconnected. TV: an elf in the middle of a slide
      in front of and behind another one, in all four directions, and two elves walking one after the other. The time is stopped with `page.clock`; if Phaser does not
      work with it, the script records frames instead. Compare with the design by eye.
      Test: `npm run check` and `npm run test:e2e` after the fixes.
      Commit `fix(006): …` if anything changed, otherwise `docs(006): look checked in both languages`.
- [ ] 11. **Documents** — test: `npm run check`, `npm run test:e2e`, `prettier --check` on the changed files.
      `PROTOCOL.md`: "Implemented today" describes S-05; `move` in the table of messages and in "Order of checks"; "Who gets what": after a move only the
      TVs get a message; in "Rules" a view is sent to those whose view changed. `ARCHITECTURE.md`: the directions are confirmed (without "to be
      confirmed"), `reduceGame` in the contract sketch, not every action sends a `PhoneView`, `src/client/phone` also imports `grid` and
      `game` types. `GDD.md` section 2: one press = one step, elves block each other. READMEs of `src/client/phone`, `src/client/tv` and `src/server`,
      status and arrow keys in the `README.md` of the repository, status in `BACKLOG.md`, plan status `Done`.
      Commit `docs(006): phone pad and movement`.

## Traceability

| Criterion                           | Step    | Test                                                        | Playtest                                         |
| ----------------------------------- | ------- | ----------------------------------------------------------- | ------------------------------------------------ |
| 1. Pad after Start                  | 6, 10   | `pad.spec.ts` 6a; screenshots                               | –                                                |
| 2. One tile in four directions      | 1, 2    | `direction.test.ts`, `reduceGame.test.ts`                   | –                                                |
| 3. Pixels on the TV                 | 1       | `iso.test.ts`                                               | –                                                |
| 4. TV within 1 second               | 4, 6    | `move.test.ts`; `pad.spec.ts` 6b                            | –                                                |
| 5. Edge of the room                 | 2, 4, 7 | `reduceGame.test.ts`, `move.test.ts`; `pad.spec.ts` 7b      | –                                                |
| 6. Another elf in the way           | 2, 4    | `reduceGame.test.ts`, `move.test.ts`                        | –                                                |
| 7. Two elves, one free tile         | 2, 4    | `reduceGame.test.ts` (order), `move.test.ts` (exactly one)  | –                                                |
| 8. Random moves of 6 players        | 2       | `reduceGame.test.ts`, seeded                                | –                                                |
| 9. 5 quick presses                  | 7       | `pad.spec.ts` 7a                                            | zoom, scroll and selection on iPhone and Android |
| 10. Held arrow and held key         | 7       | `pad.spec.ts` 7d                                            | long-press menu on real phones                   |
| 11. Arrow keys                      | 5, 7    | `arrowKeys.test.ts`, `phoneModel.test.ts`; `pad.spec.ts` 7e | –                                                |
| 12. No connection                   | 5, 10   | `phoneModel.test.ts`; screenshot                            | –                                                |
| 13. `notAllowed` and `badMessage`   | 2, 4    | `reduceGame.test.ts`, `protocol.test.ts`, `move.test.ts`    | –                                                |
| 14. The slide and the drawing order | 8, 10   | `slide.test.ts`; screenshots                                | does it look smooth on the TV                    |
| 15. No slide after reload and `L`   | 4, 8, 9 | `slide.test.ts`, `move.test.ts`; `room.spec.ts`             | –                                                |
| 16. A player leaves                 | 2, 4, 9 | `reduceGame.test.ts`, `move.test.ts`; `room.spec.ts`        | –                                                |
| 17. 360×640, 56 px                  | 6, 10   | `pad.spec.ts` 6c; screenshots                               | the left thumb                                   |

No criterion is left only to the playtest.

## Risks and questions

### Risks

- **Real phones are not tested at night.** Zoom, selection and the long-press menu on iOS Safari follow the documented CSS, but Chromium on this laptop
  cannot prove them.
- **Screen readers.** If VoiceOver or TalkBack sends a `pointerdown` and a `click` with `detail` 0, one activation gives two steps. Not checked;
  one try with VoiceOver in the playtest.
- **A slow laptop.** The limit of 150 ms is calculated for 60 frames per second. At 30 it is up to about 170 ms.
- **The TV in a hidden tab** draws no frames. When it is shown again, the elves slide once from their old tiles, even if a new game has started in the meantime.
- **The left edge of an iPhone** is a "back" gesture. The arrows begin 25 px from the edge.
- **E2E scenarios on one server.** The held finger costs 3 s; the scenarios of step 7 share one game where possible.
- **Space is also the key for Action in the GDD.** An arrow that has the focus would make a step on Space. S-07 decides this when it adds that key.

### Questions

Answered by Claude in night mode on 2026-12-19 with the recommended option, to be confirmed by Bartosz (see `docs/night-log/2026-12-18.md`):

- [x] **Q1. Where are the checks of a move?** (a) `reduceGame(game, lobby, id, action, room)` also refuses; (b) only `moveElf(game, elf, dir, room)` and the
      hub refuses. **Chosen: (a)**: no rule in the hub, the same shape as `reduceLobby`, and S-07 adds its action there. Cost: small.
- [x] **Q2. Which event is a press?** (a) `pointerdown`, plus `click` with `detail === 0`; (b) `click`; (c) `touchstart` and `mousedown`.
      **Chosen: (a)**: (b) loses the second finger and reacts only at the release. Cost: small, `dpad.ts` only.
- [x] **Q3. A new view during a slide?** (a) Go from the current place straight to the newest tile; (b) queue the steps; (c) jump to the old target
      first. **Chosen: (a)**: the only one that meets the 150 ms without a jump. The elf can cut a corner. Cost: small, `slide.ts`.
- [x] **Q4. How long is the slide?** (a) 130 ms; (b) 150 ms, which ends up to 17 ms too late. **Chosen: (a)**. Cost: one constant.
- [x] **Q5. Several tiles at once, after a lost connection of the TV?** (a) The same slide; (b) a jump. **Chosen: (a)**: no special case. Cost: small.
- [x] **Q6. When are the texts on the TV drawn again?** (a) Only when they change; (b) with every view, as today. **Chosen: (a)**: one small
      function keeps the textures out of the slide. Cost: small.
- [x] **Q7. Size of the arrows?** (a) 60 px, D-pad 180 px; (b) 56 px, 169 px; (c) 64 px, 190 px. **Chosen: (a)**: above the limit, and Action and
      Magnifier still fit in the sizes of the design. Cost: CSS only.
- [x] **Q8. Size of the elf on the pad?** (a) 72×94; (b) 96×125, as on the waiting screen. **Chosen: (a)**: the pad also fits in a browser with tall
      bars. Cost: CSS only.
- [x] **Q9. How long is an arrow shown as pressed?** (a) As long as the finger is on it; (b) a fixed time. **Chosen: (a)**: no timer, and each finger is
      separate. Arrow keys of a computer do not light up the arrow. Cost: small.

## ADR

Needed? **No.** The server computes moves with pure functions (ADR 0003), `move` is already in the draft of `PROTOCOL.md`, and there is no new dependency.
The sentence that only the TVs get a message after a move makes the draft more exact; it does not change the format or the rules of checking.

## Deviations

- **Step 10, the icon of an arrow.** The triangle from the design, rotated by 45°, seems to point in any of three directions. The icon is now
  an arrow with a shaft, 32 px instead of 24 px.
- **Step 9, the tests were green before the code.** The elves already jumped to the right tiles after step 4, so the E2E scenario only guards
  the change of the scene. The slide itself is tested in `slide.test.ts` and was checked on frames of a stopped clock in step 10.
- **Step 7, `preventDefault` on a repeated `keydown`** is only for Enter, so a held Tab still works on an arrow.
