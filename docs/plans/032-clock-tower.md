# Plan 032. Room 9: Clock Tower

- Spec: `docs/specs/032-clock-tower.md` (story S-46)
- Status: Done <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-21) – to be confirmed by Bartosz
- Branch: `feat/032-clock-tower` (in night mode `night/2026-12-20`, rule 1)

> **Spoilers.** Bartosz plays this room. "The room file", "Where the spec and the code disagree", "Steps", "Where each criterion is checked", "Breakages", "Risks" and "Open questions" give the solution or the mechanism away. "Approach", "The field `signWhen`", "The two clocks", "The adventure and the saves", "Files", "Existing tests that change" and "Choices" do not.

## Approach

The room needs one table in the engine and two new drawings. Everything else is data. `signWhen` exists since plan 031, but only for a `book`; now a table says which looks have it and with which signs. The order is shared logic, the drawing, the room file with its tables, the playthrough, a test over real connections, the pictures and cards, and only then the list of the adventure, the E2E tests and the documents. The game can be played after every step, and the room is played from step 7 on.

**No new field, effect, condition or message, no new field of `GameState`, no new dependency, no ADR; `v` stays `0`.** The server code, `protocol.ts`, `placedRoom.ts` and `levels.ts` do not change: they already work with any look that has `signWhen`.

_Measured_ means: run on 2026-12-21 in a copy of the code outside the repo, with a draft of the engine change, the drawing, the whole room file and a simple solver, through the real code. In the browser: the last two files of the adventure, the cards of this room and the keypads, and a picture with six elves. Everything else is read from the code, calculated or expected. **Not run: `adventure-start` and the other E2E files, a real TV, real phones, the breakages.** The draft is not a part of the repo; the implementer writes the code again, test first.

### The field `signWhen`

In `src/shared/rooms/objects.ts`:

```ts
/** The time of day on the clocks of the tower, in its order; without one a clock shows no time. */
export const CLOCK_SIGNS = ['bell', 'sun', 'star', 'moon'] as const;
export type ClockSign = (typeof CLOCK_SIGNS)[number];
/** For the field `signWhen`, which these looks need; the other looks have none. */
const CHANGING_SIGNS_OF: Partial<Record<ObjectLook, readonly (BookSign | ClockSign)[]>> = {
  book: BOOK_SIGNS,
  bigClock: CLOCK_SIGNS,
  smallClock: CLOCK_SIGNS,
};
/** What the TV can get. */
const SIGNS_OF: Partial<Record<ObjectLook, readonly ObjectSign[]>> = {
  ...FIXED_SIGNS_OF,
  ...CHANGING_SIGNS_OF,
};
// SignWhen.sign: BookSign | ClockSign
```

- `readSignWhen` takes the signs from `CHANGING_SIGNS_OF[look]` instead of comparing the look with `book`, and finds the sign with `signs.find(…)`. `isBookSign` goes away.
- `OBJECT_LOOKS` gets `bigClock` and `smallClock`. The old look `clock`, the alarm clock, stays as it is: no sign and no `signWhen`.
- **Not in `LOOKS_NEEDING_SIGN`**, because a clock without a time has no sign, and **not in `OPENING_LOOKS`**, so `open` of a clock is always `false`.
- **Protocol validation.** `readTvObject` asks `isObjectLook` and `isSignOf`, so without a change it accepts both clocks with the four signs and without one, and refuses e.g. `heart` (`isSignOf` is _measured_; a `book` still refuses `bell`).

The refusals, all _measured_:

| Wrong file                                       | Error                                                                                   |
| ------------------------------------------------ | --------------------------------------------------------------------------------------- |
| a clock without `signWhen`                       | `objects[0].signWhen is missing, and the look bigClock needs one` (or `smallClock`)     |
| `{}`                                             | `objects[0].signWhen must have at least one sign`                                       |
| `{ "heart": "a" }` on a clock                    | `objects[0].signWhen has an unknown sign: "heart"`                                      |
| `{ "sun": "a" }` or `{ "bell": "a" }` on a book  | `objects[0].signWhen has an unknown sign: "sun"` (or `"bell"`), as today                |
| a flag that nothing sets                         | `objects[0].signWhen.bell: no effect in the room sets the flag "x"`                     |
| the same flag twice                              | `objects[0].signWhen.bell and objects[0].signWhen.sun have the same flag "a"`           |
| an empty flag                                    | `objects[0].signWhen.bell must be a text that is not empty`                             |
| not an object                                    | `objects[0].signWhen must be an object`                                                 |
| `sign` on a clock                                | `objects[0].sign is only for the looks reindeer, valve, drawers, toy, cookie`, as today |
| `openWhen` on a clock                            | `objects[0].openWhen is only for the looks safe, door, bed, reindeer, …`, as today      |
| **`signWhen` on any other look, also a `clock`** | `objects[0].signWhen is only for the looks book, bigClock, smallClock`                  |

Only the last message is new for old files; until now it was `… is only for the look book`. Every message about a book itself stays word for word.

### The two clocks

