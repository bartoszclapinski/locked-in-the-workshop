# Plan 029. Room 6: Toy Workshop

- Spec: `docs/specs/029-toy-workshop.md` (story S-43)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-21) – to be confirmed by Bartosz
- Branch: `feat/029-toy-workshop` (in night mode `night/2026-12-20`, rule 1)

> **Spoilers.** Bartosz plays this room. "The room file", "Where the spec and the code disagree", "Steps", "Where each criterion is checked", "Breakages", "Risks" and "Open questions" give the solution away. "Approach", "The look `toy`", "Files", "Existing tests that change" and "Choices" do not.

## Approach

The room engine can already do everything this room needs: rules with flags that are set and taken back, close-ups, a drawn code with `without`, and skills that belong to everybody when their elf is not on the floor. **The only new thing in the game is a look:** `toy`, with four signs and an open shape. The order is that of plan 028: the look with its drawing, the room file with its tables, the playthrough, a test over real connections, the pictures and the cards, and only then the list of the adventure and the E2E tests. The game can be played after every step, and the room is played from step 7 on.

**No new effect or condition, no new field of `GameState`, no new message, no new dependency, no ADR; `v` stays `0`.** The server code does not change. `protocol.ts` does not change either: it already takes the signs and the looks that need one from `objects.ts`.

As in plan 028, the look and its drawing are one step, because `tsc` refuses a look without a drawing in `STANDING`, and a test of `objectShapes.test.ts` runs for every look.

_Measured_ means: run on 2026-12-21 with throwaway scripts outside the repo. A draft of the whole room file went through the real `parseRoom`, `reduceGame`, `viewForPhone` and `viewForTv`. The look `toy` was added to the lists in memory and the signs were left out, because the code does not know them yet. Everything else is read from the code, calculated or estimated. **No toy was drawn, no browser was opened, and neither `npm run check` nor an E2E test was run.**

### The look `toy`

**In `src/shared/rooms/objects.ts`:**

```ts
/** Which toy it is: the sign picks the drawing, there is no plate. */
export const TOY_SIGNS = ['drum', 'duck', 'train', 'bear'] as const;
export type ToySign = (typeof TOY_SIGNS)[number];
// ObjectSign gets ToySign; SIGNS_OF gets `toy: TOY_SIGNS`;
// OBJECT_LOOKS, OPENING_LOOKS and LOOKS_NEEDING_SIGN get 'toy' at their end
```

- Missing: `objects[0].sign is missing, and the look toy needs one`. Wrong: `objects[0].sign is not a known sign: "star"`. On another look: `objects[0].sign is only for the looks reindeer, valve, drawers, toy`.
- `sign` is already the same on every level (`levels.ts`). In `tvView.ts` only the comment of `sign` changes.

**On the TV** (new `src/client/tv/toyShapes.ts`; `STANDING.toy` in `objectShapes.ts`):

- `toy(at, open, sign)`: a low round stand and the toy of the sign on it, with the shapes and colors of the spec. Without a sign it draws the stand only; the tests that run for every look need that.
- **Open**: a flat circle of golden light on the floor under the stand, inside the tile, and two musical notes above the toy. Both are drawn without a sign, too. The toy itself is the same open and closed.
- **Size**, from the middle of the tile: at most 72 px high when quiet and 96 px with the notes, and at most 30 px to each side above the stand. The notes stay at least 10 px away from the middle line. Then an elf on any of the three tiles behind a toy keeps its eyes in sight (_calculated_: they are 40 px above its feet, as in the test of the bed), and an elf in front does not hide the whole toy.
- **`signShapes.ts` needs no plate for a toy**, but its table `SIGNS` has every `ObjectSign`, so `tsc` would ask for four plates that nobody sees. The table becomes `Record<Exclude<ObjectSign, ToySign>, …>`, and `signPlate` draws nothing for a sign of a toy. A new sign of the other looks is still refused without its shape.
- **Not changed:** `wallDecor.ts` (a toy has no plate and none stands at a wall; _measured_: 51 bulbs and the window, as in the Boiler Room) and `coveredItems.ts` (it takes the shapes of every standing object, and this room has no items).

**On the phone** (`styles.css`), only two rules:

