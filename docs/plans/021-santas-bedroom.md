# Plan 021. Room 10: Santa's Bedroom and the ending of the story

- Spec: `docs/specs/021-santas-bedroom.md` (story S-38)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Branch: `night/2026-12-19` (night mode, rule 1; otherwise `feat/021-santas-bedroom`)

> **Spoilers.** Bartosz plays this room. "The room file", "The two new looks", "Steps", "Where each criterion is checked" and "Breakages" give the solution away. "Approach", "Open questions", "Plates that wait", "The ending", "The existing tests", "Choices" and "Risks" do not.

## Approach

Almost everything exists already: items, places, plates, drawn codes, the map and the end of a room. New are two optional fields in a room file (`shinesWhen`, `ending`), one field of the protocol, two looks and one screen of the TV.

First the tests learn that the adventure goes on after the Parcel Warehouse. Then come the rules and the protocol, the TV, the room file with its tables and playthrough, and only then the room goes on the list. So the game can be played after every step.

No new dependency. **No ADR**, as the spec says: ADR 0004 covers new fields of a room file, and one more field of `tvView` does not change the rules of the protocol.

_Measured_ means: run on 2026-12-20 in a throwaway copy outside the repo, with a prototype of the two fields, the room file (texts copied from the spec by a script) and simple drawings of both looks. The ending was only computed, not drawn. Nothing was seen on the TV or on a real phone.

## Open questions

Answered by Claude in night mode on 2026-12-20, to be confirmed by Bartosz. The map of the spec is corrected to match.

- [x] **1. The alarm clock stood at (10, 0) in the spec, and the checks of all rooms refuse this.** _Measured_: `rooms.test.ts` fails on all three levels with "is not cut in two by one elf standing still", tile (11, 1). The free corner (11, 0) beside the clock has only one way in, so one elf could lock another one there.
      **Recommended: (11, 0), in the corner.** _Measured_: every check then passes. Other option: leave it and weaken the check (no).
      **Answer: (11, 0).** A check is never weakened for one room.
- [ ] **2. With six players Rune Reader cannot take the first step until a neighbour has moved.** In the spec the starting tiles were in the last two rows, and (5, 9) is closed in by (4, 9), (6, 9) and (5, 8). No check looks at this.
      **Recommended: all six starting tiles one row up**, to y 7 and 8, as in the Parcel Warehouse. _Measured_: everything passes. Other option: leave it, because somebody moves at once anyway.
      **Answer: one row up.** A child whose elf does not move at the start thinks that the phone is broken.

## Plates that wait

- **File.** `PlateGroup` (`src/shared/rooms/plates.ts`) gets `shinesWhen?: string`. In `levels.ts` it joins `PLATE_GROUP.same`, so a level that has it is refused, as with `flag`.
- **Left out, not `null`.** Criterion 6 wants the tests of S-35 unchanged. _Measured_: with `null` for both new fields 11 more tests fail and many fixtures no longer compile, among them those of S-35. With an optional field they pass unchanged. `exactOptionalPropertyTypes` is on, so the field is left out with a spread, never set to `undefined`.
- **Rules** (`src/shared/game/plates.ts`). `isWaiting(game, group)`: it has `shinesWhen`, and this flag is not set. Two places ask it:
  - `settleGroup`: a waiting group goes the way of a done one, `withPlates(game, id, null)`. So nothing is remembered about who stands there.
  - `shiningTiles`: a waiting group has none. So `platesForTv` gives `dark` and no progress, and `plateUnder` gives `null`.
- **A flag that is set late.** `reduceGame` calls `settlePlates` after every action, so the group is looked at in the same call that sets the flag. As nothing was remembered, `stepsNow` gives every elf on a plate `since = now`. This starts the hold, and the second of "same time", without more code. _Measured_ on all levels: dark before, `occupied` in the answer to the code, and only on Hard `out` after 1001 ms.
- **A flag set by another group** that comes later in the file: `settlePlates` runs once more when `flags` has changed, so the order does not matter. It ends, because flags are never taken back. _Measured_: no existing test changes.
- **Check of the file.** `flagsSetBy(objects)` comes out of `refuseFlagsNobodySets` in `objects.ts`. New `refuseNeverShining(plates, objects)` in `plates.ts`, called by `readRoom`: `shinesWhen` must be set by an object or by **another** group. Otherwise `plates[0].shinesWhen: nothing else in the room sets the flag "x"`. It runs on every level.