New `src/client/tv/towerClockShapes.ts` with `bigClock(at, sign)` and `smallClock(at, sign)`: standing looks on one tile, flat to the screen like the book. The signs are those of `signShapes.ts` in dark ink `0x1b2130` (`inkSign`), on a cream face `0xfff1dc`. Sizes are in pixels from the middle of the tile, with the height above the floor.

| Part       | `bigClock`                                                                                                      | `smallClock`                                            |
| ---------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Foot, body | a low foot; a dark wooden case 26 wide and up to 100 high, with a window and a golden pendulum that hangs still | a small foot; a post 5 wide and up to 78 high           |
| Head       | its middle 121 high: wooden ring radius 35.5, golden rim 33, face 29                                            | its middle 95 high: wood 22.5, grey rim 20.5, face 18.5 |
| Whole size | 71 wide, 156.5 high                                                                                             | 45 wide, 117.5 high                                     |
| Time       | the sign 1.35 times bigger, and a golden pointer with a dark edge at the rim: up, right, down, left             | the sign 0.92 times as big                              |
| No time    | two dark hands that hang down, no pointer                                                                       | a dash, 16 × 4.5                                        |

Size of the picture, _measured_, width × height in px:

| Sign | `bigClock`  | `smallClock` |
| ---- | ----------- | ------------ |
| bell | 35.1 × 40.7 | 23.9 × 27.7  |
| sun  | 44.5 × 44.5 | 30.4 × 30.4  |
| star | 41.1 × 39.1 | 28.0 × 26.6  |
| moon | 33.0 × 40.4 | 22.5 × 27.5  |

- **Criterion 17 is met:** every picture is more than 26 px high. _Measured_ for all four clocks and all signs, with all furniture and an elf on every free tile that is drawn after the clock, each with the magnifier bubble: **no pixel of a picture, of the pointer, of the hands or of the dash is covered.** Of the empty edge of a small face a bubble takes 9 pixels.
- **Do not make them lower.** The bubble of an elf right below on the screen ends 78 px above the middle of the clock, and those beside it reach 96 px. The lowest point of a small picture is at 79.8 and of a big one at 98.7, so there are 2 to 3 px left.
- **Nothing moves by itself**, as the spec wants; also the pendulum stands still.
- **`objectShapes.ts`**: two lines in `STANDING`. **`roomView.ts` and `mirror.ts` already do the rest:** `sameFurniture` compares `sign`, and the mirror has `data-sign`. Only comments that name just the book change: `roomView.ts`, `RoomScene.ts:109`, `tvView.ts`, `objects.ts` (such a comment was N4 of review 031).
- **I looked at the real TV page**, at the start, with a wrong and with the right setting, and with six elves around the clocks, five of them with a bubble. All times are easy to tell apart. This is a computer screen, not a sofa.

**On the phone** (`styles.css`) one rule for each look: `bigClock` plum `#4a2f6b`, `smallClock` blue `#2f4f7a`. _Calculated_ contrast with cream text 9.9 and 7.5. These cards never have a digit, so they get no `--digit`, and `GOLD_DIGITS` in `card-layout.spec.ts` does not change.

### The room file

`content/rooms/clock-tower.json`, with the map, the objects and the order of the table in the spec. **No tile has to move, and nothing in the spec is impossible with the rules of today.** _Measured_ on every level: 129 free tiles; no free tile is in reach of two objects; no elf starts in reach of one. All checks of `rooms.test.ts` pass on the draft, among them the 57 choices and that no standing elf cuts the floor in two.

`useFrom` must be written for `door` and `runes` (their own tiles) and for `shaft` ((13, 5), (13, 4), (13, 6), (12, 5)). The others use the default, the tiles next to them.

| Flag                                                                 | Set by     | Taken back by | Read by                                                                                                                 |
| -------------------------------------------------------------------- | ---------- | ------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `bigClockMorning`, `bigClockDay`, `bigClockEvening`, `bigClockNight` | `bigClock` | `bigClock`    | its `signWhen`, rules and close-ups; the rules of the small clocks; the close-ups of `runes`, `shelf`, `table`, `shaft` |
| `kitchenMorning` … `workshopNight` (3 × 4)                           | its clock  | the same one  | its `signWhen` and close-ups; the rules of `crank`                                                                      |
| `towerOn`                                                            | `crank`    | nothing       | `openWhen`, rules and close-ups of `crank`; the small clocks; the close-ups of `runes`, `shelf`, `door`                 |
| `doorOpen`                                                           | the keypad | nothing       | `openWhen`, rules and close-ups of `door`                                                                               |

`signWhen` is written in the order bell = Morning, sun = Day, star = Evening, moon = Night.

**The rules of `bigClock`**, the same on every level. There is no lock, so it moves until the end.

| #   | Conditions               | Effects                                                |
| --- | ------------------------ | ------------------------------------------------------ |
| 1–4 | its flag of the time now | clear it, set the next one, "Tick-tock! … now (next)." |
| 5   | `[]`                     | set `bigClockMorning`, "Tick-tock! … morning (bell)."  |

**The rules of a small clock**, the same on every level:

