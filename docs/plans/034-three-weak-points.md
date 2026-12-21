# Plan 034. Three weak points before the playtest

- Spec: `docs/specs/034-three-weak-points.md` (story S-50)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-21) – to be confirmed by Bartosz
- Branch: `night/2026-12-21` (night mode, rule 1; otherwise `feat/034-three-weak-points`)

> **Spoilers.** Bartosz plays the Toy Workshop, the Gingerbread Kitchen and the Rune Library. "The bands", "The message", "Steps" and "Criteria" give parts of them away.

## Approach

**The bands** are four objects in the room file with a new look, `tray`, that nobody can use, like the tree of the Packing Room. They reach the TV as every other object, so `tvView` gets **no** new field and `protocol.ts` does not change.
**The 500 ms** are checked in one place, `use` in `reduceGame.ts`, before anything else about Action. The old check for carrying goes away, because the new one contains it.
**The message** is a change of data in three places.

The biggest part is the existing tests: hundreds of them press Action twice at the same moment. They get their pauses **first**, while the old rule still holds, so every commit is green, and a guard in the helper finds tests that would silently check nothing.

_Measured_ means: run on 2026-12-21 outside the repo, in copies of the code with a draft of the rule and of the bands. _Calculated_ means: from the real colors and coordinates. Everything else is read from the code or expected. **The E2E suite was not measured**; one attempt gave a single result, see "E2E".

### The bands

**The data.** Four objects in `gingerbread-kitchen.json`, directly before `star1`:

```json
{ "id": "row1", "look": "tray", "tiles": [{ "x": 5, "y": 2 }, … { "x": 9, "y": 2 }], "blocks": false }
```

| Object | Tiles            | Joins                      |
| ------ | ---------------- | -------------------------- |
| `row1` | (5, 2) to (9, 2) | `star1`, `heart1`, `moon1` |
| `row2` | (5, 4) to (9, 4) | `star2`, `heart2`, `moon2` |
| `row3` | (5, 6) to (9, 6) | `star3`, `heart3`, `moon3` |
| `row4` | (5, 8) to (9, 8) | `star4`, `heart4`, `moon4` |

- **Why an object and not a new field of the room:** `objects` already has tiles, a look, the check of the file, the way to the TV and the order of drawing. A field `bands` would need a parser, a rule for levels, a field in `tvView`, its validation and another drawing path.
- **Nobody can use it.** Without `rules` Action passes it over, without `closeUps` the Magnifier and "Next to you" do, and `blocks: false` lets elves walk. `isCovered` looks only at blocking objects, so the cookies are not affected.
- **The same on every level:** `levels.ts` refuses a change of `look`, `tiles` and `blocks`. It has no `openWhen`, so it never changes (criterion 4).
- **Validation.** The existing parser is enough: tiles inside the room, a known look, unique ids, and `sign`, `signWhen`, `decor` and `openWhen` are refused for a look that is not on their lists. `protocol.ts` takes the looks from `OBJECT_LOOKS`. As for a `table`, the parser does not check that the tiles lie along `x`; a test over all room files does it for `tray`.

**The drawing.** New `src/client/tv/trayShapes.ts` with one polygon; `FLAT` in `objectShapes.ts` gets `tray` and passes the number of tiles as a fourth argument (`FLAT[look](at, open, sign, count)`).

- From −0.15 to `count` + 0.15 along `x` and from −0.15 to 1.15 along `y`, in tiles. So it is 1.3 tiles wide, and all tiles from the star to the moon are covered completely.
- **The gap.** Rows are 2 tiles apart, so 0.7 tiles stay bare. At 72 px a step of one tile along `y` is 32.2 px across the band (_calculated_): the band is 41.9 px wide and the gap 22.5 px.
- _Measured_ corners on the screen: `row1` (676, 284.6), (866.8, 380), (820, 403.4), (629.2, 308); every next one is 72 px to the left and 36 px lower. Furniture covers 0 %, 0 %, 1.8 % (the table) and 0 % of them.
- **The tips of the cookies stick out.** A cookie is bigger than its tile: _measured_ from −0.27 to 1.26 tiles. A band that holds them completely leaves a gap of only 15 px. The tips lie on the floor, where the dark edge has 2.81 and 2.43, so they stand out there, too.
- **Order.** `RoomScene` draws floor, walls, darkness, then the flat objects in the order of the file, then plates, then everything that stands. The bands are before the cookies in the file, so they are under them; elves and furniture are above both. `RoomScene.ts`, `roomShapes.ts`, `roomView.ts` and `plateShapes.ts` do not change.

