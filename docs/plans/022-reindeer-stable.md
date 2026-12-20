# Plan 022. Room 3: Reindeer Stable

- Spec: `docs/specs/022-reindeer-stable.md` (story S-39)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Branch: `night/2026-12-19` (night mode, rule 1; otherwise `feat/022-reindeer-stable`)

> **Spoilers.** Bartosz plays this room. "The room file", "Where the spec and the code disagree", "Steps", "Where each criterion is checked" and "Breakages" give the solution away. "Approach", "Places that wait", "The new looks", "The existing tests", "Choices" and "Risks" do not.

## Approach

The engine can already do almost everything in this room. New are: a place for items that waits for a flag, one look of an object with a sign, and seven looks of items.
First come the rules, then the looks together with their drawings, then the room file with its tables and playthrough, and only then the room goes on the list of the adventure. So the game can be played after every step.

No new dependency. **No ADR**, as the spec says: ADR 0004 covers new fields of a room file, and one more optional field of `tvView` does not change the rules of the protocol. `v` stays `0`.

_Measured_ means: run on 2026-12-20 in a throwaway copy outside the repo, with a prototype of the rules, simple drawings, the room file (texts copied from the spec by a script) and a solver. The rest is read from the code or reasoned. The full E2E suite was not run. Nothing was seen on the TV, on a real phone or on the Christmas laptop.

**One difference from the usual order** (shared → protocol → clients): a new look and its drawing are one step. `tsc` refuses a value of `OBJECT_LOOKS` without a drawing in `STANDING` (`objectShapes.ts`) and a value of `ITEM_LOOKS` without a height in `itemShapes.ts` (_measured_), so `npm run check` would be red in between.

## Places that wait

- **File** (`src/shared/rooms/objects.ts`). `takesWhen` and `tooEarlyMessage` become one optional field of the checked room, so that nobody can have only one of them:

  ```ts
  // ItemPlace; left out = the place never waits
  readonly waits?: { readonly flag: string; readonly message: LocalizedText };
  ```

  Left out and not `null`, as `shinesWhen` in plan 021: criterion 5 wants the tests of S-36 unchanged. _Measured_: all 4489 tests of today pass without a change.

- **Levels** (`levels.ts`): `takesWhen` and `sign` join `OBJECT.same`, `tooEarlyMessage` joins `OBJECT.changeable`.
- **Rules** (`src/shared/game/deeds.ts`). `placeAt` chooses the place as today: the one that waits for this item, otherwise the first that is not complete. If its flag is not set, the answer is a new deed `{ does: 'tooEarly', message }`, whatever the item is. `reduceGame` gives the message and changes nothing else. The button says `putDown`, as at a wrong place, so the phone does not say more than the message.
- **Check of the file.** `refuseNeverShining` (`plates.ts`) becomes `refuseEndlessWaiting(plates, objects)` in a new file `src/shared/rooms/waiting.ts`, for plates and places together:
  1. start with all flags of rules and keypads;
  2. add the flag of every group and place that waits for nothing or for a flag of the set; repeat until nothing is added;
  3. whoever is left is refused: `objects[0].takesWhen: nothing else in the room sets the flag "x"`.

  This covers what criterion 6 asks for, and also places that wait for each other, which would lock the room. The review of S-38 left this open (its suggestion S2) for the first story with several waiting things. The message and the tests of plates stay as they are (_measured_).

  "The place itself" in criterion 6 means its own `completeFlag`. A keypad on the **same object** may set the flag; this room needs it.

- **What it does not see:** conditions of rules and keypads. The playthrough covers them.
- `textsTooLong` (`testTexts.ts`) must also measure `tooEarlyMessage`; today it lists the messages of a place by name.

## The new looks

**A reindeer in its stall** (`reindeer`)