| #   | Conditions                     | Effects                                                                                      |
| --- | ------------------------------ | -------------------------------------------------------------------------------------------- |
| 1   | `towerOn`                      | "The tower is running! We leave this clock alone now."                                       |
| 2–5 | the big clock's flag of a time | clear its own flags of **the three other times**, set its flag of this time, "… will ring …" |
| 6   | `[]`                           | "The big clock has stopped. Start it first."                                                 |

- **Rule 1 is the lock.** It always fits after `towerOn`, so nothing can change a small clock any more.
- **Clearing a flag that is not set does nothing**, so one rule for each time is enough, whatever the clock showed before. Its own flag of this time is not cleared: if it is set already, nothing changes but the message. _Measured_, see below.
- `clearedFlags.ts` allows this, because only rules set these flags, and no place, plate or dark waits for them.

**The rules of `crank`.** `K`, `S`, `W` are the flags of the right times: Easy `kitchenNight`, `stableMorning`, `workshopDay`; Normal `kitchenEvening`, `stableNight`, `workshopMorning`; Hard `kitchenDay`, `stableNight`, `workshopNight`.

| Easy | Normal, Hard | Conditions | Effects                                                                 |
| ---- | ------------ | ---------- | ----------------------------------------------------------------------- |
| 1    | 1            | `towerOn`  | `showCloseUp`                                                           |
| 2    | 2            | `K S W`    | set `towerOn`, "Ding-dong! …"                                           |
| 3    | –            | `K S`      | "Crunch! The workshop clock …"                                          |
| 4    | –            | `K`        | "Crunch! The stable clock …"                                            |
| 5    | 3            | `[]`       | Easy: "Crunch! The kitchen clock …"; else "… One of the small clocks …" |

A condition can only ask for a flag that is set. That is enough here: the rules go from "all right" down, so what is missing is what is left over, also for a clock that was never set. In the close-ups "another time" is the last one, without conditions, so a stopped big clock needs nothing of its own.

**The other rules:** `door`: `doorOpen` → `completeRoom`; `[]` → `showCloseUp`. `runes`, `shelf`, `table`, `crate`, `shaft`: `[]` → `showCloseUp`.

| Object                          | Close-ups, the first that fits                                                                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `bigClock`                      | one for each time → stopped                                                                                                                                        |
| `kitchen`, `stable`, `workshop` | `towerOn` → one for each own time → not set                                                                                                                        |
| `crank`                         | `towerOn` and Handyman: digit 3 → `towerOn`: others → before                                                                                                       |
| `runes`                         | Easy: `towerOn`: gone out, for all; else `towerOn`, night and Rune Reader: digit 4. Then night and Rune Reader: the clue → night: others → another time            |
| `shelf`                         | Easy and Normal: `towerOn`: listens, for all; Hard: `towerOn`, morning and Keen Ear: digit 5. Then morning and Keen Ear: the clue → morning: others → another time |
| `table`                         | evening and UV Torch: the clue → evening: others → another time                                                                                                    |
| `crate`                         | Strongman: digit 1 → others                                                                                                                                        |
| `shaft`                         | day and Tiny: digit 2 → day: others → another time                                                                                                                 |
| `door`                          | `doorOpen` → `towerOn`: the keypad → it waits                                                                                                                      |

- `helper` is on every "others" of Easy and Normal, and on none of Hard.
- Code `lock`: 3, 4 and 5 digits, on Hard `"without": [2]` (_measured_: no 2 in 2000 seeds).
- **A level replaces whole fields.** Easy: `drawnCodes`, the rules of `crank`, the close-ups of `door`, `runes`, `shelf`, `table`, `shaft`. Hard: the same, and the close-ups of `crank` and `crate`. So these copies hold texts of Normal, too, which criterion 15 is about.
- **Texts: all fit as they are in the spec.** _Measured_ with `card-layout.spec.ts`: every close-up and every keypad on 360×640, in both languages. The longest message has 58 of 70 characters.
- **Length:** 1788 lines after Prettier in the draft. Make the file with a throwaway script from the tables, and do not commit the script.

_Measured_ with this file:

- **The crank:** all 125 settings × the big clock stopped and at each time × the Handyman and another elf, on every level. `towerOn` was set for exactly the setting of the spec, and no other one changed a flag. On Easy 100 of the 124 wrong settings name the kitchen, 20 the stable and 4 the workshop.
- **The clocks:** each clock from each of the 125 settings and each state of the big one, before and after `towerOn`: only the clock that was used changed, and no clock ever had two flags.
- **The clues:** together they fit one of 64 settings; without the runes 4, 4 and 6 (Easy, Normal, Hard), without the shelf 4, 12 and 3, without the table 4, 2 and 8, as in the spec.
- **Games by real steps:** 1026 (3 levels × 57 choices × 3 seeds, with and without wrong times), all completed, in about 7 s for the 342 games of a level.
- **An open close-up of the runes** changed by itself when the time came and when it went, by the rules and over real connections on every level.

### Where the spec and the code disagree

The spec is not changed.