| Card    | Background                               | Digit                | Contrast, _calculated_                                       |
| ------- | ---------------------------------------- | -------------------- | ------------------------------------------------------------ |
| `toy`   | `#1f4f5a`, a dark teal no other card has | gold (`var(--gold)`) | gold 5.1, cream text 8.0; the usual red would have 1.4       |
| `clock` | as today, the usual card `#192133`       | gold instead of red  | gold 9.1, red 2.5. No clock of today has a digit on its card |

### The room file

`content/rooms/toy-workshop.json`, with the map, the objects and the order of the spec. **No tile has to move.** _Measured_ on every level: 129 free tiles, all connected; no standing elf cuts the floor in two; no tile is in reach of two objects; no elf starts in reach of an object; every elf has a free first step when all six stand at the start.

`shaft` has `useFrom` (0, 6), (0, 5), (1, 6), (0, 7), because by default its own tile would be missing. Every toy has the id of its sign.

| Flag                                                | Set by                                   | Taken back by                              | Read by                                               |
| --------------------------------------------------- | ---------------------------------------- | ------------------------------------------ | ----------------------------------------------------- |
| `drumReady`, `duckReady`, `trainReady`              | `crate`, `shaft`, `train`                | nothing                                    | rules and close-ups of the toy and of its repair      |
| `note1`, `note2` … `note(n-1)`                      | the toys                                 | the melody that starts again               | rules of the toys                                     |
| `drumPlays`, `duckPlays`, `trainPlays`, `bearPlays` | the toy that plays; the concert sets all | the next toy; the melody that starts again | `openWhen` and the second rule of the toy             |
| `mistake`, only on Hard                             | a wrong note 2–6                         | the melody that starts again               | rules of the toy whose turn is the seventh note       |
| `concert`                                           | the right last note                      | nothing                                    | rules and close-ups of toys and door, on Hard `clock` |
| `doorOpen`                                          | the keypad                               | nothing                                    | `openWhen`, rules and close-ups of `door`             |

**`clearedFlags.ts` accepts this** (read and _measured_). A flag may be taken back when a rule sets it and no keypad, plate, place, `darkUntil`, `takesWhen` or `shinesWhen` has it. `openWhen`, rules and close-ups may use it. Its only caller is `readRoom`, on every level. **One flag is enough for `openWhen`:** the right last note sets `concert` and all four `…Plays`, and after `concert` no rule takes anything back.

**The rules of a toy**, the first that fits. A condition can only ask for a flag that is set, so the highest note comes first, and "not repaired" is what is left at the end. `X` is the toy, `n` the number of notes (4, 6, 7), `ready` its repair flag (the bear has none).

| #   | Conditions                              | Effects                                                                                                           |
| --- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 1   | `concert`                               | `showCloseUp`                                                                                                     |
| 2   | `XPlays`                                | "This toy has just played"                                                                                        |
| 3   | `ready`, `note(n-1)`                    | the last note, see below                                                                                          |
| 4   | `ready`, `note(k-1)`, for `k` = n-1 … 2 | one rule for every note: the right one or the wrong one, see below                                                |
| 5   | `ready`                                 | the right first note: set `note1` and `XPlays`, "That was the first note"; wrong: "The melody starts differently" |
| 6   | `skill handyman`, only the train        | set `trainReady`, "The wheel is fixed"                                                                            |
| 7   | `[]`                                    | `showCloseUp`: not repaired. The bear has no rule 7: its rule 5 is the one with `[]`                              |

| Note `k`           | It is the turn of X                                                                               | It is not                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 2 … n-1            | **right:** set `note k` and `XPlays`, clear the other three `…Plays`, the message with the number | Easy: only a message. Normal: **reset**. Hard: set `mistake`, then exactly the effects of **right** |
| n, Easy and Normal | **concert:** set `concert` and all four `…Plays`, message                                         | Easy: only a message. Normal: **reset**                                                             |
| n, Hard            | first a rule that also asks for `mistake`: **reset**; then the rule without it: **concert**       | **reset**                                                                                           |

**Reset** clears all `note…`, all four `…Plays` and, on Hard, `mistake`, and says the message of the level. So after it every toy may play first, also the one that has just played.

Example, the bear on Hard: `concert` → close-up; `bearPlays` → just played; `mistake` + `note6` → reset; `note6` → concert; `note5` → wrong as sixth; `note4` → wrong as fifth; `note3` → wrong as fourth; `note2` → **right** as third; `note1` → wrong as second; `[]` → "starts differently".

