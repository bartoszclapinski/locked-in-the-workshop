# Plan 028. Room 5: Letter Sorting Room

- Spec: `docs/specs/028-letter-sorting-room.md` (story S-42)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Branch: `feat/028-letter-sorting-room` (in night mode `night/2026-12-20`, rule 1)

> **Spoilers.** Bartosz plays this room. "The room file", "Where the spec and the code disagree", "Steps", "Where each criterion is checked", "Breakages" and "Open questions" give the solution away. "The look `drawers`", "Files", "Existing tests that change", "Choices" and "Risks" do not.

## Approach

The engine can already do everything this room needs: objects with rules and close-ups, flags, a group of pressure plates with `holdSeconds` or `sameTime`, a drawn code with `without`, a rule with `setFlag`, `message` and `showCloseUp` together, and skills that belong to everybody when their elf is not on the floor. **The only new thing is a look:** `drawers`, a cabinet of drawers with one of eight signs and an open shape. So the order is: the look in `src/shared/` with its drawing, the room file with its tables, its playthrough, a test over real connections, the pictures of the room on the TV and the card on the phone, and only then the room goes on the list of the adventure. The game can be played after every step, and the room is played only from step 6 on.

**Verified against the code, as the spec says: no new effect or condition, no new field of `GameState`, no new message, no new dependency. `v` stays `0`, and no ADR is needed** (ADR 0004: rooms are data; a new value of the existing fields `look` and `sign` of `tvView` does not change the rules of the protocol). The server code does not change at all.

**One difference from the usual order** (shared → protocol → clients): the new look, its signs and their drawing are one step (step 1), as in plans 022 and 023. `tsc` refuses a value of `OBJECT_LOOKS` without a drawing in `STANDING` (`objectShapes.ts`) and a value of `ObjectSign` without a shape in `SIGNS` (`signShapes.ts`), and the test "looks different when it is open only if it can be opened" of `objectShapes.test.ts` runs for every look. Everything else of the TV and the phone comes in step 5, after the content and the server.

_Measured_ means: run on 2026-12-20 with throwaway scripts outside the repo, on the map of the spec (free tiles, tiles in reach of objects, tiles that cut the floor, first steps) and on the three tables of clues. The rest is read from the code or reasoned. **No new code was run, and nothing was seen on a screen.**

### The look `drawers`

**In the room file** (`src/shared/rooms/objects.ts`):

```ts
/** On the plate of a cabinet of drawers: the five of the valves, the bell of the reindeer, and two new ones. */
export const DRAWERS_SIGNS = ['star', 'bell', 'heart', 'moon', 'mitten', 'snowflake', 'sun', 'drop'] as const;
export type ObjectSign = (typeof REINDEER_SIGNS | typeof VALVE_SIGNS | typeof DRAWERS_SIGNS)[number];
// SIGNS_OF gets `drawers: DRAWERS_SIGNS`; OPENING_LOOKS gets 'drawers' (open = one drawer pulled out with the letter)
```

- `drawers` joins `OBJECT_LOOKS`, at the end. `sign` is **required** on it (criterion 4: "it needs one of the eight signs"): `objects[0].sign is missing, and the look drawers needs one`. A wrong sign gives today's message with its place, `objects[0].sign is not a known sign: "nose"`; a sign on another look the message of today with the new list, `objects[0].sign is only for the looks reindeer, valve, drawers`.
- `sign` is already in `OBJECT.same` of `levels.ts`, so it cannot change on a level. Nothing else in `levels.ts` changes.
- **Protocol** (`readTvObject` in `protocol.ts`): `isSignOf` accepts the eight signs on `drawers` by itself. One more line refuses a `drawers` without a sign, so the TV never gets a cabinet it cannot draw as the file says.
- `tvView.ts`: only the comment of `sign` ("of a reindeer, a valve or a cabinet of drawers"). The field is still left out when there is none.

**On the TV** (new `src/client/tv/drawersShapes.ts`; `signShapes.ts`; `STANDING` in `objectShapes.ts`):

