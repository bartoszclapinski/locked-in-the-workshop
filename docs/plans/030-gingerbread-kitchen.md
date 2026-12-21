# Plan 030. Room 7: Gingerbread Kitchen

- Spec: `docs/specs/030-gingerbread-kitchen.md` (story S-44)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-21) – to be confirmed by Bartosz
- Branch: `feat/030-gingerbread-kitchen` (in night mode `night/2026-12-20`, rule 1)

> **Spoilers.** Bartosz plays this room. "The room file", "Where the spec and the code disagree", "Steps", "Where each criterion is checked", "Breakages", "Risks" and "Open questions" give the solution away. "Approach", "The look `cookie`", "The adventure and the saves", "Files", "Existing tests that change" and "Choices" do not.

## Approach

The room engine can already do everything this room needs. **The only new thing in the game is a look:** `cookie`, with three signs and an open shape. The order is that of plan 029: the look with its drawing, the room file with its tables, the playthrough, a test over real connections, the pictures and the cards, and only then the list of the adventure, the E2E tests and the documents. The game can be played after every step, and the room is played from step 6 on.

**No new effect or condition, no new field of `GameState`, no new message, no new dependency, no ADR; `v` stays `0`.** The server code does not change. `protocol.ts` does not change either: it takes the looks and their signs from `objects.ts`.

As in plan 029, the look and its drawing are one step, because `tsc` refuses a look without a drawing, and two tests of `objectShapes.test.ts` run for every look.

_Measured_ means: run on 2026-12-21 in a copy of the code outside the repo, with a draft of the look, its drawing and the whole room file, through the real code and its tests. Everything else is read from the code, calculated or expected. **Not run: the game in a browser, `card-layout.spec.ts` and every other E2E test.** The draft is not a part of the repo; the implementer writes the code again, test first.

### The look `cookie`

**In `src/shared/rooms/objects.ts`:**

```ts
/** Which shape the gingerbread has: the sign picks the drawing, there is no plate. */
export const COOKIE_SIGNS = ['star', 'heart', 'moon'] as const;
export type CookieSign = (typeof COOKIE_SIGNS)[number];
// SIGNS_OF gets `cookie: COOKIE_SIGNS`;
// OBJECT_LOOKS, OPENING_LOOKS and LOOKS_NEEDING_SIGN get 'cookie' at their end
```

- **The names do not conflict.** `star`, `heart` and `moon` are already signs of `valve` and `drawers`, and `star` and `moon` of `reindeer`. Every look has its own list in `SIGNS_OF`, and `isSignOf` asks only that one. So `ObjectSign` stays as it is, and `signShapes.ts` does not change: its table already has the three, and a cookie never asks for a plate. The signs of the toys had to be taken out of that table, because they were new names; these are not (_measured_: `tsc` is green).
- Missing: `objects[0].sign is missing, and the look cookie needs one`. Wrong: `objects[0].sign is not a known sign: "bell"`. On another look: `objects[0].sign is only for the looks reindeer, valve, drawers, toy, cookie`.
- The comments of `sign` (`objects.ts`, `tvView.ts`) and of `OPENING_LOOKS` get the new look.

**On the TV.** A look is either flat or standing. Flat are today `runeBoard`, `shaft` and `door`, and `cookie` joins them:

- **Depth.** `RoomScene` draws flat shapes into the container `flat`, which lies under `standing` with the elves and the furniture. So every elf is drawn above every cookie, without sorting, and nothing has to be done for it.
- **A flat look can already change its picture:** `FLAT[look]` gets `open`, and the door uses it. What it does **not** get is `sign`. `flatShapes` in `objectShapes.ts` has to pass it on: `(at, open, sign) => Shape[]`. This is the only change of existing drawing code.
- **Redrawing works today.** `sameFurniture` (`roomView.ts`) compares `open` of every object, flat ones too. When one changes, `drawRoom` draws the empty room, the flat things and the furniture again, as for a valve of the Boiler Room. Nothing is drawn while nothing changes.
- **New `src/client/tv/cookieShapes.ts`**: `cookie(at, open, sign)`. The outline lies flat: the width from the tile, the height half of it, with one tip of the star toward the top of the screen. No text, no animation.