**The color: `0xd9cbb8`**, a gray-beige like baking paper, without an outline. _Calculated_ with the WCAG formula:

| Against                                      | Contrast | Needed |
| -------------------------------------------- | -------- | ------ |
| floor `odd` `0xa57449`                       | 2.54     | 2      |
| floor `even` `0x9b6941`                      | 2.94     | 2      |
| dark edge of a cookie `0x5a2f14`             | 7.12     | 2      |
| dough `0x9c5a2c`                             | 3.37     | –      |
| icing `0xfff1dc`, which always lies on dough | 1.43     | –      |

It is not yellow like a shining plate and lighter than a gray one (3.05 against `0x6a727d`). It is not the icing either: it differs by at least 36 in every channel, and the E2E test that counts icing allows 3.

_Measured_: with the draft all tests of `src/client`, all of `src/shared`, `rooms.test.ts` and `src/server/gingerbreadKitchen.test.ts` pass, also "at least 75 % visible", except those in the table below. **I looked at pictures** of three widths (0.88, 1.3, 1.54 tiles) made from the same shapes without Phaser and without elves: with 1.3 the four rows are clear at once, the bare floor between them too, and shapes and icing can be told apart. This is not a TV and not a sofa.

### The 500 ms

```ts
// src/shared/game/doubleTap.ts (new; DOUBLE_TAP_MS and isDoubleTap move here from items.ts)
export const DOUBLE_TAP_MS = 500;
export function isDoubleTap(game: GameState, id: PlayerId, now: number): boolean;
export function withLastAction(game: GameState, id: PlayerId, now: number): GameState;

// reduceGame.ts
function use(game, actor, around) {
  if (isDoubleTap(game, actor.id, around.now)) return game; // the same object
  return withLastAction(carryOut(game, actor, around), actor.id, around.now);
}
```

`carryOut` is the `use` of today without its check. `GameState.handsUsedAt` becomes `lastActionAt`. `withItemMoved` no longer writes a time and loses `id` and `now`. `deedAt` does not change, so the name of the button does not know the 500 ms, as today.

| Moment                                                                          | The time of this player                                                           |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| an Action that is carried out, of every kind, also one that only says a message | set to `now`                                                                      |
| an ignored tap                                                                  | not changed; the state is the same object, so the hub sends nothing               |
| a step                                                                          | cleared in `step`                                                                 |
| a blocked step                                                                  | stays: `step` returns `game` before that                                          |
| the Magnifier, closing a close-up, the keypad                                   | stays, and none of them is slowed down                                            |
| another player acts, or pushes something away                                   | stays                                                                             |
| the connection is lost; the return; a seat ends                                 | cleared, as today (`ofConnected`, `withoutPrivate`)                               |
| the next room, a new game, playing on from a save                               | a new `GameState` with `{}`, as today                                             |
| a refused request (`notAllowed`)                                                | nothing: there is no new state                                                    |
| the Action that completes the room                                              | set; it does not matter, because `reduceGame` changes nothing in a completed room |

- **The old check** (`actionNameOf(deed) !== 'use'`) is removed, not kept next to the new one. One case changes: a step now ends the half second for items, too (criterion 12).
- **A close-up opened by Action:** whoever closes it with X and presses Action again within the same 500 ms is ignored. This follows from the rule of the spec.
- `<` and not `<=`: at 499.9 ms ignored, at exactly 500 ms carried out, as today.
- The clearing for one player is needed in two places, so `gameState.ts` gets `withoutLastAction(game, id)` next to `withoutCloseUp`; it returns the same object when there is nothing to clear.
- **The saved game** has no such field (read in `savedGame.ts`).