- **One tile, at a wall, with the front to the room.** No look of today knows its wall: the reindeer and the door are always at the right wall. A cabinet stands at either wall, so its front is chosen by its first tile: `x === 0` with `y > 0` → the left wall, the front is the face toward `+x`; otherwise the right wall, the front toward `+y`. The function `wallOf(tile)` is exported from `drawersShapes.ts`, so the drawing and `wallDecor.ts` cannot differ. `STANDING` gets the first tile (`origin`, which `standingPieces` already has) as one more argument; the other drawings ignore it, so nothing else changes.
- **The cabinet**: wood from file 03, lines 439–446 (`oklch(0.5 0.06 60)`, lines `oklch(0.36 0.05 60)`), a little higher than an elf, at the back of its tile, three rows of small drawers with knobs on the front. At most 112 px high (calculated: the plate on top, below the garland at 118 px), and in the columns of its tile.
- **The plate**: `signPlate` gets a second tone. Today's one (dark plate, colored sign) stays for valves and reindeer, so their tests do not change. The cabinet's plate is cream (`palette.cream`) with a brown rim and the sign in one dark ink color, "so that they differ by shape" (spec). It is round on the screen, centred above the front edge of the top, high enough that an elf on the tile in front does not cover it.
- **The signs**: star, moon, heart, sun and drop are the shapes of the valves, and bell the one of the reindeer. **New:** `mitten`, a mitten with a thumb and a cuff; `snowflake`, six arms with two short branches near each tip and **no disc in the middle**, so it differs from the sun (a disc with eight rays) also without colors.
- **Open** (`open: true`): the middle drawer is pulled out toward the room, still inside its tile, with a white letter standing up in it. The sign is the same open and closed.

**On the phone** (`styles.css`, step 5): `.card[data-look='drawers']` is cream paper as the table (`#f5eedc`, text and `--line` `#1b2130`) with an ink-blue digit `--digit: #1f4e8c`. _Calculated:_ contrast 7.2 on the cream (the usual red `#ac3031` has 5.6, gold 1.5), the text 13.9. `card.ts` does not change: the look is already its `data-look`.

### The room file

`content/rooms/letter-sorting-room.json`, 14×10, `tileWidth` 72, objects in the order of the spec: `door`, `runes`, `star`, `bell`, `heart`, `moon`, `mitten`, `snowflake`, `sun`, `drop`, `machine`, `tree`, `table`, `chute`, `crate`. Every `drawers` has the id of its sign, `"blocks": true` and the one tile in front of it as `useFrom`. No items.

**The map, with the answers recommended in "Open questions"** (two tiles move, see "Where the spec and the code disagree"; the rows of drawers do not change):

| What           | Tiles                                                                                                                |
| -------------- | -------------------------------------------------------------------------------------------------------------------- |
| drawers        | star (2, 0), bell (3, 0), heart (4, 0), moon (5, 0); mitten (0, 4), snowflake (0, 5), sun (0, 6), drop (0, 7)        |
| `useFrom`      | (x, 1) for the first row, (1, y) for the second                                                                      |
| door, runes    | (10, 0), (11, 0); (0, 2), (0, 3); not blocking, used from their own tiles                                            |
| machine        | `conveyor` (3, 5), (4, 5), (5, 5)                                                                                    |
| tree, table    | (12, 3); (11, 7), (12, 7)                                                                                            |
| chute          | `shaft` **(13, 9)** instead of (12, 8), not blocking; `useFrom` (13, 9), (12, 9), (13, 8)                            |
| crate          | (6, 9)                                                                                                               |
| plates         | (8, 3), (9, 5), (8, 7), group `pedals`, flag `machineOn`                                                             |
| starting tiles | **one row up:** Strongman (2, 7), Handyman (3, 7), Tiny (4, 7), UV Torch (2, 8), Rune Reader (3, 8), Keen Ear (4, 8) |

_Measured_ with these tiles: 125 free tiles, all connected; no tile on which one standing elf cuts the floor in two; from no free tile are two objects in reach; no plate is in reach of an object; every elf has a free first step when all six stand at the start.

| Flag          | Set by                  | Read by                                                                                                      |
| ------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| `machineOn`   | the plates `pedals`     | rules and close-ups of `door`; close-ups of `machine`                                                        |
| `letterFound` | the rule of `snowflake` | `openWhen`, rules and close-ups of `snowflake`; rules of the other drawers; on Hard the close-ups of `runes` |
| `doorOpen`    | the keypad of `door`    | `openWhen`, rules and close-ups of `door`                                                                    |

A condition can only ask for a flag that is set, and the first rule or close-up that fits wins, so **the order is the logic:**

| Object              | Rules, the first that fits                                                                                                                          |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `snowflake`         | 1. `letterFound` → `showCloseUp`; 2. `[]` → `setFlag letterFound`, message „Jest! List do Mikołaja!”, `showCloseUp`                                 |
| the other 7 drawers | 1. `letterFound` → „List już znaleziony. Teraz drzwi!”; 2. `[]` → „Same rysunki bałwanków…”, on Easy „To nie ta. Runy wiedzą…”                      |
| `door`              | 1. `doorOpen` → `completeRoom` „Listy posortowane, Mikołaj je przeczyta!”; 2. `machineOn` → `showCloseUp`; 3. `[]` → „Drzwi są częścią sortownicy…” |