| Part  | What                                                                                                                                                                                    |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Size  | in the columns of the tile (72 px), at least 56 px wide and at most 40 px high                                                                                                          |
| Plain | the outline in dark brown `0x5a2f14`, twice, 4 px apart, so that it looks thick; on it the dough `0x9c5a2c`                                                                             |
| Open  | the same, then a cream line `0xfff1dc`, about 3.4 px wide, along the edge, and three small sweets in the middle: red, green, gold                                                       |
| Color | dough and icing are those of `GINGERBREAD` in `bucketShapes.ts`; export the constant instead of a copy                                                                                  |
| None  | without a sign a round cookie, plain or with icing. The game never shows it, but the two tests that run for every look give no sign and expect a shape, and another one when it is open |

- **A trap found in the draft:** `line()` between two equal points gives `NaN`. When the moon is made of two arcs, leave out the points where they meet the second time.
- **The edge matters.** The dough is almost as brown as the floor (_calculated_ contrast 1.3 and 1.15 with the two colors of the tiles); the dark edge has 2.8, and the icing 4.8 on the dough. A drawing without the edge would be lost on the floor.
- _Measured_ with the draft: the star is 66 px wide, the heart 64, the moon 57, all 35–36 px high. **I looked at two pictures** made from the same shapes (without Phaser), with and without elves: the three shapes and the icing are easy to tell apart there. This is not a TV and not a sofa.
- **Not changed:** `signShapes.ts`, `wallDecor.ts` (a cookie is not on a wall), `coveredItems.ts` (it asks only what stands), `RoomScene.ts`, `roomView.ts`.

**On the phone** (`styles.css`) one rule: `.card[data-look='cookie']` with the background `#7d431b`, a gingerbread brown; the cream text has 6.9 on it (_calculated_). This card never has a digit. The cards of the other looks in this room are there already, with their digits: gold on `crate`, `shelf` and `boiler`, the usual red on the cream `table`, dark on the paper of the `shaft`.

### The room file

`content/rooms/gingerbread-kitchen.json`, with the map, the objects and the order of the table in the spec. **No tile has to move.** _Measured_ on every level: 132 free tiles, all connected; no standing elf cuts the floor in two; no tile is in reach of two objects; no elf starts in reach of an object; every elf has a free first step when all six stand at the start. All checks of `content/rooms/rooms.test.ts` pass on the draft.

**`useFrom` must be written for the cookies and three other objects**, because by default it is the tiles next to the object, without its own: every cookie (only its own tile), `door` and `runes` (their own tiles), and `shaft` (2, 9), (2, 8), (1, 9), (3, 9). A cookie without it could be used only from the wrong tiles.

| Flag                      | Set by     | Taken back by   | Read by                                                         |
| ------------------------- | ---------- | --------------- | --------------------------------------------------------------- |
| `star1Iced` … `moon4Iced` | its cookie | the same cookie | `openWhen`, rules and close-ups of the cookie; rules of `oven`  |
| `ovenReady`               | `oven`     | nothing         | rules and close-ups of `oven`                                   |
| `baked`                   | `oven`     | nothing         | `openWhen` of `oven`; cookies, `oven`, `shelf`, `table`, `door` |
| `doorOpen`                | the keypad | nothing         | `openWhen`, rules and close-ups of `door`                       |

`clearedFlags.ts` accepts this: only rules set the flags that are taken back, and nothing waits for them (read and _measured_).

**The rules of a cookie**, the same on every level. This is also the lock: after `baked` the first rule always fits, so no icing can change.

| #   | Conditions   | Effects                                          |
| --- | ------------ | ------------------------------------------------ |
| 1   | `baked`      | "Done! We leave this gingerbread alone now."     |
| 2   | its own flag | clear the flag, "You licked the icing off. Yum!" |
| 3   | `[]`         | set the flag, "The gingerbread has icing!"       |

**The rules of the oven.** The first rule that fits is applied, and a condition can only ask for a flag that is set. So "this cookie has icing, but must be plain" is a rule of its own, one for every such cookie, **before** the rule that bakes. "This cookie is still plain, but must have icing" is what is left when the rule that bakes did not fit, so it comes **after** it. `R` is `ovenReady`; `S`, `H`, `M` with a number are the flags of the cookies.

Easy, 12 rules:

| #   | Conditions                 | Effects                                    |
| --- | -------------------------- | ------------------------------------------ |
| 1   | `baked`                    | `showCloseUp`                              |
| 2   | `R` S1 S2 S3 S4, and H2    | "Check the hearts!" (one too many)         |
| 3   | `R` S1 S2 S3 S4, and H3    | the same                                   |
| 4   | `R` S1 S2 S3 S4, and H4    | the same                                   |
| 5   | `R` S1 S2 S3 S4 H1, and M1 | "Check the moons!" (one too many)          |
| 6   | `R` S1 S2 S3 S4 H1, and M4 | the same                                   |
| 7   | `R` S1 S2 S3 S4 H1 M2 M3   | set `baked`, "Baked! What a smell!"        |
| 8   | `R` S1 S2 S3 S4 H1         | "Check the moons!" (one is missing)        |
| 9   | `R` S1 S2 S3 S4            | "Check the hearts!" (H1 is missing)        |
| 10  | `R`                        | "Check the stars!" (one is missing)        |
| 11  | `skill handyman`           | set `ovenReady`, "The oven door is fixed!" |
| 12  | `[]`                       | `showCloseUp`                              |