_Measured_ against a model of the spec written separately: **every state that can be reached × every toy × an elf with and without the skill of the repair.** The open toys, `concert`, the message or the close-up, and "no flag changed" were as in the model each time: Easy 23 states and 184 presses, Normal 21 and 168, Hard 69 and 552. This covers mistakes after mistakes, a mistake at the seventh note itself, and toys that are not repaired at any point of the melody.

**The other rules:**

| Object                             | Rules, the first that fits                                                                      |
| ---------------------------------- | ----------------------------------------------------------------------------------------------- |
| `door`                             | `doorOpen` → `completeRoom`; `[]` → `showCloseUp`                                               |
| `crate`, `shaft`                   | the repair flag → `showCloseUp`; the skill → set the flag, message; `[]` → `showCloseUp`        |
| `runes`, `clock`, `table`, `shelf` | `[]` → `showCloseUp`: Action does what the spec says, not "try the Magnifier" as in other rooms |

| Object           | Close-ups, the first that fits                                                                                                         |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| toys             | `concert`: the digit (on Easy at the train the bravo) → the repair flag: ready → only at the train the Handyman: repair → `[]`: broken |
| `runes`, `table` | the skill: the clue → others                                                                                                           |
| `clock`          | on Hard first `concert`: digit 5, for all → Keen Ear: the clue → others                                                                |
| `crate`, `shaft` | the repair flag: empty → the skill → others                                                                                            |
| `door`           | `doorOpen` → `concert`: the keypad → `[]`: the number of notes                                                                         |

- The bear has only two close-ups: `concert`, and `[]` "ready".
- Code `lock`: 3, 4 and 5 digits, on Hard `"without": [9]` (_measured_: no 9 in 2000 seeds). Each digit is in exactly one close-up on each level, as `rooms.test.ts` requires.
- A level replaces whole fields. Easy: `drawnCodes`, the close-ups of `runes`, `clock`, `table`, `door` and `train`, and the rules of all four toys. Hard: the same and the close-ups of `crate` and `shaft`. Everything else is the same on every level.
- **Texts**: those of the spec, none has to be shorter. _Measured_: the longest message has 48 of 70 characters, and the longest line of a close-up 72 (87 in the Boiler Room). Whether they fit 360×640 is known in step 5.
- **Length**: written with compact objects and formatted by Prettier the file has about 2300 lines (_measured_), like the Letter Sorting Room; with every object opened it would have 5100. Make it with a throwaway script from the tables, and do not commit the script.

**The clues**, _measured_ over all melodies of the right length without a repeated neighbour:

| Level  | Melodies | Fit all three                              | Without the runes, the clock, the table |
| ------ | -------- | ------------------------------------------ | --------------------------------------- |
| Easy   | 108      | bear, drum, duck, train                    | 9, 2, 2                                 |
| Normal | 972      | duck, bear, drum, train, duck, bear        | 6, 4, 6                                 |
| Hard   | 2916     | train, drum, bear, duck, drum, train, bear | 18, 4, 4                                |

This is exactly the spec. **Playing by real steps** was also _measured_ with a simple player that knows the melody and reads the digits from the phones: 1026 games (3 levels × 57 choices of elves × 3 seeds, with and without a wrong note) were all completed.

**What the TV gets** (`viewForTv`, read and _measured_): of an object only `id`, `look`, `sign`, `decor`, `tiles` and `open`. Flags, rules and messages are not in it. A wrong note on Hard opens the toy that was pressed, exactly like a right one, so the TV cannot show `mistake` before the seventh note.

### Where the spec and the code disagree

The spec is not changed.