`runes`, `tree`, `table`, `machine`, `crate` and `chute` have no rules, so Action says "try the Magnifier", as in the other rooms. A message together with a close-up is what the right code at every keypad already does.

| Object              | Close-ups, the first that fits                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `runes`             | Easy, Normal: Rune Reader, clue → others. Hard: `letterFound` + Rune Reader, digit 5 → Rune Reader, clue → others               |
| `tree`, `table`     | Keen Ear / UV Torch, clue → others                                                                                              |
| `machine`           | Easy: `machineOn`, for all → `[]`, "still". Normal, Hard: `machineOn` + Handyman, digit 4 → `machineOn`, others → `[]`, "still" |
| `crate`, `chute`    | Strongman, digit 2 → others; Tiny, digit 3 → others                                                                             |
| `snowflake`         | `letterFound`, the letter with digit 1, for all (Hard: with „Mam 7 lat”) → `[]`, "closed"                                       |
| the other 7 drawers | `[]`, "closed": the name, „Pełna listów. / Akcja ją otworzy.”                                                                   |
| `door`              | `doorOpen` → `machineOn`, keypad `lock` → `[]`, "the door does not move"                                                        |

- "Others" has `helper` with the elf on Easy and Normal, and none on Hard.
- Drawn code `lock`: 3, 4 and 5 digits, on Hard `"without": [7]`. Each digit is shown by exactly one close-up on each level, as `rooms.test.ts` requires.
- **Plates**: Normal `needed` `{ 2: 2, 3: 2, 4: 3, 5: 3, 6: 3 }`, `{ "holdSeconds": 3 }`; Easy `needed` 2 for every number, `{ "holdSeconds": 2 }`; Hard `{ "sameTime": true }`.
- **On a level** a field replaces the whole field, so an object with one changed close-up repeats all of them. Easy replaces `drawnCodes`, `plates`, `runes`, `tree`, `table`, `machine`, `door` and the rules of the seven wrong drawers; Hard replaces `drawnCodes`, `plates`, `runes`, `tree`, `table`, `machine`, `crate`, `chute`, `door` and `snowflake`. The tables of step 2 check every text on every level (criterion 14).
- **Texts**: copied from the spec by a script. "to cyfra" becomes a last line that fits: the letter „Pod spodem jest cyfra” / "Below it there is a digit", the new runes „Runy się zmieniły: / teraz to cyfra” / "The runes have changed: / now they are a digit". The phone adds „cyfra 1 z 4” by itself. _Calculated_: the longest message has 47 of 70 characters, the longest close-up line 75 (87 in the Boiler Room). Whether all close-ups fit 360×640 is known after step 5.

**The clues, checked** (_measured_, the predicates written by sign, row and place in the row):

| Level  | All three | Without the runes       | Without the tree      | Without the table |
| ------ | --------- | ----------------------- | --------------------- | ----------------- |
| Easy   | snowflake | mitten, snowflake, drop | snowflake             | snowflake         |
| Normal | snowflake | mitten, snowflake, drop | star, snowflake, moon | snowflake, sun    |
| Hard   | snowflake | snowflake, sun          | bell, snowflake       | snowflake, drop   |

This is exactly the list of the spec. On Easy the runes alone name the snowflake.

### Where the spec and the code disagree

The spec is not changed. Each time the smallest change that can be taken back is chosen; the first three are open questions with a recommendation.

1. **The starting tiles.** With all six at (2–4, 8–9) the Rune Reader at (3, 9) has no free first step: the bottom wall and three elves are around it (_measured_). Every room test of today checks the first step. **Recommended:** one row up, (2–4, 7–8). Question 1.
2. **The table and the chute.** (11, 8) and (12, 8) are next to the table and in reach of the chute, so from two tiles two objects are in reach (_measured_). The rooms of today never have this. **Recommended:** the chute in the corner (13, 9), as the spec allows for corners. Question 2.
3. **The window behind the drawers.** `wallDecor.ts` draws the window of the left wall 2.1 to 3.9 tiles after the first tile of the rune board, so here at `y` 4.1–5.9: exactly behind the mitten and the snowflake, and with painted snowflakes on its glass behind the snowflake sign. **Recommended:** no window when a standing object stands in front of it. Question 3.
4. **Criterion 3, "the existing tests of S-41 with the new list".** No test of S-41 uses the list of the family: they all use test adventures (`onOneFloor`, `tests/adventures/three-rooms`). So the plan adds one (step 6): a game saved after the Boiler Room plays on in the Letter Sorting Room, and one saved after it in Santa's Bedroom.
5. **Criterion 2 over real connections proves the level by the items** (`familyAdventure.test.ts`: the items at the start must be those of Easy and differ from Normal). This room has no items. **Chosen:** it compares items **and** plates; with six elves the third plate shines only on Normal and Hard (`needed` 3), so the views differ. The other rooms keep their check.
6. **"The rooms after the first one have the same starting tiles"** (`expectAtStart` in `tests/e2e/familyPair.ts`). This room has others. **Chosen:** `expectAtStart(id)` reads the starting tiles of the room file.
7. **"A cabinet standing at a wall".** No look of today knows its wall. **Chosen:** the front by the first tile, see "The look `drawers`". The spec asks for nothing else, and it is invisible to the protocol.
8. **The test over real connections cannot use `familyRooms` before step 6**, because it takes its rooms from the list. Step 4 builds its adventure with `onOneFloor` from the two room files; step 6 does not have to change it.
9. **More tests are affected than the spec names**, see "Existing tests that change".