The stars have no rule for "one too many", because on Easy all four need icing. Rules 2–6 also ask for the shapes before them; without that a wrong heart would be named although a star is wrong, too.

Normal, 10 rules, and Hard, 9 rules. The message of a wrong pattern is always the same, so these rules need no other conditions, and their order among themselves does not matter:

| Normal | Hard | Conditions                                                                    | Effects                                 |
| ------ | ---- | ----------------------------------------------------------------------------- | --------------------------------------- |
| 1      | 1    | `baked`                                                                       | `showCloseUp`                           |
| 2–6    | 2–5  | `R` and one of: Normal S2, S3, H1, H4, M4; Hard S1, S4, H4, M1                | "The icing in the recipe is different." |
| 7      | 6    | `R` and all of: Normal S1 S4, H2 H3, M1 M2 M3; Hard S2 S3, H1 H2 H3, M2 M3 M4 | set `baked`, "Baked! What a smell!"     |
| 8      | 7    | `R`                                                                           | "The icing in the recipe is different." |
| 9      | 8    | `skill handyman`                                                              | set `ovenReady`, message                |
| 10     | 9    | `[]`                                                                          | `showCloseUp`                           |

**The repair stands after all rules with `R`.** Before them the Handyman could never bake. An oven that is not repaired fits none of them, whatever the pattern is, so only the last two rules are left.

_Measured_: on every level all 4096 patterns, repaired and not, used by the Handyman and by another elf. `baked` was set for exactly one pattern, the one of the spec, and only with `ovenReady`; every message was the expected one; a wrong pattern changed no flag. On Easy 3840 wrong patterns name the stars, 240 the hearts and 15 the moons.

**The other rules:** `door`: `doorOpen` → `completeRoom`; `[]` → `showCloseUp`. `runes`, `shelf`, `table`, `crate`, `shaft`: `[]` → `showCloseUp`.

| Object           | Close-ups, the first that fits                                                                                       |
| ---------------- | -------------------------------------------------------------------------------------------------------------------- |
| cookies          | `baked` → its flag: with icing → `[]`: plain                                                                         |
| `oven`           | `baked`: digit 3, for all → `ovenReady` → Handyman → others                                                          |
| `runes`          | Rune Reader: the clue → others                                                                                       |
| `shelf`          | Easy and Normal: `baked`: the crumbs, for all; Hard: `baked` and Keen Ear: digit 5. Then Keen Ear: the clue → others |
| `table`          | Easy: `baked`: the bravo, for all; Normal and Hard: `baked` and UV Torch: digit 4. Then UV Torch: the clue → others  |
| `crate`, `shaft` | Strongman: digit 1; Tiny: digit 2 → others                                                                           |
| `door`           | `doorOpen` → `baked`: the keypad → `[]`: it waits                                                                    |

- Code `lock`: 3, 4 and 5 digits, on Hard `"without": [8]` (_measured_: no 8 in 2000 seeds). Each digit is in exactly one close-up on each level, as `rooms.test.ts` requires.
- A level replaces whole fields. Easy: `drawnCodes`, the rules of `oven`, the close-ups of `runes`, `shelf`, `table`, `door`. Hard: the same, and the close-ups of `oven`, `crate`, `shaft`. The cookies are the same on every level.
- **Texts:** those of the spec, none has to be shorter. _Measured_: the longest message has 46 of 70 characters, and the longest line 87, as in Santa's Bedroom. The longest close-up (the shelf on Hard) has 118 characters in two lines; the Packing Room has one with 156 in three lines that fits. So all are _expected_ to fit 360×640; step 5 measures it.
- **Length:** about 1900 lines after Prettier (_measured_: 1923), when the script writes the objects without line breaks. Make the file with a throwaway script from the tables, and do not commit the script.

**The clues**, _measured_ over all 4096 patterns, exactly as in the spec: all three together fit one pattern on every level; without the runes, the shelf or the table there are 16, 16, 16 on Easy, 16, 2, 16 on Normal and 15, 16, 16 on Hard.