- `OBJECT_LOOKS` and `OPENING_LOOKS` get `reindeer`; open = fed. `REINDEER_SIGNS = ['star', 'moon', 'bell', 'nose']`, and `RoomObject.sign?` and `TvObject.sign?`, refused on every other look. `readTvObject` in `protocol.ts` accepts no sign, or one of the four on a `reindeer`.
- `sign` is **left out** when there is none, also in the message: then no fixture and no test of today changes (_measured_).
- One piece for every tile, as the bed. All shapes stay in the columns of their tile, which `objectShapes.test.ts` checks for every room. So the head is whole in the second piece, right of the middle (x about 1.28), and the sign hangs at x = 1 about 104 px above the floor, also in the second piece.
- Posts at most 62 px high, so the next stall, which is drawn later, does not reach the sign.
- _Measured_ at 1280×720: the four stalls take x 535.6–853.5 and y 60.5–324.2, the door begins at x 929.8, and the whole room is x 202.2–1077.8, y 8.2–614, as the Parcel Warehouse. Seen in a screenshot at Full HD: all four signs are whole and can be told apart, and nothing covers the door.
- Colors from file 03, lines 403–418: wood `oklch(0.45 0.07 55)`, fur `0.5 0.07 55` and `0.56 0.07 55`, antlers `0.72 0.06 70`, nose `0.62 0.22 25`, trough `0.4 0.05 55`.

**Buckets.** `ITEM_LOOKS` gets `hayBucket`, `appleBucket`, `carrotBucket`, `acornBucket`, `sugarBucket`, `mossBucket`, `gingerbreadBucket`, without `color`; the checks of the file and of the protocol need no other change. `itemBox` in `itemShapes.ts` chooses by `look` instead of by `color === null`. The bucket is as wide as a parcel, the content stands above the rim.
_Measured_: `itemsInSight.test.ts` passes for all kinds on every tile and level. In the screenshot the acorns were the hardest to recognize; draw them bigger than in a first try.

**The card on the phone** (`styles.css`): `reindeer` gets `#4a3322` with gold digits (contrast 6.7; the usual red has 1.8) and the usual text (10.1). Same correction as for `crate`, `shelf`, `bed` and `tree`. `card.ts` does not change.

## The room file

`content/rooms/reindeer-stable.json`, about 1770 lines with Prettier. _Measured_: it is read on all levels, passes all checks of `content/rooms/rooms.test.ts`, and all 57 choices of elves complete it on all levels (171 games, 2.3 s).

Objects in this order: `star`, `moon`, `bell`, `rudolf`, `door`, `runes`, `chest`, `feeder`. From no free tile are two of them in reach (_measured_).

| Flag        | Set by                     | Read by                                            |
| ----------- | -------------------------- | -------------------------------------------------- |
| `bellFed`   | `completeFlag` of `bell`   | `takesWhen` of `star`; `openWhen`, close-ups       |
| `starFed`   | `completeFlag` of `star`   | `takesWhen` of `moon`; `openWhen`, close-ups       |
| `moonFed`   | `completeFlag` of `moon`   | `openWhen`, close-ups; on Hard also of `feeder`    |
| `gateOpen`  | the keypad of `rudolf`     | `takesWhen` and close-ups of `rudolf`              |
| `rudolfFed` | `completeFlag` of `rudolf` | `openWhen` and close-ups of `rudolf` and of `door` |

The parts that are easy to get wrong:

```jsonc
{
  "id": "rudolf",
  "look": "reindeer",
  "sign": "nose",
  "openWhen": "rudolfFed",
  "waitsFor": ["moss"],
  "takesWhen": "gateOpen", // set by the keypad below, so by the same object
  "tooEarlyMessage": "Bramka Rudolfa jest zamknięta na kod.",
  "rules": [{ "conditions": [], "effects": [{ "type": "showCloseUp" }] }], // empty hands
  "closeUps": [/* rudolfFed → the nose shines; gateOpen → hungry; [] → the keypad, last */],
}
```

- Conditions are only joined with "and", and the first close-up that fits wins. So the order is:
  - `bell`: fed + Keen Ear, digit 1 → fed → UV Torch → others
  - `star`: fed + UV Torch, digit 2 → fed → Tiny → others
  - `moon`: fed + Tiny, digit 3 → fed → Keen Ear → others
  - `feeder`: on Hard `moonFed` + Handyman, digit 5 → Handyman → others
  - `chest`: Strongman, digit 4 on Normal and Hard → others; `runes`: Rune Reader → others
