# Plan 031. Room 8: Rune Library

- Spec: `docs/specs/031-rune-library.md` (story S-45)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-21) – to be confirmed by Bartosz
- Branch: `feat/031-rune-library` (in night mode `night/2026-12-20`, rule 1)

> **Spoilers.** Bartosz plays this room. "The room file", "Where the spec and the code disagree", "Steps", "Where each criterion is checked", "Breakages", "Risks" and "Open questions" give the solution away. "Approach", "The field `signWhen`", "The look `book`", "The adventure and the saves", "Files", "Existing tests that change" and "Choices" do not.

## Approach

The room needs one small new part of the engine and one new look. Everything else is data. The new part is the optional field `signWhen` of an object, only for the new look `book`: while a flag is set, the object shows a sign. The order is shared logic, the drawing, the room file with its tables, the playthrough, a test over real connections, the pictures and cards, and only then the list of the adventure, the E2E tests and the documents. The game can be played after every step, and the room is played from step 7 on.

**No new effect or condition, no new field of `GameState`, no new message, no new dependency, no ADR; `v` stays `0`.** The server code does not change. `protocol.ts` does not change either: it takes the looks and their signs from `objects.ts`, and only looks in `LOOKS_NEEDING_SIGN` are refused without a sign. `book` is not in that list, because a closed book has no sign.

_Measured_ means: run on 2026-12-21 in a copy of the code outside the repo, with a draft of the field, the drawing and the whole room file, through the real code and its tests. That includes the game in a browser: the three E2E files of the adventure and the cards of this room. Everything else is read from the code or expected. **Not run: the other E2E files, a real TV, real phones, the breakages.** The draft is not a part of the repo; the implementer writes the code again, test first.

### The field `signWhen`

```json
{ "signWhen": { "star": "book1Star", "moon": "book1Moon", "heart": "book1Heart", "drop": "book1Drop" } }
```

In `src/shared/rooms/objects.ts`:

```ts
/** The rune on the open pages. It changes during a room, see `signWhen`; without one the book is closed. */
export const BOOK_SIGNS = ['star', 'moon', 'heart', 'drop'] as const;
export type BookSign = (typeof BOOK_SIGNS)[number];
/** While the flag is set, the object shows the sign. */
export interface SignWhen {
  readonly sign: BookSign;
  readonly flag: string;
}
// RoomObject gets `readonly signWhen?: readonly SignWhen[]`, in the order of the file
```

- **Two lists of signs instead of one.** `SIGNS_OF` is used today for the field `sign` in the file and, through `isSignOf`, for the protocol. A book may have a sign in the protocol, but not the field `sign`. So the file uses `FIXED_SIGNS_OF` (the list of today), and `SIGNS_OF` is that list and `book`. The message for a wrong `sign` stays as it is.
- **The list keeps the order of the file**, so "the first one in the list is shown" is `find`.
- **It is evaluated in `roomNow`** (`placedRoom.ts`), next to `isOpen`: a `PlacedObject` of a book gets the `sign` whose flag is set, or none. `viewForTv` then needs no change, because it already takes `sign` from there and picks its fields one by one. `signWhen` with the names of the flags stays on the server.
- **Levels.** `signWhen` joins the fields in `levels.ts` that are the same on every level.
- `openWhen` on a book is refused already, because `book` does not join `OPENING_LOOKS`. So `open` of a book is always `false`.
- `clearedFlags.ts` does not change: only rules set these flags, and nothing waits for them.

The refusals of criterion 4, all _measured_:

| Wrong file                      | Error                                                                            |
| ------------------------------- | -------------------------------------------------------------------------------- |
| a book without `signWhen`       | `objects[0].signWhen is missing, and the look book needs one`                    |
| `{}`                            | `objects[0].signWhen must have at least one sign`                                |
| `{ "sun": "a" }`                | `objects[0].signWhen has an unknown sign: "sun"`                                 |
| a flag that nothing sets        | `objects[0].signWhen.star: no effect in the room sets the flag "x"`              |
| the same flag twice             | `objects[0].signWhen.star and objects[0].signWhen.moon have the same flag "a"`   |
| an empty flag                   | `objects[0].signWhen.star must be a text that is not empty`                      |
| not an object                   | `objects[0].signWhen must be an object`                                          |
| `signWhen` on another look      | `objects[0].signWhen is only for the look book`                                  |
| `sign` on a book                | `objects[0].sign is only for the looks reindeer, valve, drawers, toy, cookie`    |
| `openWhen` on a book            | `objects[0].openWhen is only for the looks safe, door, …`, as today              |
| another `signWhen` on a level   | `levels.hard.book1.signWhen must be the same on every level`                     |
| a level whose rules set no flag | the error of the fourth row, with `levels.hard: ` before it (read from the code) |

