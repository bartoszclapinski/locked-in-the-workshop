# Plan 008. Room engine: objects, conditions, effects

- Spec: `docs/specs/008-room-engine.md` (story S-07)
- Status: Done <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Branch: `night/2026-12-18` (night mode, rule 1; otherwise `feat/008-room-engine`)

## Approach

`src/shared/rooms` learns to read objects and rules, strictly, and to say which object is in reach and which rule applies. `reduceGame` gets a second action
that applies the effects to two new fields of `GameState`: `flags` and `toasts`. The server sends a private `toast` in `phoneView` and the public list of objects in
`tvView`. The phone gets the Action button, Space and a message that hides after 4 seconds. The TV draws the furniture as polygons, cut into one piece per tile, so the
existing `inDrawingOrder` is enough. No new dependency, no ADR, `v` stays `0`.

### The room file

```json
{
  "id": "crate",
  "look": "crate",
  "tiles": [{ "x": 4, "y": 5 }],
  "blocks": true,
  "rules": [
    {
      "conditions": [{ "type": "skill", "elf": "strongman" }],
      "effects": [{ "type": "message", "text": { "pl": "Dasz radę…", "en": "You can…" } }]
    },
    {
      "conditions": [],
      "effects": [{ "type": "message", "text": { "pl": "Ani drgnie…", "en": "It won't…" } }]
    }
  ]
}
```

| Field     | Required | Meaning                                                                                                                            |
| --------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `objects` | yes      | may be empty; the order is the priority of Action                                                                                  |
| `id`      | yes      | not empty, unique in the room                                                                                                      |
| `look`    | yes      | `tree`, `conveyor`, `table`, `runeBoard`, `present`, `shaft`, `safe`, `door`, `crate`                                              |
| `tiles`   | yes      | at least one. For something on a wall: the tiles of the floor in front of it. The shape is drawn from the first tile               |
| `blocks`  | yes      | whether elves can enter `tiles`; required, because a forgotten one would open a way                                                |
| `useFrom` | no       | the tiles from which it can be used; without it: one step from `tiles`, not diagonally, inside the room and not the `tiles` itself |
| `rules`   | no       | without it the object has no rules                                                                                                 |

- **`useFrom` is written only for** the rune board `(0, 2), (0, 3)`, the door `(5, 0), (6, 0)` and the shaft `(4, 5), (4, 4), (3, 5), (5, 5), (4, 6)`. In the parsed room it is always
  filled, so the rest of the code has no second case.
- **A rule needs both fields.** `conditions: []` is always met; `effects` has at least one. Types: `skill { elf }`, `flag { flag }` (met when set), `message { text }`,
  `setFlag { flag }`. There is no "flag not set": an earlier rule covers that.
- **Strict at every level**: the room, `startTiles`, a tile, an object, a rule, a condition, an effect. `fields.ts` has one function that refuses a field that is not on the list. Texts use
  `localizedTextProblem`, which refuses extra keys already. `readTile` stays tolerant, because the protocol uses it too; the room checks the fields of a tile itself.
- **Errors name the place**: `objects[6].rules[0].effects[0].text: "en" is missing`. `loadRoom` already adds the file, and `main.ts` already prints the error and exits.
- `tiles` of a conveyor or a table go along `x`, in order. This is in the README of the rooms, not checked.

### Engine

- **`objectInReach(room, tile)`** = the first object **with rules** whose `useFrom` has the tile. **`firstRuleMet(rules, { elf, flags })`** = the first rule with all conditions met. Neither
  knows ids of objects. Both are in `rooms`; `reduceGame` applies the effects one after another.
- **No object in reach, or no rule met** → the general message `nothingHere`. The engine does not go on to the next object (Q2).
- **A rule without a `message`** changes flags only: the phone gets nothing and the last message stays until its 4 seconds end.
- **`GameState.flags`** is a list of strings (it can be saved as JSON in S-25). It starts empty, because `gameAfterLobbyChange` makes a new game from `null` (19).
- **`GameState.toasts`** has the last message of a player by `PlayerId`: `{ number, text }`, where `text` is a `LocalizedText` or the code `'nothingHere'`. The name is from the draft of
  `PROTOCOL.md`; `message` is already the technical text of `error`.
- **`number` counts the messages of this player**, so two identical ones in a row differ. It starts again after a message is cleared. That is safe, because a page that goes on always sees
  `toast: null` in between (its first view after every `join`). A counter of the whole game would tell the phone how often the others press.
- **Blocked tiles**: one more condition in `isFree`, so moves, `nearestFreeTile` and every return get it together (2, 5). There is always a free tile, because starting tiles cannot be blocked.
  "Nearest" stays a distance, not a way to walk (a risk of plan 007): the test of (4) proves that no part of the floor is cut off.

### When a message is cleared (12)

| Way back                                   | What clears it                                                                                                                                   |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| the loss was noticed (closed page, reload) | `gameAfterLobbyChange`: an absent player and an ended seat have no toast                                                                         |
| the loss was **not** noticed               | the lobby does not change and `updateLobby` returns at once. `Hub.join` calls `withoutToast(game, id)` **before** it sends the first `phoneView` |

### Who gets what

