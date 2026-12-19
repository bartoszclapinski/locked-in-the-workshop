# Review 014: Adventure, from room to room (S-31)

- Spec: `docs/specs/014-adventure.md`
- Plan: `docs/plans/014-adventure.md`
- Branch: `night/2026-12-19`. Assigned diff `270a87d..04061e6`; it also holds S-47, which has [its own review](013-light-picture.md), so this report judges `731919c..04061e6`
- Reviewer: agent `reviewer` (read-only, ran no tests); the main session ran the checks
- Date: 2026-12-19

## Verdict: ✅ no blocking issues

Ready for the playtest, but not `Done`: criterion 26 and the sofa part of criterion 24 need Bartosz and the family.

## Results

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 86 files / 1890 tests passed.
- `npm run test:e2e`: ✅ 94 of 94 passed (Chromium, one full run, 10.3 minutes).

Both ran on `04061e6`, on the desktop. Nothing ran on the laptop, the TV or real phones.

## Acceptance criteria

"Yes" means: the code does it and a test asserts it. The reviewer judged this by reading; the runs are above.

Short names: **ADV** = `src/server/adventure.test.ts`, **NEXT** = `src/shared/game/nextRoom.test.ts`, **FILE** = `src/server/adventureFile.test.ts`, **E2E** = `tests/e2e/adventure.spec.ts`.

| #   | Criterion                           | Test(s)                                                            | Met?                                                    |
| --- | ----------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------- |
| 1   | `content/` is the Packing Room      | `content/adventure.test.ts`, FILE 23, `safe.test.ts`               | Yes                                                     |
| 2   | Mistakes in the list                | `src/shared/rooms/adventure.test.ts`, FILE 44–77, `main.test.ts`   | Yes                                                     |
| 3   | A second room only by the list      | FILE 27, ADV 94                                                    | Yes                                                     |
| 4   | The second room opens within 1 s    | NEXT 104, ADV 122, E2E 87                                          | Yes                                                     |
| 5   | Nothing is left of the first room   | NEXT 104, ADV 101                                                  | Yes                                                     |
| 6   | Nothing is left in the picture      | `roomSlides.test.ts` 42, E2E 102                                   | Yes; the first 130 ms only in the unit test             |
| 7   | The first message is shown          | `phoneModel.test.ts`, `phoneSession.test.ts`                       | Yes                                                     |
| 8   | Players, elves, order and host stay | NEXT 104 and 125, ADV 122                                          | Yes; with 6 players the test checks only the tiles (N4) |
| 9   | Who has the button                  | NEXT 152, `phoneModel.test.ts`, E2E 74 and 127                     | Yes                                                     |
| 10  | Refused requests to go on           | NEXT 131–150, ADV 177                                              | Yes                                                     |
| 11  | No playing again before the end     | `playAgain.test.ts`, ADV 193                                       | Yes                                                     |
| 12  | Two quick taps                      | NEXT 148, ADV 206, E2E 87                                          | Yes                                                     |
| 13  | Return to the second room           | NEXT 160–181, ADV 225                                              | Yes; "nearest free tile" only in the unit test          |
| 14  | Reload of the TV or a phone         | ADV 241                                                            | Yes                                                     |
| 15  | Nobody new between rooms            | ADV 262                                                            | Yes                                                     |
| 16  | `03:20` and `06:01`                 | NEXT 185, `tvView.test.ts`, `doneView.test.ts`                     | Yes, as a chain of three unit tests                     |
| 17  | The break does not count            | NEXT 185                                                           | Yes                                                     |
| 18  | No total in the first room          | `tvView.test.ts`, `doneView.test.ts`                               | Yes                                                     |
| 19  | The end of the adventure            | `doneView.test.ts`, ADV 144, E2E 140                               | Yes                                                     |
| 20  | Playing again from the first room   | `playAgain.test.ts`, ADV 149, E2E 153                              | Yes                                                     |
| 21  | One room looks as today             | `safe.spec.ts` and `safe.test.ts` (not edited), `doneView.test.ts` | Yes                                                     |
| 22  | Everybody gone for 10 minutes       | ADV 270; unit: `lobby.test.ts`, `gameState.test.ts`                | Yes                                                     |
| 23  | Nothing of later rooms is sent      | ADV 298                                                            | Yes (see N3)                                            |
| 24  | The card fits                       | `doneLayout.test.ts`                                               | Yes; easy to read from the sofa: **open**, playtest     |
| 25  | The phone fits                      | `card-layout.spec.ts` 296                                          | Yes                                                     |
| 26  | Understood without help             | –                                                                  | **Open**, playtest                                      |

## Blocking issues

None. The reviewer traced two requests at once, a return to a later room, everybody gone, old state on the phone and the TV, and what is sent about later rooms, and found no bug.

## Suggestions (non-blocking)

- **N1. The status in `README.md:8` was old** – it said that the room cannot be finished. Older than S-31, but it contradicted the new paragraph "From room to room". **Fixed** after this review.
- **N2. The host who returns** – `docs/product/GDD.md`, section 3, said that the role comes back only before Start. The code (`hostOf` in `src/shared/lobby/lobby.ts`) and the spec give it back also later, and now this decides who opens the next room. **Fixed** after this review.
- **N3. The test of secrets looks only for texts** – `src/server/adventure.test.ts:298`. It finds ids, flags, codes and texts, as criterion 23 asks, but would not notice sizes or tiles of a later room. The views send nothing of the kind.
  Fix: also check that every `tvView` of the first room has its id and exactly the expected fields. **Open**.
- **N4. Criterion 8 with 6 players** – `src/shared/game/nextRoom.test.ts:125` checks only the tiles. Names, order and host cannot change, because `nextRoom` returns only a `GameState`; with 2 players they are checked over the network.
  Fix: an integration test with six players that compares `players` and `hostId`. **Open**.

## Checklist, scope and deviations

- The [checklist](../sdlc/REVIEW_CHECKLIST.md) is met, except what only the playtest can show.
- No existing test was weakened or skipped: whole views and states got the new fields, and `card-layout.spec.ts` keeps its old limits.
- Nothing outside the scope. The line `Test adventure: …` in the console is not in the spec, but in the plan and the night log.
- One deviation, described in the plan and the night log: the test of a return uses another player and room, so that it can fail.