**Playing by real steps**, also _measured_, with a simple player that reads the clues and digits from the phones: 1026 games (3 levels × 57 choices of elves × 3 seeds, with and without a wrong pattern) were all completed.

**In sight** (criterion 16, _measured_ for the draft shapes, with the oven cold and hot): eleven cookies 100 %, `moon3` 93.7 %, because the corner of the table reaches it. The limit is 75 %.

### Where the spec and the code disagree

The spec is not changed.

1. **The picture of the oven says less than its card.** The boiler has only one open state, and it is needed for `baked`. So the TV shows its round fire door and its lever all the time, also while the card says „Drzwiczki odpadły”, and nothing changes on the TV after the repair; the message on the phone says it. At the end the lever moves down by itself. The spec rules out a new drawing. See question 1.
2. **"The first flat object, besides the door, that changes its picture":** true, but `flatShapes` does not pass the sign today. A small change, see "The look `cookie`".
3. **"Used from: its own tile"** is not the default of the engine; `useFrom` is written, see above.
4. **"The oven first has a rule for every cookie that must stay plain":** this is enough on Normal and Hard. On Easy the order of the messages also needs the shapes that are already right as conditions, and more than one rule after the one that bakes.
5. **Criterion 2, "the same level", cannot be seen when the room opens:** it has no items and no plates and looks the same on every level, like the Toy Workshop. The proof is the one of plan 029: the steps that complete it on Easy do not complete it on Normal (_measured_).
6. **Criterion 18, "the TV gets no right pattern":** the TV shows which cookies have icing, so after `baked` it shows the right pattern, as it must. The test checks that before it nothing on the TV tells right from wrong: an object has only `id`, `look`, `sign`, `tiles` and `open`, and a wrong attempt at the oven changes none of them.
7. **Criteria 7 and 11, "only the Handyman", "only the elf":** as everywhere, everybody can do it when that elf is not on the floor.
8. **"Action at an object that has nothing else to do opens its close-up":** a cookie after `baked` has a message in the table of texts, so Action says it, and the Magnifier shows the close-up.

### The adventure and the saves

- **`content/adventure.json`**: the floor „Drugie piętro”, "Second floor" with `gingerbread-kitchen`, between the first floor and the attic. `readFloors` allows 4 floors, so this is the last one.
- **The map fits.** _Measured_ with the tests of `factoryLayout.ts`, on the way to the new room and on the way to the attic, in both languages: four floors, eight whole names, nothing covers anything, place for 1–6 elves. The widths of both names are already in `testFactory.ts` and `testHudWidths.ts`. No code of the map changes.
- **When the entry is missing**, these fail after step 6: `content/adventure.test.ts`, `adventureFile.test.ts`, `familyAdventure.test.ts`, `factoryLayout.test.ts` and the three E2E files of the adventure.
- **Saves.** A save has the id of the last room, so no version changes. A game saved after the Toy Workshop now goes on in the kitchen, not in the bedroom; a save after an older room is not affected.
- **No E2E file is split.** The kitchen is played in `adventure-end.spec.ts`, which takes 1.5 minutes today (limit 4, split at 3:15). The simple player needs 137 steps for two players on Easy with a mistake (_measured_); `adventure-middle.spec.ts` replays about 590 steps in 1.5 minutes. With the walk and the checks of the map this is _expected_ to add 0.4–0.7 minutes, so about 2.2 in total. The other two files only check one more name and floor on the map.

## Files

| File                                                                                   | Change                                                                       |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `src/shared/rooms/objects.ts`, `src/shared/game/tvView.ts`                             | change – `cookie`, `COOKIE_SIGNS`, the open and the required sign; a comment |
| `src/client/tv/cookieShapes.ts`                                                        | new – three shapes, the icing and the sweets                                 |
| `src/client/tv/objectShapes.ts`, `src/client/tv/bucketShapes.ts`                       | change – `FLAT.cookie` and the sign for flat looks; export `GINGERBREAD`     |
| `src/client/phone/styles.css`                                                          | change – the card of `cookie`                                                |
| `content/rooms/gingerbread-kitchen.json`                                               | new                                                                          |
| `content/rooms/gingerbread-kitchen.test.ts`, `content/rooms/testGingerbreadKitchen.ts` | new – the tables, the model of the room and the solver                       |
| `src/server/gingerbreadKitchen.test.ts`                                                | new – over real connections                                                  |
| `content/adventure.json`                                                               | change – the second floor                                                    |
| the tests of the next table                                                            | change                                                                       |
| documents                                                                              | step 8                                                                       |