Read `signWhen` after `decor` and `sign`. Two existing tests put a wrong `decor` or `sign` on every look and expect that error first.

### The look `book`

**On the TV** it is a standing look on one tile. New `src/client/tv/bookShapes.ts`: `book(at, sign)`. All sizes are in pixels from the middle of the tile. The book is flat to the screen like the plates of the valves, not to the floor, so that the rune can be read from the sofa.

| Part   | What                                                                                                                                            |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Stand  | a low dark wooden foot, a post up to 74 px and a ledge 56 px wide at 70–76 px; `0x4a2c1a`, `0x371e10`, `0x5f3b25`                               |
| Closed | a narrow cover, 39 px wide and up to 125 px high, dark red `0x7a1f26` with a darker spine, the edge of the pages, a golden clasp `palette.gold` |
| Open   | a wide cover, 66 px, two cream pages `0xfff1dc` with a fold, up to 127 px high                                                                  |
| Rune   | the sign of `signShapes.ts`, 1.2 times bigger, all in dark ink `0x1b2130`, its middle 102 px high                                               |

- **`signShapes.ts`**: a new function `inkSign(centre, sign, scale, ink)` for a sign without its plate. `signPlate` already makes a sign smaller and recolors it for the cabinets; both use the same helper.
- **The height decides whether the rune is seen.** _Measured_ for all four books and runes, with an elf on every free tile that is drawn after the book, also with the magnifier bubble above it: at 102 px no pixel of a rune is covered, neither by an elf nor by furniture. Lower ones fail because of the bubble of an elf diagonally in front: at 62 px nearly the whole rune is covered, at 78 px about half, at 90 px still up to 104 pixels.
- A rune is 24 to 37 px wide and 31 to 38 px high.
- **Redrawing.** `sameFurniture` (`roomView.ts`) compares `id`, `open` and the feed. It gets `sign`; without it a turned page is never drawn. As for a valve, the whole room is then drawn once, and nothing while nothing changes.
- **`mirror.ts`** gets `data-sign` for objects that have one, so that E2E tests can see which rune is shown.
- **I looked at the real TV page** with four open books: the runes are easy to tell apart. This is a computer screen, not a sofa.

**Not changed:** `wallDecor.ts` (a book is not on a wall; _measured_: 51 bulbs and the window stay), `RoomScene.ts`, `coveredItems.ts`.

**On the phone** (`styles.css`) one rule: `.card[data-look='book']` with the background `#5a1a2e` and `--digit: var(--gold)`. _Calculated_ contrast: cream text 11.6, the golden digit 7.4. `card-layout.spec.ts` checks the color, when `book` is in its list `GOLD_DIGITS`.

### The room file

`content/rooms/rune-library.json`, with the map, the objects and the order of the table in the spec. **No tile has to move.** _Measured_ on every level: 130 free tiles, all connected; no standing elf cuts the floor in two; no tile is in reach of two objects; no elf starts in reach of an object; every elf has a free first step. All checks of `rooms.test.ts` pass on the draft, also with all 57 choices.

`useFrom` must be written for `door` and `runes` (their own tiles) and for `shaft` ((13, 6), (13, 5), (13, 7), (12, 6)). The books, the shelf, the table and the crate use the default, the tiles next to them.

| Flag                      | Set by     | Taken back by | Read by                                                      |
| ------------------------- | ---------- | ------------- | ------------------------------------------------------------ |
| `book1Star` … `book4Drop` | its book   | the same book | `signWhen`, rules and close-ups of the book; rules of `door` |
| `thirdReady`              | `book3`    | nothing       | rules and close-ups of `book3`                               |
| `spellDone`               | `door`     | nothing       | the books, `door`, `runes`, `shelf`                          |
| `doorOpen`                | the keypad | nothing       | `openWhen`, rules and close-ups of `door`                    |

**The rules of a book**, the same on every level:

| #   | Conditions                    | Effects                                            |
| --- | ----------------------------- | -------------------------------------------------- |
| 1   | `spellDone`                   | "The spell works! We leave these books alone now." |
| 2   | its star                      | clear the star, set the moon, "… moon."            |
| 3   | its moon                      | clear the moon, set the heart, "… heart."          |
| 4   | its heart                     | clear the heart, set the drop, "… drop."           |
| 5   | its drop                      | clear the drop, set the star, "… star."            |
| 6   | `[]`; book 3: `thirdReady`    | set the star, "… star."                            |
| 7   | only book 3: `skill handyman` | set `thirdReady`, "The stand is fixed! …"          |
| 8   | only book 3: `[]`             | `showCloseUp`                                      |

