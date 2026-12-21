# Review 028: Letter Sorting Room (S-42)

- Spec: `docs/specs/028-letter-sorting-room.md`
- Plan: `docs/plans/028-letter-sorting-room.md`
- Branch: `night/2026-12-20`, diff `6347061..8c39e6a`; N1 and N6 are fixed in `005b6df`
- Reviewer: agent `reviewer` (read-only); the main session ran the checks, fixed N1 and N6 and wrote this report
- Date: 2026-12-21

> **Spoilers.** The sections "Suggestions" and "Puzzle" give parts of the solution away.

## Verdict: ✅ no blocking issues

Criteria 1–18 are met. Criteria 19–20 are the playtest.

## Results

- **First `npm run check` on `8c39e6a`: ❌ red.** Lint and typecheck were clean, Vitest 6999 of 7000. "is completed by every choice of elves" on Hard ran into the limit of 5 s (5.3 s) while the reviewer agent was working on the same computer. Alone the test takes 1.5–1.8 s (three runs). See N7.
- **With the fix of N1, the three parts of `check` run separately: ✅** lint, typecheck, Vitest 156 files / 7000 tests. Vitest ran with nothing else beside it.
- **`adventure-start.spec.ts` and `card-layout.spec.ts`: ✅** 14 of 14, on `8c39e6a`.
- **`adventure-end.spec.ts`: ✅** with the fix of N1, 2.6 minutes. Its first run failed with missing trace files, because the reviewer had started Playwright at the same time and both use `test-results/`. No assertion of the game failed.
- The rest of the E2E suite was not repeated. The night log of the implementation reports 140 of 140.

## Acceptance criteria

**room** = `content/rooms/letter-sorting-room.test.ts`, **server** = `src/server/letterSortingRoom.test.ts`, **family** = `src/server/familyAdventure.test.ts`.

| #      | Test(s)                                                                                                   | Met?                                     |
| ------ | --------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 1      | `content/adventure.test.ts`; `src/server/adventureFile.test.ts`                                           | Yes                                      |
| 2      | family (map, same elves and level, all rooms solved); `adventure-start.spec.ts`, `adventure-end.spec.ts`  | Yes                                      |
| 3      | family, "a saved game of the family", on 3 levels                                                         | Yes                                      |
| 4      | `objects.test.ts` "a cabinet of drawers"; `protocol.test.ts` (the signs and the refusals)                 | Yes                                      |
| 5      | room: 8 drawers × 6 elves × 3 levels, the whole state compared except the messages                        | Yes                                      |
| 6      | room, "after the letter show it again or only say a message"                                              | Yes                                      |
| 7      | room, "the clues about the drawer"; the texts also read by the reviewer                                   | Yes; see N2 for the wording on Hard      |
| 8      | room, "is completed by %i players with the seed %i": 5 sizes × 5 seeds × 3 levels                         | Yes                                      |
| 9      | `content/rooms/rooms.test.ts`; room, "is completed by every choice of elves" (57 × 3 levels)              | Yes                                      |
| 10     | room, the table `ALL_STATES`: the elf with the skill, the others, and a group without this elf, pl and en | Yes                                      |
| 11     | room, "the door"                                                                                          | Yes                                      |
| 12     | room, "the pedals": too few, enough and stays on, one second late                                         | Yes                                      |
| 13     | room, "Hard": names and colors, pictures of helpers, 200 seeds without a 7                                | Yes                                      |
| 14     | room: the tables of texts are written by hand for every level                                             | Yes                                      |
| 15     | `objectShapes.test.ts` "a cabinet of drawers"                                                             | Yes; the look itself is for the playtest |
| 16     | `card-layout.spec.ts`                                                                                     | Yes                                      |
| 17     | server, "is completed and tells no secrets", on 3 levels                                                  | Yes                                      |
| 18     | `adventure-end.spec.ts`                                                                                   | Yes                                      |
| 19, 20 | –                                                                                                         | **Open**, playtest                       |

## Blocking issues

None.

## Suggestions (non-blocking)

- **N1. The Packing Room could lose its window – fixed.** `windowShapes` in `src/client/tv/wallDecor.ts` left the window out behind anything standing, also behind the crate that the Strongman can push to (0, 5). The window then vanished at the next drawing of the room (the safe or the door opens, the TV page is reloaded). Now only a cabinet of `drawers` takes the window away. The test was changed first and was red.
- **N2. A clue on Hard can be misread – open, Bartosz decides.** `letter-sorting-room.json:2098`, „Nie na końcu rzędu.”: a child may take one end for the beginning of the row, and then two drawers fit. „Nie na żadnym końcu rzędu.” / “Not at either end of a row.” is clear. A wrong drawer costs nothing.
- **N3. „Drzwi stoją.” is odd Polish – open, Bartosz decides.** `letter-sorting-room.json:202, 1789, 2266`. „Drzwi ani drgną.” is closer to "The door does not move".
- **N4. On Hard nothing leads back to the runes for the last digit – open, playtest.** It follows the spec. Watch whether the family gets stuck there.
- **N5. Two sentences of the night log were wrong.** `src/shared/protocol.ts:141` does refuse `drawers` without a sign (the plan and `PROTOCOL.md` say so), and another room of the family did change (N1). Corrected in the review section of the log.
- **N6. A wrong comment in the solver – fixed.** `tilesFor` in `content/rooms/testLetterSortingRoom.ts` reads the room file, not what the TV shows.
- **N7. Tests near the limit of 5 s on a busy computer – open.** "is completed by every choice of elves" plays 57 games in one test, here and in four other rooms. It can fail when something else uses the processor. A limit of its own for these tests would help; left out here because it concerns five rooms.

## Puzzle

Checked against the room file: on Normal and Hard the three clues fit exactly one drawer, and on Easy the runes name it. Every digit can be reached on its level. No dead end was found: no flag is cleared, nothing is carried or pushed, and a wrong drawer changes nothing. Polish and English say the same.

## Checklist, scope and deviations

- The [checklist](../sdlc/REVIEW_CHECKLIST.md) is met: `src/shared/` stays pure, the TV gets no clue, digit or code, the room is data, the texts exist in both languages, no test is skipped, `v` stays `0`.
- Losing a player on a pedal or while reading the letter is tested by the rules, not with a real WebSocket.
- Nothing outside the scope except the side effect of N1. No new dependency, no ADR needed. The deviations in the night log are accepted.

## Not checked

- The cabinets, the mitten and the open drawer on a real TV; the implementer saw them only as an SVG.
- The deliberate breakages of the implementation were not repeated.
- Real phones and the Christmas laptop.
