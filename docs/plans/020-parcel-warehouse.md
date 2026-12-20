# Plan 020. Room 2: Parcel Warehouse

- Spec: `docs/specs/020-parcel-warehouse.md` (story S-37)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Branch: `night/2026-12-19` (night mode, rule 1; otherwise `feat/020-parcel-warehouse`)

> **Spoilers.** "The room file", "The shelf and the picture", "Steps", "Where each criterion is checked" and "Breakages" give the solution away. "Approach", "The existing tests", "Choices" and "Risks" do not.

## Approach

The engine can express the whole room as it is: no new condition, effect, message or field. So the work is one room file, one drawing, and tests.
First the existing tests learn that the adventure may have more than one room. Then come the shelf, the room file with its tables and playthrough, and only then the room goes on the list of the adventure. So the game can be played after every step.

_Measured_ means: run on 2026-12-20 in a throwaway copy outside the repo (desktop, Windows, Chromium), with a prototype of everything below. The rest is read from the code or reasoned, and says so where it matters. Nothing was seen on the TV, on a real phone or on the Christmas laptop.

## The room file

`content/rooms/parcel-warehouse.json`, about 1500 lines with Prettier. _Measured_: it is read on all levels, passes all checks of `content/rooms/rooms.test.ts`, and can be completed.

Objects in this order: `tree`, `door`, `runes`, `shelf`, `table`, `belt`, `crate`. From no tile are two of them in reach, so the order decides nothing. There is no list of flags; the flags come from who sets them:

| Flag                                 | Set by                             | Read by                                    |
| ------------------------------------ | ---------------------------------- | ------------------------------------------ |
| `tableFull`, `shelfFull`, `beltFull` | `completeFlag` of the three places | close-ups of the place; on Hard of `runes` |
| `powerOn`                            | the plates `power`                 | rules and close-ups of `door`              |
| `doorOpen`                           | the keypad of `door`               | `openWhen`, rules and close-ups of `door`  |

**Two things differ from the words of the spec**, not from what the player gets:

- The ids of the items are `parcel1` to `parcel8`, `return1`, `return2`. The players have the ids `p1` to `p6`, and these are sent to the TV. With the same ids the test of criterion 19 could not tell a leak from a player (_measured_: it failed for this reason).
- A wrong parcel at a place that is already **full** brings no "wrong" message: Action puts it on the floor, by the rule of spec 019. Nothing is lost. Criterion 6 is about places that are not full.

The parts that are easy to get wrong (texts as in the spec, here `"…"`):