**Not changed:** all of `src/server/` except tests, `testReplay.ts` and `replay.ts` (since plan 029 they compare which objects are open), `protocol.ts`, the rest of the room engine, `signShapes.ts`, `RoomScene.ts`, the TypeScript of the phone, every `strings.ts`, the files of the other rooms, `ARCHITECTURE.md`, `docs/design/`, `CLAUDE.md`, `.claude/`.

### Existing tests that change

Found by running the whole Vitest suite on the draft (_measured_) and by `grep`. None is removed, and none checks less than today.

| Step | File                                                                                     | What assumes it                                                               | Change                                                                        |
| ---- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| 1    | `src/shared/rooms/objects.test.ts`                                                       | looks that may have a sign, and the message with their names                  | `cookie` in both; a new `describe`                                            |
| 1    | `src/shared/protocol.test.ts`, `src/shared/game/tvView.test.ts`                          | their lists of looks with signs                                               | `cookie` with each sign; the refusals; the sign is sent                       |
| 1    | `src/client/tv/objectShapes.test.ts`                                                     | flat looks are `runeBoard`, `shaft`, `door`                                   | `cookie` is flat, too; a new `describe`                                       |
| 5    | `objectShapes.test.ts`, `roomPictures.test.ts`, `hudLayout.test.ts`, `wallDecor.test.ts` | their lists of rooms                                                          | get the room; `wallDecor` with 51 bulbs and the window (_measured_: all pass) |
| 6    | `content/adventure.test.ts`, `src/server/adventureFile.test.ts`                          | the whole list; seven ids, `[3, 3, 1]`, and the rooms in the name of the test | four floors, eight ids, `[3, 3, 1, 1]`                                        |
| 6    | `src/server/familyAdventure.test.ts`                                                     | `FLOORS`, `ROOMS`, the level, the save after the Toy Workshop                 | see step 6                                                                    |
| 6    | `src/client/tv/factoryLayout.test.ts`                                                    | seven rooms; `familyMap(6)` is the way to the attic                           | eight; 6 is the way to the kitchen, 7 to the attic                            |
| 6    | `tests/e2e/familyPair.ts`, `adventure-end.spec.ts`                                       | seven rooms on three floors; the bedroom after the Toy Workshop               | eight on four; the kitchen between them                                       |

- **Find the room by themselves:** `rooms.test.ts` and `card-layout.spec.ts` (from step 2), `hudView.test.ts` and the other two adventure files (from step 6).
- **Not affected:** `testServer.test.ts`, `fonts.spec.ts` (it has all ten names), the saving tests, every test with `familyRooms(…)` or a test adventure. "Only these rooms have plates" stays.

## Steps

The minutes are the size of a step in the scale of the workflow, not a forecast. In every step the tests come first and are seen to fail; it ends with a green `npm run check`, the step ticked off here, and one commit.

- [x] 1. **Three flat cookies with an open shape** (60) — criteria 4, 15.
  - `objects.test.ts`: each sign is read; missing, `bell`, `drum`, `''`, `null` refused with the place; `openWhen` accepted; `COOKIE_SIGNS` is exactly the three. `protocol.test.ts`: `cookie` with each sign; refused without one and with `sun`. `tvView.test.ts`: the sign is sent.
  - `objectShapes.test.ts`, new `describe('a cookie')`: flat and never a standing piece; in the columns of its tile, at least 56 px wide and at most 40 px high; every point is a finite number; **three different shapes with all colors left out**, plain and open; open differs from plain also without colors, and everything of the plain one is still there; the edge is darker than the dough and drawn under it.
  - Then the code. **Look at a picture** of all six on the floor, with and without an elf on them.
  - Commit: `feat(030): three gingerbread cookies that can have icing`