1. **Criterion 4, what is refused for other looks "stays as it is".** It does, but the message `only for the look book` would now be wrong, so it names three looks. One test of today expects the old words (step 1).
2. **Criterion 4, a sign written twice:** `JSON.parse` keeps only the last one, so it cannot be refused. The same flag twice is.
3. **Criterion 19, "the TV gets no right setting".** The TV shows the clocks, so it shows the right times when they are set, and the golden crank says that they are right. The spec wants both. The test checks that a **wrong** attempt changes nothing on the TV, and that the right one changes only the crank.
4. **Criterion 2, "the same level", cannot be seen when the room opens**, as in three rooms before. The proof is the same: the steps that complete it on Easy do not complete it on Normal (_measured_).
5. **Criteria 9 and 11, "only the elf":** as everywhere, everybody can do it when that elf is not on the floor.
6. **On Easy the crank says of a clock that was never set that it "rings at the wrong time".** The spec asks for this, because such a clock counts as a wrong one, although it does not ring at all. See question 1.
7. **Criterion 17 names only the tiles next to a clock.** An elf diagonally in front covers more, because of its bubble. The tests take every free tile.
8. **Edge case "at the crank the second tap opens its close-up":** true, because rule 1 is there at once. Without items nothing ignores a second tap. Tests that press twice on purpose need no waiting time by the rules, but the replays wait as before.

### The adventure and the saves

- **`content/adventure.json`**: `clock-tower`, „Wieża zegarowa”, "Clock Tower", as the third room of the second floor.
- **The map fits.** _Measured_ in the browser and with the tests of `factoryLayout.ts`: ten names on four floors, none cut. The widths are already in `testFactory.ts` and `testHudWidths.ts`. No code of the map changes.
- **Saves.** A save has the id of the last room, so no version changes. A game saved after the library now goes on in the tower, not in the bedroom.
- **No fourth E2E file.** Each file alone:

| File               | Without the tower (plan 031, night log) | With the tower (_measured_ in the copy)   |
| ------------------ | --------------------------------------- | ----------------------------------------- |
| `adventure-start`  | 1.1–1.2 min                             | not run; only the names on its map change |
| `adventure-middle` | 1.6–2.0 min                             | 2.1 min                                   |
| `adventure-end`    | 2.1–2.2 min                             | **2.7 and 2.9 min** in two runs           |

The tower itself takes 20 seconds; the rest of the difference is this computer on this day. The rule is a split at 3:15, the limit is 4:00. So the last file stays below, but only by 20 to 30 seconds. The list of ten rooms is complete, so no other room will make it longer. Question 2 has the way out.

## Files

| File                                                                                   | Change                                                                 |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `src/shared/rooms/objects.ts`                                                          | change – two looks, `CLOCK_SIGNS`, `CHANGING_SIGNS_OF`, `readSignWhen` |
| `src/client/tv/towerClockShapes.ts`                                                    | new – the big and the small clock                                      |
| `src/client/tv/objectShapes.ts`                                                        | change – two lines in `STANDING`                                       |
| `src/shared/game/tvView.ts`, `src/client/tv/roomView.ts`, `src/client/tv/RoomScene.ts` | change – only comments that name just the book                         |
| `src/client/phone/styles.css`                                                          | change – two cards                                                     |
| `content/rooms/clock-tower.json`                                                       | new                                                                    |
| `content/rooms/clock-tower.test.ts`, `content/rooms/testClockTower.ts`                 | new – the tables, the meaning of the clues and the solver              |
| `src/server/clockTower.test.ts`                                                        | new – over real connections                                            |
| `content/adventure.json`                                                               | change – one more room on the second floor                             |
| the tests of the next table                                                            | change                                                                 |
| documents                                                                              | step 9                                                                 |

**Not changed:** `protocol.ts`, `placedRoom.ts`, `levels.ts`, `clearedFlags.ts`, `reduceGame`, all of `src/server/` except tests, `testReplay.ts` and `tests/e2e/replay.ts` (they compare the signs since plan 031), `mirror.ts`, `signShapes.ts`, `wallDecor.ts`, the TypeScript of the phone, every `strings.ts`, the files of the other rooms, `ARCHITECTURE.md`, `docs/design/`, `CLAUDE.md`, `.claude/`.

### Existing tests that change

Found by running the whole Vitest suite on the draft (_measured_: only tests of the files in the rows with an entry under "What assumes it" for steps 1 and 7 were red). None is removed, and none checks less than today.