## Files

| File                                                                                  | Change                                                                            |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `src/shared/rooms/objects.ts`                                                         | change – `drawers`, `DRAWERS_SIGNS`, the required sign, `OPENING_LOOKS`           |
| `src/shared/protocol.ts`, `src/shared/game/tvView.ts`                                 | change – a `drawers` needs a sign; a comment                                      |
| `src/client/tv/drawersShapes.ts`                                                      | new – the cabinet, `wallOf`, the place of the plate                               |
| `src/client/tv/signShapes.ts`                                                         | change – `mitten`, `snowflake`, the cream tone of the plate                       |
| `src/client/tv/objectShapes.ts`                                                       | change – `STANDING.drawers`, the first tile as an argument                        |
| `src/client/tv/wallDecor.ts`                                                          | change – the plate of a cabinet in `wallSigns`; no window behind standing objects |
| `src/client/phone/styles.css`                                                         | change – the card of `drawers`                                                    |
| `content/rooms/letter-sorting-room.json`                                              | new                                                                               |
| `content/rooms/letter-sorting-room.test.ts`, `content/rooms/testLetterSortingRoom.ts` | new – the tables and the solver                                                   |
| `src/server/letterSortingRoom.test.ts`                                                | new – over real connections                                                       |
| `content/adventure.json`                                                              | change – the room after the Boiler Room                                           |
| the tests of the next table                                                           | change                                                                            |
| documents                                                                             | step 8                                                                            |

**Not changed:** `GameState`, `reduceGame`, `rules.ts`, `conditions.ts`, `closeUps.ts`, `plates.ts`, `levels.ts`, `drawnCodes.ts`, all of `src/server/` except tests, the phone's TypeScript, every `strings.ts` (all new texts are in the room file), the files of the other rooms, `docs/architecture/ARCHITECTURE.md` (it names no looks), `docs/design/`, `CLAUDE.md`, `.claude/`.

### Existing tests that change

No test is removed, and none checks less than today.

| Step | File                                                 | What assumes it                                                                | Change                                                                                                     |
| ---- | ---------------------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| 1    | `src/shared/rooms/objects.test.ts`                   | a sign on every look but `reindeer` and `valve` is refused, `…reindeer, valve` | leaves out `drawers` too; the message ends with `reindeer, valve, drawers`                                 |
| 1    | `src/shared/protocol.test.ts`                        | its lists of looks and signs                                                   | `drawers` with each of the eight signs; the refusals of step 1                                             |
| 5    | `src/client/tv/objectShapes.test.ts`                 | its list of scenes                                                             | gets the room                                                                                              |
| 5    | `src/client/tv/roomPictures.test.ts`                 | its list of rooms; "only these rooms have plates" = warehouse, bedroom         | gets the room; `['parcel-warehouse', 'letter-sorting-room', 'santas-bedroom']`                             |
| 5    | `src/client/tv/wallDecor.test.ts`                    | its rooms with the bulbs kept; the signs of reindeer and valves                | the room with its measured number of bulbs; the plates of cabinets; the window rule                        |
| 5    | `src/client/tv/hudLayout.test.ts`                    | its list of rooms                                                              | gets the room                                                                                              |
| 5    | `tests/e2e/card-layout.spec.ts`                      | the looks with gold digits                                                     | the ink blue of `drawers`; it finds the new file by itself                                                 |
| 6    | `content/adventure.test.ts`                          | the whole list                                                                 | two rooms on the first floor                                                                               |
| 6    | `src/server/adventureFile.test.ts`                   | five ids and the floors `[3, 1, 1]`, also in its name                          | six ids, `[3, 2, 1]`                                                                                       |
| 6    | `src/server/familyAdventure.test.ts`                 | `FLOORS`, `ROOMS`, the level proven by the items                               | the new name; `{ id, Solver }`; items and plates; a new `describe` for saved games                         |
| 6    | `src/client/tv/factoryLayout.test.ts`                | `familyMap(4)` is "the way to the attic"                                       | `familyMap(4)` to the Letter Sorting Room, `familyMap(5)` to the attic. The widths are in `testFactory.ts` |
| 6    | `tests/e2e/familyPair.ts`, `adventure-start.spec.ts` | five rooms; `expectAtStart()` with fixed tiles                                 | six rooms; `expectAtStart(id)`                                                                             |
| 7    | `tests/e2e/adventure-end.spec.ts`                    | the bedroom right after the Boiler Room                                        | the Letter Sorting Room in between                                                                         |