## The ending

**From the file to the TV**

1. `readEffect` in `src/shared/rooms/rules.ts` reads `ending`: 1 to 3 sentences, each at most 60 characters in both languages. The reader refuses a wrong one and names the place, e.g. `…effects[0].ending[1].pl has 61 characters, and the most is 60`. `Effect` gets `ending?: readonly LocalizedText[]`.
2. `complete` in `src/shared/game/reduceGame.ts` takes the whole effect and copies it to `Completed.ending?` (`gameState.ts`). Optional for the same reason as above.
3. `viewForTv` always sends the field with `roomDone`: `ending: hasNextRoom ? null : (completed.ending ?? null)`. So a room with an ending that is not the last one shows the card of today, and its sentences never leave the server. Before the end there is no such field at all.
4. `readTvView` in `src/shared/protocol.ts` accepts `null` or 1 to 3 texts, and refuses a message without the field. `v` stays `0`. Phones get nothing new.

**A new scene, not a part of `RoomScene`.** `tvScreen` in `roomView.ts` returns an `EndingView` with `scene: 'ending'` when `ending` is not `null`, and the scenes switch by this key as they do for the map. The ending covers everything, so the room should not be drawn and sorted under it, and `RoomScene.ts` already has 345 lines. New files in `src/client/tv/`:

| File              | What it does                                                                                                                                                     |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `endingView.ts`   | `EndingView`: the texts of `doneView` and the sentences; `sameEnding`. The heading is always „Koniec przygody”; `doneView` says it only after more than one room |
| `endingLayout.ts` | places the texts; pure, with a `measure` like `doneLayout`                                                                                                       |
| `endingFlight.ts` | `FLIGHT_MS = 8000`, `sleighAt(elapsedMs)` and the size of the sleigh; pure                                                                                       |
| `endingShapes.ts` | moon, stars, roofs, and the sleigh with Santa and reindeer, as `Shape`s                                                                                          |
| `EndingScene.ts`  | draws them                                                                                                                                                       |

- **Layout**, from the bottom, with gaps of 10 px and 20 px under the last row: heading 24 px, title 60, three sentences 28, time and total together in one row 24 („Czas 05:20 · 4 elfy · Razem 45:10”), dots, host 24. _Computed_: 370 px, so the texts begin at y 330. With letters of 0.6 of their size (at most 0.54 was measured with the real font) 60 characters take 1008 px and the row with the longest name of a host 778 px, of 1280.
- **Picture** above y 330; the dark bodies of the roofs go down behind the texts, so cream and gold can be read. The sleigh has 300×90 px. Its top left corner flies on a curve from (−340, 220) over (330, 40) to (500, 140), slower at the end, and it stops left of a moon at (900, 140) with the radius 50. _Computed_: always between y 104 and 310, so it covers neither the texts nor the status pill, and it never goes back.
- **What stops.** `sleighAt` gives the same place from 8000 ms on. From then on `update` does not touch the sleigh; it only compares the view and the size, like the other scenes. No tweens, timers, particles or filters.
- **What starts it.** The scene remembers when it opened. A new view, another language or size, or a lost connection draws the texts again, but does not start the flight again. A reloaded TV shows it from the beginning, with all texts from the first frame.
- **Sharp.** The gradient of the sky is a texture from `addBackground`. Moon, stars and roofs are one `Graphics`, drawn once; a texture of them would be blurred at Full HD.
- `mirror.ts` gets a case `ending`: the `tv-done-…` elements of today, with the result and the total still apart, and one `tv-ending-line` for every sentence. `tsc` asks for it.

## The room file

`content/rooms/santas-bedroom.json`, about 1600 lines with Prettier. _Measured_ with both recommended answers: it is read on all levels, all checks of `content/rooms` pass, and it can be completed by all 57 choices of elves on all levels (171 games, 3.4 s).

