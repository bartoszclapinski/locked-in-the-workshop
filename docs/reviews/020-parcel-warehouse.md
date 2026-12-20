# Review 020: Parcel Warehouse (S-37)

- Spec: `docs/specs/020-parcel-warehouse.md`
- Plan: `docs/plans/020-parcel-warehouse.md`
- Branch: `night/2026-12-19`, diff `f3e4a02..61c14ed`
- Reviewer: agent `reviewer` (read-only, judged by reading); the main session ran the checks and confirmed B1 with a measurement
- Date: 2026-12-20

> **Spoilers.** "Blocking issues" names furniture and tiles. The rules of the parcels and the code are not given away here.

## Verdict: ✅ no blocking issues (second review)

The first review found one blocking issue, B1. It is fixed, see "Fixes" and "Second review" at the end. Everything between here and "Fixes" is the first review.

## Verdict of the first review: ⚠️ fixes needed, one blocking issue

The rules, texts, privacy and changed tests hold up. But a parcel put down on one of three free tiles cannot be seen on the TV at all.

## Results

On `61c14ed`:

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 116 files / 3901 tests passed.
- `npm run test:e2e`: ✅ 109 of 109 passed (Chromium, one full run, 14.2 minutes).

Everything ran on the desktop. Nothing ran on the laptop, the TV or real phones.

## Acceptance criteria

Criteria are numbered as in the [spec](../specs/020-parcel-warehouse.md).

Short names: **ROOM** = `content/rooms/parcel-warehouse.test.ts`, **SRV** = `src/server/warehouse.test.ts`, **E2E** = `tests/e2e/warehouse.spec.ts`.

| #     | Test(s)                                                         | Met?                                                                                          |
| ----- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 1     | `content/adventure.test.ts`, `src/server/adventureFile.test.ts` | Yes                                                                                           |
| 2, 3  | SRV, E2E                                                        | Yes, with the exact total time                                                                |
| 4     | ROOM                                                            | Yes, 2 to 6 players with 5 seeds and all 57 groups, on every level, from phone views only     |
| 5     | ROOM                                                            | Yes for the Polish rules; the English ones are correct by reading, but no test sees them (S1) |
| 6–13  | ROOM                                                            | Yes                                                                                           |
| 14    | `content/rooms/rooms.test.ts`                                   | Yes, it finds the new file itself                                                             |
| 15    | ROOM                                                            | Yes in the rules, tested in the easiest spot only (S4); **on the TV see B1**                  |
| 16    | `src/client/tv/warehouseLayout.test.ts`                         | Yes                                                                                           |
| 17    | `src/client/tv/objectShapes.test.ts`                            | Yes for the shapes; **look open**, playtest                                                   |
| 18    | `tests/e2e/card-layout.spec.ts`                                 | Yes                                                                                           |
| 19    | SRV                                                             | Mostly: "only while its elf carries" is not asserted here (S2)                                |
| 20    | E2E                                                             | Yes                                                                                           |
| 21–22 | –                                                               | **Open**, playtest                                                                            |

## Blocking issues

### B1. A parcel on the floor can be invisible on the TV

**Where:** tiles (5, 3) and (6, 3) behind the table and (11, 1) behind the crate, in `content/rooms/parcel-warehouse.json`. The order of drawing is in `inStandingOrder`, `src/client/tv/itemShapes.ts:93`;
where an item may lie is decided by `canLieOn`, `src/shared/game/items.ts:43`.

**Why:** furniture one tile further along both axes is drawn later and covers the whole parcel.
Measured with a throwaway script outside the repository: it drew the room on Normal with the real shape functions of the TV on a canvas in Chromium and counted the pixels that a parcel changes, for every free tile without a plate.
On these three tiles it is **0 pixels**; on the next worst tile 366, on a typical one about 650. Phaser itself was not used, but it draws the same shapes in the same order.

**Failure:** a child with a parcel stops at (5, 3), one tile too early for the table, and presses Action. The parcel is put down and disappears from the TV. The same happens at (11, 1), or when a carrier is lost there.
On (6, 3) Action serves the table while it takes parcels, so there it needs a full table or a lost carrier.
The room can still be completed, but only an elf standing on exactly this tile learns that something lies there. The others see a place that never gets full and no parcel left to carry.

The rule comes from S-36, but this is the first room of the family with items. No test notices it, because the playthroughs read positions from the state, not from the picture.

**How to fix (recommended):** only in the drawing of the TV: when furniture covers an item on the floor, show it above the furniture too, e.g. half transparent or with a marker. It needs no change of the rules, the protocol or the room, and works in every later room.
Test it for every free tile of every room with items: a part of the item or its marker can be seen. Forbidding such tiles in `canLieOn` is worse: the shared logic would have to know what the TV covers.

## Suggestions (non-blocking)

All are open. All four are small and in scope, so the fix phase should take them together with B1.

- **S1. No test sees the English rules** – ROOM ("belong, by the rules in the texts") and `RULES` in `content/rooms/testParcelWarehouse.ts` read only Polish. A wrong number in an English rule would pass. Compare `en`, too.
- **S2. A label that stays after putting down would pass** – `checkSecrets` in SRV compares what a phone ever got with what it ever carried. Compare each step. No leak was found: the view is made anew each time, and E2E checks that the label disappears.
- **S3. A small spoiler in general guides** – `src/client/phone/README.md:14`, `content/rooms/README.md:206` and `tests/e2e/README.md:9` name the furniture of this room that shows digits. GDD section 10 keeps solutions out of such files. Write it without the names.
- **S4. Criterion 15 is tested only in the easiest spot** – the carrier is lost on the tile where the parcel lay at the start. Add one lost on a plate, where the parcel must land on another tile.