1. **"A toy that is not repaired" is the third rule in the spec and the last one in the file**, because no condition can ask for a missing flag. The result is the same (_measured_).
2. **On Hard "just played" can give a mistake away.** Criterion 9 refuses the toy that has just played, and after a wrong note this is the wrong toy. When its turn comes next, the right toy is refused with „Teraz inna!”. _Measured_: in 5 of the 12 possible single mistakes from the second to the seventh note. Nobody gets stuck, because another toy can be played. See question 1.
3. **Criterion 2, "the same level", cannot be seen when this room opens.** `familyAdventure.test.ts` proves the level by items and plates that differ from Normal; this room has neither, and its first picture is the same on every level. **Chosen:** one more proof for every room: the steps that complete it on Easy do not complete it on Normal (_measured_ for this room). The rooms of today keep their first proof, too.
4. **`src/server/testReplay.ts` and `tests/e2e/replay.ts` count the open objects.** During the melody one toy closes when the next one opens, so the number stays 1. The replay would not wait for the server, and the next press comes from another phone over another connection: it could arrive first and be a wrong note. **Chosen:** both compare **which** objects are open. A repair changes nothing on the TV, so `testReplay.ts` also waits for the message of the player who acted.
5. **Criterion 7, "a wrong toy":** the toy that has just played and a toy that is not repaired are not wrong toys (criteria 5 and 9), so they do not start the melody again on Normal.
6. **Criterion 5, "only the skill":** as everywhere, everybody can do it when that elf is not on the floor. The drum and the duck are repaired at the crate and the shaft, not at the toy.

## Files

| File                                                                     | Change                                                                 |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `src/shared/rooms/objects.ts`, `src/shared/game/tvView.ts`               | change – `toy`, `TOY_SIGNS`, the open and the required sign; a comment |
| `src/client/tv/toyShapes.ts`                                             | new – the stand, four toys, the light and the notes                    |
| `src/client/tv/objectShapes.ts`, `src/client/tv/signShapes.ts`           | change – `STANDING.toy`; no plate for the sign of a toy                |
| `src/client/phone/styles.css`                                            | change – the card of `toy`, the digit of `clock`                       |
| `content/rooms/toy-workshop.json`                                        | new                                                                    |
| `content/rooms/toy-workshop.test.ts`, `content/rooms/testToyWorkshop.ts` | new – the tables, the model of the room and the solver                 |
| `src/server/toyWorkshop.test.ts`                                         | new – over real connections                                            |
| `src/server/testReplay.ts`, `tests/e2e/replay.ts`                        | change – which objects are open                                        |
| `tests/e2e/adventure-middle.spec.ts`                                     | new – the first part of today's `adventure-end.spec.ts`                |
| `content/adventure.json`                                                 | change – the room after the Letter Sorting Room                        |
| the tests of the next table                                              | change                                                                 |
| documents                                                                | step 9                                                                 |

**Not changed:** all of `src/server/` except tests, `protocol.ts`, the room engine except `objects.ts`, `wallDecor.ts`, `coveredItems.ts`, the TypeScript of the phone, every `strings.ts`, the files of the other rooms, `ARCHITECTURE.md` (it names no looks), `docs/design/`, `CLAUDE.md`, `.claude/`.

**The map of the factory needs no code.** A name has 240 px on a floor with three rooms (_calculated_ from `factoryLayout.ts`), and the widest names of this floor have 217.1 px (Letter Sorting Room) and 202.7 px („Warsztat zabawek”). The names of the room are already in the tables of `testFactory.ts` and `testHudWidths.ts`, and `factoryLayout.test.ts` already checks floors of 3, 3, 3 and 1 rooms.

### Existing tests that change

Found by `grep` for looks, signs, room ids, room names and the list. None is removed, and none checks less than today.

| Step | File                                                                                     | What assumes it                                              | Change                                                                                       |
| ---- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| 1    | `src/shared/rooms/objects.test.ts`                                                       | looks that may have a sign, and the message with their names | `toy` in both; a new `describe`                                                              |
| 1    | `src/shared/protocol.test.ts`                                                            | its lists of looks with signs and of refusals                | `toy` with each sign; the refusals of step 1                                                 |
| 1    | `src/shared/game/tvView.test.ts`                                                         | the sign of a cabinet                                        | the same for a toy                                                                           |
| 5    | `objectShapes.test.ts`, `roomPictures.test.ts`, `hudLayout.test.ts`, `wallDecor.test.ts` | their lists of rooms                                         | get the room; `wallDecor` with 51 bulbs and the window. "Only these rooms have plates" stays |
| 5    | `tests/e2e/card-layout.spec.ts`                                                          | `GOLD_DIGITS`                                                | `toy` and `clock`; it finds the room file by itself                                          |
| 6    | `tests/e2e/adventure-end.spec.ts`, `familyPair.ts`                                       | one file from the Boiler Room to the ending                  | split, see step 6                                                                            |
| 7    | `content/adventure.test.ts`                                                              | the whole list                                               | three rooms on the first floor                                                               |
| 7    | `src/server/adventureFile.test.ts`                                                       | six ids and `[3, 2, 1]`, and the rooms in its name           | seven ids, `[3, 3, 1]`                                                                       |
| 7    | `src/server/familyAdventure.test.ts`                                                     | `FLOORS`, `ROOMS`, the level, the save after the letters     | see step 7                                                                                   |
| 7    | `src/client/tv/factoryLayout.test.ts`                                                    | `familyMap(5)` is "the way to the attic"                     | 5 is the way to the Toy Workshop, 6 to the attic                                             |
| 7    | `tests/e2e/familyPair.ts`, `adventure-middle.spec.ts`                                    | six rooms; the bedroom after the letters                     | seven rooms; the Toy Workshop after the letters                                              |