```jsonc
{
  "cols": 14,
  "rows": 10,
  "tileWidth": 72,
  "drawnCodes": { "lock": { "length": 4 } },
  "plates": [
    {
      "id": "power",
      "tiles": [
        { "x": 2, "y": 7 },
        { "x": 12, "y": 5 },
        { "x": 8, "y": 2 },
      ], // with 2 elves the first two
      "needed": { "2": 2, "3": 2, "4": 3, "5": 3, "6": 3 },
      "way": { "holdSeconds": 3 },
      "flag": "powerOn",
      "message": "…",
    },
  ],
  "objects": [
    {
      "id": "door",
      "look": "door",
      "blocks": false,
      "openWhen": "doorOpen",
      "tiles": [
        { "x": 10, "y": 0 },
        { "x": 11, "y": 0 },
      ],
      "useFrom": [/* the same two */],
      "rules": [
        // the first that fits
        {
          "conditions": [{ "type": "flag", "flag": "doorOpen" }],
          "effects": [{ "type": "completeRoom", "title": "…" }],
        },
        { "conditions": [{ "type": "flag", "flag": "powerOn" }], "effects": [{ "type": "showCloseUp" }] },
        { "conditions": [], "effects": [{ "type": "message", "text": "Zamek nie ma prądu." }] },
      ],
      "closeUps": [
        { "conditions": [/* doorOpen */], "title": "Drzwi otwarte", "lines": ["…"] },
        {
          "conditions": [/* powerOn */],
          "title": "Zamek",
          "lines": ["…"],
          "keypad": { "drawnCode": "lock", "flag": "doorOpen", "message": "Klik! Drzwi otwarte." },
        },
        { "conditions": [], "title": "Ciemny zamek", "lines": ["…"] },
      ],
    },
    {
      "id": "table",
      "look": "table",
      "blocks": true,
      "waitsFor": ["parcel1", "parcel2"],
      "completeFlag": "tableFull", // …
      "closeUps": [
        {
          "conditions": [/* tableFull, skill keenEar */],
          "digit": { "drawnCode": "lock", "place": 1 } /* … */,
        },
        { "conditions": [/* tableFull */], "helper": "keenEar" /* … */ },
        { "conditions": [] /* the note on the blanket */ },
      ],
    },
    // shelf: the same with tiny, place 2
    // belt: full + handyman → place 3; full → helper handyman; skill uvTorch → the rule; [] → helper uvTorch
    // runes: skill runeReader → the rule; [] → helper runeReader
    // crate: no rules, so Action says "try the Magnifier" as for every such object; strongman → place 4; [] → helper
  ],
  "items": [/* parcel7, parcel8, return1, return2 with "inRoom": false */],
  "levels": {
    "easy": {
      "drawnCodes": { "lock": { "length": 3 } },
      "plates": {
        "power": { "needed": { "2": 2, "3": 2, "4": 2, "5": 2, "6": 2 }, "way": { "holdSeconds": 2 } },
      },
      "items": { "parcel2": { "inRoom": false }, "parcel4": { "inRoom": false } },
      "table": { "waitsFor": ["parcel1"] },
      "shelf": { "waitsFor": ["parcel3"] },
      "crate": { "closeUps": [/* strongman: four lines, no digit; others */] },
      "door": { "closeUps": [/* all three again, the keypad with its second line */] },
    },
    "hard": {
      "drawnCodes": { "lock": { "length": 5 } },
      "plates": { "power": { "way": { "sameTime": true } } },
      "items": {/* the four with "inRoom": true */},
      "shelf": { "waitsFor": ["parcel3", "parcel4", "parcel7"] },
      "belt": { "waitsFor": ["parcel5", "parcel6", "parcel8"] },
      // table, shelf, belt: wrongMessage; all objects with a helper: closeUps again without "helper"
      // runes, first: tableFull + shelfFull + beltFull + skill runeReader → place 5; then the two rules; then others
    },
  },
}
```

A level replaces a whole field. So a level that changes one close-up repeats all close-ups of this object, and a copy can get a wrong condition; the tables in step 3 check every place on every level.

**Texts.** Nothing has to be shortened. _Measured_: the longest message has 50 of 70 characters, label 21 of 40, name of an object 22 of 40, name of an item 14 of 24; every close-up and the keypad fit at 360×640 in both languages.

## The shelf and the picture

- `OBJECT_LOOKS` in `src/shared/rooms/objects.ts` gets `shelf`. The check in `protocol.ts` follows by itself. `tsc` then wants the drawing in `objectShapes.ts`, so both are one step.
- `shelf(at, i, count)` in `src/client/tv/objectShapes.ts` uses the existing `box`, `cut`, `circle` and `sized`. One piece per tile, as the conveyor. Order within a piece: back panel, left side (first piece only), boards at 0, 24, 48 and 72 px each with its toy, right side (last piece only), top board at 92 px.
- Colors from `regał` of file 02: sides and boards `oklch(0.5 0.07 55)` = `0x82583b`, `0x6a4225`, `0x9e7255`; back `oklch(0.42 0.06 55)` = `0x66442c`, `0x502f17`, `0x815d44`. In the design it stands at the left wall; ours is its mirror picture.
- Toys are boxes and balls in red, gold, green and blue, never brown, or children would take them for parcels. **They stay in the left part of their piece**: the next piece is drawn later and covers what sticks out (seen in a screenshot of the first version; a box at `i + 0.17` 0.34 wide and a ball at `i + 0.34` are whole). They also stand near the front edge of their board and are low: the board above cut the balls of the first version in half.
- **The magnifier of an elf that carries something moves to the left**, not to the right as today (`magnifierShift` in `itemShapes.ts`). In front of the shelf the next piece has the same depth and is drawn later, and it cut the magnifier on the right. On the left it is whole. Both seen in screenshots; `items.spec.ts` passed after it.
- **Colors of the digits on the phone** (`src/client/phone/styles.css`, not named in the spec): the card of a `crate` never had a digit. Its default red on brown has a contrast of 1.07 and cannot be read. `crate` gets `--digit: var(--gold)` (3.48), and `shelf` a new card: `#66442c` with gold digits (4.92) and the usual text (7.68). `card.ts` does not change.