- **Rule 1 is the lock.** It always fits after `spellDone`, so nothing can turn a page any more. In book 3 its effect is `showCloseUp` instead, see question 1.
- **At most one flag of a book is set**, because a rule clears its own flag and sets the next one in one Action, and rule 6 fits only when none is set.
- The repair stands after rule 6. Before it the Handyman would repair the stand again and again.

**The rules of the door.** Right is one flag for every book: Easy moon, star, drop, heart; Normal moon, star, moon, drop; Hard star, drop, moon, star. `R1` to `R4` are these flags.

| Easy | Normal, Hard | Conditions    | Effects                                             |
| ---- | ------------ | ------------- | --------------------------------------------------- |
| 1    | 1            | `doorOpen`    | `completeRoom`                                      |
| 2    | 2            | `spellDone`   | `showCloseUp`, the keypad                           |
| 3    | 3            | `R1 R2 R3 R4` | set `spellDone`, "The door is awake, …"             |
| 4    | –            | `R1 R2 R3`    | "… Check the fourth book!"                          |
| 5    | –            | `R1 R2`       | "… Check the third book!"                           |
| 6    | –            | `R1`          | "… Check the second book!"                          |
| 7    | 4            | `[]`          | Easy: "… Check the first book!"; else: "Silence. …" |

A condition can only ask for a flag that is set. Here this is enough: every book must show something, so what is missing is what is left over. No rule for "this must not be set" is needed, unlike in the kitchen.

_Measured_: all 625 settings on every level, by the Handyman and by another elf. `spellDone` was set for exactly the setting of the spec, and no wrong one changed a flag. On Easy 500 wrong settings name the first book, 100 the second, 20 the third and 4 the fourth. Both elves together took under 0.1 s on each level.

**The other rules:** `runes`, `shelf`, `table`, `crate`, `shaft`: `[]` → `showCloseUp`.

| Object                    | Close-ups, the first that fits                                                                                 |
| ------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `book1`, `book2`, `book4` | `spellDone`: it rests → one for each rune → closed                                                             |
| `book3`                   | `spellDone`: digit 3, for all → one for each rune → `thirdReady`: closed → Handyman → others                   |
| `runes`                   | Easy: `spellDone`: gone out, for all; else `spellDone` and Rune Reader: digit 4. Then the clue → others        |
| `shelf`                   | Easy and Normal: `spellDone`: asleep, for all; Hard: `spellDone` and Keen Ear: digit 5. Then the clue → others |
| `table`                   | UV Torch: the clue → others                                                                                    |
| `crate`, `shaft`          | Strongman: digit 1; Tiny: digit 2 → others                                                                     |
| `door`                    | `doorOpen` → `spellDone`: the keypad → it waits                                                                |

- Code `lock`: 3, 4 and 5 digits, on Hard `"without": [6]` (_measured_: no 6 in 2000 seeds).
- A level replaces whole fields. Easy: `drawnCodes`, the rules and close-ups of `door`, the close-ups of `runes`, `shelf`, `table`. Hard: the same, and the close-ups of `book3`, `crate`, `shaft`.
- **Texts: one has to be shorter**, see disagreement 1. With it every close-up and the keypad fit 360×640 in both languages (_measured_ with `card-layout.spec.ts`). The longest message has 59 of 70 characters.
- **Length:** about 1700 lines after Prettier, when the script writes short objects without line breaks. Make the file with a throwaway script from the tables, and do not commit the script.

**The clues**, _measured_ over 24 dictionaries × 256 settings, as in the spec: together they fit one setting on every level. Without the shelf 2, 12 and 6 (Easy, Normal, Hard), without the table 2, 4 and 12, without the runes all 256.

**Playing by real steps**, also _measured_, with a simple player that reads clues and digits from the phones: 1026 games (3 levels × 57 choices × 3 seeds, with and without a wrong spell) were all completed, in about 4 s for the 342 games of a level.

### Where the spec and the code disagree

The spec is not changed.