- **Find the new room by themselves:** `content/rooms/rooms.test.ts` (all checks, all 57 choices), the translation tests, `card-layout.spec.ts`; from step 6 `hudView.test.ts` and `lobby.spec.ts`, which read the list. The widths of both names are already in `testHudWidths.ts` and `testFactory.ts`.
- **Not affected:** `itemsInSight.test.ts` (rooms without items are left out), `testServer.test.ts` (`familyFrom('boiler-room')` keeps the Boiler Room at index 3), the saving tests (test adventures), every test with `familyRooms(…)`, one room file or a test adventure.

## Steps

The minutes are the size of a step in the scale of the workflow, not a forecast. In every step the tests come first and are seen to fail; it ends with a green `npm run check`, the step ticked off in this file, and one commit.

- [x] 1. **A cabinet of drawers with eight signs** (60) — criteria 4, 15. Shared, protocol and the drawing that `tsc` requires with them.
  - `src/shared/rooms/objects.test.ts`: each of the eight signs is read on `drawers`; missing → `objects[0].sign is missing, and the look drawers needs one`; `nose`, `fish`, `null` → `is not a known sign` with the place; `mitten` and `snowflake` refused on a valve and a reindeer; `openWhen` accepted on `drawers`; a level that changes the sign refused (as for the reindeer).
  - `src/shared/protocol.test.ts`: `drawers` with each sign; refused: `drawers` without a sign, with `nose`, a reindeer with `mitten`, a valve with `snowflake`. `src/shared/game/tvView.test.ts`: the sign of a cabinet is sent.
  - `src/client/tv/objectShapes.test.ts`, new `describe('a cabinet of drawers')`: in the columns of its tile and at most 112 px high, closed and open, at both walls; open and closed differ also without colors; the open drawer lies on the side of the room (its points are nearer the tile in front than the closed front); **eight signs of eight different shapes when all colors are left out**, the same open and closed; the sign dark on a cream plate; an elf on the tile in front does not cover the plate; star, moon, heart, sun and drop have the same points as on a valve, bell as on a reindeer. The valve and reindeer tests stay as they are.
  - Then `objects.ts`, `protocol.ts`, `tvView.ts`, `signShapes.ts`, `drawersShapes.ts`, `objectShapes.ts`. Look at a screenshot of a test scene with eight cabinets at both walls, open and closed.
  - Commit: `feat(028): a cabinet of drawers with eight signs`
- [x] 2. **The room file, not yet on the list** (60) — criteria 5–7, 9–14. First `content/rooms/letter-sorting-room.test.ts`, tables written by hand from the spec, for all levels:
  - the floor: size, tiles, looks, signs, `useFrom` of door, runes, chute and drawers, starting tiles; never two objects in reach of one free tile; every elf has a first step when all six stand at the start; no items (9).
  - each of the eight drawers × before and after `letterFound`, Action from its tile: only the snowflake sets the flag, opens its close-up and is open in `roomNow`; the others give the message of the level, and the game is the same except `toasts`; after the flag the snowflake shows the letter again; two elves at the snowflake one after the other set the flag once (5, 6).
  - the table of clues: the close-up of runes, tree and table is read on each level, and its text must be a key of a table of predicates written in the test (sign, row, place in the row); then exactly one drawer fits all three, at least two without any one, and on Easy the runes alone name the snowflake (7).
  - each object in each state (`[]`, `machineOn`, `letterFound`, both, with `doorOpen`) × the elf of the spec, the others, and the others without this elf, in both languages: title, lines, digit, helper, keypad (10, 14).
  - the door: Action and the Magnifier without `machineOn` (message, no keypad), with it (keypad), a right code, then Action completes the room (11).
  - the pedals with the elves walking on them, as in `parcel-warehouse.test.ts`: too few for each number of elves, one second too late on Hard, then enough; the machine stays on when they leave (12).
  - Hard: no name, color or `helper` in any "others" close-up or message, and no 7 in 200 seeds (13).
  - Then the JSON file, and run `card-layout.spec.ts` (it reads every room file).
  - Commit: `feat(028): the room file of the Letter Sorting Room`