| Step | File                                                                                     | What assumes it                                                                                 | Change                                                              |
| ---- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| 1    | `src/shared/rooms/objects.test.ts`                                                       | "only a book has a changing sign, not another look": every look but `book`, and the old message | every look but the three; the new message                           |
| 1    | `placedRoom.test.ts`, `levels.test.ts`, `protocol.test.ts`, `tvView.test.ts`             | –                                                                                               | new cases                                                           |
| 2    | `src/client/tv/objectShapes.test.ts`, `src/client/tv/roomView.test.ts`                   | –                                                                                               | a new `describe`; one case with a clock                             |
| 6    | `objectShapes.test.ts`, `roomPictures.test.ts`, `hudLayout.test.ts`, `wallDecor.test.ts` | their lists of rooms                                                                            | get the room; `wallDecor` with 51 bulbs and the window (_measured_) |
| 7    | `content/adventure.test.ts`, `src/server/adventureFile.test.ts`                          | the whole list; nine ids, `[3, 3, 2, 1]`, the name of the test                                  | ten ids, `[3, 3, 3, 1]`                                             |
| 7    | `src/server/familyAdventure.test.ts`                                                     | `FLOORS`, `ROOMS`, `SAME_AT_START`, "Three rooms have neither", the save after the library      | see step 7                                                          |
| 7    | `src/client/tv/factoryLayout.test.ts`                                                    | "nine rooms", `[9, 4]`                                                                          | ten, `[10, 4]`, and the name of the tower                           |
| 7    | `tests/e2e/familyPair.ts`, `adventure-end.spec.ts`                                       | nine rooms; the bedroom after the library                                                       | ten; the tower between them                                         |

**Find the room by themselves:** `rooms.test.ts` and `card-layout.spec.ts` (from step 3), the other two adventure files (from step 7).

## Steps

The minutes are the size of a step in the scale of the workflow, not a forecast. In every step the tests come first and are seen to fail; it ends with a green `npm run check`, the step ticked off here, and one commit.

- [x] 1. **Signs for the clocks** (45) — criterion 4, the signs of 5 and 6. Files: `objects.ts`, the comment in `tvView.ts`, two lines in `objectShapes.ts`.
  - `objects.test.ts`, new `describe.each(['bigClock', 'smallClock'])`: `CLOCK_SIGNS` is exactly the four in this order; `signWhen` is read in the order of the file, also with only two signs; every row of the table of refusals. For a book `bell` is refused, too. All its other cases stay, and `clock` stays in the list of looks without `signWhen`.
  - `placedRoom.test.ts`: a clock without a flag has no field `sign`, each flag gives its sign, `isOpen` is `false`. `levels.test.ts`: another `signWhen` of a clock on a level is refused.
  - `tvView.test.ts`: both clocks at each time and without one, and never `signWhen` or a flag. `protocol.test.ts`: both with each sign and without one are accepted; `heart`, `drop`, `null` and `''` are refused; a `clock` or a `book` with `bell` is refused.
  - `tsc` wants a drawing for every look. In this step it is one simple line for each in `STANDING`, a small box with `signPlate` above it; step 2 replaces it.
  - Commit: `feat(032): two clocks whose sign follows the flags of a room`
- [x] 2. **The clocks on the TV** (60) — criterion 16 and the shape of 17. Files: `towerClockShapes.ts`, `objectShapes.ts`, comments in `roomView.ts` and `RoomScene.ts`.
  - `objectShapes.test.ts`, new `describe('the clocks of the tower')`, for both looks: one piece in the columns of its tile; every point is a finite number; **five different pictures with all colors left out**, and the four signs differ also by their outline; every sign is in ink, inside the face and 24 px high or more; the state without a time has another shape than every sign.
  - The big one: the pointer is up, right, down and left of the middle, and there is none without a time; its head is at least 1.5 times as wide as the one of the small clock, and higher.
  - On an empty floor: an elf on each of the eight tiles around it, with and without the bubble (`elfBox`, `bubbleBox`), covers no pixel of the sign. Only elves drawn after the clock. Compare pixels and not boxes: a bubble may be beside the lower corner of a small picture.
  - `roomView.test.ts`: `sameFurniture` is false when the time of a clock changes, appears or goes away.
  - Commit: `feat(032): a big and a small tower clock on the tv`
- [x] 3. **The room file, not yet on the list** (60) — criteria 5–8, 10, 11, 13–15. First `content/rooms/clock-tower.test.ts`, with tables written by hand from the spec for all levels:
  - the floor: size, tiles, looks, `signWhen`, `useFrom`, `openWhen`, starting tiles, names, no items and no plates; never two objects in reach of one tile; every elf has a first step.
  - **the big clock:** five presses from a stopped clock: message, sign, exactly one of its flags, no small clock changed; the same with small clocks set, and after `towerOn` (5).
  - **the small clocks:** each clock × each state of the big one × each own state × the others at different times: message, sign, one flag, no other clock changed; nothing changes with a stopped big clock and after `towerOn` (6).
  - **the crank:** `ALL_SETTINGS` (125) × the five states of the big clock, against a small model in the test, "the first clock that is not right": `towerOn`, the message, the unchanged flags; by the Handyman and by another elf. A second Action after the right one opens the close-up (7).
  - **the clues:** the text on the phone is a key of `CLUE_MEANINGS`, next to the solver, whose values are predicates of a setting; then 64 settings with each clue left out once, and the counts above (8). "2 moves after" counts around the clock. The runes on Normal and Hard are tried with and without night → morning: one setting fits both ways. _(The text on Normal was changed after the review, B1: it counts moves, too.)_
  - **the close-ups:** each object × state × **each of the five states of the big clock** × the elf of the spec, the others, and the others without this elf, in both languages: title, lines, digit, helper, keypad (11, 15). Action opens the close-up where there is nothing else to do.
  - the door before and after `towerOn`, with a wrong and a right code, and the end (13). Hard: no name, color or `helper` in any "others" text and no 2 in 200 seeds; no name in any message (14).
  - Then the JSON file, and `rooms.test.ts` (10).
  - **Load each room once** (`ROOMS`), not in every case: with a `loadRoom` in each case one test of the draft passed the limit of 5 s.
  - Commit: `feat(032): the room file of the Clock Tower`