- Drawn code `gate`: 3, 4 and 5 digits, on Hard `"without": [6]`. Every digit is shown by exactly one close-up, which `rooms.test.ts` requires. _Measured_: no 6 in 300 seeds.
- `bell`, `star` and `moon` have no rules, so Action with empty hands says "try the Magnifier", as in the other rooms.
- `gingerbread` has `"inRoom": false` on Normal, `apples` and `sugar` on Easy. With them `waitsFor` of `bell` and `moon` changes on Easy.
- On Hard `wrongMessage` of the first three and `tooEarlyMessage` of `star` and `moon` are the same sentence.
- A level replaces whole fields, so a level that changes one close-up repeats all of this object. The tables of step 4 check every place on every level.

**Texts.** Nothing has to be shortened. _Measured_: the longest message has 51 of 70 characters, name of an item 21 of 24, name of an object 22 of 40. At 360×640 every close-up and all three keypads fit in both languages.

**The clues** (criterion 11), checked by hand: on Normal the runes leave 2 of 6 orders and the moon 3; on Hard 2 and 3. Both together leave only bell, star, moon each time.

## Where the spec and the code disagree

The spec is not changed. Each time the smallest option that can be taken back is chosen.

1. **Full hands at Rudolf when he is fed.** "Edge cases" says that Action then puts the bucket down, as at every full place. But Rudolf has a rule (criterion 13 needs it for empty hands), and a complete place is passed over in favor of the rules (`deeds.ts`, `deedAt`). _Measured_: Action opens his close-up, and the bucket stays in the hands. A rule cannot ask for "flag not set", so data cannot express it.
   **Chosen: leave it.** It can happen only with the gingerbread, or with a bucket left over after a guessed code; one step away the bucket can be put down. The other three behave as the spec says (_measured_). Other option: a condition "not", a new type for a case without harm.
2. **The looks of the buckets are not named like the items.** The ids in the spec are `hay`, `moss`… With looks of the same names the TV would get exactly these words, and the test of criterion 21 could not tell a leak from a look (it searches for `"hay"` with quotes, as `santasBedroom.test.ts` does). So the looks are called `hayBucket` and so on; the ids stay as in the spec.
3. **Criterion 10 and the guessed code.** "Edge cases" accepts that with a guessed code Rudolf may be fed before the others. So in the test of the 24 orders the code is typed only after all its digits could be seen. A second test types it at the start, feeds Rudolf first, and the room can still be completed.
4. **More tests are affected than the spec names**, see "The existing tests".

## The existing tests

_Measured_: with the room on the list, 5 of the tests of today fail, all in the first three files of the table. The others of the table need a change because the new room is added to them, or would check less.

| File                                  | What assumes it                                                     | Change                                                                                         |
| ------------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `content/adventure.test.ts`           | 1: the whole list                                                   | three rooms on the ground floor (step 6)                                                       |
| `src/server/adventureFile.test.ts`    | 3: the list and the floors on every level                           | four rooms, floors `[3, 1]` (step 6)                                                           |
| `src/server/familyAdventure.test.ts`  | 1: the map and the rooms                                            | the new name and `{ id, Solver }` of the stable (step 6)                                       |
| `src/server/testReplay.ts`            | waits for a new picture of the TV after **every** step              | see below (step 6)                                                                             |
| `src/client/tv/factoryLayout.test.ts` | stays green, but `familyMap(2)` is no longer "the way to the attic" | `familyMap(2)` to the stable, `familyMap(3)` to the attic (step 6)                             |
| `src/client/tv/roomPictures.test.ts`  | every room has two lines about plates; 6 tests fail for the stable  | these tests run only for rooms with plates; the checks of walls and furniture for all (step 4) |
| `src/client/tv/objectShapes.test.ts`  | its list of scenes                                                  | gets the stable (step 4)                                                                       |
| `tests/e2e/santas-bedroom.spec.ts`    | the map with three names and states                                 | four names, and one more room (step 7)                                                         |
| `tests/e2e/card-layout.spec.ts`       | gold digits on four looks                                           | also `reindeer` (step 2; a room uses it from step 4)                                           |