## Checklist, scope and deviations

- The [checklist](../sdlc/REVIEW_CHECKLIST.md) is met, except B1, S1–S4 and what only the playtest can show.
- No dead end was found in the rules: nothing can be pushed, wrong items stay in the hands, and an item of a lost player falls on a tile that can be reached.
- Both languages are present everywhere and say the same. No label, rule, digit, code or item id goes to the TV.
- No existing test is skipped or weakened. Tests that need the end after one room use the real Packing Room alone, and SRV and E2E cover the real list.
- No new dependency, message or rule of the engine. The place of the magnifier and the colors of digits go beyond the spec, but the plan and the night log say so.
- Not checked: the results of the deliberate breakages in the night log. The reviewer ran no tests.

## Fixes (2026-12-20, round 1)

The verdict above is from before these fixes.

- **B1** (`8549699`): an item on the floor of which furniture leaves less than 40% in sight is drawn over the furniture, half transparent and with a light outline (`src/client/tv/coveredItems.ts`). Elves in front of the furniture still stand before it. Only the drawing of the TV changed.
  In this room these are the three tiles of the review, and (7, 6) when the belt is full. `content/rooms/itemsInSight.test.ts` checks every free tile of every room with items, on every level, also with full places; it failed on (11, 1) before the fix. Two new tests in `items.spec.ts` check it in the real Phaser picture; they fail when the new drawing is switched off.
- **S1** (`a0a55e4`): the English rules are compared, too, and the players of the playthrough accept a rule only if it is right in both languages. A wrong number in one English rule now fails the tests.
- **S2** (`a0a55e4`): after every step every phone must have exactly the label that its elf carries, and the order of labels is compared at the end. With a server that kept the label on purpose the test fails. A label that stays for only one message more is not noticed.
- **S3** (`a145a98`): the three guides say "brown cards" instead of the names of the furniture.
- **S4** (`a0a55e4`): a carrier is lost on a plate; the parcel lands on the tile next to it, and the others complete the room. When parcels may lie on plates, the test fails.

Results: `npm run check` green (118 files / 3923 tests), the full `npm run test:e2e` 111 of 111 (14.6 minutes).

Still open: whether a child understands from the sofa that the outlined parcel lies behind the furniture and not on it (playtest).

## Second review (2026-12-20, after round 1)

- Diff: `f3e4a02..015b9a8`, the fixes are `429b686..015b9a8`
- Reviewer: agent `reviewer` (read-only); the main session ran the full checks and read `coveredItems.ts` and the changes of `RoomScene.ts` and `roomView.ts`

### Verdict: ✅ no blocking issues

B1 and S1–S4 are resolved. Criteria 21 and 22 and the look of the shelf (17) stay open for the playtest.

### Results

On `015b9a8`:

- `npm run check`: ✅ green, 118 files / 3923 tests passed.
- `npm run test:e2e`: ✅ 111 of 111 passed (Chromium, one full run, 14.4 minutes).

Everything ran on the desktop. Nothing ran on the laptop, the TV or real phones.

### Acceptance criteria

The reviewer looked at the test of every criterion again. The table of the first review holds, with these changes:

| #      | Test(s)                                               | Met?                                                                              |
| ------ | ----------------------------------------------------- | --------------------------------------------------------------------------------- |
| 5      | ROOM                                                  | Yes, in both languages                                                            |
| 15     | ROOM; `content/rooms/itemsInSight.test.ts` for the TV | Yes: lost while carrying, on a plate, on a plate with a parcel, and at the keypad |
| 19     | SRV                                                   | Yes, labels are compared after every step                                         |
| 17     | `src/client/tv/objectShapes.test.ts`                  | Yes for the shapes; **look open**, playtest                                       |
| 21, 22 | –                                                     | **Open**, playtest                                                                |

### Blocking issues

None.

### The new drawing of covered items

- A throwaway script outside the repository called the real drawing functions for every free tile of both rooms with items, on Easy and Hard, with empty and full places: every covered item is drawn after the last thing that covers it.
- By reading: a new scene or room draws everything again, old pictures are destroyed, and moved furniture starts a new check.
- It takes 0.8 to 1.2 ms on the desktop, only when an item or furniture moves. Not measured on the Christmas laptop.
- `itemsInSight.test.ts` alone would not notice a `RoomScene` that ignores the result; the two E2E tests look at the real picture. This was judged by reading, the deliberate breakages were not repeated.

### Suggestions (non-blocking)

- **N1. A fourth tile** – "Fixes" said that only three tiles are covered. When the belt is full, (7, 6) is covered, too. The game already draws it correctly and `itemsInSight.test.ts` checks it, so only the sentence was wrong. **Corrected above.** The E2E test still looks at three tiles only, which is enough.

### For the playtest

- Is it clear from the sofa that an outlined parcel lies behind the furniture and not on it? Look also when the table is full: the parcel is then drawn over the ones on the table.