- [x] 4. **Playthrough** (45) — criteria 9, 10. The solver in `testClockTower.ts`, like `testRuneLibrary.ts`: it knows only what the TV shows and what a phone has shown, and reads no flag, rule or code. It moves the big clock until the TV shows a time, sends the elves to look, collects the clues and the first two digits, works out the one setting that fits, sets each small clock, turns the crank, looks for the missing digits at their time, and leaves. With `mistake` it sets the workshop one time too late and uses the crank once.
  - It learns from the TV whether the tower runs (`open` of the crank), and from the phone what the crank said.
  - Tests: levels × 2–6 players × 5 seeds; all 57 choices on each level, with and without a mistake, with a limit of 20 s (_measured_: 6 × 57 games in about 7 s); a mistake with each number of players: exactly one message about wrong times, on Easy the one that names the workshop; without it none. The digit in the shaft only after `towerOn`. A player lost while the clocks are set, with and without coming back: all four clocks stay. Try the breakages below.
  - Commit: `test(032): the Clock Tower can be completed by every group`
- [x] 5. **Over real connections, not yet on the list** (60) — criteria 12, 19. New `src/server/clockTower.test.ts`, like `runeLibrary.test.ts`, with `onOneFloor(packing room, clock tower)`.
  - **Criterion 12**, for each of `runes`, `shelf`, `table` and `shaft`: the elf with the skill and another one stand there with an open close-up, and a third one moves the big clock. Both phones get "another time" → what they may see → "another time", without a message of their own.
  - **Criterion 19**, on each level, the solver with `mistake`. In no frame of the TV: a clue, a digit, the code, a message, the name of an object or of a flag (with quotes, because the ids `kitchen`, `stable` and `workshop` are sent), `signWhen`. A clock has only `id`, `look`, `tiles`, `open` and, with a time, `sign`. The wrong attempt changes nothing on the TV, the right one only the crank. A phone gets a clue only inside an open `closeUp`, only its own, and only while the big clock shows its time; digits 3 to 5 only after `towerOn`.
  - Compare the whole view without the fields that may change, not a list of copied fields (N5 of review 031).
  - _Measured_: a replay takes 4.5 to 6 s on each level (limit 60), and a rough search found no flag and no message in the frames of the TV.
  - Commit: `test(032): the Clock Tower tells no secrets`
- [x] 6. **The room on the TV and the cards on the phone** (45) — criteria 17, 18. The lists of rooms of the table above. New in `objectShapes.test.ts`, "the clocks of the Clock Tower": for each clock and each state, with the other clocks set, no furniture and no elf on any free tile covers a pixel of the picture or of the pointer, with and without the bubble. Then `styles.css`. Run `card-layout.spec.ts` for this room (_measured_: 2.2 minutes, limit 4) and the keypads, and **look at the room on the TV page** without a time, at each time and with six elves.
  - Commit: `feat(032): the clock tower on the tv and its cards on the phone`
- [x] 7. **On the list** (60) — criteria 1–3. First the tests of the table above for step 7, then `content/adventure.json`.
  - `familyAdventure.test.ts`: the map with ten names; the tower in `ROOMS` and `SAME_AT_START`; the comment says four rooms. Saved games on every level: after the library the offer names „Wieża zegarowa” and `playOn` opens `clock-tower`; after the tower the bedroom. _Measured_: this file takes 43 s in all (limit of its long test 120).
  - `familyPair.ts` with ten rooms. `adventure-end.spec.ts` must stay green in this step, so it already gets `goOn('clock-tower')`, `expectAtStart`, the replay of the solver and `expectRoomDone`. Run the three adventure files, **one after the other**: two Playwright runs in one folder share the server and `test-results` and break each other.
  - Commit: `feat(032): the adventure goes on to the Clock Tower`
- [x] 8. **E2E** (45) — criteria 2, 16, 18, 20. In `adventure-end.spec.ts`, 1 TV and 2 phones on Easy, after the library: one `bigClock` and three `smallClock`, none with `data-sign`; the replay of the solver with `mistake`, in parts like the library before it.
  - After the first „Tik-tak” the big clock has `bell` and no small one has a sign. `countAllPixels` finds more ink on the big face than at the start, and the same as at the start on the small ones. Hands and dash are ink, too, so compare with the start and not with 0. After the first small clock is set, its ink changes.
  - After the wrong attempt the phone names the workshop, and the crank is not open. After the right one it is, and the digit on it is gold. Then „Pokój ukończony”, `goOn('santas-bedroom')` and the rest as before.
  - Then **all** E2E files. Write down the times. Above 3:15 for `adventure-end.spec.ts`: see question 2.
  - Commit: `test(032): two phones start the tower`