- **`testReplay.ts`.** Opening the gate changes nothing on the TV, so the server sends it nothing, and the replay waits for 5 seconds in vain (_measured_: all levels failed). It must compare what the TV should show with the step before. When it is the same, it waits until the phone of this player has the close-up that `viewForPhone` gives. _Measured_: then the stable, `warehouse`, `santasBedroom` and `familyAdventure.test.ts` pass. `tests/e2e/replay.ts` needs no change, it watches the phone.
- **Not affected:** `warehouse` and `santasBedroom.test.ts` and `warehouse.spec.ts` play `familyRooms(…)`; `safe`, `levels`, `drawnCodes.test.ts` and `safe`, `difficulty`, `sharp-picture.spec.ts` play or check only the Packing Room; `ending.spec.ts` and `items.spec.ts` load one room file; `tests/integration/reconnect` and `rejoin.test.ts` never leave the first room; `adventure` and `plates.spec.ts` have test adventures.
- `rooms.test.ts`, the translation tests and `card-layout.spec.ts` find a new file by themselves, `itemsInSight.test.ts` a new room on the list.

## Steps

The minutes are the size of a step in the scale of the workflow, not a forecast. In every step the tests come first, and it ends with a green `npm run check` and one commit.

- [x] 1. **Places that wait** (60) — criteria 3–6. New `src/shared/game/waitingPlaces.test.ts`: before the flag a right and a wrong item give the same message, stay in the hands, and nothing but the toast changes; after it the place takes the right one, refuses the wrong one, gives `itFits` and its message; the button; a double tap; the flag set by another player, by a keypad of the same object, by plates. New `src/shared/rooms/waitingPlaces.test.ts`: every refusal of criterion 6 with its exact text; two places that wait for each other; a place and a group of plates that do; `tooEarlyMessage` on a level accepted, `takesWhen` refused. `testTexts.test.ts`: a `tooEarlyMessage` of 71 characters. Then the code. `git diff` shows no change in the tests of S-36 and in both `waitingPlates.test.ts`.
      Commit: `feat(022): a place for items can wait for a flag`
- [ ] 2. **The reindeer in its stall** (60) — criterion 18 and parts of 17. `objects.test.ts`: the sign, refused on another look, when unknown, and on a level. `tvView.test.ts`: the sign is sent, and no field without one. `protocol.test.ts`: each sign, none; refused: unknown, `null`, on a crate. `objectShapes.test.ts`: two pieces in their columns; hungry and fed differ; the nose shines only with `nose` and fed; the four signs differ also when all colors are left out; with four stalls side by side no later piece covers a sign. Then shared, protocol, drawing, `styles.css`, the color test in `card-layout.spec.ts`. Look at a screenshot.
      Commit: `feat(022): a reindeer in its stall`
- [ ] 3. **The buckets** (45) — criterion 19. `items.test.ts`: every bucket without `color`, refused with one. `protocol.test.ts`: the same in a message. `itemShapes.test.ts`: the tests of the place, the hands and the magnifier also for buckets; all seven differ in shape without colors, and in the color of the content. Then the code. Look at a screenshot.
      Commit: `feat(022): buckets of feed`
- [ ] 4. **The room file, not yet on the list** (60) — criteria 9, 11–15, 17, 20. First `content/rooms/reindeer-stable.test.ts` with tables written by hand from the spec, for all levels: size, tiles, looks, signs, items; every elf has a free way from its starting tile when all six stand there; every bucket at every reindeer whose turn it is; each object in each state × the right elf, others, and others without this elf, in both languages; the gate and the door with empty and full hands; the table of clues against the 6 orders; on Hard no name, color or helper, the same sentence, and no 6 in 200 seeds. `roomPictures.test.ts` and `objectShapes.test.ts` get this room. Then the JSON file, and `card-layout.spec.ts`.
      Commit: `feat(022): the room file of the Reindeer Stable`
- [ ] 5. **Playthrough** (60) — criteria 7, 10, 16. New `content/rooms/testReindeerStable.ts`, a solver like `testSantasBedroom.ts`: it knows only what a phone has shown, finds the order by leaving out those that a clue does not allow, and reads no flag, `waitsFor` or code. Only two tiles lie in front of a stall, so elves in the way step aside. Tests: levels × 2–6 players × 5 seeds, and all 57 choices; the 24 orders; a guessed code and Rudolf first; a player lost while carrying, and at the keypad, with and without coming back. Try the breakages below.
      Commit: `test(022): the Reindeer Stable can be completed by every group`