| After                              | Phones                                                                                                 | TVs                   |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------ | --------------------- |
| a move that changes something      | nothing, as today                                                                                      | `tvView`              |
| `action`                           | `phoneView` to the phone whose `toasts[id]` is another object: in this story only the one that pressed | **nothing**           |
| a change of the lobby, as today    | `phoneView` to all, with the stored toast and the same `number`                                        | `tvView`, `lobbyInfo` |
| a return that changes nothing else | `welcome` and `phoneView` with `toast: null` to this phone                                             | nothing               |

`play` in the hub compares `tiles` and `toasts[id]` of the old and the new state by identity. Flags are not public and nothing the TV draws depends on them, so a `tvView` after an action would
be an identical copy.

### `tvView` (21)

`objects: [{ id, look, tiles }]` next to `players`, not inside `room`: in S-09 objects move and the room does not. `viewForTv` picks the three fields one by one; `blocks`, `useFrom` and `rules`
stay on the server. `tiles` is enough for everything on the TV: `look` says whether the shape is on the left wall (rune board), on the right wall (door), flat on the floor (shaft) or standing.
The shaft is sent although the crate stands on it: the spec makes all objects and places public.

### Phone

- **`PhoneModel.toast`** is what is shown now; `view.toast` is what the server has stored. `applyMessage` on `phoneView`:

  | `view.toast` that comes                            | `model.toast`                                                 |
  | -------------------------------------------------- | ------------------------------------------------------------- |
  | `null`                                             | `null`                                                        |
  | the same `number` as in the previous `view`        | does not change: the same object, or still `null` when hidden |
  | another `number`, or there was none in the old one | the new one                                                   |

- **The time is in `phoneSession.ts`**: when `model.toast` becomes another object, the old timer is cleared and a new one calls `hideToast` after `TOAST_MS = 4000`. A view that brings the same
  number keeps the object, so the time does not start again. `close()` clears the timer. `replaced` and a refused join also clear the toast.
- **Switching the language** draws the same toast with the other text (11); the time goes on.
- **`pressAction(model)`** works like `move`: only on the pad and only when `canAct`. The button is disabled without a connection, and `Connection.send` has no queue (16).
- **One press, shared with the arrows**: the listeners of `createArrow` in `dpad.ts` move to `pressButton.ts` (`pointerdown`, capture, `data-pressed`, `click` with `detail === 0`, no repeated
  Enter). Arrows and Action use it, so a held finger is one press.

**Space**, in the `keydown` and `keyup` listeners on `window`, only while `shownScreen === 'pad'`:

| Case                                     | What happens                                                                                                                                                                                                                                                                            |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Space, whatever has the focus            | one `action`. `preventDefault` on `keydown` **and** on `keyup`: a focused button clicks on `keyup`, in Chromium only if its `keydown` was not cancelled; the second one is for browsers that click anyway (Firefox, not checked here). The language button does not react to Space here |
| held                                     | `event.repeat` is ignored, but cancelled, so the page does not scroll                                                                                                                                                                                                                   |
| in the first 400 ms of the pad           | cancelled and not remembered (`pad.inert`), like the arrow keys; its repeats after the pause do nothing                                                                                                                                                                                 |
| Enter                                    | not touched: it still clicks the focused arrow, Action or language button                                                                                                                                                                                                               |
| with Ctrl, Alt, Shift or Meta            | left to the browser, like the arrow keys                                                                                                                                                                                                                                                |
| before Start, or on any screen but `pad` | the listeners do nothing: Space types in the form and presses buttons                                                                                                                                                                                                                   |

**Layout** (measured with the styles of the page at 360×640, in both languages):

