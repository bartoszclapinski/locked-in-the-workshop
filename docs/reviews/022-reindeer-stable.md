# Review 022: Reindeer Stable (S-39)

- Spec: `docs/specs/022-reindeer-stable.md`
- Plan: `docs/plans/022-reindeer-stable.md`
- Branch: `night/2026-12-19`, diff `08ffcbe..9b94611`
- Reviewer: agent `reviewer` (read-only, also ran targeted unit tests); the main session ran `npm run check` and two E2E files
- Date: 2026-12-20

> **No solution here.** This report names the objects only in general terms. The spec and the plan it links to do have spoilers.

## Verdict: ✅ no blocking issues

Criteria 1–22 are met. Criteria 23 and 24, and the look in 18, can only be judged in the playtest.

## Results

- `npm run check`: ✅ green on `9b94611` and again with the two small fixes below – lint and typecheck clean, Vitest 131 files / 4992 tests passed.
- `npm run test:e2e -- card-layout santas-bedroom`: ✅ 10 of 10 passed on `9b94611` (Chromium, 6.8 minutes). These are the two files that play or measure the new room.
- The full E2E suite was not repeated in this review. The night log of the implementation reports 116 of 116.
- Room file: the agent compared positions, signs, feed, digits, flags, code lengths and the texts in both languages with the spec by reading, on all three levels, and found no difference.

Everything ran on the desktop. Nothing ran on the laptop, the TV or real phones.

## Acceptance criteria

Criteria are numbered as in the spec.

Short names: **ROOM** = `content/rooms/reindeer-stable.test.ts`, **SRV** = `src/server/reindeerStable.test.ts`, **E2E** = `tests/e2e/santas-bedroom.spec.ts`.

| #      | Test(s)                                                                    | Met?                                                     |
| ------ | -------------------------------------------------------------------------- | -------------------------------------------------------- |
| 1      | `content/adventure.test.ts`, `src/server/adventureFile.test.ts`            | Yes                                                      |
| 2      | `src/server/familyAdventure.test.ts`, E2E                                  | Yes                                                      |
| 3, 4   | `src/shared/game/waitingPlaces.test.ts`                                    | Yes; a right and a wrong item get the same answer        |
| 5      | `src/shared/game/items.test.ts`                                            | Yes, it is unchanged and passes                          |
| 6      | `src/shared/rooms/waitingPlaces.test.ts`                                   | Yes, with the exact messages                             |
| 7      | ROOM                                                                       | Yes, 2 to 6 players with 5 seeds on every level          |
| 8      | `content/rooms/rooms.test.ts`, ROOM                                        | Yes, all 57 groups of elves                              |
| 9–16   | ROOM                                                                       | Yes; for 11 the agent also read the clues, for 16 see S5 |
| 17     | `src/client/tv/roomPictures.test.ts`, `src/client/tv/objectShapes.test.ts` | Yes                                                      |
| 18     | `src/client/tv/objectShapes.test.ts`                                       | Yes for the shapes; **look open**, playtest              |
| 19     | `src/client/tv/itemShapes.test.ts`, `content/rooms/itemsInSight.test.ts`   | Yes                                                      |
| 20     | `tests/e2e/card-layout.spec.ts`                                            | Yes                                                      |
| 21     | SRV, `src/shared/game/phoneView.test.ts`, `src/server/inspect.test.ts`     | Yes, but only together; see S1                           |
| 22     | E2E                                                                        | Yes                                                      |
| 23, 24 | –                                                                          | **Open**, playtest                                       |

## Blocking issues

None.

## Suggestions (non-blocking)

- **S1. One half of criterion 21 is tested only in general – open.** `src/server/reindeerStable.test.ts:134` checks which phone gets a clue, not when. A clue sent to the right elf without the Magnifier would pass there; the general rule is covered by the two other files in the table. Also check that a clue comes only inside an open close-up.
- **S2. One sentence of "Edge cases" in the spec is not true for one place – open, for Bartosz.** The plan and the night log describe it (plan, question 3). It does no harm. After Bartosz confirms the behavior, correct the sentence (`docs/specs/022-reindeer-stable.md`, the one about a fed reindeer) and add a short test.
- **S3. The length of a stall is not checked – documented with this report, check open.** `src/shared/rooms/objects.ts:163` accepts a `reindeer` with one or three tiles, but the drawing needs two. `content/rooms/README.md` now says that nothing checks it. A real check also changes the one-tile stalls of two tests.
- **S4. A helper that only repeated another one – fixed with this report.** `part` in `src/client/tv/reindeerShapes.ts` was the same as `sized`.
- **S5. The test of criterion 16 loses the player only where the bucket was picked up – open.** `content/rooms/reindeer-stable.test.ts:800`. Losing them in front of a stall would test more; the code path is the same.
- **S6. The test that signs stay free uses an elf with empty hands – open.** `src/client/tv/objectShapes.test.ts:513`. By the agent's calculation a carried bucket stays below the sign, too, but no test holds this.

## Edge cases that were checked

All by reading, together with the tests above:

- **Dead ends:** none found. A refused bucket stays in the hands, a dropped one lies where an elf can walk, nothing can be pushed, and wrong codes do not lock anything.
- **Two phones at once:** the server handles one action after another; a late code changes nothing.
- **Privacy:** the TV gets only the sign as a new field, and the view of the phones did not change. "Too early" does not tell whether the item was right.
- **Things that wait for each other:** chains, rings, a flag with two sources and a level that removes the source are handled. This closes S2 of [review 021](021-santas-bedroom.md). The conditions of rules and keypads are not part of this check, as the plan says.

## Checklist, scope and deviations

- The [checklist](../sdlc/REVIEW_CHECKLIST.md) is met, except the suggestions above and what only the playtest can show.
- `src/shared/` has no forbidden imports, no test is skipped, and no other room file changed.
- On Hard the "not for you" message does not say who can help. The spec wants this (criterion 15).
- The deviations in the night log are accepted. No new dependency and no new message; the new values are validated and described in `PROTOCOL.md`.

## Not checked

- The drawings: in this review nobody looked at them as pictures.
- The deliberate breakages of the night log; they were not repeated.
- The length of the room, reading from the sofa, and the Christmas laptop.