- **Find the room by themselves:** `content/rooms/rooms.test.ts` and the tests of texts and letters (from step 2), `hudView.test.ts` and `adventure-start.spec.ts` through `familyPair.ts` (from step 7).
- **Not affected:** `itemsInSight.test.ts` (no items), `testServer.test.ts` (the Boiler Room stays at index 3), `fonts.spec.ts` (it has all ten names), the saving tests (test adventures), every test with `familyRooms(…)`, one room file or a test adventure.

## Steps

The minutes are the size of a step in the scale of the workflow, not a forecast. In every step the tests come first and are seen to fail; it ends with a green `npm run check`, the step ticked off here, and one commit.

- [x] 1. **Four toys with an open shape** (60) — criteria 4, 17.
  - `objects.test.ts`: each sign is read; missing, `star`, `nose`, `null` refused with the place; `drum` refused on `drawers`, `valve` and `reindeer`; `openWhen` accepted.
  - `protocol.test.ts`: `toy` with each sign; refused without one and with `star`, and `drawers` with `drum`. `tvView.test.ts`: the sign of a toy is sent.
  - `objectShapes.test.ts`, new `describe('a toy')`: in the columns of its tile, at most 72 px high when quiet and 96 px when open; **four different shapes with all colors left out**; open differs from closed also without colors, and only by the light and the two notes; an elf on each of the three tiles behind keeps its eyes in sight, quiet and open; without a sign only the stand.
  - Then the code. **Look at a picture** of the four toys, quiet and open, with an elf in front and behind.
  - Commit: `feat(029): four big toys that can play`
- [x] 2. **The room file, not yet on the list** (60) — criteria 5–10, 13–16, a part of 19. First `content/rooms/toy-workshop.test.ts`, with tables written by hand from the spec for all levels:
  - the floor: size, tiles, signs, `useFrom`, starting tiles, names, no items and no plates; never two objects in reach of one tile; every elf has a first step.
  - **the melody:** the table of melodies and a small model of "What a toy does" in the test; every reachable state × every toy, as measured above, with the number of states (23, 21, 69) as a guard. Compared: open toys, `concert`, the message or the close-up, and the unchanged game except `toasts` or `inspecting` (5–7, 9). Written out by name as well: the right melody with `concert` only after the last note (6); on Hard every wrong toy at every note from 2 to 7, then other toys up to the seventh, then the right melody (8). For each state with `mistake`, the views of the TV and of all phones are the same without this flag (19).
  - the repairs: the elf with the skill, the others, and the others without this elf; a second press changes nothing.
  - the clues: the text on the phone is a key of `CLUE_MEANINGS`, which stands next to the solver in `testToyWorkshop.ts`; then the counts of the table above (10).
  - each object in each state × the elf of the spec, the others, and the others without this elf, in both languages: title, lines, digit, helper, keypad (13, 14, 16); the door with a wrong and a right code (14).
  - Hard: no name, color or `helper` in any "others" text, no 9 in 200 seeds (15).
  - Then the JSON file.
  - Commit: `feat(029): the room file of the Toy Workshop`