Objects in this order: `bed`, `clock`, `nightstand`, `wardrobe`, `tree`, `runes`, `chest`, `vent`. From no tile are two of them in reach.

| Flag                                         | Set by                             | Read by                                                                 |
| -------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------- |
| `nightstandFull`, `wardrobeFull`, `treeFull` | `completeFlag` of the three places | close-ups of the place; all three: the keypad; the first: `bed` on Hard |
| `clockOn`                                    | the keypad of `clock`              | `shinesWhen` of the plates; rules of `bed`; close-ups of `bed`, `clock` |
| `awake`                                      | the plates                         | `openWhen`, rules and close-ups of `bed`                                |

- Items: `cocoa`, `glasses`, `hat`, `belt`, `gift`. Never sent, and not like the ids of players (lesson of plan 020). `belt` has `"inRoom": false` on Easy.
- Drawn code `alarm`: 3, 4 and 5 digits, on Hard with `"without": [7]`.
- Plates in this order: (4, 6), (6, 6), (8, 4), (2, 4), (4, 2), (6, 2); `needed` is the number of elves.
- Conditions are only joined with "and", and the first close-up that fits wins. So the order of the close-ups matters:
  - `bed`: `awake` → `clockOn` → on Hard `nightstandFull` + Keen Ear, digit 5 → Keen Ear → others
  - `clock`: `clockOn` → all three full, with the keypad → others
  - `nightstand`: full + Handyman, digit 3 → full → others
  - `wardrobe`: full → UV Torch → others
  - `tree`: full, digit 4 (no digit on Easy) → others
- `bed` has three rules: `awake` → `completeRoom` with `ending`; `clockOn` → message; otherwise → message. `clock` has one: `showCloseUp`. The others have none, so Action says "try the Magnifier", as in the other rooms.
- `vent` needs its own `useFrom`: its tile and the four around it.

A level replaces whole fields, so a level that changes one close-up repeats all of this object. The tables of step 6 check every place on every level.

**The spec against the code.** _Measured_:

- **Texts**: nothing has to be shortened. The longest message has 52 of 70 characters, the longest sentence of the ending 54 of 60. At 360×640 every close-up and all keypads fit in both languages (`card-layout.spec.ts` passed).
- **Criterion 3**: the widest name of a room takes 206 px in a box of 384 or more, of a floor 137 of 176 px.
- **Criterion 15**: for 2 to 6 elves and all 119 choices of occupied plates the rest of the floor stays in one piece, so every free plate and the bed can be reached; at the end also from every plate while the others stay on theirs.
- **Criterion 25**: the room takes x 238.2–1041.8 and y 44.2–614. At the height of the two lines about the plates the floor ends at x 808 and 728; the lines begin at x 1046 or more.
- `openWhen`, the skills of absent elves and the flags are enough for every row of the table of close-ups.

## The two new looks

`bed` and `clock` join `OBJECT_LOOKS` in `src/shared/rooms/objects.ts`, `bed` also `OPENING_LOOKS`. The check in `protocol.ts` follows by itself; `tsc` then wants the drawings in `STANDING` of `src/client/tv/objectShapes.ts`, so all this is one step.

- **`bed`**: one piece per tile, like the table. First piece: headboard (50 px), pillow, Santa. Base and red quilt with `cut`. Last piece: footboard. Asleep: head low, eyes as lines; awake: head higher, round eyes. Every piece stays in the columns of its tile. Not higher than 70 px, so an elf behind it is seen.
- **`clock`**: one tile, as tall as an elf: a foot, two gold bells, a red ring, a cream face, two hands. `open` changes nothing.
- **Colors on the phone** (`src/client/phone/styles.css`; the spec expects no change there). Two looks show a digit for the first time, and the usual red has a contrast of only about 2.4 on the usual card. `bed` gets the card `#5c2e26` and `tree` `#0f4a26`, both with gold digits (contrast 6.4 and 5.9) and the usual text (over 8). Same correction as for `crate` and `shelf` in plan 020.

## The existing tests

_Measured_: with the room on the list, 7 unit and integration tests and 1 of 112 E2E scenarios (`warehouse.spec.ts`) fail because of the length of the adventure, and 7 unit tests because `ending` is new in `roomDone`. The E2E run was without the new scene of the ending; it took 15.3 minutes.