- [x] 9. **Documents** (45), see below. Test: `npm run check`.
  - Commit: `docs(032): the Clock Tower in the guides`

**Documents of step 9:**

- `docs/product/GDD.md`: glossary (big clock – wielki zegar, small clock – mały zegar, tower crank – korba wieży, cuckoo – kukułka, morning, day, evening, night – ranek, dzień, wieczór, noc); a short entry 6h "Room 9 – Clock Tower" **without the solution**, and the bedroom becomes 6i.
- `docs/architecture/PROTOCOL.md`: the two looks with their four signs; like the one of a `book` their sign may change during a room and is left out while there is none; `open` is always `false`; the TV gets a view when it changes.
- `content/rooms/README.md`: both looks in `look`; `signWhen` for three looks, with the new message; the list of rooms and the example of the adventure; the new solver. In the note on something with more than two positions one more case: a thing that **takes over** the position of another one has one rule for each position, which clears the three others.
- `README.md` (nine rooms → ten, in every place), `src/client/tv/README.md` (`towerClockShapes.ts`), `src/server/README.md` (the new test), `tests/e2e/README.md` (what the last file plays, the times).
- `docs/backlog/BACKLOG.md`: S-46.

### Where each criterion is checked

**room** = `content/rooms/clock-tower.test.ts`, **server** = `src/server/clockTower.test.ts`.

| Criterion | Step | Test                                                                                                         |
| --------- | ---- | ------------------------------------------------------------------------------------------------------------ |
| 1         | 7    | `content/adventure.test.ts`, `src/server/adventureFile.test.ts`                                              |
| 2         | 7, 8 | `familyAdventure.test.ts`; `factoryLayout.test.ts` (whole names); `adventure-end.spec.ts`                    |
| 3         | 7    | `familyAdventure.test.ts`, "a saved game of the family"                                                      |
| 4         | 1    | `objects.test.ts`, the clocks and "a book"; `levels.test.ts`; `protocol.test.ts`                             |
| 5         | 1, 3 | room, the big clock; `placedRoom.test.ts`, `tvView.test.ts`                                                  |
| 6         | 3    | room, the small clocks                                                                                       |
| 7         | 3    | room, the crank: 125 settings on each level                                                                  |
| 8         | 3    | room, the clues; that a text says what its meaning says: the reviewer                                        |
| 9         | 4    | room, the playthrough                                                                                        |
| 10        | 3, 4 | `content/rooms/rooms.test.ts`; the 57 choices also in room                                                   |
| 11        | 3    | room, the close-ups at every time                                                                            |
| 12        | 5    | server, an open close-up at four objects                                                                     |
| 13        | 3    | room, the door                                                                                               |
| 14        | 3    | room, Hard                                                                                                   |
| 15        | 3    | room, the tables of texts, written by hand for every level                                                   |
| 16        | 2, 8 | `objectShapes.test.ts`, "the clocks of the tower"; `roomView.test.ts`; the pixels in `adventure-end.spec.ts` |
| 17        | 2, 6 | `objectShapes.test.ts`, "the clocks of the tower" and "the clocks of the Clock Tower"                        |
| 18        | 6, 8 | `card-layout.spec.ts`; the color of the digit also in `adventure-end.spec.ts`                                |
| 19        | 5    | server                                                                                                       |
| 20        | 7, 8 | `adventure-end.spec.ts`                                                                                      |
| 21, 22    | –    | **left for Bartosz's playtest**                                                                              |

### Breakages

Each is made by hand once, must turn a test red, and is taken back. None was tried with the draft.

| Breakage                                                                              | Must be noticed by                              |
| ------------------------------------------------------------------------------------- | ----------------------------------------------- |
| a rule of the big clock sets the next flag, but does not clear its own                | the big clock: two flags                        |
| a small clock does not clear one of the three other times                             | the small clocks                                |
| a small clock sets a flag of its neighbour, or its `signWhen` has two signs swapped   | the small clocks                                |
| rule 1 of one small clock is missing; or the big clock gets such a rule               | the small clocks; the big clock after `towerOn` |
| one clock is missing in the conditions of the right times, on each level              | the crank: a second setting works               |
| on Easy the rules 3 and 4 of the crank are swapped                                    | the crank                                       |
| on Hard the crank, or one clue, is that of Normal                                     | the crank; the clues                            |
| a clue without its time, or with the wrong one; "others" stands before the skill      | the close-ups at every time                     |
| digit 3, 4 or 5 without `towerOn`; the code on Hard with a 2; a `helper` on Hard      | the close-ups; Hard                             |
| a changed text of Normal is not changed on Easy or Hard                               | the tables of texts                             |
| a book accepts `bell`; a clock accepts `heart`; a clock joins `LOOKS_NEEDING_SIGN`    | `objects.test.ts`; `protocol.test.ts`           |
| two signs have the same shape; the pointer stands still; a small clock is 10 px lower | `objectShapes.test.ts`                          |
| a phone gets no view when only the big clock has moved                                | server, criterion 12                            |
| the solver sets one clock wrong without `mistake`                                     | the playthrough (a message about wrong times)   |