- [x] 3. **Playthrough** (45) — criteria 11, 12. The solver in `testToyWorkshop.ts`, like `testLetterSortingRoom.ts`: it knows only what the TV shows and what a phone has shown, and reads no flag, rule or code. It repairs, reads the clues, works out the one melody that fits them, lets the nearest elf play each note, reads the digits and leaves. With the option `mistake` it plays one wrong note after the first one and comes back from it.
  - Tests: levels × 2–6 players × 5 seeds; all 57 choices on each level; one game with a mistake on each level; without it no message about a wrong note; a player lost in the middle of the melody, with and without coming back: no note is lost.
  - **"Every choice of elves" gets its own limit of 20 s** (review 028, N7); the other rooms are not touched. Try the breakages below.
  - Commit: `test(029): the Toy Workshop can be completed by every group`
- [x] 4. **Over real connections, not yet on the list** (45) — criterion 19. First `testReplay.ts`: the ids of the open objects instead of their number, and the last message of the player after an Action that the TV does not show. All tests that use it stay green.
  - New `src/server/toyWorkshop.test.ts`, like `letterSortingRoom.test.ts`, with `onOneFloor(packing room, toy workshop)` on each level, and the solver with `mistake`. In no frame of the TV: a clue, a digit, the code, a message, the name of an object or of a flag. Until the concert at most one toy is open. On Hard the frames after the wrong note differ from the one before only in which toy is open, where the elves are and who is looking. A phone gets a clue or a digit only inside an open `closeUp`, and only its own.
  - Commit: `test(029): the Toy Workshop tells no secrets`
- [x] 5. **The room on the TV and the cards on the phone** (45) — criteria 17, 18. The lists of rooms of the table above. New in `objectShapes.test.ts`: at least three quarters of every quiet toy stay in sight when all other toys of the room are open. `card-layout.spec.ts`: gold digits on `toy` and `clock`. Then `styles.css`. Run `card-layout.spec.ts`, and **look at pictures** of the room with all toys quiet, one playing and all playing.
  - Commit: `feat(029): the toy workshop on the tv and its cards on the phone`
- [x] 6. **Split the second half of the E2E adventure** (45) — still with the rooms of today, so that a red test can only come from the split.
  - `familyPair.ts`: `hurryTo(id)`, the loop of "three quick rooms" up to any room. `replay.ts`: after an Action the ids of the open `tv-object` instead of their number.
  - `adventure-middle.spec.ts`, port 3113, `familyFrom('boiler-room')`: today's steps of the Boiler Room and the Letter Sorting Room, and the walk to the next room.
  - `adventure-end.spec.ts`, port 3108, `familyFrom('santas-bedroom')`: `hurryTo('santas-bedroom')`, then today's steps from there.
  - Every check of today is in one of the two. Run both, `adventure-start.spec.ts` and the other files that use `replay.ts`, and write down the times.
  - Commit: `test(029): the end of the adventure in two files`
- [x] 7. **On the list** (60) — criteria 1–3. First the tests of the table above for step 7, then `content/adventure.json`: `toy-workshop`, „Warsztat zabawek”, "Toy Workshop", after `letter-sorting-room`.
  - `familyAdventure.test.ts`: the map with seven names; the first picture is that of Easy; every room but this one, by its id, still opens with other items or plates than on Normal; for every room the steps of Easy do not complete it on Normal. Saved games on every level: after the Letter Sorting Room the offer names „Warsztat zabawek” and `playOn` opens `toy-workshop`; after it the bedroom.
  - `familyPair.ts` with seven rooms, `adventure-middle.spec.ts` with `goOn('toy-workshop')` and its starting tiles. Run all three adventure files; `adventure-end.spec.ts` stays green, because the new room is a quick one there.
  - Commit: `feat(029): the adventure goes on in the Toy Workshop`
- [x] 8. **E2E** (45) — criteria 2, 18, 20. `adventure-end.spec.ts` with `familyFrom('toy-workshop')`, 1 TV and 2 phones on Easy: `hurryTo('toy-workshop')`; four `tv-object` with the look `toy`, none open; the replay of the solver with `mistake`. After the first note only `bear` is open; after the wrong toy its phone has the message and still only `bear` is open; after the melody all four are open; a digit at the duck is gold. Then „Pokój ukończony”, `goOn('santas-bedroom')` and the rest as before.
  - Then **all** E2E files, with nothing else running. Write down the times; no file of the adventure above 3:15.
  - Commit: `test(029): two phones play the concert`
