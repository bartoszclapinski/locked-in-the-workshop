# Review 015: Factory map on the TV between rooms (S-32)

- Spec: `docs/specs/015-factory-map.md`
- Plan: `docs/plans/015-factory-map.md`
- Branch: `night/2026-12-19`, diff `f657c0d..01e769f`
- Reviewer: agent `reviewer` (read-only); it also ran the checks
- Date: 2026-12-19

## Verdict: ✅ no blocking issues

Ready for the playtest, but not `Done`: criterion 22 needs Bartosz and the family.

## Results

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 90 files / 2119 tests passed.
- `npm run test:e2e`: ✅ 95 of 95 passed (Chromium, one full run, 10.5 minutes).

Both ran on `01e769f`, on the desktop. After the two small fixes below (a unit test and the README), `npm run check` was run again and is green;
the E2E tests were not repeated, because no game code changed. Nothing ran on the laptop, the TV or real phones.

## Acceptance criteria

"Yes" means: the code does it and a test asserts it, unless the note says otherwise.

Short names: **ADV** = `src/server/adventure.test.ts`, **NEXT** = `src/shared/game/nextRoom.test.ts`, **FILE** = `src/server/adventureFile.test.ts`,
**LAYOUT** = `src/client/tv/factoryLayout.test.ts`, **WALK** = `src/client/tv/factoryWalk.test.ts`, **E2E** = `tests/e2e/adventure.spec.ts`.
Criteria are numbered as in the [spec](../specs/015-factory-map.md).

| #   | Test(s)                                            | Met?                                                                                   |
| --- | -------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 1   | `content/adventure.test.ts`, FILE                  | Yes                                                                                    |
| 2   | `src/shared/rooms/adventure.test.ts`, FILE         | Yes                                                                                    |
| 3   | FILE, ADV                                          | Yes                                                                                    |
| 4   | NEXT (5999 and 6000 ms), ADV, E2E                  | Yes; ±0.5 s is proven with a walk of 600 ms, the real 6 s only within 5–7.5 s          |
| 5   | `reduceGame.test.ts`, ADV                          | Yes                                                                                    |
| 6   | NEXT, `playAgain.test.ts`, ADV                     | Yes                                                                                    |
| 7   | E2E, `phoneModel.test.ts`, ADV                     | Yes                                                                                    |
| 8   | NEXT                                               | Yes                                                                                    |
| 9   | `safe.test.ts`, `safe.spec.ts`, `doneView.test.ts` | Yes for a game with one room; the S-31 tests changed as criterion 4 asks, see the plan |
| 10  | `tvMap.test.ts`, `factoryView.test.ts`, E2E        | Yes                                                                                    |
| 11  | WALK                                               | Yes (see N1)                                                                           |
| 12  | WALK (120 maps, every 10 ms)                       | Yes                                                                                    |
| 13  | LAYOUT (ten rooms, both languages, 1–6 elves)      | Yes, with the font widths of this desktop; another font could cut a name with "…"      |
| 14  | `gameState.test.ts`, WALK, ADV                     | Yes (see N2)                                                                           |
| 15  | E2E, WALK                                          | Yes                                                                                    |
| 16  | – (code read: `FactoryScene.update`)               | Yes, by reading: in a normal frame only the position of the group changes              |
| 17  | ADV                                                | Yes                                                                                    |
| 18  | NEXT, ADV                                          | Yes                                                                                    |
| 19  | ADV                                                | Yes                                                                                    |
| 20  | ADV                                                | Yes; `welcome` is left out of the search because of its random token                   |
| 21  | `card-layout.spec.ts`                              | Yes                                                                                    |
| 22  | –                                                  | **Open**, playtest                                                                     |

## Blocking issues

None. The reviewer traced the order of ending seats and ending the walk in `Hub.tick`, two quick requests, a lost host, everybody gone, a restart
of the server, a TV without connection and what is sent about later rooms, and found no bug.

## Suggestions (non-blocking)

- **N1. The hole in the ceiling above the ladder was not tested** – `src/client/tv/factoryLayout.ts`, `slabOf`. With the hole on the wrong side the elves would
  go through a solid floor and all tests would stay green. The code was correct. **Fixed** after this review: one more check in LAYOUT; it fails when the side is swapped on purpose.
- **N2. The dimming of a napping elf is not tested in the picture** – `src/client/tv/FactoryScene.ts`, `drawGroup`. The tests see only the view and `data-connected`.
  Fix: in the second E2E test check with `countAllPixels` that the full color of the absent elf is not on the map. **Open**.
- **N3. A broken sentence in `README.md`**, "From room to room": a comma was missing. **Fixed** after this review.
- **N4. S-27 "Route to the sleigh between rooms (thumbnails)"** is still `Todo` in the backlog, and `docs/product/VISION.md` still lists that screen, while the GDD
  now says map of the factory. Somebody could plan a second screen between rooms. A decision for Bartosz: close S-27 or narrow it to the thumbnails. **Open**.

## Checklist, scope and deviations

- The [checklist](../sdlc/REVIEW_CHECKLIST.md) is met, except what only the playtest can show.
- `src/shared/` imports nothing from the server, the client, Node or Phaser. The map sends the TV names, the number of the next room and the elves, but no ids and no player names.
- No test is skipped. Nothing outside the scope. The deviations are described in the night log.
- Not covered by an integration or E2E test: a walk with six players. The geometry is tested for 1–6 elves.
- Not checked: the walk in motion, smoothness on the laptop, reading from the sofa.