### The message

`book1`, `book2` and `book4` in `rune-library.json` (lines 199, 337, 643): „Zaklęcie działa! Ta księga już odpoczywa.” / "The spell works! This book is resting now." `levels` does not replace the rules of these books, so all levels get it (_read_). `book3` keeps `showCloseUp`.

### The tests that press twice

_Measured_ with the draft of the rule: before it all tests pass; after it 491 tests fail, and `nextRoom.test.ts` and `savedGame.test.ts` in `src/shared/game` do not even load. One of the 491 was only a timeout of `module-boundaries.test.ts` under load. The causes are few:

| Where                                                                                                                                                                    | What presses twice                                                       | How it gets the pause                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| tests with `Play`: boiler room, clock tower, kitchen, letter room, warehouse, library, toy workshop; `clearFlag`, `light`, `waitingPlaces`                               | `play.act(elf, { t: 'action' })` several times                           | `play.press(elf)`, see below. _Measured_: 78 calls can be replaced mechanically |
| `testPackingRoom.ts` (both tests of the Packing Room)                                                                                                                    | its own `take` always has the time 0                                     | its clock goes on by `DOUBLE_TAP_MS` before every Action                        |
| `rooms.test.ts`, "at the safe and at the door"                                                                                                                           | Action, keypad, Action at the time 0; the elf is put at the door by hand | the second one at `DOUBLE_TAP_MS`                                               |
| `testKeypadRoom.ts`, `finished`                                                                                                                                          | the same; used by `nextRoom` and `savedGame`                             | the first Action at `now − DOUBLE_TAP_MS`, so the room still ends at `now`      |
| `reduceGame.test.ts`, `items.test.ts`, `nextRoom.test.ts`                                                                                                                | the second call with the same `now`                                      | the second call later                                                           |
| server: `testFamily.ts` (`leavePackingRoom`, so all tests of single rooms), and `finish` or its like in `adventure`, `drawnCodes`, `levels`, `safe`, `savedGame`, `main` | Action, code, Action within a few ms                                     | `await pressAction(phone)` in `testPlayers.ts`                                  |
| `roomTime.test.ts`; `savedGame.test.ts`, "is on the disk before…"                                                                                                        | the same on a `Hub` without a network                                    | the first moves its fake clock; the second gets the same fake clock             |
| `action.test.ts`, "pressed twice gives two messages that differ"                                                                                                         | on purpose                                                               | the second press with `pressAction`                                             |

Already right: the nine solvers in `content/rooms/test*.ts` other than the Packing Room, `itemRooms.test.ts`, and both replays (`testReplay.ts`, `tests/e2e/replay.ts`). They already pause before **every** Action, not only for items.

**The helpers:**

- `Play.press(elf)`: waits only what is missing to 500 ms since the last Action of this player, then presses. `wait` lets plates go on, as in the game.
- `Play.act` **throws** when an Action would be ignored. So a test can never press for nothing without noticing it.
- `Play.tapAgain(elf)`: the second tap of a double tap, for the new tests; throws when it would **not** be ignored.
- `pressAction(phone)` in `src/server/testPlayers.ts` and in `tests/e2e/pages.ts`: remembers the last press of every phone in a `WeakMap`, waits the rest of 500 ms and a margin (20 and 50 ms, as the replays today), and presses. Both replays use it, so the pause is also kept **between** two calls of `replay` and after `finish`.

**Tests that would stay green and check nothing.** _Measured_ by letting the draft throw instead of ignoring. The guard finds those with `Play`; the last three need care:

- kitchen, "stays repaired, and is repaired by everybody…" (3 levels);
- library, "of … never turn after the spell" (12);
- toy workshop, "are never taken back by a melody that starts again" (3);
- `clearFlag.test.ts`, "is applied in the order of the rule" (2);
- `packing-room-v1.test.ts`, "the safe before the door until it is open";
- `reduceGame.test.ts`, "without a message leaves the last one, and a flag is set only once": it expects the same object after the second press. It gets a later press and compares flags and messages, because the time is now different;
- `src/server/items.test.ts`, "is told to this phone…": here the second tap **is** meant to be ignored; it stays.