| Part              | Size                                                                                                                                                            |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.controls`       | a row at the bottom: the D-pad (180 px, as today) on the left, Action (100×100) at the right bottom corner, 32 px between them. Above Action fits the Magnifier |
| `.toast-place`    | above the row, **always** 92 px high, also when empty: a message cannot move the arrows. Enough for 3 lines of 20 px; the longest text needs 2                  |
| `.toast`          | cream pill with dark bold text, 20 px, `role="status"`                                                                                                          |
| `.pad-info`       | the rest. On screens up to 700 px high the picture of the elf is 48×62 instead of 72×94; then everything fits in 640 px                                         |
| pressed, disabled | Action: cream while pressed, opacity 0.4 without a connection                                                                                                   |

### TV

- **One piece per tile.** A single key for a long object is not enough: an elf at (1, 1) has to be in front of the conveyor (1, 0)–(4, 0), which the middle of the conveyor gets wrong; for the
  table the first tile fails with an elf at (6, 1) and the last one with an elf at (5, 3). Cut along `x`, every piece has a tile of its own. A script moved an elf in 2% steps between all pairs
  of free neighbouring tiles and compared it with every piece it overlaps on the screen: no wrong order. The same check becomes the unit test (22).
- **Two layers.** Rune board, door and shaft are flat, so they are drawn once, after `roomShapes`, in the container of the empty room. Standing pieces are `Graphics` in the container of the
  elves (renamed to `standing`). `placeElves` sorts pieces and elves together with `inDrawingOrder` and calls `bringToTop` in that order.
- **`objectShapes.ts`** has one function per look in a `Record<ObjectLook, …>`, so a forgotten look does not compile. The result is `Shape[]`, as in `roomShapes.ts`. Circles are polygons with 14
  corners, lines are thin polygons.
- **No outline on cut objects** (conveyor, table top), otherwise the cuts would be seen. Neighbouring pieces share their corners exactly.
- Offsets in the tables are in tiles from the first tile of the object, heights in pixels, as in `scene()`. The rune board is drawn from 1.65 to 3.35, as in the design, although it is used from
  (0, 2) and (0, 3): its first tile is (0, 2), so it starts at −0.35.

`box(x, y, width, depth, height, from)` is a block with three visible faces; `color` is a row of the second table:

| Look          | Shapes                                                                                                                                                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| tree          | trunk `box(.4, .4, .2, .2, 14, 0)`, tree 1 `box(.1, .1, .8, .8, 34, 14)`, tree 2 `box(.2, .2, .6, .6, 30, 48)`, tree 3 `box(.3, .3, .4, .4, 26, 78)`, star `box(.44, .44, .12, .12, 10, 104)`                                        |
| conveyor      | all tiles: frame `box(0, .08, length, .84, 26, 0)`, belt `box(.05, .15, length − .1, .7, 3, 26)`                                                                                                                                     |
| table         | legs `box(.1 and length − .2, .15 and .75, .1, .1, 40, 0)`, top `box(.05, .1, length − .1, .8, 6, 40)`                                                                                                                               |
| large present | present `box(.1, .1, .8, .8, 54, 0)`, ribbons `box(.45, .09, .1, .82, 55, 0)` and `box(.09, .45, .82, .1, 55, 0)`                                                                                                                    |
| safe          | safe `box(.08, .08, .84, .84, 82, 0)`; on the left face an outline from .18 to .82, heights 12–72, and a gold dial: radius 10, inside 3.5, in the middle at height 46                                                                |
| crate         | crate `box(.06, .06, .88, .88, 60, 0)`, planks 1.5 px wide at heights 20 and 40 on both faces                                                                                                                                        |
| shaft         | on the floor: a square from .12 to .88 with an edge, three slats from .2 to .8 at .32, .5 and .68                                                                                                                                    |
| rune board    | on the left wall, along `y`: frame −.35 to 1.35, heights 46–122; board −.28 to 1.28, heights 52–116; six gold runes from `scene()`                                                                                                   |
| door          | on the right wall, along `x`: frame .05 to 1.95, heights 0–120; door .18 to 1.82, heights 0–110; panels .30–.92 and 1.08–1.70 at heights 12–52 and 62–100; gold knob: radius 4.5 at 1.62, height 56; lamp: radius 6 at 1, height 130 |

Colors converted from oklch (a Chromium canvas). Gold is `palette.gold`.

| Box           | Left face | Right face | Top      | Edge     |
| ------------- | --------- | ---------- | -------- | -------- |
| trunk         | `5c3824`  | `45240f`   | `76513c` | `250700` |
| tree 1        | `0f6a31`  | `00531b`   | `33854a` | `003200` |
| tree 2        | `137738`  | `005f21`   | `389252` | `003d00` |
| tree 3        | `258343`  | `006b2d`   | `459f5d` | `004908` |
| star          | `f0c551`  | `d6ab32`   | `ffe271` | `af8500` |
| frame of belt | `414f5d`  | `2c3947`   | `596877` | –        |
| belt          | `202429`  | `0e1216`   | `373b40` | –        |
| table legs    | `774826`  | `5f330f`   | `936240` | `3d1300` |
| table top     | `9a633b`  | `814c24`   | `b77d56` | –        |
| present       | `c74b47`  | `ac3031`   | `e76761` | `83000d` |
| ribbon        | `e4b750`  | `ca9d33`   | `ffd46f` | `a37800` |
| safe          | `414853`  | `2c333d`   | `59616c` | `10171f` |
| crate         | `a47641`  | `8b5e29`   | `c0915c` | `673d00` |

Others: outline of the safe `222933`, inside of the dial `372c15`, plank `6c411a`, shaft `1d252d`, its edge `5b646f`, slat `4d5660`, frame of the rune board `3c2111`, board `53311b`, frame of the
door `422518`, door `905a33`, panel `814c24`, lamp `e64343`, its edge `2f1c19`.

Left for S-11: baubles, presents on the conveyor, note and candle, window, garland, HUD, marker. The baubles and some presents also have the exact colors of the elves, which the E2E tests count.

### Types and signatures

```ts
// src/shared/rooms/fields.ts – for all readers of the room file; errors have the form `${place}: …`
export function readFields(value: unknown, place: string, known: readonly string[]): Record<string, unknown>;

// src/shared/rooms/rules.ts
export type Condition = { type: 'skill'; elf: ElfId } | { type: 'flag'; flag: string };
export type Effect = { type: 'message'; text: LocalizedText } | { type: 'setFlag'; flag: string };
export interface Rule {
  readonly conditions: readonly Condition[];
  readonly effects: readonly Effect[];
}
export function readRules(value: unknown, place: string): Rule[];
export function firstRuleMet(
  rules: readonly Rule[],
  by: { elf: ElfId; flags: readonly string[] },
): Rule | null;

// src/shared/rooms/objects.ts
export const OBJECT_LOOKS = ['tree', 'conveyor', /* … */ 'crate'] as const;
export type ObjectLook = (typeof OBJECT_LOOKS)[number];
export function isObjectLook(value: unknown): value is ObjectLook;
export interface RoomObject {
  id: string;
  look: ObjectLook;
  tiles;
  blocks: boolean;
  useFrom;
  rules;
} // all readonly
export function readObjects(value: unknown, size: GridSize): RoomObject[];
export function isBlocked(objects: readonly RoomObject[], tile: Tile): boolean;
export function objectInReach(objects: readonly RoomObject[], tile: Tile): RoomObject | null;