## Risks and questions

### Choices

Bartosz can change each of them later. None is hard to reverse, so there is no ⚠️.

| Question                          | Options                                                                   | Chosen | Why                                                               | Cost to change later |
| --------------------------------- | ------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------- | -------------------- |
| 1. How does a look get its signs? | a) one table "look → signs", b) a second special case beside the book     | a      | one place, and the file and the protocol cannot disagree          | small                |
| 2. The message for other looks    | a) names all three looks, b) stays "only for the look book"               | a      | b would be wrong                                                  | one line             |
| 3. The pictures on the faces      | a) dark ink on cream, b) their own colors                                 | a      | a golden star and a cream moon can hardly be seen on a cream face | one color            |
| 4. The rim of the small clocks    | a) grey, b) golden like the big one                                       | a      | one more difference from the big clock, not only the size         | one color            |
| 5. Their cards on the phone       | a) plum and blue, b) the plain card                                       | a      | no other card of the room has these colors                        | two rules            |
| 6. The name of the new file       | a) `towerClockShapes.ts`, b) `clockShapes.ts`                             | a      | `clock` is the alarm clock                                        | –                    |
| 7. A step with a simple drawing   | a) shared logic first, with a simple line for the TV, b) both in one step | a      | logic first, and no step above an hour                            | –                    |

### Risks

- **The big clock hides an elf behind it.** _Calculated_ from its size: an elf two tiles behind it, on (4, 2), is almost whole behind the face, and one on (5, 3) loses its head. It is only this diagonal, and one step to the side is enough. Of the shelf 13% of its first tile is hidden (_measured_). The high face is what keeps the time free from bubbles. Watch it in the playtest.
- **The small pictures have only 2 px left above the bubbles.** Whoever makes the small clock lower or its sign bigger must look at the test of step 6.
- **The pointer of the big clock is small**, about 11 px. The picture says the same, so nothing depends on it.
- **Only one phone gets the news that the tower runs** (N2 of review 031). Here the golden crank tells everybody, but not that the runes, and on Hard the shelf, now have a digit. The message says "Look at everything again", and the cards say "1 of 4". Watch it with playtest 21.
- **Two groups can turn the big clock against each other.** The spec wants this. An open close-up may change while a child reads it.
- **`drawRoom` runs for every move of the big clock**, as for a turned page, and this clock is pressed often. Watch it on the Christmas laptop.
- **`adventure-end.spec.ts` took 2.7 and 2.9 minutes**, near the split at 3:15. Do not repeat a red test until it is green; look at what it waited for.
- **Step 3 is the biggest one.** If it grows beyond an hour, commit the file with the floor, the clocks, the crank and the door first, and the tables of texts after it.
- **A saved game in `saves/`** made after the library plays on in the tower.
- **Longer runs:** the Vitest suite took 82 s with the draft; the tests of the steps come on top. The E2E suite (about 35 minutes) grows by about 3 minutes, mostly in `card-layout.spec.ts` (_expected_).
- **5 to 10 minutes** are a guess of the spec until the playtest.

### Open questions

Answered by Claude in night mode on 2026-12-21, to be confirmed by Bartosz: **a** for both.

1. **What does the crank say on Easy about a clock that nobody has set yet?** (disagreement 6) **Answer: a.**
   - a) **"The kitchen clock rings at the wrong time", as in the spec** – recommended: it names the right clock to go to, and there the TV shows a dash and the close-up says "It does not know yet when to ring";
   - b) a text of its own, e.g. "The kitchen clock does not know its time yet". It is possible with the conditions of today, but needs a rule for each wrong time of every clock on Easy, and a new text in the spec.
   - Cost to change later: small, some rules in the room file and one table in its test.
2. **What if `adventure-end.spec.ts` measures above 3:15 in step 8?** **Answer: a.**
   - a) **a fourth file, but only then** – recommended: `adventure-top.spec.ts`, port 3114, `familyFrom('clock-tower')`, with the tower, the bedroom, the ending and the new game; `adventure-end.spec.ts` then stops when the tower opens. Write it down as a deviation. The new file has to hurry through eight rooms with a walk of 6 seconds each. So by _calculation_ from the measured parts it takes about 2.3 minutes, the old one goes down to about 2, and the whole suite gets about 1.6 minutes longer. That is why it is not done at once;
   - b) the fourth file at once: more room below the limit, a longer suite;
   - c) move the Toy Workshop to `adventure-middle.spec.ts`: saves only a few seconds, because one more quick room takes its place;
   - d) a longer limit: against the rule of plan 028.
   - Cost to change later: small, only tests.

## ADR

Needed? **No.** Two looks get an existing optional field, so rooms stay data (ADR 0004). New values of the existing fields `look` and `sign` do not change the rules of the protocol, `v` stays `0`, and there is no new dependency.