1. **One English line does not fit.** On Hard the clue of the runes is 10 px too high for a 360×640 phone. "There are four runes: snow, fire, song and sleep." becomes "Four runes: snow, fire, song, sleep." on Normal and Hard, so that both have the same line. The spec allows a shorter text that says the same. Polish fits and stays.
2. **Two sentences of the spec contradict each other for the third book after `spellDone`.** The table of messages says that Action at "a book" answers „Tych ksiąg już nie ruszamy.”, and the text above the close-ups says that Action opens the close-up when there is nothing else to do. For the third book the plan takes the second one, see question 1.
3. **"This is the only change of the engine":** true for the rules of the game. The TV must also compare the sign, and the two replays for tests must compare it, too, or they would not notice a page that the TV does not show.
4. **The same sign twice in `signWhen` cannot be refused:** `JSON.parse` keeps only the last one. The same flag twice is refused.
5. **Criterion 2, "the same level", cannot be seen when the room opens**, like the two rooms before. The proof is the same: the steps that complete it on Easy do not complete it on Normal (_measured_).
6. **Criterion 19, "the TV gets no right setting":** the TV shows the books, so it shows the right runes when they are set. The test checks that nothing tells right from wrong: an attempt at the door changes nothing on the TV, neither a wrong one nor the right one.
7. **Criteria 7 and 12, "only the Handyman", "only the elf":** as everywhere, everybody can do it when that elf is not on the floor.
8. **The table still sends others to the UV Torch after `spellDone`**, although there is no digit. The rule of the spec about this names only the runes and the shelf, so nothing is added.
9. **"Glowing book":** the third book glows only in the texts. The spec says so; see Risks.

### The adventure and the saves

- **`content/adventure.json`**: `rune-library`, „Biblioteka run”, "Rune Library", as the second room of the second floor.
- **The map fits.** _Measured_ with the tests of `factoryLayout.ts` and in the browser: four floors, nine whole names in both languages, place for 1–6 elves. The widths of the names are already in `testFactory.ts` and `testHudWidths.ts`. No code of the map changes.
- **Saves.** A save has the id of the last room, so no version changes. A game saved after the kitchen now goes on in the library, not in the bedroom.
- **No E2E file is split.** _Measured_, each file alone: `adventure-start` 1.2, `adventure-middle` 2.0, `adventure-end` with the library 2.1 minutes (limit 4, split at 3:15). The library itself took 20 seconds.

## Files

| File                                                                     | Change                                                                              |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| `src/shared/rooms/objects.ts`                                            | change – `book`, `BOOK_SIGNS`, `signWhen` with its refusals                         |
| `src/shared/rooms/levels.ts`, `src/shared/rooms/placedRoom.ts`           | change – the same on every level; the sign of this moment                           |
| `src/shared/game/tvView.ts`                                              | change – only the comment of `sign`                                                 |
| `src/client/tv/bookShapes.ts`                                            | new – the stand, the closed and the open book                                       |
| `src/client/tv/signShapes.ts`, `objectShapes.ts`                         | change – `inkSign`; `STANDING.book`                                                 |
| `src/client/tv/roomView.ts`, `mirror.ts`                                 | change – `sameFurniture` compares the sign; `data-sign`                             |
| `src/client/phone/styles.css`                                            | change – the card of `book`                                                         |
| `content/rooms/rune-library.json`                                        | new                                                                                 |
| `content/rooms/rune-library.test.ts`, `content/rooms/testRuneLibrary.ts` | new – the tables, the meaning of the clues and the solver                           |
| `src/server/runeLibrary.test.ts`                                         | new – over real connections                                                         |
| `src/server/testReplay.ts`, `tests/e2e/replay.ts`                        | change – they compare `id`, `open` and `sign` of every object (only tests use them) |
| `content/adventure.json`                                                 | change – one more room on the second floor                                          |
| the tests of the next table                                              | change                                                                              |
| documents                                                                | step 9                                                                              |

**Not changed:** `protocol.ts`, all of `src/server/` except tests and their helpers, `reduceGame`, `clearedFlags.ts`, `RoomScene.ts`, `wallDecor.ts`, the TypeScript of the phone, every `strings.ts`, the files of the other rooms, `ARCHITECTURE.md`, `docs/design/`, `CLAUDE.md`, `.claude/`.

### Existing tests that change

Found by running the whole Vitest suite on the draft (_measured_) and by `grep`. None is removed, and none checks less than today. Adding the field and the look alone breaks no test.