**Tests that compare a whole `GameState` after an Action** get `lastActionAt` in the expected state: `deeds.test.ts` (19 rows), `reduceGame.test.ts`, `clearFlag.test.ts`, boiler room (1 test per valve and level), letter room, toy workshop (_measured_).

### E2E

- **Replays** wait on the phone of the elf until 550 ms have passed since its last tap. They do this today after every Action, so this adds nothing to them.
- **What breaks:** `finish` in `pages.ts` (Action, two to five keys, Action), used in 8 files, and the border between two parts of a replay. _Measured_: `adventure-end.spec.ts` with the draft lost a tap in the Toy Workshop, 316 ms after the one before, and failed. The replay itself never presses so early, so this is the border between two of its parts (concluded, not traced).
- `safe.spec.ts`, the test with `pressAtOnce`: opens the keypad, closes it and presses Action again. It gets a pause before its second press.
- `hurryTo` presses once in every room, and a new room has no time, so it needs nothing. `feeding.spec.ts` keeps its walk at the beginning; its comment and the README change.
- **Run time** (_expected_): at most 0.55 s for each of about 14 calls of `finish`, a few borders, and the new file with about 20 s. So under one minute on a suite of over 30 minutes.
- **`npm run check`** (_expected_): each game over real connections gets about 0.5 s for every Packing Room or small room; test files run side by side, so 10–20 s more in total. The whole Vitest suite takes 88 s now (_measured_ in the copy).

## Files

| File                                                                                             | Change                                                                                 |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `src/shared/game/doubleTap.ts`                                                                   | new, with a test                                                                       |
| `src/shared/game/reduceGame.ts`, `gameState.ts`, `items.ts`                                      | change – the rule, `lastActionAt`, no time in `withItemMoved`                          |
| `src/shared/game/testPlay.ts`, `testKeypadRoom.ts`; `content/rooms/testPackingRoom.ts`           | change – pauses, the guard                                                             |
| `src/server/testPlayers.ts`, `testFamily.ts`, `testReplay.ts`; `tests/e2e/pages.ts`, `replay.ts` | change – `pressAction`                                                                 |
| `src/shared/rooms/objects.ts`                                                                    | change – the look `tray`                                                               |
| `src/client/tv/trayShapes.ts`                                                                    | new                                                                                    |
| `src/client/tv/objectShapes.ts`; `roomShapes.ts`, `cookieShapes.ts`                              | change – `FLAT.tray` and the number of tiles; only export `FLOOR`, `EDGE` for the test |
| `content/rooms/gingerbread-kitchen.json`, `rune-library.json`                                    | change                                                                                 |
| `tests/e2e/double-tap.spec.ts`                                                                   | new, port 3114                                                                         |
| the tests above and those that import `DOUBLE_TAP_MS` (`tsc` finds them)                         | change                                                                                 |
| documents                                                                                        | step 9                                                                                 |

**Not changed:** `protocol.ts`, `tvView.ts`, `deeds.ts`, `push.ts`, `openCloseUp.ts`, `hub.ts`, the phone, `RoomScene.ts`, `roomView.ts`, every `strings.ts`, `toy-workshop.json`, `clock-tower.json`, `docs/design/`.

### Existing tests of the kitchen that change

_Measured_: only these, each on three levels, and one in `objectShapes.test.ts`.

| Test                                                            | Change                                                                                                             |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| "has the size, the elves and the objects of the spec"           | four rows more in the list                                                                                         |
| "has the names of the spec"                                     | `null` for the four                                                                                                |
| "never has two objects in reach", "a tile next to every object" | only objects with rules or close-ups; the same test first checks that the ones left out are exactly the four trays |
| `objectShapes.test.ts`, "is either flat or standing"            | `tray` is flat                                                                                                     |

## Steps

Each step: tests first and see them fail (steps 1 and 2 change only tests), then code, `npm run check`, tick, commit. The minutes are the size of a step in the scale of the workflow, not a forecast.