- [ ] 3. **Playthrough** (60) — criteria 8, 9. New `content/rooms/testLetterSortingRoom.ts`, a solver like `testParcelWarehouse.ts`: it knows only what the TV shows (where the drawers stand, with which sign, the plates) and what a phone has shown; it reads no flag, rule or code. It keeps the drawers that the clues it has read allow, opens a drawer only when one is left, and throws if a wrong drawer would be opened. Pedals as in `testParcelWarehouse.ts`, also stepped on within a second on Hard. Tests: levels × 2–6 players × 5 seeds; all 57 choices on each level; no wrong-drawer message on any phone; the letter before the machine and the machine before the letter; a player lost on a pedal and while reading the letter, with and without coming back. Try the breakages below.
  - Commit: `test(028): the Letter Sorting Room can be completed by every group`
- [ ] 4. **Over real connections, not yet on the list** (45) — criterion 17. **The server and the protocol do not change**; this is the integration test that a room needs. New `src/server/letterSortingRoom.test.ts`, like `boilerRoom.test.ts`, with an adventure of `onOneFloor(packing room, letter sorting room)` on each level (`familyRooms` takes rooms only from the list). The recorded steps of the solver over real connections; every frame of the TV searched for the clues, the texts of the drawers, digits, the code and the names of the flags; before `letterFound` the eight drawers of the TV differ only in id, sign and tiles, and none is open; each phone gets a clue or a digit **only inside an open `closeUp`**, and only those of its elf or of elves that are not on the floor.
  - Commit: `test(028): the Letter Sorting Room tells no secrets`
- [ ] 5. **The room on the TV and the letter on the phone** (60) — criteria 15, 16.
  - `roomPictures.test.ts`, `objectShapes.test.ts`, `hudLayout.test.ts` get the room (walls, furniture, plate lines, the HUD; see the table above).
  - `wallDecor.test.ts`: the room with the number of bulbs kept as measured in this step; `wallSigns` covers the whole plate of every cabinet at both walls; no bulb or wire touches one; no window in this room, and the window of every other room of the family stays (Question 3).
  - `card-layout.spec.ts`: `drawers` has the digit `rgb(31, 78, 140)`.
  - Then `wallDecor.ts` and `styles.css`. Run `card-layout.spec.ts`: every close-up and the keypad fit 360×640 in both languages. **Look at screenshots** of the room in both languages, with the snowflake drawer closed and open.
  - Commit: `feat(028): the letter sorting room on the tv and the letter on the phone`
- [ ] 6. **On the list** (60) — criteria 1–3. First the tests of the table above for step 6, then `content/adventure.json`: `letter-sorting-room`, „Sortownia listów”, "Letter Sorting Room", after `boiler-room` on the first floor.
  - `familyAdventure.test.ts`: the map with six names on three floors, the room with the same elves and level (items and plates), its solver; new `describe('a saved game of the family')` with `loadAdventures()`: after the Boiler Room `offerOf` names „Sortownia listów” and `playOn` opens `letter-sorting-room`; after it the bedroom; both on every level (3).
  - `familyPair.ts` and `adventure-start.spec.ts`; run `adventure-start.spec.ts` (the map with six names on the way to the Boiler Room).
  - `adventure-end.spec.ts` is red until step 7 (it is not part of `npm run check`); step 7 follows directly.
  - Commit: `feat(028): the adventure goes on in the Letter Sorting Room`
- [ ] 7. **E2E** (60) — criteria 2, 16, 18. `tests/e2e/adventure-end.spec.ts`, 1 TV and 2 phones on Easy: after the Boiler Room the map with six names, `goOn('letter-sorting-room')`, the starting tiles; eight `tv-object` with the look `drawers`, none open; the replay of the solver; after the snowflake `[data-id="snowflake"][data-open="true"]`, and the phone shows „List do Mikołaja” with the digit in ink blue; „Pokój ukończony”; `goOn('santas-bedroom')` and the rest as today. **Write down how long the file takes** (about 2 minutes today, limit 4); above 3 minutes 15 seconds stop and split, see Choice 5. Then **all** E2E files.
  - Commit: `test(028): two phones find the letter`
- [ ] 8. **Documents** (45) — see below. Test: `npm run check`.
  - Commit: `docs(028): the Letter Sorting Room in the guides`