- [ ] 6. **On the list, over real connections** (60) — criteria 1, 2, 21. First `adventure.test.ts`, `adventureFile.test.ts`, `familyAdventure.test.ts`, `factoryLayout.test.ts`, and the change of `testReplay.ts`, which must keep the older tests green. New `src/server/reindeerStable.test.ts`: `familyRooms('packing-room-v1', 'reindeer-stable')` on every level with the recorded steps of the solver; every frame of the TV searched for clues, names and ids of items, digits, the code, flags and the new fields of the file; each phone only with its own clues, digits and the names of buckets it carried or stood on. Then `content/adventure.json`: `reindeer-stable`, „Stajnia reniferów”, "Reindeer Stable", after the warehouse.
      Commit: `feat(022): the adventure goes on in the Reindeer Stable`
- [ ] 7. **E2E** (45) — criteria 2, 20, 22. `tests/e2e/santas-bedroom.spec.ts` gets the stable between the warehouse and the bedroom: the map with four names and their states, the starting tiles, 4 buckets on Easy, the replay of the solver, „Pokój ukończony”, and on to the bedroom. Then **all** E2E files.
      Commit: `test(022): two phones feed the reindeer`
- [ ] 8. **Documents** (30) — see below.
      Commit: `docs(022): the Reindeer Stable in the guides`

**Documents of step 8:**

- `docs/product/GDD.md`: glossary, section 4 (a place can wait), a short entry between 6a and 6b without the solution.
- `docs/architecture/PROTOCOL.md`: `reindeer`, `sign`, the buckets, Action at a place that waits. `docs/architecture/ARCHITECTURE.md`: places that wait, the common check.
- `content/rooms/README.md`: both new fields with their errors, `sign`, the looks, the list of rooms and the example of the adventure, the new solver.
- `README.md` (three rooms → four), `src/server/README.md`, `src/client/tv/README.md`, `src/client/phone/README.md`, `tests/e2e/README.md`.
- `docs/backlog/BACKLOG.md`: S-39. Not touched: `docs/design/`, `CLAUDE.md`, `.claude/` and the night section of `WORKFLOW.md`.

## Where each criterion is checked

| Criterion | Step | Test                                                                                    |
| --------- | ---- | --------------------------------------------------------------------------------------- |
| 1         | 6    | `content/adventure.test.ts`, `src/server/adventureFile.test.ts`                         |
| 2         | 6, 7 | `src/server/familyAdventure.test.ts`, `tests/e2e/santas-bedroom.spec.ts`                |
| 3, 4      | 1    | `src/shared/game/waitingPlaces.test.ts`                                                 |
| 5         | 1    | the tests of S-36, unchanged                                                            |
| 6         | 1    | `src/shared/rooms/waitingPlaces.test.ts`                                                |
| 7         | 5    | `content/rooms/reindeer-stable.test.ts`, the playthrough                                |
| 8         | 4, 6 | `content/rooms/rooms.test.ts`; `itemsInSight.test.ts` from step 6, as it reads the list |
| 9         | 4    | `content/rooms/reindeer-stable.test.ts`, the tables                                     |
| 10        | 5    | the same file, 24 orders                                                                |
| 11        | 4    | the same file, the table of clues; that a text says what its row says: the reviewer     |
| 12 – 15   | 4    | the same file, the tables                                                               |
| 16        | 5    | the same file, with `lose` and `comeBack`                                               |
| 17        | 2, 4 | `src/client/tv/roomPictures.test.ts`, `src/client/tv/objectShapes.test.ts`              |
| 18        | 2    | `src/client/tv/objectShapes.test.ts`; the look: Bartosz's playtest                      |
| 19        | 3, 6 | `src/client/tv/itemShapes.test.ts`, `content/rooms/itemsInSight.test.ts`                |
| 20        | 4, 7 | `tests/e2e/card-layout.spec.ts`                                                         |
| 21        | 6    | `src/server/reindeerStable.test.ts`                                                     |
| 22        | 7    | `tests/e2e/santas-bedroom.spec.ts`                                                      |
| 23, 24    | –    | **left for Bartosz's playtest**                                                         |