- [ ] 9. **Documents** (45), see below. Test: `npm run check`.
  - Commit: `docs(029): the Toy Workshop in the guides`

**Documents of step 9:**

- `docs/product/GDD.md`: glossary (big toy – duża zabawka, drum – bęben, duck – kaczka, train – pociąg, bear – miś, concert – koncert, melody – melodia, note – dźwięk); a short entry 6e "Room 6 – Toy Workshop" **without the solution**, and the bedroom becomes 6f.
- `docs/architecture/PROTOCOL.md`: `toy` in the looks, its four signs, the required sign, `open` = it is playing.
- `content/rooms/README.md`: `toy` in `look`, `sign` and `openWhen`; the list of rooms and the example of the adventure; the new solver; a short note on an order kept in flags: the highest one first, and one flag "plays" for `openWhen`.
- `README.md` (six rooms → seven), `src/client/tv/README.md` (`toyShapes.ts`), `src/server/README.md` (`toyWorkshop.test.ts`, what the replay compares), `tests/e2e/README.md` (three files, port 3113, `hurryTo`, the times).
- `docs/backlog/BACKLOG.md`: S-43.

### Where each criterion is checked

**room** = `content/rooms/toy-workshop.test.ts`.

| Criterion  | Step | Test                                                                                                    |
| ---------- | ---- | ------------------------------------------------------------------------------------------------------- |
| 1          | 7    | `content/adventure.test.ts`, `src/server/adventureFile.test.ts`                                         |
| 2          | 7, 8 | `familyAdventure.test.ts`, `factoryLayout.test.ts`; `adventure-middle.spec.ts`, `adventure-end.spec.ts` |
| 3          | 7    | `familyAdventure.test.ts`, "a saved game of the family"                                                 |
| 4          | 1    | `objects.test.ts`, `protocol.test.ts`                                                                   |
| 5, 6, 7, 9 | 2    | room, the melody and the repairs                                                                        |
| 8          | 2    | room, the melody on Hard, also written out by name                                                      |
| 10         | 2    | room, the clues; that a text says what its meaning says: the reviewer                                   |
| 11         | 3    | room, the playthrough                                                                                   |
| 12         | 2, 3 | `content/rooms/rooms.test.ts`; the 57 choices also in room                                              |
| 13–16      | 2    | room, the tables of texts, the door, Hard                                                               |
| 17         | 1, 5 | `objectShapes.test.ts`; the look: Bartosz's playtest                                                    |
| 18         | 5, 8 | `card-layout.spec.ts`, `adventure-end.spec.ts`                                                          |
| 19         | 2, 4 | room (the views with and without `mistake`); `src/server/toyWorkshop.test.ts`                           |
| 20         | 8    | `adventure-end.spec.ts`                                                                                 |
| 21, 22     | –    | **left for Bartosz's playtest**                                                                         |

### Breakages

Each is made by hand once, must turn a test red, and is taken back. None was tried yet.

| Breakage                                                                 | Must be noticed by                             |
| ------------------------------------------------------------------------ | ---------------------------------------------- |
| the rules of two notes change places, or a toy misses one                | the model of the melody                        |
| a reset forgets one `note…`, one `…Plays` or `mistake`                   | the model; on Hard the right melody afterwards |
| `concert` opens only three toys                                          | the model                                      |
| on Hard a wrong note does not set `mistake`, or has another message      | the model; criterion 8 by name                 |
| rule 2 of a toy is missing                                               | the model                                      |
| the repair flag is missing in one rule of a toy                          | the model (states without the repair)          |
| a changed text of Normal is not changed on Hard                          | the tables of texts                            |
| on Hard the table keeps the clue of Normal                               | the clues                                      |
| a digit without `concert`; the code on Hard with a 9; a `helper` on Hard | the tables of texts; Hard                      |
| the solver plays the first toy it reaches                                | the playthrough (a message about a wrong note) |
| two toys have the same shape in two colors; open is only another color   | `objectShapes.test.ts`                         |
| the gold of `toy` or `clock` taken away                                  | `card-layout.spec.ts`                          |

## Risks and questions

### Choices

Bartosz can change each of them later. None is hard to reverse, so there is no ⚠️.