- [x] 2. **The room file, not yet on the list** (60) — criteria 5–8, 10–14. First `content/rooms/gingerbread-kitchen.test.ts`, with tables written by hand from the spec for all levels:
  - the floor: size, tiles, looks, signs, `useFrom`, `openWhen`, starting tiles, names, no items and no plates; never two objects in reach of one tile; every elf has a first step.
  - **the icing:** each cookie on each level: on, off, on, with the message, the open cookies on the TV and no other flag changed; the same with other cookies done and with the oven repaired; after `baked` nothing changes, and the message is the one of the spec (5).
  - **the oven:** `ALL_PATTERNS` (4096) from `testGingerbreadKitchen.ts`, against a small model of the spec in the test: the pattern table and "the first shape that is not right". For every pattern: `baked`, the message, the unchanged flags. Repaired, by the Handyman **and** by another elf; not repaired, by both: never `baked` (6, 7). All four together take about 1 s for a level (_measured_), so this needs no longer limit. Also: the repair stays; everybody repairs when the Handyman is not on the floor. Written out by name on Easy: a missing star, one heart too many, no first heart, one moon too many, a missing moon, and a wrong star together with a wrong moon.
  - the clues: the text on the phone is a key of `CLUE_MEANINGS`, next to the solver; then the counts above, with each clue left out once (8).
  - each object in each state × the elf of the spec, the others, and the others without this elf, in both languages: title, lines, digit, helper, keypad (11, 14). Action opens the close-up at `runes`, `shelf`, `table`, `crate`, `shaft`, `door`.
  - the door before and after `baked`, with a wrong and a right code, and the end (12). Hard: no name, color or `helper` in any "others" text and no 8 in 200 seeds; no name in any message (13).
  - Then the JSON file.
  - Commit: `feat(030): the room file of the Gingerbread Kitchen`
- [x] 3. **Playthrough** (45) — criteria 9, 10. The solver in `testGingerbreadKitchen.ts`, like `testToyWorkshop.ts`: it knows only what the TV shows and what a phone has shown, and reads no flag, rule or code. It finds who can repair the oven, reads the clues and the first two digits, works out the one pattern that fits, lets the nearest elf change each cookie that is different on the TV, bakes, reads the other digits and leaves. With `mistake` it bakes once with one cookie missing, sees that the oven stays cold, and goes on.
  - Tests: levels × 2–6 players × 5 seeds; all 57 choices on each level, with a limit of 20 s as in the Toy Workshop; a mistake with each number of players on each level; without it no message about a wrong pattern; clues before the repair; a player lost in the middle of the icing, with and without coming back: no icing is lost. Try the breakages below.
  - Commit: `test(030): the Gingerbread Kitchen can be completed by every group`
- [x] 4. **Over real connections, not yet on the list** (45) — criterion 18. New `src/server/gingerbreadKitchen.test.ts`, like `toyWorkshop.test.ts`, with `onOneFloor(packing room, gingerbread kitchen)` on each level, and the solver with `mistake`.
  - In no frame of the TV: a clue, a digit, the code, a message, the name of an object or of a flag (with quotes, because the flags begin with the ids of the cookies). Everything but the elves, the time and `open` is the same in all frames; after the wrong attempt the same objects are open as before it. A phone gets a clue or a digit only inside an open `closeUp`, a clue only its own, and digits 3 to 5 only after the oven is open on the TV.
  - Commit: `test(030): the Gingerbread Kitchen tells no secrets`
- [ ] 5. **The room on the TV and the cards on the phone** (45) — criteria 15–17. The lists of rooms of the table above. New in `objectShapes.test.ts`, "the cookies of the Gingerbread Kitchen": of each one, plain and with icing, at least three quarters are not under any standing piece, with the oven cold and hot. Then `styles.css`. Run `card-layout.spec.ts`, and **look at pictures** of the room with nothing done, half done and with six elves on the tray.
  - Commit: `feat(030): the gingerbread kitchen on the tv and its cards on the phone`
- [ ] 6. **On the list** (60) — criteria 1–3. First the tests of the table above for step 6, then `content/adventure.json`.
  - `familyAdventure.test.ts`: the map with four floors and eight names; the kitchen in `ROOMS`; it joins the Toy Workshop as a room that opens the same on every level, and the steps of Easy do not complete it on Normal. Saved games on every level: after the Toy Workshop the offer names „Piernikowa kuchnia” and `playOn` opens `gingerbread-kitchen`; after it the bedroom. _Measured_ with the simple player: the whole adventure over real connections is completed, in 32 s (limit 120).
  - `familyPair.ts` with eight rooms and four floors. `adventure-end.spec.ts` must stay green in this step, so it already gets `goOn('gingerbread-kitchen')`, the replay of the solver, and `expectRoomDone`. Run the three adventure files.
  - Commit: `feat(030): the adventure goes up to the Gingerbread Kitchen`
- [ ] 7. **E2E** (45) — criteria 2, 15, 17, 19. In `adventure-end.spec.ts`, 1 TV and 2 phones on Easy, after the Toy Workshop: twelve `tv-object` with the look `cookie`, none open; the replay of the solver with `mistake`, in parts like the concert before it.
  - After the first icing exactly this cookie is open. After the wrong attempt the phone that baked has the message of the first wrong shape, and the oven is closed. When the pattern is ready, `countAllPixels` finds the color of the icing on the tile of a cookie with icing where no elf stands, and none on a plain one. After the right attempt the oven is open, and its digit on the phone is gold. Then „Pokój ukończony”, `goOn('santas-bedroom')` and the rest as before.
  - Then **all** E2E files, with nothing else running. Write down the times. Above 3:15 for `adventure-end.spec.ts`: see question 2.
  - Commit: `test(030): two phones bake the gingerbread`