// src/shared/game
export type GameAction = { t: 'move'; dir: Direction } | { t: 'action' };
export interface Toast {
  readonly number: number;
  readonly text: LocalizedText | 'nothingHere';
}
export interface GameState {
  /* … */ readonly flags: readonly string[];
  readonly toasts: Readonly<Record<PlayerId, Toast>>;
}
export function withoutToast(game: GameState | null, id: PlayerId): GameState | null; // the same object when there is none
export interface PhoneView extends LobbyPhoneView {
  readonly toast: Toast | null;
} // phoneView.ts
export function viewForPhone(game: GameState | null, lobby: LobbyState, id: PlayerId): PhoneView;
export interface TvObject {
  readonly id: string;
  readonly look: ObjectLook;
  readonly tiles: readonly Tile[];
}

// src/client/phone
export function pressAction(model: PhoneModel): PhoneStep;
export function hideToast(model: PhoneModel): PhoneModel;
export function isActionKey(event: KeyPress): boolean; // padKeys.ts, next to directionOfKey
export function onPress(button: HTMLButtonElement, press: () => void): void; // pressButton.ts

// src/client/tv/objectShapes.ts – no Phaser
export interface ObjectPiece {
  readonly tile: Tile;
  readonly shapes: readonly Shape[];
}
export function flatShapes(objects: readonly TvObject[], projection: Projection): Shape[];
export function standingPieces(objects: readonly TvObject[], projection: Projection): ObjectPiece[];
```

`PhoneView` moves to `game/phoneView.ts`, because `lobby` must not import `game` or `i18n`. The type in `lobby/views.ts` becomes `LobbyPhoneView`; `viewForPlayer` does not change.

**Module boundaries.** `rooms` imports `grid`, `lobby` (elf ids) and, newly, `i18n`. `protocol` newly uses `rooms` (`isObjectLook`) and `i18n`. Both go into the table of `ARCHITECTURE.md` in the last
step. `content/rooms/*.json` is found by `translations.test.ts` at any depth; it catches what the parser does not: identical texts.

## Files

| File                                                                                             | Change                                                                                    |
| ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `src/shared/rooms/fields.ts`, `objects.ts`, `rules.ts`                                           | new – strict reading, objects, conditions and effects                                     |
| `src/shared/rooms/room.ts`, `index.ts`                                                           | change – `objects`, unknown fields refused                                                |
| `content/rooms/packing-room-v1.json`                                                             | change – furniture and texts                                                              |
| `src/shared/game/floor.ts`, `gameState.ts`, `reduceGame.ts`, `tvView.ts`                         | change – blocked tiles, flags, toasts, action, objects                                    |
| `src/shared/game/phoneView.ts`                                                                   | new – the lobby view with the toast                                                       |
| `src/shared/lobby/views.ts`, `protocol.ts`                                                       | change – name of the type; `action`, `toast`, `objects`                                   |
| `src/server/hub.ts`, `testPlayers.ts`                                                            | change – routing, who gets what, clearing; list of objects                                |
| `src/server/action.test.ts`                                                                      | new – this story over a real WebSocket                                                    |
| `src/client/phone/phoneModel.ts`, `phoneSession.ts`, `phoneScreens.ts`, `strings.ts`             | change – action, toast, its time, texts                                                   |
| `src/client/phone/pressButton.ts`                                                                | new – taken out of `dpad.ts`                                                              |
| `src/client/phone/arrowKeys.ts` → `padKeys.ts`                                                   | rename and change – Space                                                                 |
| `src/client/phone/dpad.ts`, `main.ts`, `index.html`, `styles.css`                                | change – button, message, layout, keys                                                    |
| `src/client/tv/objectShapes.ts`                                                                  | new – furniture as polygons                                                               |
| `src/client/tv/RoomScene.ts`, `roomView.ts`, `mirror.ts`                                         | change – pieces among the elves; `tv-object` with `data-id`, `data-look` and `data-tiles` |
| `tests/e2e/action.spec.ts`                                                                       | new                                                                                       |
| `tests/e2e/pages.ts`, `pad.spec.ts`, `room.spec.ts`, `return.spec.ts`, `elf-choice.spec.ts`      | change – see below                                                                        |
| `PROTOCOL.md`, `ARCHITECTURE.md`, `BACKLOG.md`, `README.md`, READMEs of rooms, phone, TV, server | change – step 14                                                                          |

### Existing tests whose route or expectation changes

Every route in the repository was run by a script against the furniture table. **Only one walk crosses a blocked tile**, in `pad.spec.ts` "one press is exactly one step". The walks of `move.test.ts`,
`seats.test.ts`, `room.spec.ts` and `return.spec.ts` use only (4, 2), (4, 3), (3, 4), (5, 4), (6, 4), (7, 4) and (5, 5) and stay. The tests of `shared/game` have a room of their own without furniture.

New walk of `pad.spec.ts` (Kuba stays at (5, 5); the number of presses per part is as before, plus the first `ne`):

| Part                 | Before                                                      | Now                                                                                           |
| -------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| quick taps           | `nw`×4 → (0, 4), `se`×5 → (5, 4); (2, 4) is now the present | one `ne` → (4, 3), then `nw`×4 → (0, 3), `se`×5 → (5, 3)                                      |
| two fingers          | `ne` + `se` → (6, 3)                                        | `sw` + `se` → (6, 4); (5, 2) is the table                                                     |
| at the wall          | `se` → (7, 3), `se` stays                                   | `se` → (7, 4), `se` stays                                                                     |
| held finger          | `sw` → (7, 4)                                               | `sw` → (7, 5)                                                                                 |
| arrow keys           | `ne`, `nw`, `sw`, `se` → (7, 4)                             | the same keys: (7, 4), (6, 4), (6, 5), (7, 5)                                                 |
| focus on an arrow    | `nw`: Enter (6, 4), Space (5, 4), held Enter (4, 4)         | `ne`: Enter (7, 4), Space (7, 3), held Enter (7, 2); `nw` would meet Kuba                     |
| the same, in step 10 | –                                                           | Enter (7, 4), **Space: one `action`, no step**, held Enter (7, 3) (the spec changes the rule) |

| Test                                                                                                                 | New expectation                                                                                                                                          | Step |
| -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| `room.test.ts` "drops unknown fields"                                                                                | an unknown field is an error, also in `startTiles` and in a tile; `valid` has `objects: []`                                                              | 1    |
| literals of `Room` in `floor`, `gameState`, `reduceGame` and `tvView` tests; `rooms.test.ts`                         | `objects: []`; from step 3 `rooms.test.ts` has the furniture                                                                                             | 1, 3 |
| literals of `GameState` in `gameState`, `reduceGame` and `tvView` tests                                              | `flags: []`, `toasts: {}`                                                                                                                                | 4    |
| literals of `phoneView` in `protocol.test.ts`, `phoneModel.test.ts`                                                  | `toast: null`; the type in `phoneScreens.test.ts` is `LobbyPhoneView`                                                                                    | 5    |
| literals of `tvView` in `protocol`, `tvView`, `tvModel`, `roomView` tests; `elfChoice.test.ts` "opens the game for…" | `objects`; the exact check in `elfChoice.test.ts` stays exact, with a written list in `testPlayers.ts`                                                   | 7    |
| `phoneModel.test.ts`, the initial model                                                                              | `toast: null`                                                                                                                                            | 8    |
| `pad.spec.ts` `expectArrows`                                                                                         | four buttons in `dpad` and five in `pad`                                                                                                                 | 9    |
| `room.spec.ts` (2 places) and `elf-choice.spec.ts`: more than 400 red pixels on the Strongman's tile                 | more than 300: the crate now covers his left side. Of 470 visible pixels 338 are left, so it is again about 85–90% of what can be seen (a sketch; check) | 12   |
| `return.spec.ts` "a napping elf…": more than 600 red pixels in the room                                              | still 600, but Ola first walks `ne` to (4, 3), where nothing covers her (656); next to the crate only about 515 are visible                              | 12   |

## Steps

Each step: test first (red), then code (green), `npm run check`, tick the box, commit. `npm run test:e2e` is also green from step 3 on; before that the E2E tests see no change.

### Shared

- [x] 1. **Objects in the room file, read strictly** — tests: `room.test.ts`, one case per mistake, each with its place: a missing field, a wrong type and an unknown field at every level (room,
      `startTiles`, tile, object); an unknown look, also `toString`; the same id twice; a tile and a `useFrom` tile outside; two blocking objects on one tile; a blocking object on a starting tile. Two
      objects that share a tile are fine when one does not block (shaft and crate). `objects.test.ts`: default `useFrom` in a corner, at an edge and for two tiles; `isBlocked`.
      `roomFile.test.ts`: a mistake in an object gives the file, the place and the problem in one error.
      Code: `fields.ts`, `objects.ts` without rules, `room.ts`; `"objects": []` in the packing room and in the test rooms.
      Commit `feat(008): objects in the room file, unknown fields are errors`.
- [x] 2. **Conditions and effects** — tests: `rules.test.ts`: mistakes in a rule, a condition, an effect and a text (missing language, empty, plain string, extra key), an unknown type, an unknown elf,
      no effects; `firstRuleMet`: the first of several, all conditions needed, an empty list is always met, none met → `null` (17). `room.test.ts`: a condition on a flag nobody sets; fine when another
      object sets it. `objects.test.ts`: `objectInReach` skips objects without rules and takes the first in the order of the file.
      Code: `rules.ts`, `rules` in `objects.ts`.
      Commit `feat(008): conditions and effects of objects`.
- [x] 3. **The furniture stands in the way** — tests: `rooms.test.ts`: the tiles, `blocks`, `useFrom` and starting tiles written out from the table of the spec (1); **for every room file**: from each starting tile an
      elf walks to a tile of `useFrom` of each object, and with any one free tile occupied all the others stay connected (4). For the packing room: a move towards each blocking object from each free
      neighbour changes nothing (2); (0, 2), (0, 3), (5, 0) and (6, 0) can be entered (3). `floor.test.ts`: a blocked tile is not free; the nearest tile skips it. `gameState.test.ts`: the tile is taken next
      to a blocking object, the return is never on the object (5). `reduceGame.test.ts`: the random walk gets a room with objects and checks this in every step. `move.test.ts`: Ola `sw` and Kuba `nw` into
      the crate → silence everywhere (2). `translations.test.ts` expects the room file in its list. `pad.spec.ts`: the new walk.
      Code: the furniture with all texts in the JSON; `isFree`.
      Commit `feat(008): furniture of the packing room blocks the way`.
- [x] 4. **Action in the game** — tests: `reduceGame.test.ts`: `notAllowed` without a game, a player or a tile; message, `nothingHere` away from everything and next to an object without rules (8); all effects in
      order, the last of two messages stays; no rule met; a rule without a message; the same message twice has another `number` (10); another player's toast and all tiles stay the same objects; frozen input. The
      **test room with a lever and a gate** defined in the test: one player sets the flag, the other gets another answer (18). `gameState.test.ts`: a toast goes when its player becomes absent or leaves and
      the others keep theirs, flags stay (edge case); a new game has no flags (19); `withoutToast` returns the same object when there is none. `content/rooms/packing-room-v1.test.ts`, the **playthrough**: the Strongman
      and each of the other five at the crate (6); the Strongman walks `ne ne ne se ne` to the door at (5, 0), then `se` to (6, 0), where the safe is first (7); Keen Ear uses the safe from (7, 1). It
      ends there, because the room cannot be finished before S-10.
      Code: `gameState.ts`, `reduceGame.ts`; `case 'action'` in the hub next to `move`, or it does not compile. No phone can send it yet.
      Commit `feat(008): action applies the first rule that fits`.

### Server and protocol

- [x] 5. **The message in `phoneView`** — tests: `phoneView.test.ts`: exactly the fields of the lobby view and the own toast, never that of another player; `null` before Start. `protocol.test.ts`: accepts `null`, a text in both
      languages and the code; refuses a missing field, a text with one language, another code, `number` 0 or missing; drops extra fields.
      Code: `phoneView.ts`, the new name in `views.ts`, parser, `sendPhoneView`, types in the phone.
      Commit `feat(008): phone view carries a private message`.
- [x] 6. **`action` on the server** — tests: `protocol.test.ts`: `action`, extra fields dropped. `action.test.ts` (real WebSocket): Kuba (Tiny) at the crate gets „Ani drgnie…” within 1 s, Ola (Strongman)
      the other text, and the next move still meets the crate (6); the TV and the other phone are silent; **all raw frames** to the TV and to the other phone, also after a later change of the
      lobby, have neither language of the text (9); that later `phoneView` brings the same `number`; pressed twice → two numbers (10); not joined, before Start → `notAllowed`, silence, and a
      later Action has number 1 (15). Return (12): after a closed connection, and through a newer connection **while the old one is still open**, the first `phoneView` has `toast: null`, and so has the next one.
      Code: parser, `play` (who gets what), `withoutToast` in `join`.
      Commit `feat(008): action button message on the server`.
- [x] 7. **Objects for the TV** — tests: `tvView.test.ts`: exactly `id`, `look`, `tiles`, from a room with rules, texts and flags (21). `protocol.test.ts`: refuses an unknown look, no tiles, a tile outside, an empty id; drops
      `rules`. `roomView.test.ts`: `sameTexts` does not depend on objects. `action.test.ts`: the raw `tvView` after Start and after an Action has none of `rules`, `conditions`, `effects`,
      `useFrom`, `flags` or the texts (21). `room.spec.ts`: nine `tv-object` elements on the right tiles, also after a reload of the TV.
      Code: `viewForTv`, parser, `roomView.ts`, `mirror.ts`, test data.
      Commit `feat(008): the tv knows the objects of the room`.

### Phone

- [x] 8. **Pressing and showing, without the page** — tests: `phoneModel.test.ts`: `pressAction` sends `action` only on the pad, and nothing when disconnected, joining or replaced (16); the table of `applyMessage` above. New
      `phoneSession.test.ts` with a fake socket and fake time: gone at 4000 ms, not at 3999; the same text again at 3 s stays until 7 s; a repeated view with the same number at 3 s does not prolong
      it, and at 5 s does not bring it back (10); nothing is sent after the connection returns (16); no timer after `close()`.
      Code: `phoneModel.ts`, `phoneSession.ts`.
      Commit `feat(008): phone keeps a message for four seconds`.
- [x] 9. **The button and the message** — tests, `action.spec.ts`: Kuba taps Action next to the crate → „Ani drgnie. Potrzebny Siłacz.” within 1 s, Ola's phone shows nothing, the crate stays in the mirror (6); the language
      button changes the text (11); it disappears by itself; Tiny one step away gets „Tu nic nie da się zrobić.”; a finger held for 3 s sends one `action` (13). `pad.spec.ts` at 360×640 with two small phones (the
      Handyman has the longest label and goes `sw`, `nw` to the crate; the Strongman stands next to it), both languages, so both longest texts are covered: no scrolling, the message fits in its
      place, Action is at least 56×56, inside the screen and outside the D-pad, and the rectangles of all four arrows are the same with and without a message (23).
      Code: `pressButton.ts`, `dpad.ts`, `index.html` (`action-button`, `toast`), `styles.css`, `strings.ts`, `main.ts`. `touch` and the sent messages move from `pad.spec.ts` to `pages.ts`.
      Commit `feat(008): action button and private message on the phone`.
- [x] 10. **Space** — tests: `padKeys.test.ts`: Space yes, with a modifier no, other keys no. `pad.spec.ts`: the last part of the walk; Space with the focus on an arrow, on Action, on the language button and on
      nothing gives one `action`, no step and no other language; Enter on the language button still switches it; Space held for 3 s → one `action`, no scrolling (13, 14). Before Start Space types into the name and presses the focused
      Ready and Start buttons (14). The test of the first 400 ms also presses Space: swallowed and not sent.
      Code: `padKeys.ts`, the two listeners in `main.ts`.
      Commit `feat(008): space is action on a computer`.

### TV, E2E, documents

- [x] 11. **Shapes and their order** — tests, `objectShapes.test.ts`, with the real room file: every look has shapes; a blocking object stays within the columns of its tiles and the whole room within the 1280×720 picture; pieces
      of the conveyor and the table share their cut corners; flat things are only the rune board, the door and the shaft. **Order**: for every free tile and every step between two free
      neighbours, in 10 parts, for every piece that overlaps the rectangle of the elf: an elf further along `x` or `y` than the tile of the piece comes after it, otherwise before it (22).
      _Corrected during the implementation:_ in the middle of a step this rule is wrong, e.g. an elf at (6, 0.1) is behind the safe (7, 0). The test compares whole tiles instead: an elf whose
      tile lies entirely behind the one of the piece along `x` or `y` comes before it, entirely in front after it, and a pair that is both (diagonal) is skipped.
      Code: `objectShapes.ts`. If the file grows over about 200 lines, `box` goes to `isoBox.ts`.
      Commit `feat(008): shapes of the furniture`.
- [x] 12. **Furniture on the TV** — tests: the changed pixel counts above. `room.spec.ts`: the color of the crate, the safe and the tree is in its place; an elf at (4, 4) is partly covered by the crate, and Tiny, who walks `sw`,
      `nw` to (4, 6), covers it (22); Action changes nothing in the picture of the TV.
      Code: `RoomScene.ts`: flat shapes with the empty room, pieces sorted together with the elves.
      Commit `feat(008): furniture on the tv`.
- [x] 13. **The whole story and the look** — test: all of `npm run test:e2e`, twice in a row. Screenshots, not committed: the room with six elves next to the design, an elf in front of and behind the table, hairlines between
      pieces, a middle of a slide, the pad with both longest texts in 360×640 and on a big phone. Only sizes and colors may change here.
      Commit `fix(008): …`, only if something had to change.
- [x] 14. **Documents** — check: `npm run check`; every field in `PROTOCOL.md` agrees with `protocol.ts`, and the example in the README of the rooms with the parser.
      `PROTOCOL.md`: `action`, `toast`, `objects`, "Who gets what", checks of `action`. `ARCHITECTURE.md`: module table (`rooms` + i18n, `protocol` + rooms and i18n), the names of the types today,
      `viewForPhone`. `content/rooms/README.md`: fields, priority, types, checks, length of a message (at most 3 lines), walls. `README.md`: Action and Space. READMEs of phone, TV and server.
      `BACKLOG.md`: status. Spec: nothing.
      Commit `docs(008): room engine`.

## Criteria → steps and tests

| Criterion                         | Steps   | Automatic test                                                 | Only in the playtest     |
| --------------------------------- | ------- | -------------------------------------------------------------- | ------------------------ |
| 1. Objects and starting tiles     | 3       | `rooms.test.ts`                                                | –                        |
| 2. Blocking objects               | 3       | `rooms.test.ts`, `move.test.ts`                                | –                        |
| 3. Rune board and door            | 3       | `rooms.test.ts`                                                | –                        |
| 4. Everything can be reached      | 3       | `rooms.test.ts`, over all files                                | –                        |
| 5. Return, never on an object     | 3       | `floor.test.ts`, `gameState.test.ts`, `reduceGame.test.ts`     | –                        |
| 6. Crate, not the Strongman       | 4, 6, 9 | `packing-room-v1.test.ts`, `action.test.ts`, `action.spec.ts`  | –                        |
| 7. Safe and door                  | 4       | `packing-room-v1.test.ts`                                      | –                        |
| 8. Nothing to use                 | 4, 9    | `reduceGame.test.ts`, `action.spec.ts`                         | –                        |
| 9. Private text                   | 5, 6    | `phoneView.test.ts`, `action.test.ts`                          | –                        |
| 10. Four seconds                  | 4, 6, 8 | `reduceGame.test.ts`, `action.test.ts`, `phoneSession.test.ts` | is it long enough        |
| 11. Language                      | 9       | `action.spec.ts`                                               | –                        |
| 12. No old message after a return | 4, 6    | `gameState.test.ts`, `action.test.ts` (both ways back)         | –                        |
| 13. Held Action                   | 9, 10   | `action.spec.ts` (finger), `pad.spec.ts` (Space)               | –                        |
| 14. Space                         | 10      | `padKeys.test.ts`, `pad.spec.ts`                               | Firefox and Safari       |
| 15. `notAllowed`                  | 4, 6    | `reduceGame.test.ts`, `action.test.ts`                         | –                        |
| 16. No connection                 | 8       | `phoneModel.test.ts`, `phoneSession.test.ts`                   | –                        |
| 17. First rule, all effects       | 2, 4    | `rules.test.ts`, `reduceGame.test.ts`                          | –                        |
| 18. Lever and gate                | 4       | `reduceGame.test.ts`                                           | –                        |
| 19. Flags of a new game           | 4       | `gameState.test.ts`                                            | –                        |
| 20. Mistakes in the file          | 1, 2    | `room.test.ts`, `rules.test.ts`, `roomFile.test.ts`            | –                        |
| 21. Nothing private on the TV     | 7       | `tvView.test.ts`, `action.test.ts`                             | –                        |
| 22. Look and order                | 11, 12  | `objectShapes.test.ts`, `room.spec.ts`; screenshots            | recognized from the sofa |
| 23. 360×640                       | 9       | `pad.spec.ts`                                                  | real phones              |

## Risks and questions

### Risks

- **Pixel counts are from a sketch**, drawn with the sizes above in Chromium, not from Phaser. If a count in step 12 is close to its limit, correct the limit to about 85% of the measured value and write it here.
- **Colors of elves in the furniture.** Some E2E tests expect exactly 0 pixels of an elf color. The furniture colors are at least 18 away from every elf color (the tests allow 3), but smoothed
  edges mix colors. If such a test finds a few pixels in step 12, change the color of the furniture slightly, not the test.
- **Hairlines between pieces** of the conveyor and the table. Phaser smooths edges with multisampling, which should not show shared edges; checked in step 13. If they are seen, pieces overlap by 1 px.
- **Space in Firefox and Safari** cannot be tested here: Playwright runs Chromium. The cancelled `keyup` is there for Firefox.
- **A system font wider than that of this laptop** could need three lines for the longest text; there is room for exactly three.
- **Browser bars** leave less than 640 px on a small phone; then the page scrolls, as it could before. The free height is now nearly used up, and S-08 also needs some for "Next to you".
- **The crate stands next to two starting tiles** (Strongman and Tiny), so their first Action answers about the crate at once. This is the design; the playtest shows whether it helps.
- **S-09 moves objects**: positions go to `GameState`, `isBlocked` and `viewForTv` then read them there, and `play` must compare them. Nothing is prepared for this now.

### Questions

Answered by Claude in night mode on 2026-12-19 with the smallest option that is easy to change, to be confirmed by Bartosz:

- [x] **Q1. How are the tiles of use written?** (a) An optional list `useFrom`, without it "next to it"; (b) words like `"on"` and `"nextTo"`. **Chosen: (a)**: one field covers walls, shaft and furniture, and the
      spec wants a check of such tiles. Cost: small, three objects.
- [x] **Q2. The first object in reach has no rule that fits?** (a) „Tu nic nie da się zrobić.”; (b) try the next object. **Chosen: (a)**: the order of the spec is about objects, and the author sees at once that
      a last rule without conditions is missing. No room does this now. Cost: a few lines.
- [x] **Q3. A rule that only sets a flag?** (a) The phone shows nothing new; (b) the general message; (c) a message is required. **Chosen: (a)**: (b) would be untrue. Cost: one condition.
- [x] **Q4. Name of the field in `phoneView`?** (a) `toast`, as in the draft of the protocol; (b) `message`, as in the spec. **Chosen: (a)**: `error.message` is something else. Cost: rename.
- [x] **Q5. Does the TV get a message after an action?** (a) No, nothing it shows has changed; (b) always. **Chosen: (a)**. Cost: one line.
- [x] **Q6. Where is the rune board?** (a) As in the design, half a tile to the right of the two tiles from which it is used; (b) exactly above these tiles. **Chosen: (a)**: the design decides about the look, and (b) would come close to the
      window of S-11. Cost: one number.
- [x] **Q7. Space with the focus on the language button?** (a) Action; (b) switches the language, only arrows give Space away. **Chosen: (a)**: the button keeps the focus after a mouse click, so the next Space would change the language by
      surprise. Enter still works. Cost: one condition.
- [x] **Q8. How to find room for the message at 360×640?** (a) An own place that is always there, and a smaller picture of the elf on low screens; (b) the message replaces the sentence „Chodź strzałkami…”. **Chosen: (a)**: nothing disappears or moves.
      Cost: CSS only.
- [x] **Q9. Look of the message?** (a) The cream pill of the design, but 20 px instead of 14 px; (b) exactly 14 px. **Chosen: (a)**: the spec wants it readable at a glance. Cost: CSS only.
- [x] **Q10. Are the tiles of a conveyor, a table and wall objects checked against their look?** (a) No, only described in the README; (b) an error. **Chosen: (a)**: not on the list of the spec, and a mistake is seen on the TV at once. Cost: small.

## ADR

Needed? **No**, as the spec says. ADR 0004 already decides about objects, conditions and effects in JSON, checked at server start and in the tests. `action`, `toast` and the objects in `tvView` are in the draft
of `PROTOCOL.md`. There is no new dependency; `rooms` and `protocol` only use two more pure modules of `shared`, which the module table of `ARCHITECTURE.md` records.

## Deviations during the implementation

- **Order test (step 11).** The rule "further along `x` or `y` comes after" is wrong in the middle of a step, see the note in the step. The drawing order itself did not change.
- **Errors of the room file** read `objects[0].blocks must be true or false`, like the older ones, instead of `objects[0].blocks: …`. Only a problem of a text or a flag comes after a colon.
- **An empty `rules` or `useFrom` list is refused.** Without the field the object has no rules, so an empty list is probably a mistake.
- **Wide outlines** (dial, lamp, edge of the shaft, ring rune) are two shapes, one on the other, because a `Shape` has only a 1 px outline.
- **Pixels of the Strongman on his starting tile (step 12):** 359 measured in the game, not 338 as in the sketch. The limit is 300, as planned.
- **Red before green:** the unit tests of step 11 and the E2E tests of steps 3, 7, 9 and 12 were first run together with the code, so they were not seen red. The E2E tests of step 10 and the unit and
  integration tests of the other steps were.
- **Step 13** needed no changes, so it has no commit. The middle of a slide was not looked at in a screenshot; the order test covers it.