**Documents of step 8:**

- `docs/product/GDD.md`: glossary (cabinet of drawers – szafka z szufladami, drawer – szuflada, letter to Santa – list do Mikołaja, sorting machine – sortownica, mitten – rękawiczka, snowflake – śnieżynka); a short entry 6d "Room 5 – Letter Sorting Room" **without the solution**, and the bedroom becomes 6e.
- `docs/architecture/PROTOCOL.md`: `drawers` in the looks, its eight signs, the sign required on it, `open` = one drawer pulled out with the letter.
- `content/rooms/README.md`: `drawers` in the looks, `sign` (required on it), `openWhen`; a cabinet stands at either wall with its front to the room; the list of rooms and the example of the adventure; the new solver.
- `README.md` (five rooms → six), `src/client/tv/README.md` (`drawersShapes.ts`, two tones of plates, `wallOf`, the window), `src/client/phone/README.md` (the card of `drawers`, if the card colors are listed there), `src/server/README.md` (`letterSortingRoom.test.ts`), `tests/e2e/README.md` (what `adventure-end.spec.ts` plays and how long).
- `docs/backlog/BACKLOG.md`: S-42. Not touched: `docs/design/`, `CLAUDE.md`, `.claude/`, the night section of `WORKFLOW.md`.

### Where each criterion is checked

| Criterion | Step | Test                                                                                               |
| --------- | ---- | -------------------------------------------------------------------------------------------------- |
| 1         | 6    | `content/adventure.test.ts`, `src/server/adventureFile.test.ts`                                    |
| 2         | 6, 7 | `src/server/familyAdventure.test.ts`; `tests/e2e/adventure-start.spec.ts`, `adventure-end.spec.ts` |
| 3         | 6    | `src/server/familyAdventure.test.ts`, the new `describe` (see disagreement 4)                      |
| 4         | 1    | `src/shared/rooms/objects.test.ts`, `src/shared/protocol.test.ts`                                  |
| 5, 6      | 2    | `content/rooms/letter-sorting-room.test.ts`                                                        |
| 7         | 2    | the same file, the table of clues; that a text says what its predicate says: the reviewer          |
| 8         | 3    | the playthrough in the same file                                                                   |
| 9         | 2, 3 | `content/rooms/rooms.test.ts`; the 57 choices also in the room test                                |
| 10 – 14   | 2    | `content/rooms/letter-sorting-room.test.ts`, the tables                                            |
| 15        | 1, 5 | `src/client/tv/objectShapes.test.ts`, `wallDecor.test.ts`; the look: Bartosz's playtest            |
| 16        | 5, 7 | `tests/e2e/card-layout.spec.ts`, `adventure-end.spec.ts`                                           |
| 17        | 4    | `src/server/letterSortingRoom.test.ts`                                                             |
| 18        | 7    | `tests/e2e/adventure-end.spec.ts`                                                                  |
| 19, 20    | –    | **left for Bartosz's playtest**                                                                    |

### Breakages

Each is made by hand once, must turn a test red, and is taken back. None was tried yet.

| Breakage                                                                 | Must be noticed by                        |
| ------------------------------------------------------------------------ | ----------------------------------------- |
| a wrong drawer sets `letterFound`, or the snowflake has no `openWhen`    | table of 5                                |
| the two rules of the snowflake change places                             | table of 6 (the message comes again)      |
| on Easy one wrong drawer keeps the message of Normal                     | table of 5, 14                            |
| on Hard the table keeps "not the sun"                                    | table of 7 (unknown text), table of 10    |
| digit 1 without `letterFound`, or digit 4 without `machineOn`            | table of 10                               |
| the keypad of the door without `machineOn`                               | table of 11                               |
| `needed` for 4 elves is 2 on Normal, or Hard holds instead of `sameTime` | table of 12                               |
| on Hard the code may have a 7, or one close-up has a `helper`            | table of 13                               |
| the solver opens the first drawer it reaches                             | the playthrough (no wrong-drawer message) |
| `letterFound` or a clue in a frame of the TV                             | `letterSortingRoom.test.ts`               |
| two signs differ only in color; the snowflake gets a disc in the middle  | `objectShapes.test.ts`                    |
| a cabinet at the left wall opens toward the wall                         | `objectShapes.test.ts`                    |
| the plate of a cabinet is missing in `wallSigns`                         | `wallDecor.test.ts`                       |
| the digit color of `drawers` taken away                                  | `card-layout.spec.ts`                     |

## Risks and questions

### Choices

Bartosz can change each of them later. None is hard to reverse, so there is no ⚠️.