| Step | File                                                                                     | What assumes it                                                 | Change                                                 |
| ---- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------ |
| 1    | `objects.test.ts`, `levels.test.ts`, `placedRoom.test.ts` (all in `src/shared/rooms/`)   | –                                                               | new cases, see step 1                                  |
| 1    | `src/shared/protocol.test.ts`, `src/shared/game/tvView.test.ts`                          | their lists of looks with signs                                 | `book` with each sign and without one; the refusals    |
| 2    | `src/client/tv/objectShapes.test.ts`, `src/client/tv/roomView.test.ts`                   | –                                                               | a new `describe`; `sameFurniture` with another sign    |
| 6    | `objectShapes.test.ts`, `roomPictures.test.ts`, `hudLayout.test.ts`, `wallDecor.test.ts` | their lists of rooms                                            | get the room; `wallDecor` with 51 bulbs and the window |
| 6    | `tests/e2e/card-layout.spec.ts`                                                          | `GOLD_DIGITS`                                                   | gets `book`                                            |
| 7    | `content/adventure.test.ts`, `src/server/adventureFile.test.ts`                          | the whole list; eight ids, `[3, 3, 1, 1]`, the name of the test | nine ids, `[3, 3, 2, 1]`                               |
| 7    | `src/server/familyAdventure.test.ts`                                                     | `FLOORS`, `ROOMS`, `SAME_AT_START`, the save after the kitchen  | see step 7                                             |
| 7    | `src/client/tv/factoryLayout.test.ts`                                                    | eight rooms; `familyMap(7)` is the way to the attic             | nine; 7 is the way to the library, 8 to the attic      |
| 7    | `tests/e2e/familyPair.ts`, `adventure-end.spec.ts`                                       | eight rooms; the bedroom after the kitchen                      | nine; the library between them                         |

- **Find the room by themselves:** `rooms.test.ts` and `card-layout.spec.ts` (from step 3), `hudView.test.ts` and the other two adventure files (from step 7).
- **Not affected:** `fonts.spec.ts` (it has all ten names), the saving tests, every test with `familyRooms(…)` or a test adventure. "Only these rooms have plates" stays.

## Steps

The minutes are the size of a step in the scale of the workflow, not a forecast. In every step the tests come first and are seen to fail; it ends with a green `npm run check`, the step ticked off here, and one commit.

- [x] 1. **A sign that follows flags** (60) — criteria 4, 5. Files: `objects.ts`, `levels.ts`, `placedRoom.ts`, the comment in `tvView.ts`, one line in `objectShapes.ts`.
  - `objects.test.ts`, new `describe('a book')`: `BOOK_SIGNS` is exactly the four; `signWhen` is read in the order of the file, also with only two signs; every row of the table of refusals. `levels.test.ts`: `signWhen` on a level; a level whose rules no longer set a flag.
  - `placedRoom.test.ts`: no flag → no field `sign`; each flag → its sign; two flags → the first one in the list, also when the flags were set the other way round; the sign of a valve does not change.
  - `tvView.test.ts`: the book on the TV closed and at each rune, `open` is `false`, and never `signWhen` or the name of a flag. `protocol.test.ts`: `book` with each sign and without one is accepted; `sun`, `null` and `''` are refused.
  - `tsc` wants a drawing for every look. In this step it is one simple line in `STANDING`, a small box with `signPlate` above it; step 2 replaces it.
  - Commit: `feat(031): a sign that follows the flags of a room`
- [x] 2. **The book on the TV** (45) — criterion 16 and the shape of 17. Files: `bookShapes.ts`, `signShapes.ts`, `objectShapes.ts`, `roomView.ts`, `mirror.ts`.
  - `objectShapes.test.ts`, new `describe('a book')`: one piece in the columns of its tile, closed and with each rune; every point is a finite number; **five different pictures with all colors left out**, and the four runes differ by themselves, without the pages; every rune is on the pages, in ink, 24 px or more in both directions; a closed book has no ink.
  - Also there, on an empty floor: an elf on each of the four tiles beside the book and on the four diagonal ones, with and without the magnifier bubble, covers no point of a rune. Use the boxes of the elf (`elfBox`) and of the bubble (34×28 px, 86 to 114 px above the feet), and only elves drawn after the book.
  - `roomView.test.ts`: `sameFurniture` is false when a sign changes, appears or goes away.
  - Commit: `feat(031): a big book with a rune on the tv`
- [x] 3. **The room file, not yet on the list** (60) — criteria 6–9, 11–15. First `content/rooms/rune-library.test.ts`, with tables written by hand from the spec for all levels:
  - the floor: size, tiles, looks, `signWhen`, `useFrom`, `openWhen`, starting tiles, names, no items and no plates; never two objects in reach of one tile; every elf has a first step.
  - **the pages:** each book on each level, five presses: the message, the sign on the TV, exactly one flag of this book, no other book changed; the same with the other books open; after `spellDone` nothing changes, at each rune (6).
  - **the third book:** before the repair every other elf leaves it closed; the Handyman repairs it and then turns pages; it stays repaired; everybody repairs when the Handyman is not on the floor (7).
  - **the door:** `ALL_SETTINGS` (625, closed or a rune) against a small model in the test, "the first book that is not right". For every setting: `spellDone`, the message, the unchanged flags; by the Handyman and by another elf (8). Written out by name on Easy: all closed, only the first right, a wrong second with a wrong fourth, a closed fourth.
  - **the clues:** the text on the phone is a key of `CLUE_MEANINGS`, next to the solver, whose values are written as predicates of a dictionary and a setting; then 24 × 256 with each clue left out once, and the counts above (9).
  - each object in each state × the elf of the spec, the others, and the others without this elf, in both languages: title, lines, digit, helper, keypad (12, 15). Action opens the close-up at `runes`, `shelf`, `table`, `crate`, `shaft` and, after `spellDone`, at `book3`.
  - the door before and after `spellDone`, with a wrong and a right code, and the end (13). Hard: no name, color or `helper` in any "others" text and no 6 in 200 seeds; no name in any message (14).
  - Then the JSON file, and `rooms.test.ts` (11).
  - Commit: `feat(031): the room file of the Rune Library`