| File                                                                                                   | What assumes it                                         | Change                                                                                                      |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `content/adventure.test.ts`                                                                            | 1: the whole list, one floor                            | two floors, three rooms (step 8)                                                                            |
| `src/server/adventureFile.test.ts`                                                                     | 3: the list on every level                              | three rooms (step 8)                                                                                        |
| `src/server/warehouse.test.ts`                                                                         | 3: the map with one floor, the last room, playing again | plays `familyRooms('packing-room-v1', 'parcel-warehouse')`; every check stays, also the card without ending |
| `tests/e2e/warehouse.spec.ts`                                                                          | the map, „Koniec przygody”, playing again               | the same list on an own server, port 3107                                                                   |
| `src/shared/protocol.test.ts`, `src/shared/game/tvView.test.ts`                                        | 7: `roomDone` without `ending`                          | `ending: null` in the fixtures (step 3)                                                                     |
| `src/client/tv/doneView.test.ts`, `src/client/tv/doneLayout.test.ts`, `src/client/tv/roomView.test.ts` | only types                                              | the same (step 3)                                                                                           |
| `src/client/tv/warehouseLayout.test.ts`                                                                | one room                                                | becomes `roomPictures.test.ts`: the same checks for both bigger rooms (step 6)                              |
| `tests/e2e/card-layout.spec.ts`                                                                        | gold digits only on `crate` and `shelf`                 | also `bed` and `tree` (step 4)                                                                              |

- New `familyRooms(...ids): Adventures` in `src/server/testServer.ts`: the real list with only these rooms, on their real floors. `packingRoomOnly()` stays.
- The replays are written for the warehouse: `onTv` and `shown` in `warehouse.test.ts` know `powerOn`, and the E2E one waits for exactly 3 plates. They move to `src/server/testReplay.ts` and `tests/e2e/replay.ts` (both new) and compare the state "done" of every group instead.
- **Not affected**: `safe`, `levels`, `drawnCodes` and `main.test.ts` and `safe`, `difficulty` and `sharp-picture.spec.ts` play only the Packing Room to the end; `adventure`, `plates` and `items.spec.ts` have test adventures. `content/rooms/rooms.test.ts`, `card-layout.spec.ts` and the translation tests find a new file themselves, `itemsInSight.test.ts` a new room on the list.
- There are no snapshot files. `tsc` finds a missing drawing (`STANDING`) and a missing scene in the mirror (`sceneElements`). It does not check the scene list in `main.ts`, `OPENING_LOOKS` and the colors in `styles.css`.

## Steps

The minutes are the size of a step in the scale of the workflow, not a forecast. In every step the tests come first, and it ends with a green `npm run check` and one commit. The order is the usual one; the room file comes after the TV, because it needs the new looks and its picture is tested.

- [x] 1. **Tests that do not depend on the last room** (45) — `familyRooms`, both replay files, `warehouse.test.ts` and `warehouse.spec.ts` on their own list. Test: both are green with today's list. Then put a third room on the list by hand, see that they stay green and that only `adventure.test.ts` and `adventureFile.test.ts` fail, and take it away.
      Commit: `test(021): the warehouse tests do not need the last room`
- [x] 2. **Plates that wait** (45) — criteria 4–7. New `src/shared/game/waitingPlates.test.ts`: before the flag every plate `dark`, `plateUnder` `null`, `game.plates` empty, not done after any time; the flag set by a keypad while elves stand there, for a hold and for "same time", with exact milliseconds; a flag set by another group, in both orders; a player lost and back. New `src/shared/rooms/waitingPlates.test.ts`: a flag set by nobody, by the group itself, by another group, by an object; an empty text; on a level. `git diff` shows no change in the two `plates.test.ts`.
      Commit: `feat(021): pressure plates can wait for a flag`