| Question                                                 | Options                                                                                    | Chosen | Why                                                                                                                   | Cost to change later      |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------ | --------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| 1. How does a cabinet know its front?                    | a) by the wall of its first tile, b) drawers on both visible faces                         | a      | one drawer pulled out toward the room reads as "open"; nothing new in the file or protocol                            | small: `drawersShapes.ts` |
| 2. The plates of the signs                               | a) the same shapes in a second, cream tone, b) new shapes for cabinets                     | a      | the spec says "look like the signs of the valves and the reindeer"                                                    | small                     |
| 3. A `drawers` without a sign                            | a) refused in the file and the protocol, b) allowed                                        | a      | criterion 4; the TV could not draw it as the room means                                                               | one line each             |
| 4. The color of the digit on the letter                  | a) ink blue `#1f4e8c` (7.2), b) dark red `#8a1f1f` (7.9), c) the usual red `#ac3031` (5.6) | a      | a color of its own, and different from the dark text                                                                  | one line                  |
| 5. Where does the E2E of the room go?                    | a) into `adventure-end.spec.ts`, b) a third file with `familyFrom`                         | a      | the smallest change; about 2.8 of 4 minutes (estimated). Above 3:15 measured: b, with the Boiler Room in its own file | small, only tests         |
| 6. How is the level proven in `familyAdventure.test.ts`? | a) items and plates at the start, b) the whole view at the start                           | a      | the other rooms keep their check; b would compare more than the level                                                 | small                     |
| 7. The right drawer: a message and the letter at once?   | a) both, as the spec says, b) only the letter                                              | a      | the right code of every keypad already does both                                                                      | one effect                |

### Risks

- **Step 1 is the biggest one**: shared, protocol and a new drawing. The shapes of the two new signs are the part most likely to need a second try. If it grows beyond an hour, commit the cabinet with its signs first and the tests of covering after it.
- **The drawings were not seen.** From the sofa the mitten could look like the drop, and the snowflake like the sun; the test only proves different shapes. Look at screenshots in steps 1 and 5; the real answer is playtest 20.
- **The E2E of the second half grows**: about 2 minutes today; one more room on Easy and a walk should add 40–60 seconds (estimated). Choice 5 says when to split.
- **`npm run check` gets longer**: one more integration test file (4–5 s per level in plan 022), one more playthrough with 57 choices on three levels, and one more room in `familyAdventure.test.ts`.
- **Crowd in front of the drawers.** Each is used from one tile only; the solver lets others pass. Whether this annoys the family, only the playtest shows.
- **Guessing.** Eight walks find the letter without the clues; the spec accepts it. The playtest shows whether the family talks first.
- **A saved game in `saves/` made after the Boiler Room** now plays on in the Letter Sorting Room, not in the bedroom. This is right, but Bartosz should know it before an evening that resumes a save.
- **5 to 10 minutes** is an estimate of the spec. Only the playtest can show it.

### Open questions

Each has a recommended answer; the plan above is written with it. Answered in night mode (rule 2) with the recommended option; Bartosz confirms in the morning.

1. **Starting tiles.** At (2–4, 8–9) the Rune Reader at (3, 9) cannot take a first step while all six stand there.
   - a) **one row up: (2–4, 7–8)** – recommended: the same columns, every elf can move at once, nothing else on the map changes (_measured_);
   - b) keep the tiles of the spec and leave out the check of the first step for this room;
   - c) the starting tiles of the other rooms, (4–6, 7–8): the Keen Ear would then start in reach of the crate.
   - **Answer (Claude, night mode): a)** one row up, (2–4, 7–8).
2. **The table and the chute** are both in reach from (11, 8) and (12, 8).
   - a) **the chute in the corner (13, 9)**, used from (13, 9), (12, 9), (13, 8) – recommended: one tile moves;
   - b) the table one row up, (11, 6)–(12, 6), and the chute on (12, 9): two objects move;
   - c) leave both; Action and the Magnifier take the table there, because it is earlier in the list.
   - **Answer (Claude, night mode): a)** the chute in the corner (13, 9).
3. **The window of the left wall** would be behind the mitten and the snowflake, with painted snowflakes next to the snowflake sign.
   - a) **no window when a standing object stands in front of it** – recommended: a few lines in `wallDecor.ts`, and no other room of the family changes, because none has one there;
   - b) leave it, partly covered by the two cabinets;
   - c) put it on the other side of the board in such a room.
   - **Answer (Claude, night mode): a)** no window when a standing object stands in front of it.

## ADR

Needed? **No.** Rooms are data (ADR 0004), a new value of the existing fields `look` and `sign` does not change the rules of the protocol, `v` stays `0`, and there is no new dependency.