- [ ] 8. **Documents** (45), see below. Test: `npm run check`.
  - Commit: `docs(030): the Gingerbread Kitchen in the guides`

**Documents of step 8:**

- `docs/product/GDD.md`: glossary (gingerbread – piernik, icing – lukier, oven – piec, recipe – przepis, row – rząd); a short entry 6f "Room 7 – Gingerbread Kitchen" **without the solution**, and the bedroom becomes 6g.
- `docs/architecture/PROTOCOL.md`: `cookie` in the looks, its three signs, the required sign ("these two" become three), `open` = it has icing.
- `content/rooms/README.md`: `cookie` in `look`, `sign` and `openWhen`; the list of rooms and the example of the adventure; the new solver; a short note on "this must not be set": a rule of its own before the one that succeeds.
- `README.md` (seven rooms → eight), `src/client/tv/README.md` (`cookieShapes.ts`, the looks with an open shape), `src/server/README.md` (the new test), `tests/e2e/README.md` (what the last file plays, the times).
- `docs/backlog/BACKLOG.md`: S-44.

### Where each criterion is checked

**room** = `content/rooms/gingerbread-kitchen.test.ts`.

| Criterion | Step | Test                                                                                                    |
| --------- | ---- | ------------------------------------------------------------------------------------------------------- |
| 1         | 6    | `content/adventure.test.ts`, `src/server/adventureFile.test.ts`                                         |
| 2         | 6, 7 | `familyAdventure.test.ts`; `factoryLayout.test.ts` (whole names); `adventure-end.spec.ts`               |
| 3         | 6    | `familyAdventure.test.ts`, "a saved game of the family"                                                 |
| 4         | 1    | `objects.test.ts`, `protocol.test.ts`                                                                   |
| 5         | 2    | room, the icing                                                                                         |
| 6         | 2    | room, the oven: 4096 patterns on each level                                                             |
| 7         | 2    | room, the oven that is not repaired, and the repair                                                     |
| 8         | 2    | room, the clues; that a text says what its meaning says: the reviewer                                   |
| 9         | 3    | room, the playthrough                                                                                   |
| 10        | 2, 3 | `content/rooms/rooms.test.ts`; the 57 choices also in room                                              |
| 11        | 2    | room, the tables of texts                                                                               |
| 12        | 2    | room, the door                                                                                          |
| 13        | 2    | room, Hard                                                                                              |
| 14        | 2    | room, the tables of texts, written by hand for every level                                              |
| 15        | 1, 7 | `objectShapes.test.ts`, "a cookie"; the pixels in `adventure-end.spec.ts`; the look: Bartosz's playtest |
| 16        | 5    | `objectShapes.test.ts`, "the cookies of the Gingerbread Kitchen"                                        |
| 17        | 5, 7 | `card-layout.spec.ts`; the color of the digit also in `adventure-end.spec.ts`                           |
| 18        | 4    | `src/server/gingerbreadKitchen.test.ts`                                                                 |
| 19        | 6, 7 | `adventure-end.spec.ts`                                                                                 |
| 20, 21    | –    | **left for Bartosz's playtest**                                                                         |

### Breakages

Each is made by hand once, must turn a test red, and is taken back. Only the last one was tried with the draft.

| Breakage                                                                    | Must be noticed by                                       |
| --------------------------------------------------------------------------- | -------------------------------------------------------- |
| on each level one rule "one too many" is missing                            | the oven: a second pattern bakes                         |
| one cookie is missing in the conditions of the rule that bakes              | the oven: a second pattern bakes                         |
| on Easy rules 2–4 without the stars as conditions, or rules 8 and 9 swapped | the oven: the message of the first wrong shape           |
| the repair stands before the rules with `ovenReady`                         | the oven, used by the Handyman                           |
| `ovenReady` is missing in the rule that bakes                               | the oven that is not repaired                            |
| rule 1 of one cookie is missing                                             | the icing after `baked`                                  |
| a cookie sets or clears the flag of its neighbour, or has its `openWhen`    | the icing                                                |
| a cookie without `useFrom`                                                  | the floor                                                |
| on Hard the rules of the oven, or one clue, are those of Normal             | the oven; the clues                                      |
| a changed text of Normal is not changed on Easy or Hard                     | the tables of texts                                      |
| a digit without `baked`; the code on Hard with an 8; a `helper` on Hard     | the tables of texts; Hard                                |
| the solver leaves one cookie wrong without `mistake`                        | the playthrough (a message about a wrong pattern)        |
| `flatShapes` does not pass the sign; the icing is only another color        | `objectShapes.test.ts`                                   |
| the crate stands at (10, 7)                                                 | the test of step 5: `moon3` is 0 % in sight (_measured_) |