- [x] 3. **The ending from the room file to the TV message** (45) — criteria 22, 24 and the first part of 18. `rules.test.ts`: 1 and 3 sentences, 60 characters; refused: none, 4, 61 characters, one language, not a list. `reduceGame.test.ts`: `completed.ending`. `tvView.test.ts`: the last room, not the last, none in the file, no field before the end. `nextRoom.test.ts`: nothing of it in the next room. `protocol.test.ts`: `null`, 1 and 3; refused: missing, empty, 4, half a text. The TV still shows today's card.
      Commit: `feat(021): the last room can have an ending`
- [x] 4. **The bed and the alarm clock** (60) — criterion 26. `objectShapes.test.ts`: a piece above each tile and in its columns, not higher than 70 px; asleep and awake differ; an elf in front covers it, and one behind is covered, but its head is seen; the clock never changes. `protocol.test.ts`: both looks. `card-layout.spec.ts`: gold on `bed` and `tree`; it works from step 6 on, when a room uses them. Then the code and `styles.css`. Look at a screenshot of both looks.
      Commit: `feat(021): a bed and an alarm clock`
- [x] 5. **The ending on the TV** (60) — criteria 18–20, 22. `endingView.test.ts`: all texts in both languages, also as the only room, without a host, with over an hour. `endingLayout.test.ts`: both languages, 2 and 6 elves, three sentences of 60 characters, the longest name, 100:00; everything on the screen, at least 24 px, no rows touch, nothing above the line of the picture. `endingFlight.test.ts`: every 16 ms the box of the sleigh is above the texts, below the status pill and left of the moon; the same place from 8000 ms on. `endingShapes.test.ts`: the sleigh stays in its box. `roomView.test.ts`: which scene, and the card when `ending` is `null`. Then the code, the scene in `main.ts`, the mirror. Look at screenshots at 1280×720 and Full HD.
      Commit: `feat(021): the sleigh flies off at the end of the story`
- [ ] 6. **The room file, not yet on the list** (60) — criteria 9, 10, 12, 13, 16, 17, 25. First `content/rooms/santas-bedroom.test.ts` with tables written by hand from the spec, for all levels: size, tiles, looks; no two objects in reach of one tile; every elf has a free tile beside its starting tile when all six stand there; each present at each place, right and wrong; each object in each state × the right elf, others, and others without this elf; which plates with 2 to 6 elves, and the way; all but one on the plates, then the last one; Action at the bed in all three states, with empty and full hands; on Hard no name, color or helper, and no 7 in the codes of 200 seeds. `roomPictures.test.ts` and the rooms of `objectShapes.test.ts` get this one. Then the JSON file, and `card-layout.spec.ts` for it (27).
      Commit: `feat(021): the room file of Santa's Bedroom`
- [ ] 7. **Playthrough** (60) — criteria 8, 11, 14, 15. New `content/rooms/testSantasBedroom.ts`, a solver like `testParcelWarehouse.ts`: it knows only what a phone has shown, finds the place of the last present by leaving out the others, and reads no flag, `waitsFor` or code. The tree has only two tiles to use it from, so after looking an elf steps aside. Tests: levels × 2–6 players × 5 seeds, and all 57 choices; the 6 orders of the places, and no keypad one present before; a player lost while carrying, at the keypad and on a plate, with and without coming back; every choice of occupied plates as a walk over the floor. Try the breakages below.
      Commit: `test(021): Santa's Bedroom can be completed by every group`
- [ ] 8. **On the list, over real connections** (60) — criteria 1–3, 18, 21, 23, 28. First `adventure.test.ts`, `adventureFile.test.ts`, and in `factoryLayout.test.ts` the map of the real list in both languages. New `src/server/familyAdventure.test.ts`: the whole real list on Easy with six phones; the map with both floors, the same elves and level. New `src/server/santasBedroom.test.ts`: `familyRooms('packing-room-v1', 'santas-bedroom')` on every level: the recorded steps of the solver; the ending within a second, with the total; a TV that connects then gets the same; every frame of the TV searched for things, clues, digits, the code, ids, flags and, before the end, the sentences; only the right phones got clues and digits; playing again. Then `content/adventure.json`: a second floor „Strych”, "Attic".
      Commit: `feat(021): the adventure ends in Santa's Bedroom`