_Measured_ in px at 1280×720:

| What                | x              | y             |
| ------------------- | -------------- | ------------- |
| the room with walls | 202.2 – 1077.8 | 8.2 – 614     |
| the shelf           | 643.6 – 780.4  | 124.8 – 288.2 |
| the door            | 929.8 – 998.2  | 224.9 – 379.1 |

- The shelf is 95 px high, the door 120, the walls 150. It hides half of an elf on (2, 0), as every tall thing hides who stands beside its end.
- The right edge of the floor is on the same line as in a 16×12 room, and the two lines about the plates (from y 548 and 588) begin at x ≥ 1046, so both are free. Seen in screenshots in Polish with both ways of the plates.

## The existing tests

_Measured_: with the room on the list and no test changed, 11 of about 3640 unit and integration tests and 6 of 106 E2E scenarios fail.

| File                               | What fails                                                                                | Change                                                                                                                               |
| ---------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `content/adventure.test.ts`        | 1: the list                                                                               | expects both rooms (step 5)                                                                                                          |
| `src/server/adventureFile.test.ts` | 1: "is the Packing Room for the family"                                                   | expects both rooms on all levels (step 5)                                                                                            |
| `src/server/safe.test.ts`          | 2: after the end of the room                                                              | runs with `packingRoomOnly()`                                                                                                        |
| the same                           | **0, but checks less**: "is refused before the end, and later for everybody but the host" | the same. With a next room playing again is refused to everybody, so the test would stay green and no longer see the host            |
| `src/server/levels.test.ts`        | 4: the next game, what is sent (3×)                                                       | `packingRoomOnly()`                                                                                                                  |
| `src/server/drawnCodes.test.ts`    | 2: play again, fixed seed                                                                 | `packingRoomOnly()`                                                                                                                  |
| `src/server/main.test.ts`          | 1: "prints neither the code nor the seed"                                                 | an own folder with a one-room `adventure.json` and a copy of the room file, through `ADVENTURE_DIR`; its path is cut from the output |
| `tests/e2e/safe.spec.ts`           | 3: `:296`, `:383`, `:425`                                                                 | own server with `packingRoomOnly()`, port 3104                                                                                       |
| `tests/e2e/difficulty.spec.ts`     | 1: `:130`                                                                                 | the same, port 3105                                                                                                                  |
| `tests/e2e/sharp-picture.spec.ts`  | 1: `:346`                                                                                 | the same, port 3106                                                                                                                  |
| `tests/e2e/card-layout.spec.ts`    | 1: `:296`, only its limit of 120 s                                                        | one test per room file and one for the cards of plates and items, each with its own limit                                            |

- `packingRoomOnly(): Adventures` in `src/server/testServer.ts` reads the real room file and puts it alone on one floor, on every level. So these tests still check the real Packing Room; only the length of the adventure is fixed. What the real list does is checked by the first two files, `src/server/warehouse.test.ts` and `tests/e2e/warehouse.spec.ts`.
- `tests/e2e/ownServer.ts` (new): `playOnOwnServer(port, adventures)` with the `beforeAll`, `afterAll` and `baseURL` that `adventure`, `plates` and `items.spec.ts` write out themselves today (ports 3101–3103). These three move to it, too.
- _Measured_: with these changes all 3685 unit and integration tests pass in 22 s; difficulty 5 of 5, safe 8 of 8, sharp-picture 8 of 8. The other 100 scenarios passed unchanged. `card-layout` passed 5 of 5 with a limit of 240 s; its long test took 3.0 minutes. **Not run:** its split, the move of the three older files, and all E2E files together after all changes.

## Fast playthroughs

`Play` (`src/shared/game/testPlay.ts`) is reused, with two small changes:

