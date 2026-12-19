# Review 018: Pressure plates (S-35)

- Spec: `docs/specs/018-pressure-plates.md`
- Plan: `docs/plans/018-pressure-plates.md`
- Branch: `night/2026-12-19`, diff `7d17caf..5f003ce`
- Reviewer: agent `reviewer` (read-only); the main session ran the full checks, read `src/shared/game/plates.ts` and fixed small suggestions
- Date: 2026-12-20

## Verdict: ✅ no blocking issues

Ready for the playtest, but not `Done`: criterion 32 and the look in criterion 21 need Bartosz and the family.

## Results

On `5f003ce`, the reviewed code:

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 104 files / 3321 tests passed.
- `npm run test:e2e`: ✅ 105 of 105 passed (Chromium, one full run, 12 minutes).

After the small fixes S1, S4 and S5 below (`fb556a3`):

- `npm run check`: ✅ green, 104 files / 3324 tests.
- E2E: only `plates.spec.ts` was repeated, 3 of 3 passed.

Everything ran on the desktop. Nothing ran on the laptop, the TV or real phones.

## Acceptance criteria

Criteria are numbered as in the [spec](../specs/018-pressure-plates.md).

Short names: **GAME** = `src/shared/game/plates.test.ts`, **FILE** = `src/shared/rooms/plates.test.ts`, **SRV** = `src/server/plates.test.ts`,
**ROOMS** = `src/server/plateRooms.test.ts`, **E2E** = `tests/e2e/plates.spec.ts`.

| #     | Test(s)                                                                                | Met?                                                                                                            |
| ----- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 1–7   | GAME                                                                                   | Yes                                                                                                             |
| 8     | SRV                                                                                    | Yes, real connections and then silence                                                                          |
| 9     | GAME, ROOMS                                                                            | Yes, 2 to 6 elves                                                                                               |
| 10    | GAME, SRV                                                                              | Yes                                                                                                             |
| 11–16 | GAME                                                                                   | Yes                                                                                                             |
| 17    | `src/shared/game/nextRoom.test.ts`, `src/shared/game/playAgain.test.ts`                | Yes                                                                                                             |
| 18    | the playthroughs from before, `src/server/adventure.test.ts`                           | Yes, these files are not in the diff                                                                            |
| 19    | FILE, `src/server/roomFile.test.ts`                                                    | Yes, every mistake                                                                                              |
| 20    | FILE, ROOMS                                                                            | Yes                                                                                                             |
| 21    | `src/client/tv/plateShapes.test.ts`, E2E                                               | Yes for the states and elves over plates; furniture over plates has no test of its own; **look open**, playtest |
| 22    | `src/client/tv/plateLines.test.ts`, E2E                                                | Yes                                                                                                             |
| 23    | `src/client/tv/plateLinesLayout.test.ts`, E2E                                          | Yes                                                                                                             |
| 24    | GAME, `src/client/phone/phoneScreens.test.ts`, `src/client/phone/strings.test.ts`, E2E | Yes                                                                                                             |
| 25    | `src/shared/game/phoneView.test.ts`, `src/client/phone/phoneScreens.test.ts`, GAME     | Yes                                                                                                             |
| 26    | `tests/e2e/card-layout.spec.ts`                                                        | Yes                                                                                                             |
| 27    | SRV                                                                                    | Yes, every message of a whole game on 3 levels                                                                  |
| 28    | SRV                                                                                    | Yes                                                                                                             |
| 29    | E2E                                                                                    | Yes                                                                                                             |
| 30    | ROOMS                                                                                  | Yes, 2 to 6 players on every level                                                                              |
| 31    | `content/adventure.test.ts`                                                            | Yes, not in the diff                                                                                            |
| 32    | –                                                                                      | **Open**, playtest                                                                                              |

## Blocking issues

None. Traced by hand without finding a bug: two phones at once, a hold that is broken and started again (there is no timer per hold that could fire late), the number of elves changing
during a hold, the last player left, an unnoticed reconnect, the end of a room, the next room, playing again, and pushing onto a plate.

## Suggestions (non-blocking)

- **S1. A group with the id `constructor` or `toString` loaded, and then the server threw an error when the room opened** – `src/shared/game/plates.ts`. The id was looked up in a plain object, which has these names by itself.
  Confirmed with a test that failed first. **Fixed**: only own keys count. `movedTiles[object.id]` in `src/shared/rooms/placedRoom.ts` has the same older pattern (reported by the reviewer, not tried); **open**, outside this story.
- **S2. The test of all rooms does not see a crate that closes the way to a plate** – `platesOutOfReach` in `src/shared/game/testFloor.ts`, used by `content/rooms/rooms.test.ts`. It knows only the starting tiles of objects. The search through all
  positions of the crate exists only for the test adventure (ROOMS). No room of the family is affected. **Open**: move that search to `testFloor.ts` with the first room that has both a crate and plates.
- **S3. The E2E step "same time" could fail on a slow machine** – `tests/e2e/plates.spec.ts:145`. If the two taps reach the server more than 1 second apart, the test fails without a second try. Suspected; both runs today were green. **Open**.
- **S4. In a wide room the lines can cover the floor** – `src/client/tv/plateLinesLayout.ts:22`. Calculated for a room of 20×8 tiles of 72 px, not seen; the spec asks only for 16×12. **Fixed** with a sentence in `content/rooms/README.md`; the layout did not change.
- **S5. Two small text mistakes** – a broken comment in `src/shared/game/gameState.ts`, and `src/server/README.md` said "2 and 6 players" where the test plays 2 to 6. **Fixed**.

## Checklist, scope and deviations

- The [checklist](../sdlc/REVIEW_CHECKLIST.md) is met, except what only the playtest can show.
- Nothing outside the scope and no new dependency. The protocol got only the fields named in the spec, and no new message. No test is skipped.
- The TV gets the tiles, states and progress of a group, not its id, flag, message or the table of needed plates.
- Steps 2 and 5–8 of the plan were not seen failing first; the night log says so.
- For S-41 (saving): the times of plates come from a clock that starts again with the server, so a save must leave out `plates`, as the spec says.
- Not checked: the mutation results of the implementation in the night log. The reviewer read the documents, strings and CSS only as diffs, partly cut short.