- [ ] 9. **E2E** (60) — criteria 2, 18, 19, 21, 23, 27, 29. New `tests/e2e/santas-bedroom.spec.ts` on the shared server with the real list: 1 TV and 2 phones on Easy through all three rooms, the map with both floors, the ending, the golden screens, and again in the Packing Room. New `tests/e2e/ending.spec.ts` with a fake server behind the TV page: the texts in both languages; the picture changes in the first seconds and not after 8 s (`changedPixels`); the flight does not start again with another language; after a reload the ending is there. Then **all** E2E files.
      Commit: `test(021): two phones play the story to its end`
- [ ] 10. **Documents** (30) — see below.
      Commit: `docs(021): Santa's Bedroom and the ending in the guides`

**Documents of step 10:**

- `docs/product/GDD.md`: sections 1, 2, 3, 4 and 8, and a short entry about room 10 without its solution.
- `docs/architecture/PROTOCOL.md`: the field `ending`, the two looks, when the adventure has ended. `docs/architecture/ARCHITECTURE.md`: plates that wait, the ending.
- `content/rooms/README.md`: `shinesWhen`, `ending`, the looks, `openWhen` for `bed`, the example of the adventure, and that every corner of the floor needs two ways in.
- `README.md` ("two rooms so far"), `src/client/tv/README.md`, `src/client/phone/README.md`, `src/server/README.md`, `tests/e2e/README.md` (port 3107, and which file plays the whole adventure).
- `docs/backlog/BACKLOG.md`: S-38. Not touched: `docs/design/`, `CLAUDE.md`, `.claude/` and the night section of `WORKFLOW.md`.

## Where each criterion is checked

| Criterion | Step       | Test                                                                                                  |
| --------- | ---------- | ----------------------------------------------------------------------------------------------------- |
| 1         | 8          | `content/adventure.test.ts`, `src/server/adventureFile.test.ts`                                       |
| 2         | 8, 9       | `src/server/familyAdventure.test.ts`, `tests/e2e/santas-bedroom.spec.ts`                              |
| 3         | 8          | `src/client/tv/factoryLayout.test.ts`                                                                 |
| 4, 5      | 2          | `src/shared/game/waitingPlates.test.ts`                                                               |
| 6         | 2          | `src/shared/rooms/plates.test.ts`, `src/shared/game/plates.test.ts`, both unchanged                   |
| 7         | 2          | `src/shared/rooms/waitingPlates.test.ts`                                                              |
| 8         | 7          | `content/rooms/santas-bedroom.test.ts`, the playthrough                                               |
| 9         | 6, 8       | `content/rooms/rooms.test.ts`; `content/rooms/itemsInSight.test.ts` from step 8, as it reads the list |
| 10        | 6          | `content/rooms/santas-bedroom.test.ts`, the tables                                                    |
| 11        | 7          | the same file, 6 orders                                                                               |
| 12, 13    | 6          | the same file, the tables                                                                             |
| 14, 15    | 7          | the same file                                                                                         |
| 16, 17    | 6          | the same file                                                                                         |
| 18        | 3, 5, 8, 9 | `tvView.test.ts`, `endingView.test.ts`, `santasBedroom.test.ts`, `santas-bedroom.spec.ts`             |
| 19        | 5, 9       | `endingFlight.test.ts`, `ending.spec.ts`; the look: Bartosz's playtest                                |
| 20        | 5          | `endingLayout.test.ts`, `endingFlight.test.ts`                                                        |
| 21        | 8, 9       | `santasBedroom.test.ts`, `ending.spec.ts`                                                             |
| 22        | 3, 5       | `tvView.test.ts`, `roomView.test.ts`; the card itself: `warehouse.test.ts`, `adventure.spec.ts`       |
| 23        | 8, 9       | `santasBedroom.test.ts`, `santas-bedroom.spec.ts`                                                     |
| 24        | 3          | `src/shared/rooms/rules.test.ts`                                                                      |
| 25        | 6          | `src/client/tv/roomPictures.test.ts`                                                                  |
| 26        | 4, 6       | `src/client/tv/objectShapes.test.ts`; the look: Bartosz's playtest                                    |
| 27        | 6, 9       | `tests/e2e/card-layout.spec.ts`                                                                       |
| 28        | 8          | `src/server/santasBedroom.test.ts`                                                                    |
| 29        | 9          | `tests/e2e/santas-bedroom.spec.ts`                                                                    |
| 30, 31    | –          | **left for Bartosz's playtest**                                                                       |