- [x] 4. **Playthrough** (45) — criteria 10, 11. The solver in `testRuneLibrary.ts`, like `testGingerbreadKitchen.ts`: it knows only what the TV shows and what a phone has shown, and reads no flag, rule or code. It finds who can repair the stand, reads the clues and the first two digits, works out the one setting that fits, turns each book until the TV shows the right rune, says the spell, reads the other digits and leaves. With `mistake` it says the spell once before the last book is turned.
  - **It learns from the message on the phone whether the spell was right**, because the TV shows nothing. It must not open the keypad to find out: the draft did, a real phone closes the keypad with another button, and only the E2E test noticed it.
  - Tests: levels × 2–6 players × 5 seeds; all 57 choices on each level, with a limit of 20 s as in the kitchen (_measured_: 6 × 57 games in about 4 s); a mistake with each number of players on each level; without it no message about a wrong spell; clues before the repair; a player lost while the pages are turned, with and without coming back. Try the breakages below.
  - Commit: `test(031): the Rune Library can be completed by every group`
- [ ] 5. **Over real connections, not yet on the list** (45) — criterion 19. First `testReplay.ts` compares `id`, `open` and `sign` of every object. Then new `src/server/runeLibrary.test.ts`, like `gingerbreadKitchen.test.ts`, with `onOneFloor(packing room, rune library)` on each level, and the solver with `mistake`.
  - In no frame of the TV: a clue, a digit, the code, a message, the name of an object or of a flag, `signWhen`. A book has only `id`, `look`, `tiles`, `open` and, when it is open, `sign`; everything but the elves, the time, the signs and the open door is the same in all frames. The wrong and the right attempt at the door change nothing on the TV. A phone gets a clue or a digit only inside an open `closeUp`, a clue only its own, and digits 3 to 5 only after one phone got the message about the right spell.
  - _Measured_: a replay takes 5 to 6 s on each level (limit 60).
  - Commit: `test(031): the Rune Library tells no secrets`
- [ ] 6. **The room on the TV and the cards on the phone** (45) — criteria 17, 18. The lists of rooms of the table above. New in `objectShapes.test.ts`, "the books of the Rune Library": for each book and each rune, with all other books open, no furniture and no elf on any free tile covers a point of the rune, with and without the bubble. Then `styles.css` and `GOLD_DIGITS`. Run `card-layout.spec.ts` for this room (_measured_: 1.7 minutes, limit 4), and **look at the room on the TV page** with closed and open books and six elves.
  - Commit: `feat(031): the library on the tv and its cards on the phone`
- [ ] 7. **On the list** (60) — criteria 1–3. First the tests of the table above for step 7, then `content/adventure.json`.
  - `familyAdventure.test.ts`: the map with nine names; the library in `ROOMS` and `SAME_AT_START`. Saved games on every level: after the kitchen the offer names „Biblioteka run” and `playOn` opens `rune-library`; after the library the bedroom. _Measured_: the whole adventure over real connections takes 39 s (limit 120).
  - `familyPair.ts` with nine rooms. `tests/e2e/replay.ts` compares `data-id`, `data-open` and `data-sign`. `adventure-end.spec.ts` must stay green in this step, so it already gets `goOn('rune-library')`, the replay of the solver, and `expectRoomDone`. Run the three adventure files.
  - Commit: `feat(031): the adventure goes on to the Rune Library`
- [ ] 8. **E2E** (45) — criteria 2, 16, 18, 20. In `adventure-end.spec.ts`, 1 TV and 2 phones on Easy, after the kitchen: four `tv-object` with the look `book`, none with `data-sign`; the replay of the solver with `mistake`, in parts like the kitchen before it.
  - After the first page exactly this book has a sign. `countAllPixels` finds the ink on its pages where no elf stands, and none at the same place of a book that is still closed. After the wrong spell the phone names the fourth book, and three books have a sign. After the right one the digit of the third book is gold. Then „Pokój ukończony”, `goOn('santas-bedroom')` and the rest as before.
  - Then **all** E2E files. Write down the times. Above 3:15 for `adventure-end.spec.ts`: see question 2.
  - Commit: `test(031): two phones say the spell`