- `new Play(room, elves, seed)`: instead of a number of players also a list of elves, and a seed (default 0). A player can be lost: `lose(elf)` goes through `gameAfterLobbyChange`, as on the server (_not run_).
- `wayTo` makes the room with its pushed objects once per search, not once per neighbour. _Measured_: 12.6 s → 3.6 s for 264 games, among them all 57 choices of elves on all levels. `wayTo` becomes public: for "same time" the last step of two elves must come after the ways of both.

`content/rooms/testParcelWarehouse.ts` holds the player that solves the room. It may only use what a phone has shown it:

- Every elf looks for itself at the table, the runes and the belt. A rule counts only after its text was on a phone of the game.
- Who picks up a parcel reads its label from `carrying` in its own `phoneView`, and exactly one known rule must fit.
- The digits come from `closeUp.digit`. No flag, `waitsFor` or code is read from the room or the game to decide anything.
- `parcels()`, `crate()`, `power()` can be called in any order, then `leave()`. On Hard the runes are read again before leaving.

## Steps

The minutes are the size of a step in the scale of the workflow, not a forecast.

- [x] 1. **Tests that do not depend on the length of the adventure** (45) — `packingRoomOnly`, `ownServer.ts`, all changes of the table above that are not marked "step 5"; the two changes of `Play`, with `lose`. Test: each changed file is green with today's one room; `src/shared/game/testPlay.test.ts` (new, or in an existing user of `Play`) checks that given elves and the seed are used and that `lose` lets an item fall. Then put a second room on the list by hand, see that the files of the table stay green except the two for step 5, and take it away again.
      Commit: `test(020): tests do not need an adventure with one room`
- [x] 2. **The shelf** (45) — first `objectShapes.test.ts`: three pieces, each above its tiles; the toys of a piece end left of its cut; elf in front is drawn over it; no shape higher than the door. `itemShapes.test.ts`: the magnifier on the left. `protocol.test.ts`: the look `shelf` is accepted, an unknown one still refused. Then code and `styles.css`; its colors are checked in the browser in step 6, because no unit test reads the styles.
      Commit: `feat(020): a shelf in the workshop, and readable phone cards`
- [x] 3. **The room file, not yet on the list** (60) — first `content/rooms/parcel-warehouse.test.ts` with tables written by hand from the spec, for all levels: each parcel against the rules and `waitsFor` (5); a wrong parcel at every place that is not full, and one at a full place (6); every place empty, one parcel before full, and full × the right elf, others, and others when this elf does not play (7); the door before and after the power with Action and Magnifier (8); code before the parcels, leaving with full hands (9, with `flags` set by plates); runes one parcel before and after (11); the crate on Easy (12); no names, colors or helpers on Hard (13); which plates with 2 to 6 elves, and the way. Then the JSON file. `src/client/tv/objectShapes.test.ts` runs its checks of a whole room over both rooms, and a layout test checks walls, floor, strip and both lines in both languages (16, 17).
      Commit: `feat(020): the room file of the Parcel Warehouse`
- [x] 4. **Playthrough** (45) — `testParcelWarehouse.ts`, and in `parcel-warehouse.test.ts`: levels × 2–6 players × 5 seeds, all 57 choices on every level (4), the 6 orders (10), a player lost while carrying, on a plate and at the keypad, and the others finish (15). Try the breakages below.
      Commit: `test(020): the Parcel Warehouse can be completed by every group`
- [x] 5. **On the list, over real connections** (45) — first `content/adventure.test.ts` and `adventureFile.test.ts` (1), and `src/server/warehouse.test.ts` with `createGameServer` and 6 phones: the Packing Room, the map, the same elves and level (2); the steps of the solver are recorded and sent over real sockets on every level; every frame of the TV is searched for labels, rules, the code and the ids of items, and each phone for labels it did not carry (19); the end, the total time and playing again (3). Then `content/adventure.json`: `parcel-warehouse`, „Magazyn paczek”, "Parcel Warehouse", on floor 1.
      The half second between two presses and the time on the plates are really waited for. _Measured_ for the game inside the warehouse: 830 to 958 messages, 6 to 8 s per level.
      Commit: `feat(020): the adventure goes on in the Parcel Warehouse`