## Risks and questions

### Choices

Bartosz can change each of them later. None is hard to reverse, so there is no ⚠️.

| Question                                 | Options                                                                     | Chosen | Why                                                                                 | Cost to change later     |
| ---------------------------------------- | --------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------- | ------------------------ |
| 1. How is the new object drawn?          | a) flat, with the things on the floor, b) a low standing piece              | a      | the spec; elves are always above it, and nothing has to be sorted                   | small: one drawing       |
| 2. The brown object on the brown floor   | a) a thick dark edge, b) a lighter dough, c) a light tray under all of them | a      | the spec gives the colors and the dark edge; it was easy to see in the test picture | one or two colors        |
| 3. An object without its sign            | a) refused in the file and the protocol, b) allowed                         | a      | criterion 4                                                                         | one word                 |
| 4. Its card on the phone                 | a) gingerbread brown, b) the usual dark blue, c) cream                      | a      | the color comes from the object, as on the other cards                              | one line                 |
| 5. Is an E2E file split?                 | a) only when it measures above 3:15, b) a fourth file now                   | a      | about 2.2 of 4 minutes are expected; a fourth file needs one more lobby and server  | small, only tests        |
| 6. How is the level of this room proven? | a) the game of Easy does not complete it on Normal, b) nothing              | a      | the first picture is the same on every level, as in room 6                          | small, only a test       |
| 7. The picture of the oven               | a) the boiler as it is, b) one more state for the boiler, c) a new drawing  | a      | the spec rules out a new drawing; another state would change room 4, too            | small to medium: drawing |

### Risks

- **The cookies were seen only as a picture on a computer screen.** Whether they can be read from the sofa, with six elves on them, is playtest 21. If plain ones are hard to see, make the edge darker or thicker first.
- **"Rows are counted from the oven".** In the isometric picture the three shapes of a row lie on a slant, down to the right, and the oven stands above them. A group could take the four cookies of one shape for a row. The cards of the oven and of every cookie say from where to count, but only playtest 20 can tell whether this is enough.
- **Step 2 is the biggest one.** If it grows beyond an hour, commit the file with the floor, the icing and the oven first, and the tables of texts after it.
- **`drawRoom` runs for every change of icing**, more often than in older rooms when children play with it. It is one redraw per press, as for a valve. Watch it on the Christmas laptop.
- **A wrong attempt and the repair change nothing on the TV**, so `tests/e2e/replay.ts` does not wait for them. Step 7 waits for the message after the wrong attempt. Do not repeat a red test until it is green; look at what it waited for.
- **A saved game in `saves/`** made after the Toy Workshop plays on in the kitchen.
- **Longer runs:** `npm run check` gets one more playthrough and one more server test; the E2E suite (30.4 minutes) about 2 minutes more, mostly in `card-layout.spec.ts` (_expected_).
- **5 to 10 minutes** are a guess of the spec until the playtest.

### Open questions

Answered by Claude in night mode on 2026-12-21 with the recommended option, **a** for both; to be confirmed by Bartosz.

1. **The TV shows the fire door of the oven while the card says that it has come off** (disagreement 1). The reviewer of the Toy Workshop found the same kind of contradiction there.
   - a) **leave it** – recommended: the spec chose the boiler and these texts together; the card is called „Zepsuty piec” and says who can help; nobody gets stuck;
   - b) another text, e.g. „Drzwiczki się nie domykają.”: it fits the picture, but changes an approved text;
   - c) a drawing of its own: out of scope.
2. **What if `adventure-end.spec.ts` measures above 3:15 in step 7?**
   - a) **a fourth file** – recommended: `adventure-top.spec.ts`, port 3114, `familyFrom('gingerbread-kitchen')`, with the kitchen, the bedroom, the ending and the new game; `adventure-end.spec.ts` then stops when the kitchen opens. Write it down as a deviation;
   - b) a longer limit: against the rule of plan 028.

## ADR

Needed? **No.** Rooms are data (ADR 0004), a new value of the existing fields `look` and `sign` does not change the rules of the protocol, `v` stays `0`, and there is no new dependency.