- [ ] 9. **Documents** (45), see below. Test: `npm run check`.
  - Commit: `docs(031): the Rune Library in the guides`

**Documents of step 9:**

- `docs/product/GDD.md`: glossary (rune – runa, book – księga, spell – zaklęcie, dictionary – słownik, stand – pulpit); a short entry 6g "Room 8 – Rune Library" **without the solution**, and the bedroom becomes 6h.
- `docs/architecture/PROTOCOL.md`: `book` in the looks, its four signs; its sign may change during a room and is left out while it is closed; `open` of a book is always `false`; the TV gets a view when a sign changes.
- `content/rooms/README.md`: `book` in `look`; `signWhen` in the table of fields, in "Always the same" and with its errors; the list of rooms and the example of the adventure; the new solver; a short note on **something with more than two positions**: one flag for each, a rule that clears one and sets the next, and the rule for the end first.
- `README.md` (eight rooms → nine, in every place), `src/client/tv/README.md` (`bookShapes.ts`, `data-sign`), `src/server/README.md` (the new test), `tests/e2e/README.md` (what the last file plays, the times).
- `docs/backlog/BACKLOG.md`: S-45.

### Where each criterion is checked

**room** = `content/rooms/rune-library.test.ts`.

| Criterion | Step | Test                                                                                                 |
| --------- | ---- | ---------------------------------------------------------------------------------------------------- |
| 1         | 7    | `content/adventure.test.ts`, `src/server/adventureFile.test.ts`                                      |
| 2         | 7, 8 | `familyAdventure.test.ts`; `factoryLayout.test.ts` (whole names); `adventure-end.spec.ts`            |
| 3         | 7    | `familyAdventure.test.ts`, "a saved game of the family"                                              |
| 4         | 1    | `objects.test.ts`, "a book"; `levels.test.ts`                                                        |
| 5         | 1    | `placedRoom.test.ts`, `tvView.test.ts`, `protocol.test.ts`; the older cases of `tvView.test.ts` stay |
| 6         | 3    | room, the pages                                                                                      |
| 7         | 3    | room, the third book                                                                                 |
| 8         | 3    | room, the door: 625 settings on each level                                                           |
| 9         | 3    | room, the clues; that a text says what its meaning says: the reviewer                                |
| 10        | 4    | room, the playthrough                                                                                |
| 11        | 3, 4 | `content/rooms/rooms.test.ts`; the 57 choices also in room                                           |
| 12        | 3    | room, the tables of texts                                                                            |
| 13        | 3    | room, the door                                                                                       |
| 14        | 3    | room, Hard                                                                                           |
| 15        | 3    | room, the tables of texts, written by hand for every level                                           |
| 16        | 2, 8 | `objectShapes.test.ts`, "a book"; `roomView.test.ts`; the pixels in `adventure-end.spec.ts`          |
| 17        | 2, 6 | `objectShapes.test.ts`, "a book" and "the books of the Rune Library"                                 |
| 18        | 6, 8 | `card-layout.spec.ts`; the color of the digit also in `adventure-end.spec.ts`                        |
| 19        | 5    | `src/server/runeLibrary.test.ts`                                                                     |
| 20        | 7, 8 | `adventure-end.spec.ts`                                                                              |
| 21, 22    | –    | **left for Bartosz's playtest**                                                                      |

### Breakages

Each is made by hand once, must turn a test red, and is taken back. Only the lower rune was tried with the draft.

| Breakage                                                                          | Must be noticed by                              |
| --------------------------------------------------------------------------------- | ----------------------------------------------- |
| a rule of a book sets the next flag, but does not clear its own                   | the pages: two flags of one book                |
| a book sets the flag of its neighbour, or its `signWhen` has two runes swapped    | the pages                                       |
| rule 1 of one book is missing                                                     | the pages after `spellDone`                     |
| the repair of the third book stands before the rule that opens it                 | the third book, used by the Handyman            |
| the third book opens without `thirdReady`                                         | the third book                                  |
| one book is missing in the conditions of the right spell, on each level           | the door: a second setting works                |
| on Easy the rules 4 and 5 of the door are swapped                                 | the door: the first book that is not right      |
| on Hard the rules of the door, or one clue, are those of Normal                   | the door; the clues                             |
| a changed text of Normal is not changed on Easy or Hard                           | the tables of texts                             |
| a digit without `spellDone`; the code on Hard with a 6; a `helper` on Hard        | the tables of texts; Hard                       |
| `signWhen` takes the last flag instead of the first; it may differ between levels | `placedRoom.test.ts`; `levels.test.ts`          |
| `sameFurniture` does not compare the sign                                         | `roomView.test.ts`; the pixels of step 8        |
| two runes have the same shape; the rune is 78 px high instead of 102              | `objectShapes.test.ts`, "a book"                |
| the solver leaves one book wrong without `mistake`                                | the playthrough (a message about a wrong spell) |