- [x] 6. **E2E** (60) — `tests/e2e/warehouse.spec.ts` on the shared server with the real list: 1 TV and 2 phones on Easy, Packing Room → map with both names → warehouse → 4 parcels, 3 digits, plates, keypad, door → the end with the total time → again in the Packing Room (2, 3, 20). The ways come from a `Play` that mirrors the game. `card-layout.spec.ts` covers the new room by itself (18); add that a digit on `crate` and on `shelf` has the color of gold. Then **all** E2E files. _Measured_: the new file passes in 34 s.
      Commit: `test(020): two phones complete the Parcel Warehouse`
- [ ] 7. **Documents** (30) — see below.
      Commit: `docs(020): the Parcel Warehouse in the guides`

**Documents of step 7:**

- `docs/product/GDD.md`: a short entry about room 2: size, that parcels, plates and a code come together, everybody has something to do, 5–10 minutes. No rule, no elf with its digit, no place. The list of blocks: where parcels are used today.
- `content/rooms/README.md`: "the first and only room"; the example of the adventure; the look `shelf` among the long objects; ids of items must not look like ids of players; a look with a digit needs a color in `styles.css`; toys on a shelf are not items; `testParcelWarehouse.ts` as the example of a solver.
- `docs/architecture/PROTOCOL.md` (the list of looks), `docs/architecture/ARCHITECTURE.md` (the sizes of rooms: 14×10 with 72 px).
- `README.md` ("one room so far", twice), `src/client/tv/README.md`, `src/client/phone/README.md`, `src/server/README.md`, `tests/e2e/README.md` (own servers and their ports).
- Old comments: "has one room" in `adventure.spec.ts`, "no room of the family has them yet" in `plates.spec.ts` and `items.spec.ts`.
- `docs/backlog/BACKLOG.md`: S-37 ready for the playtest. `docs/design/` is not touched.

## Where each criterion is checked

| Criterion | Step | Test                                                                                   |
| --------- | ---- | -------------------------------------------------------------------------------------- |
| 1         | 5    | `content/adventure.test.ts`, `src/server/adventureFile.test.ts`                        |
| 2, 3      | 5, 6 | `src/server/warehouse.test.ts`, `tests/e2e/warehouse.spec.ts`                          |
| 4         | 4    | `content/rooms/parcel-warehouse.test.ts`, the playthrough                              |
| 5 – 8     | 3    | the same file, the tables                                                              |
| 9         | 3, 4 | the same file; the right code before the parcels, leaving with empty and full hands    |
| 10        | 4    | the same file, 6 orders on every level                                                 |
| 11 – 13   | 3    | the same file                                                                          |
| 14        | 3    | `content/rooms/rooms.test.ts` and the translation tests; they find the file themselves |
| 15        | 4    | `content/rooms/parcel-warehouse.test.ts` with `lose`                                   |
| 16        | 3    | a layout test in `src/client/tv/`                                                      |
| 17        | 2, 3 | `objectShapes.test.ts`; the look: Bartosz's playtest                                   |
| 18        | 3, 6 | `tests/e2e/card-layout.spec.ts`                                                        |
| 19        | 5    | `src/server/warehouse.test.ts`                                                         |
| 20        | 6    | `tests/e2e/warehouse.spec.ts`                                                          |
| 21, 22    | –    | Bartosz's playtest                                                                     |

## Breakages

Each is made by hand once, must turn a test red, and is taken back. The first four were _measured_ with the playthrough and the checks of all rooms. The next four were _measured_, too, and **neither of these two noticed them**. So the tables of step 3 are necessary, not a second check of the same thing. The last five are not run yet.

