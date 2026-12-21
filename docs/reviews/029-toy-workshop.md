# Review 029: Toy Workshop (S-43)

- Spec: `docs/specs/029-toy-workshop.md`
- Plan: `docs/plans/029-toy-workshop.md`
- Branch: `night/2026-12-20`, diff `c279cce..5cc1f03`; N1 and N3–N5 are fixed in the commit after it
- Reviewer: agent `reviewer` (read-only); the main session ran the checks, made the small fixes and wrote this report
- Date: 2026-12-21

> **Spoilers.** The sections "Suggestions" and "Puzzle" give parts of the solution away.

## Verdict: ✅ no blocking issues

Criteria 1–20 are met. Criteria 21–22 are the playtest.

## Results

- **`npm run check` on `5cc1f03`: ✅** lint, typecheck, Vitest 158 files / 7723 tests.
- **`npm run test:e2e`: ✅** 142 of 142 in 30.4 minutes, with the game built from `5cc1f03`.
- **With the fixes: ✅** lint, typecheck and Vitest run separately (158 files / 7724 tests, one new), and `adventure-end.spec.ts`, which plays this room. The rest of the E2E suite was not repeated; the only change of the game is the picture of one toy.

## Acceptance criteria

**room** = `content/rooms/toy-workshop.test.ts`, **server** = `src/server/toyWorkshop.test.ts`, **family** = `src/server/familyAdventure.test.ts`.

| #      | Test(s)                                                                                                                                                                                           | Met?                                                      |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| 1      | `content/adventure.test.ts`; `src/server/adventureFile.test.ts` "is three rooms on the ground floor, …" on 3 levels                                                                               | Yes                                                       |
| 2      | family "goes through all its rooms with the same elves on the same level…"; `factoryLayout.test.ts` "the map of the family has seven rooms…"; `adventure-middle.spec.ts`, `adventure-end.spec.ts` | Yes; the whole adventure is played on Easy only           |
| 3      | family "plays on in the Toy Workshop after the Letter Sorting Room", "plays on in Santa's Bedroom after the Toy Workshop", on 3 levels                                                            | Yes                                                       |
| 4      | `objects.test.ts` "a big toy"; `protocol.test.ts` (four signs, refusals)                                                                                                                          | Yes                                                       |
| 5      | room "does what the spec says after every press in every state that can be reached"; "the repairs"                                                                                                | Yes                                                       |
| 6      | room "ends with the concert after the last note, and not earlier"                                                                                                                                 | Yes                                                       |
| 7      | room "comes back from the $wrong after $i right notes"                                                                                                                                            | Yes                                                       |
| 8      | the same tests on Hard; "looks like a right one on the TV and on every phone"                                                                                                                     | Yes, with the exception decided in question 1 of the plan |
| 9      | room "is not disturbed by a second press…"                                                                                                                                                        | Yes; see N2                                               |
| 10     | room "fit together only the melody of the spec", "leave at least two melodies without any one of them"; the texts also read by the reviewer                                                       | Yes                                                       |
| 11     | room "is completed by %i players with the seed %i…": 5 sizes × 5 seeds × 3 levels; "…who play one wrong note"                                                                                     | Yes                                                       |
| 12     | `content/rooms/rooms.test.ts`; room "is completed by every choice of elves" (57 × 3 levels)                                                                                                       | Yes                                                       |
| 13     | room, the table `ALL_STATES`: the elf with the skill, the others, and a group without this elf, pl and en                                                                                         | Yes                                                       |
| 14     | room "the door on %s"                                                                                                                                                                             | Yes                                                       |
| 15     | room "Hard": names, colors, helpers, 200 seeds without a 9                                                                                                                                        | Yes                                                       |
| 16     | room: the tables of texts are written by hand for every level                                                                                                                                     | Yes                                                       |
| 17     | `objectShapes.test.ts` "a toy", "the toys of the Toy Workshop"                                                                                                                                    | Yes; the look itself is for the playtest                  |
| 18     | `card-layout.spec.ts`; the color of the digit in `adventure-end.spec.ts`                                                                                                                          | Yes                                                       |
| 19     | server "is completed after a wrong note and tells no secrets", on 3 levels; room, the views with and without `mistake`                                                                            | Yes                                                       |
| 20     | `adventure-end.spec.ts` "two players go from the Toy Workshop to the end of the story, and start again"                                                                                           | Yes                                                       |
| 21, 22 | –                                                                                                                                                                                                 | **Open**, playtest                                        |

## Blocking issues

None.

## Suggestions (non-blocking)

- **N1. The TV showed sticks on a drum that "has no sticks" – fixed.** `src/client/tv/toyShapes.ts` always drew two sticks, while the close-up says „Bęben nie ma pałeczek.” The spec asks only for the red drum, its skin and the zigzag. The sticks are gone from the picture, also after the repair, because the shape of a toy does not know about it. A test was written first and was red. **Open for Bartosz:** the duck shows its key while it is said to be missing, but there the spec asks for the key. The train has all its wheels in the picture.
- **N2. A double tap hides the message that matters – open, Bartosz decides.** `use` in `src/shared/game/reduceGame.ts` has no guard against a double tap, and a new message replaces the old one. After a right note, "that was the third note" is replaced at once by "this toy has just played", and the phone is the only place that shows the progress. After a wrong note on Normal the player does not read that the melody starts again; when the wrong toy is the duck, the second tap even plays the first note. Nobody gets stuck, and criterion 9 is met. Ignoring the second tap would change the engine for all rooms, so it is not a part of this story. Watch it in the playtest.
- **N3. `src/server/README.md` said that the new test uses `familyRooms` – fixed.** It uses `onOneFloor`.
- **N4. Old wording after the E2E split – fixed.** Two sentences of `tests/e2e/README.md` and the comment at the top of `adventure-start.spec.ts`.
- **N5. `GDD.md` said that a playing toy is "not only heard" – fixed.** There is no sound yet (S-26).

## Puzzle

The reviewer walked through all states of the melody with the real engine and room file. The concert can be reached from every one of them: Easy 23 of 23, Normal 21 of 21, Hard 69 of 69, with 2 and with 6 elves. A player who leaves in the middle of the melody, with or without coming back, takes nothing away: notes and repairs stay, and a missing skill passes to everybody. Polish and English say the same, and the names match the glossary.

## Checklist, scope and deviations

- The [checklist](../sdlc/REVIEW_CHECKLIST.md) is met: `src/shared/` stays pure, the TV gets no clue, digit or progress of the melody, the room is data, the texts exist in both languages, no test is skipped, `v` stays `0`.
- Losing a player in the middle of the melody is tested by the rules, not with a real WebSocket.
- Nothing outside the scope. No new dependency, no ADR needed. The deviations in the night log are accepted.

## Not checked

- The toys on a real TV and the cards on real phones. The four toys, with the drum without sticks, were looked at only as a picture drawn from the same shapes; they are easy to tell apart there.
- The deliberate breakages of the implementation were not repeated.