## Risks and questions

### Choices

Bartosz can change each of them later. None is hard to reverse, so there is no ⚠️.

| Question                                  | Options                                                                                  | Chosen | Why                                                                                         | Cost to change later |
| ----------------------------------------- | ---------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------- | -------------------- |
| 1. Where is the changing sign worked out? | a) in `roomNow`, next to "is it open", b) in the view of the TV                          | a      | one place for everything that flags change; the view and the protocol code stay as they are | small                |
| 2. How is the book turned?                | a) flat to the screen, like the plates of the valves, b) in perspective, along the floor | a      | the rune keeps its shape and can be read from the sofa                                      | one drawing          |
| 3. How high is the rune?                  | a) above the magnifier bubble of an elf in front, b) as low as a sign of a valve         | a      | b loses about half of the rune to the bubble                                                | two numbers          |
| 4. Its card on the phone                  | a) dark red like the cover, with a golden digit, b) cream like the pages, ink-blue digit | a      | cream is already the card of the table in this room, and the two should not be mixed up     | one rule             |
| 5. A step with a simple drawing           | a) shared logic first, with one simple line for the TV, b) both in one step              | a      | logic first, and no step above an hour                                                      | –                    |
| 6. What do the replays compare?           | a) also the sign, b) as today                                                            | a      | with b a test would go on although the TV still shows the old page                          | small, only tests    |

### Risks

- **The third book does not glow on the TV**, although the door and its card say so. The spec wants it like this. A group on Normal or Hard may have to walk from book to book; every other one says that it rests, so nobody gets stuck. Watch it with playtest 21.
- **A tall book hides the face of an elf directly behind it** (one tile up and one to the left), as the valves do. The books are two tiles apart, so one step to the side is enough.
- **The first book, when it is open, covers a small corner of the rune board** (seen in the picture). The signs on the board say nothing, so only the look is affected.
- **Step 3 is the biggest one.** If it grows beyond an hour, commit the file with the floor, the pages and the door first, and the tables of texts after it.
- **`drawRoom` runs for every turned page**, once per press, as for a valve. With four players at the books this is the most redrawing of all rooms. Watch it on the Christmas laptop.
- **The right spell changes nothing on the TV**, only a phone tells it. `tests/e2e/replay.ts` does not wait for messages, so step 8 waits for the toast. Do not repeat a red test until it is green; look at what it waited for.
- **A saved game in `saves/`** made after the kitchen plays on in the library.
- **Longer runs:** `npm run check` took 81 s for the tests on the draft; the new tests of the steps come on top. The E2E suite (32 minutes) grows by about 2 to 3 minutes, mostly in `card-layout.spec.ts` (_expected_).
- **5 to 10 minutes** are a guess of the spec until the playtest.

### Open questions

Answered by Claude in night mode on 2026-12-21, to be confirmed by Bartosz: **a** for both.

1. **What does Action do at the third book after the right spell?** (disagreement 2) **Answer: a.**
   - a) **it opens the close-up with the digit** – recommended: the message on the phone has just sent the players to a glowing book. A child who presses Action there would otherwise read that the books should be left alone, and might never try the Magnifier. The oven of the kitchen does the same after the baking. _Measured_: the digit is shown, and no flag changes;
   - b) the message, as in the table of the spec, and the digit only with the Magnifier.
   - Cost to change later: one rule in the room file and one line of its test.
2. **What if `adventure-end.spec.ts` measures above 3:15 in step 8?** **Answer: a.**
   - a) **a fourth file** – recommended, but not expected (2.1 minutes measured): `adventure-top.spec.ts`, port 3114, `familyFrom('rune-library')`, with the library, the bedroom, the ending and the new game; `adventure-end.spec.ts` then stops when the library opens. Write it down as a deviation;
   - b) a longer limit: against the rule of plan 028.
   - Cost to change later: small, only tests.

## ADR

Needed? **No.** `signWhen` is one optional field of the room file, so rooms stay data (ADR 0004). A new value of the existing fields `look` and `sign` does not change the rules of the protocol: `sign` was optional already, and the TV gets a whole view after every change. `v` stays `0`, and there is no new dependency.