| Breakage                                                            | Must be noticed by                                                                                      |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| the label of `parcel4` says 22 kg                                   | playthrough (24 tests failed), table of 5                                                               |
| two parcels swapped between shelf and belt                          | playthrough, table of 5 (a level that waits for a parcel not in the room is already refused on loading) |
| the digit of the table without `tableFull`                          | playthrough and `rooms.test.ts` (22 tests failed), table of 7                                           |
| a return in `waitsFor` of the belt on Hard                          | playthrough (12 tests failed), table of 5                                                               |
| the keypad without `powerOn`                                        | table of 8                                                                                              |
| on Hard the runes change after two full places                      | table of 11                                                                                             |
| one close-up on Hard has a `helper`                                 | table of 13                                                                                             |
| a plate on (13, 0)                                                  | the tiles of the plates in step 3                                                                       |
| on Easy the crate still shows a digit                               | table of 12                                                                                             |
| the label goes into `tvView`                                        | `warehouse.test.ts` in step 5                                                                           |
| toys 0.2 of a tile further to the right; the magnifier to the right | `objectShapes.test.ts`, `itemShapes.test.ts`                                                            |
| the color of the digit on the crate taken away                      | `card-layout.spec.ts` in step 6                                                                         |
| a lost player's parcel disappears                                   | criterion 15 in step 4                                                                                  |

## Choices

Made by Claude in night mode; Bartosz can change each of them later. None is hard to reverse, so there is no ⚠️.

| Question                                                            | Options                                                              | Chosen | Why                                                                                                                            | Cost to change later           |
| ------------------------------------------------------------------- | -------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| 1. What happens to tests that play to the end of the adventure?     | a) they play through room 2, b) a list with only the Packing Room    | b      | They check the Packing Room and the end of the game. They stay fast, and room 3 will not break them. Room 2 has its own tests. | small, one function            |
| 2. How does the long test of the phone cards grow with each room?   | a) a higher time limit, b) one test per room                         | b      | The limit was already raised for room 1. A failure then also names the room.                                                   | small                          |
| 3. On which side is the magnifier of an elf that carries something? | a) right, as now, b) left, c) above                                  | b      | On the right the new shelf cut it off. Above, it leaves the screen in the largest room.                                        | one number                     |
| 4. Which colors do phone cards get in this room?                    | a) as now, b) an own card for the new look, and gold for large signs | b      | The usual red cannot be read on a brown card.                                                                                  | two lines of CSS               |
| 5. What stands on the shelf?                                        | a) also brown boxes, as in the design, b) only colored toys          | b      | Children would try to take a brown box. The parcels are brown.                                                                 | small, one drawing             |
| 6. What are the ids of the parcels in the file?                     | a) short, as in the spec, b) whole words                             | b      | The short ones are the same as the ids of the players, and a test could not see a leak. No player ever sees them.              | small, before S-41 saves games |
| 7. What does Action say at a thing that can only be looked at?      | a) a new text, b) the usual hint to use the Magnifier                | b      | Players know it from room 1, and the spec has no text for it.                                                                  | one rule in the file           |
| 8. How are the ways in the E2E scenario found?                      | a) written by hand, b) computed by the rules of the game             | b      | Ways written by hand would break with every moved thing.                                                                       | small                          |
| 9. For how many groups is the room played in the tests?             | a) one group for each number of players, b) also all 57 choices      | b      | It takes 0.5 to 0.8 s per level, and no group can then get stuck.                                                              | one line                       |

## Risks and questions

- **Length and difficulty are not known.** 5 to 10 minutes can only be seen in the playtest. Too short or too long is changed in the room file alone.
- **The Christmas laptop.** This is the largest room of the family so far, and the pictures were seen only on the desktop. The shelf is drawn once, so I expect no problem, but nothing was measured.
- **The fonts of real phones.** The cards were measured in Chromium. The longest card has the least room to spare; look at it in the playtest.
- **Crowd at the start.** Six elves start on 3×2 tiles and cover each other in part, until somebody moves. The spec wants these tiles. If it disturbs, only starting tiles change.
- **An elf beside the shelf is half hidden**, as beside every tall thing. The name of its player is on the strip below.
- **The E2E suite grows with every room.** All of it took 17 minutes with the new room. The test of the cards is the longest (3 minutes for two rooms). With room 5 it may need another way, e.g. one page for all cards.
- **The same texts are repeated for levels** in the room file, because a level replaces a whole field. A correction of a text must be made on each level. The tests notice a wrong condition, not a typing mistake.
- No open questions for Bartosz that would stop the work.

## ADR

Needed? No. ADR 0004 already says that rooms are data. There is no new dependency, no message and no field, and `v` stays `0`.