## Breakages

Each is made by hand once, must turn a test red, and is taken back. Only the first one was _measured_.

| Breakage                                                            | Must be noticed by                        |
| ------------------------------------------------------------------- | ----------------------------------------- |
| the clock on (10, 0)                                                | `rooms.test.ts` (3 tests failed)          |
| the plates without `shinesWhen`                                     | tables of 13 and 16 in step 6             |
| `needed` one smaller for 5 elves                                    | table of 13                               |
| a waiting group remembers who stands there                          | `src/shared/game/waitingPlates.test.ts`   |
| two presents swapped between places                                 | table of 10, playthrough                  |
| the keypad with only two of the three flags                         | the 6 orders in step 7                    |
| one close-up on Hard has a `helper`, or the code may have a 7       | table of 17                               |
| on Hard the cocoa of `bed` comes before its digit 5                 | table of 12, playthrough                  |
| `viewForTv` sends `ending` although there is a next room            | `tvView.test.ts`                          |
| the sentences are in `tvView` before the end                        | `tvView.test.ts`, `santasBedroom.test.ts` |
| the flight starts again with another language, or goes on after 8 s | `ending.spec.ts`, `endingFlight.test.ts`  |
| the color of the digit on `bed` taken away                          | `card-layout.spec.ts`                     |

## Choices

Bartosz can change each of them later. None is hard to reverse, so there is no ⚠️.

| Question                                               | Options                                                               | Chosen | Why                                                                                               | Cost to change later    |
| ------------------------------------------------------ | --------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------- | ----------------------- |
| 1. Where is the ending drawn?                          | a) a layer in `RoomScene`, like the card, b) a scene of its own       | b      | it covers everything, so nothing of the room has to be drawn under it; the map works the same way | medium, five files      |
| 2. How are the new fields written when not used?       | a) `null`, as most fields, b) left out                                | b      | the tests of the earlier plates must pass unchanged                                               | small                   |
| 3. Who refuses an ending that is too long?             | a) the test of the texts, as for messages, b) the reader              | b      | the mistake is seen already at the start of the server, with its place                            | small                   |
| 4. Who decides that an ending is not shown?            | a) the TV, from `hasNextRoom`, b) the server                          | b      | the sentences never leave the server too early                                                    | one line                |
| 5. Where do the time and the total stand?              | a) two rows, as on the card, b) one row                               | b      | leaves more height for the picture, and every text keeps at least 24 px                           | one place in the layout |
| 6. What do the older tests of the warehouse play?      | a) also the new room, b) the list as it was                           | b      | they keep checking everything, and later rooms will not break them                                | small                   |
| 7. Which tests play the whole real list?               | a) all levels, b) one integration test and one E2E test, both on Easy | b      | each further room makes them longer; every room has its own test on every level                   | small                   |
| 8. What happens when the TV is reloaded at the ending? | a) the sleigh stands at its end, b) it flies again                    | b      | for a) the server would have to send how long ago the end was; the spec asks only for the ending  | small, one field        |

## Risks

- **`npm run check` gets longer.** Today the tests take about 25 s. The new integration tests really wait, like those of the warehouse (6 to 8 s per level). They are in two files, so that they run side by side.
- **The E2E test of the whole adventure gets longer with every room.** It gets a limit of 240 s. When that is too little, rooms in the middle can be left out with `familyRooms`.
- **The picture of the ending is not from the design**, and nobody has seen it yet. Screenshots in step 5 are the first look, the playtest is the real one.
- **Integrated graphics.** One gradient, some dozens of still shapes and one that moves should be less work than a room. This is reasoned, not measured; the Christmas laptop decides (criterion 31).
- **Two groups of plates that wait for each other** would lock a room, and the check of the file does not see it. No room does this, and its playthrough would fail.
- **A level repeats whole close-ups**, so a copy can get a wrong condition. The tables of step 6 are the protection.
- **If Bartosz answers question 1 differently**, step 6 cannot be green, and the plan has to change.