- [x] 1. **Pauses in the tests without a network** (60) — criterion 17. Commit `test(034): the players in the tests pause between two presses`.
  - `testPlay.test.ts`: `press` waits exactly the missing time and nothing when none is missing; two players do not wait for each other.
  - `press` in all tests with `Play`; `testPackingRoom.ts`, `testKeypadRoom.ts`, `rooms.test.ts`, `reduceGame.test.ts`, `nextRoom.test.ts`. No expectation changes. Until step 3 `press` keeps its own note of the last press.
- [x] 2. **Pauses over real connections and in the browser** (60) — criterion 17. Commit `test(034): the phones in the tests pause between two presses`.
  - `pressAction` in `testPlayers.ts`, both replays and `pages.ts`; every place of the table above, `finish`, and `safe.spec.ts`. Go through every other `action-button` in `tests/e2e/` once: a second press of the same phone without a step uses `pressAction`.
  - Test: `npm run check`; then `safe`, `adventure`, `saving` and `adventure-end` of the E2E tests, green with the **old** rule.
- [x] 3. **The rule** (60) — criteria 8–12, 16. Commit `feat(034): a quick second tap of action does nothing`.
  - `doubleTap.test.ts`: 499.9 and 500 ms; two players at the same object, 1 ms apart, both count; three taps at 0, 300 and 499 ms, then 500 ms works, so the time does not start again; a step ends it, a blocked step does not; the Magnifier works at once and does not end it; lost and returned, also with `withoutPrivate`; the next room, a new game, playing on.
  - `deeds.test.ts`: every row, which is every kind of Action, once more: 499 ms later the same state object, 500 ms later carried out. The same for a push, a blocked push, `showCloseUp` and `tooDark`, where they are tested today (`reduceGame`, `light`).
  - `items.test.ts`: "counts a refused item as a try" gets its pause, and the refused item now sets the time.
  - `action.test.ts`, real WebSocket: two frames at once → one `phoneView` with `number: 1`, then silence for all; after the pause `number: 2`; two phones at once → both get their message.
  - `Play.act` throws, and `tapAgain`; run everything and correct what the guard finds.
- [ ] 4. **Double taps in the real rooms** (45) — criteria 13–15. Test only; no code expected. Commit `test(034): a double tap in the toy workshop, the kitchen, the library and the tower`.
  - Toy workshop: a right and a wrong note, then `tapAgain`: the message and the flags stay; the repair of the train does not play it.
  - Kitchen: icing on and off once; the repaired oven with the right pattern is not baked by the second tap, but by a press after the pause.
  - Library and clock tower: five presses with exactly 500 ms move a book and the big clock five times; `press` and `tapAgain` once.
- [ ] 5. **The message** (15) — criteria 18, 19. Commit `fix(034): the message of a resting book is about this book only`.
  - `rune-library.test.ts`: `LEAVE_THEM` becomes `RESTING` with the new texts; every elf at `book1`, `book2`, `book4` on every level, and no flag changes; `book3` opens its close-up with the digit; the text of the file has neither old sentence.
- [ ] 6. **The look `tray`** (45) — criteria 3, 4, 7. Commit `feat(034): a flat tray on the floor`.
  - `objects.test.ts`: read without a sign; refused with `sign`, `decor`, `openWhen`. `protocol.test.ts`: accepted. `tvView.test.ts`: only `id`, `look`, `tiles`, `open`.
  - `trayShapes.test.ts`: one polygon with the corners of the plan for 1 and 5 tiles, finite numbers, the same open or not; contrast at least 2 with `FLOOR.odd`, `FLOOR.even` and `EDGE`; not a color of a plate, an elf or the icing.
  - `objectShapes.test.ts`: flat, never a piece. Every room file in `ROOMS` of `roomPictures.test.ts`: the tiles of a `tray` lie along `x` without a gap, and only the kitchen has any.