## Breakages

Each is made by hand once, must turn a test red, and is taken back. The first four were _measured_ with the playthrough of six players, which did **not** notice them. So the tables of step 4 are necessary, not a second check of the same thing.

| Breakage                                                        | Must be noticed by                                                       |
| --------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `star` without `takesWhen`                                      | the 24 orders                                                            |
| digit 1 without `bellFed`                                       | table of 12                                                              |
| on Hard the code may have a 6, or one close-up has a `helper`   | table of 15                                                              |
| the door opens with `gateOpen` on the TV (`openWhen`)           | table of 14                                                              |
| `star` waits for `moonFed`                                      | refused when the file is read (_measured_)                               |
| `sugar` belongs to the star                                     | playthrough on Normal and Hard, refused on Easy (_measured_); table of 9 |
| on Hard Rudolf also waits for the gingerbread                   | playthrough (_measured_), table of 9                                     |
| a right item too early gets another message than a wrong one    | `src/shared/game/waitingPlaces.test.ts`                                  |
| a flag from a keypad of the same object counts as "only itself" | the room file cannot be read; `src/shared/rooms/waitingPlaces.test.ts`   |
| a later stall covers a sign; two signs differ only in color     | `objectShapes.test.ts`                                                   |
| Rudolf's nose shines while he is hungry                         | `objectShapes.test.ts`                                                   |
| the name of an item goes into `tvView`                          | `reindeerStable.test.ts`                                                 |
| the color of the digit on `reindeer` taken away                 | `card-layout.spec.ts`                                                    |

## Choices

Bartosz can change each of them later. None is hard to reverse, so there is no ⚠️.

| Question                                                                      | Options                                                                   | Chosen | Why                                                                                               | Cost to change later |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------- | -------------------- |
| 1. How strict is the check of things that wait?                               | a) only what the spec names, b) also things that wait for each other      | b      | about ten lines more, it replaces the check of plates, and closes a suggestion of the last review | small                |
| 2. How are `sign` and the waiting written when not used?                      | a) `null`, b) left out                                                    | b      | no test of today changes                                                                          | small                |
| 3. What does Action do at a full place that also has a rule?                  | a) the rule, as today, b) put the item down, with a new kind of condition | a      | no harm is done, and the engine stays as it is                                                    | small                |
| 4. What are the looks of the buckets called?                                  | a) like the items, b) `hayBucket`…                                        | b      | a test can then see a leaked id                                                                   | small                |
| 5. Does the TV show that something was unlocked when its picture is the same? | a) no, b) a sign on the TV                                                | a      | the spec says what the TV shows; the player who did it gets a message and can say it aloud        | small, one look      |
| 6. Where is the E2E scenario of the room?                                     | a) in the one that plays the whole adventure, b) a file of its own        | a      | it plays the room on the way to the next one, which criterion 22 asks for, without a second run   | small                |

## Risks

- **`npm run check` gets longer**: _measured_ 4 to 5 s for each level of the new integration test, in its own file so that it runs beside the others. The whole adventure took 15 s in `familyAdventure.test.ts`, of a limit of 120 s.
- **The E2E test of the whole adventure grows with every room.** _Measured_: 2.2 minutes with the stable, of a limit of 4. One or two more rooms fit; then leave rooms in the middle out with `familyRooms`.
- **Crowd in front of the stalls.** Each has only two tiles, and everybody wants to look. The solver lets others pass; whether this is fun or annoying, only the family can say.
- **An elf that carries a bucket past a stall covers the face of a reindeer** for a moment (seen in a screenshot). The sign above stays free.
- **The drawings are new.** File 03 shows small reindeer from behind a fence; ours are bigger. Seen only as simple drawings in Chromium. Nothing in them moves, so they should be light for the Christmas laptop; this is reasoned, not measured.
- **A level repeats whole close-ups**, so a copy can get a wrong condition. The tables of step 4 are the protection.
- **5 to 10 minutes** is an estimate of the spec. Only the playtest can show it.

No open questions that would stop the work.

## ADR

Needed? No, see "Approach".
