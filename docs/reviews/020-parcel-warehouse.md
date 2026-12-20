# Review 020: Parcel Warehouse (S-37)

- Spec: `docs/specs/020-parcel-warehouse.md`
- Plan: `docs/plans/020-parcel-warehouse.md`
- Branch: `night/2026-12-19`, diff `f3e4a02..61c14ed`
- Reviewer: agent `reviewer` (read-only, judged by reading); the main session ran the checks and confirmed B1 with a measurement
- Date: 2026-12-20

> **Spoilers.** "Blocking issues" names furniture and tiles. The rules of the parcels and the code are not given away here.

## Verdict: ⚠️ fixes needed, one blocking issue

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