| Question                                     | Options                                                                                 | Chosen | Why                                                          | Cost to change later |
| -------------------------------------------- | --------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------ | -------------------- |
| 1. How does a toy know its picture?          | a) by its `sign`, b) four looks                                                         | a      | the spec; one entry in every list of looks                   | small                |
| 2. The signs of the toys in `signShapes.ts`  | a) left out of the table by its type, b) four plates nobody sees                        | a      | no dead drawings, and `tsc` still guards the other signs     | one line             |
| 3. A `toy` without a sign                    | a) refused in the file and the protocol, b) allowed                                     | a      | criterion 4                                                  | one word             |
| 4. The card of a toy                         | a) dark teal, b) plum `#5a2350`, c) dark red `#7a2426`                                  | a      | plum could be read as Purple, and the present is already red | one line             |
| 5. Is `adventure-end.spec.ts` split?         | a) now, into `middle` and `end`, b) only when it measures above 3:15, c) a longer limit | a      | see below                                                    | small, only tests    |
| 6. How is the level of this room proven?     | a) the game of Easy does not complete it on Normal, b) nothing                          | a      | the first picture is the same on every level                 | small                |
| 7. The limit of the test with all the groups | a) 20 s in this file only, b) in all rooms, c) 5 s as today                             | a      | the other rooms are outside this story                       | one number           |

**The split.** Today the file takes 2.6 minutes and replays 881 steps (_measured_ without a browser: 384 in the Boiler Room, 205 in the Letter Sorting Room, 292 in the bedroom). One more room adds a walk of 6 s with the checks of the map and _estimated_ 150–250 steps; the simple player needs 86. That gives 3:05–3:20 (_estimated_): around the threshold of plan 028, and near the limit of 4 minutes on a busy computer. After the split both files should take 2 to 2.5 minutes, and the whole suite about 1.5 minutes more, because of a second lobby and five quick rooms (_estimated_).

### Risks

- **The toys were not seen.** That four shapes differ in a test does not mean that they are read from the sofa. Pictures in steps 1 and 5; the real answer is playtest 22.
- **The drum stands right below the train on the screen**, 72 px lower. _Calculated_ with boxes of the largest allowed size: a quiet drum covers the lowest 16 of the 88 px of the train, which is its stand, and the notes of a playing drum reach 24 px higher. The test of step 5 checks the real shapes. If it fails, make the notes smaller first; moving the drum is the last way, because it changes the map of the spec.
- **The replay over several connections.** Without the change of disagreement 4 a test would fail only sometimes, so no breakage shows it for sure. Do not repeat a red test until it is green; look at what it waited for.
- **The change of both replays touches the tests of all rooms.** If the comparison of the message fails for an older room, compare only its text, and write it down.
- **Step 2 is the biggest one.** If it grows beyond an hour, commit the file with the floor, the melody and the repairs first, and the tables of texts after it.
- **A saved game in `saves/`** made after the Letter Sorting Room plays on in the Toy Workshop, not in the bedroom.
- **`npm run check` gets longer**: one more playthrough with 57 choices, one more test over real connections and one more room in `familyAdventure.test.ts`.
- **5 to 10 minutes**, and whether starting the melody again is fun, are guesses of the spec until the playtest.

### Open questions

Each has a recommended answer, and the plan is written with it. Answered in night mode (rule 2) with the recommended option; Bartosz confirms in the morning.

1. **On Hard, „Ta zabawka właśnie grała. Teraz inna!” sometimes tells the group before the seventh note that something is wrong** (disagreement 2).
   - a) **leave it** – recommended: criteria 8 and 9 are met word for word, nobody gets stuck, and it is a small hint that a group on Hard may find by itself;
   - b) on Hard a repeated toy counts as a wrong note: this hides it, but an impatient child then spoils the melody, against criterion 9;
   - c) on Hard refuse a wrong note at once: no longer the idea of the level.
   - **Answer (Claude, night mode): a)** leave it.
2. **The E2E adventure in three files** (choice 5).
   - a) **split now** – recommended: the split is made and checked with the rooms of today;
   - b) keep one file and split when it measures above 3:15: one step less now, but the split may come in the middle of step 8.
   - **Answer (Claude, night mode): a)** split now, in step 6.

## ADR

Needed? **No.** Rooms are data (ADR 0004), a new value of the existing fields `look` and `sign` does not change the rules of the protocol, `v` stays `0`, and there is no new dependency.