- [ ] 7. **The bands in the kitchen** (45) — criteria 1, 2, 4–6. Commit `feat(034): the rows of cookies are marked on the floor`.
  - `gingerbread-kitchen.test.ts`, all levels: the table of tests above; four trays, each from the star to the moon of its row and before the cookies in the file; on every tile of a tray without a cookie an elf can stand, Action says `nothingHere`, and "Next to you" is empty; on a cookie as before; the trays on the TV are equal for no icing, all icing, baked, 2 and 6 players.
  - `objectShapes.test.ts`, "the cookies of the Gingerbread Kitchen": the middle of every tile from star to moon is inside its band; no two bands have a common point; the lines `star3`–`heart2`–`moon1` and `star4`–`heart3`–`moon2` have points between the cookies that are in no band; trays are drawn before cookies. The 75 % test stays as it is.
  - **Look at pictures** of the real TV page at 1280×720: nothing done, half done, baked, six elves on the bands.
- [ ] 8. **E2E** (60) — criteria 1, 8, 14, 17. Commit `test(034): a double tap on a real phone, and the bands on the tv`.
  - `double-tap.spec.ts`, own server with `familyRooms('gingerbread-kitchen')`, 1 TV and 2 phones. Kuba (Tiny) walks two steps to `star3`. Two touches with `fingersOf`, sent without waiting between them: the phone has sent two Actions, the TV shows the icing, and still does 0.6 s later, with „Piernik ma lukier!” on the phone. After `pressAction` the icing is gone.
  - `countAllPixels`: the color of the band in the middle of tile (6, 2), and none in the middle of (6, 3). Four `tv-object` with the look `tray`.
  - Then **all** E2E files, with nothing else running. Write down the times; `adventure-end.spec.ts` must stay under 3:15.
- [ ] 9. **Documents** (30). Test: `npm run check`. Commit `docs(034): bands, double taps and the resting book in the guides`.

**Documents of step 9:**

- `PROTOCOL.md`: "Half a second" is for every `action`, ends with a step, does not start again with an ignored tap; `tray` in the looks.
- `ARCHITECTURE.md`: `lastActionAt` instead of `handsUsedAt`.
- `content/rooms/README.md`: `tray` in `look` and in "Long objects", drawn in the order of the file, so before what lies on it; the two notes about "two quick taps" at a door (lines 457 and 461) get the new reason: two slow presses still do it.
- READMEs of `src/client/tv` (`trayShapes.ts`), `src/client/phone` (every second tap, not only of items), `src/server` (`pressAction`), `tests/e2e` (`pressAction`, `double-tap.spec.ts` with port 3114, the notes about `items` and `feeding`).
- "Changed later" under the header of specs 019 (the half second is for every Action, and a step ends it), 029, 030, 031 and 032 (their edge cases about double taps; 030 also the bands, 031 also the message). The texts there stay.
- `BACKLOG.md`: S-50.

### Breakages

Each is made by hand once, must turn a test red, and is taken back. Results go into the night log.

| Breakage                                          | Must be noticed by                    |
| ------------------------------------------------- | ------------------------------------- |
| `<=` instead of `<`                               | `doubleTap.test.ts`                   |
| an ignored tap sets the time                      | `doubleTap.test.ts`                   |
| a blocked step clears it, or a real step does not | `doubleTap.test.ts`                   |
| one time for all players                          | `doubleTap.test.ts`, `action.test.ts` |
| only `use` counts, or only carrying               | `deeds.test.ts`                       |
| the trays after the cookies in the file           | step 7                                |
| a tray one tile too short, or on `y` = 3          | step 7                                |
| the bands 2 tiles wide                            | step 7                                |

### Criteria

| Criterion  | Step   | Test                                                                                  |
| ---------- | ------ | ------------------------------------------------------------------------------------- |
| 1, 2       | 7, 8   | `gingerbread-kitchen.test.ts`, `objectShapes.test.ts`; pixels in `double-tap.spec.ts` |
| 3          | 6, 7   | `trayShapes.test.ts`; a look at the pictures                                          |
| 4          | 6, 7   | `trayShapes.test.ts`, `gingerbread-kitchen.test.ts`                                   |
| 5          | 7      | `gingerbread-kitchen.test.ts`, its playthroughs                                       |
| 6          | 7      | `objectShapes.test.ts` (existing); a look at the pictures                             |
| 7          | 6      | existing picture tests; only the kitchen has a `tray`                                 |
| 8          | 3, 8   | `doubleTap.test.ts`, `action.test.ts`, `double-tap.spec.ts`                           |
| 9          | 3      | `deeds.test.ts`, `reduceGame.test.ts`, `light.test.ts`                                |
| 10, 12, 16 | 3      | `doubleTap.test.ts`                                                                   |
| 11         | 3      | `doubleTap.test.ts`, `action.test.ts`                                                 |
| 13         | 4      | `toy-workshop.test.ts`                                                                |
| 14         | 4, 8   | `gingerbread-kitchen.test.ts`, `double-tap.spec.ts`                                   |
| 15         | 4      | `rune-library.test.ts`, `clock-tower.test.ts`                                         |
| 17         | 1–3, 8 | all existing playthroughs and E2E files                                               |
| 18, 19     | 5      | `rune-library.test.ts`                                                                |
| 20–22      | –      | **playtest** (Bartosz)                                                                |

## Risks and questions

### Where the spec and the code disagree

The spec is not changed.

1. **"Tests that change on purpose" names two; there are hundreds** (_measured_), because shared helpers press twice. The cause is always the same missing pause. About 20 others would not fail but check nothing; the guard is for them.
2. **"Replays must leave the pause after every Action, not only after items":** they already do inside one replay. Missing is the pause between two replays and in `finish`.
3. **"`tvView` may get one optional field":** not needed. The TV gets a new value of `look`.
4. **"Each band joins the three cookies":** their tiles are covered completely; the tips of the cookies stick out by up to 0.12 tiles.

### Choices

None is hard to reverse, so there is no ⚠️.

| Question                        | Options                                                                              | Chosen | Why                                                                  | Cost to change later                   |
| ------------------------------- | ------------------------------------------------------------------------------------ | ------ | -------------------------------------------------------------------- | -------------------------------------- |
| 1. What is a band in the file?  | a) an object with the look `tray`, b) a field `bands` of the room and `tvView`       | a      | everything but the drawing exists; no change of the protocol         | small: one look, four objects          |
| 2. Its color                    | a) gray-beige `0xd9cbb8`, b) cream like the walls, c) steel gray                     | a      | clear on the floor, not like icing; gray is the color of dark plates | one number; a test guards the contrast |
| 3. Its width                    | a) 1.3 tiles, gap 22 px, b) 1.54 tiles, whole cookies, gap 15 px, c) inside the tile | a      | rows and bare floor are both easy to see in the pictures             | one number                             |
| 4. The old check for carrying   | a) removed, b) kept beside the new one                                               | a      | the new one contains it; two rules could disagree                    | small                                  |
| 5. X on a close-up, then Action | a) ignored within the 500 ms, b) closing ends the time                               | a      | the spec names only a step                                           | one line and a test                    |

### Risks

- **The E2E suite was not run with the new rule**, apart from the one result above. Step 2 makes the places safe that were found by reading; step 8 shows the rest. A lost tap looks like a wrong state on the TV after an Action: look for a press without a pause, do not repeat the test until it is green.
- **The margin of 50 ms in the E2E pause.** A tap that arrives late and the next one early could come closer than 500 ms on a very busy machine. Now this can hit every Action, not only items. If it happens, count from the moment when the answer to the first tap was seen.
- **Step 3 is the biggest one.** The rule itself is a few lines; the time goes into whole states in old tests.
- **Fast players** get about two Actions a second. The TV shows every ignored tap as nothing; whether that annoys anybody is playtest 21.
- **Six elves on the bands** hide much of them. Only a real TV can tell whether the direction can still be seen (playtest 20).
- **More objects on the TV:** four polygons more in `drawRoom`, only when the room is drawn. No effect on the laptop is expected.

### Open questions

None. The five of the spec are answered there; the choices above are for the night log.

## ADR

Needed? **No.** Rooms are data (ADR 0004), a new value of `look` does not change the rules of the protocol, `v` stays `0`, and there is no new dependency.
