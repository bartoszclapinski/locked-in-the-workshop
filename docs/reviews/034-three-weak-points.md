# Review 034: Three weak points before the playtest (S-50)

- Spec: `docs/specs/034-three-weak-points.md`
- Plan: `docs/plans/034-three-weak-points.md`
- Branch: `night/2026-12-21`, diff `2578751..a409e58`
- Reviewer: agent `reviewer` (read-only); the main session read the core code again, fixed S1 and S2 and wrote this report
- Date: 2026-12-21

> **Spoilers** for the Toy Workshop, the Gingerbread Kitchen and the Rune Library.

## Verdict: ✅ done, no blocking issues

The code follows the spec and the plan. Criteria 20–22 can only be checked in the playtest. Two of three small suggestions were fixed together with this report, only in tests; the third is a question for the playtest.

## Results

- **`npm run check` on `a409e58`: ✅** lint, typecheck, Vitest 172 files / 11049 tests; run by the reviewer.
- **E2E on `a409e58`: ✅** `double-tap.spec.ts`, `items.spec.ts` and `safe.spec.ts`, 12 of 12. The whole suite was **not** run in this review; the implementation phase reports 151 of 151 (night log).
- **Picture:** the main session looked at one picture of the real TV page (1280×720, Normal, two elves, nothing done). The four bands, the bare floor between them and the three shapes are clear.
- **After the fixes:** see "Fixed with this report".

## Acceptance criteria

"Kitchen", "library", "toy" and "tower" are the test files of these rooms in `content/rooms/`.

| #   | Criterion                                        | Test or evidence                                                                 | Met?                      |
| --- | ------------------------------------------------ | -------------------------------------------------------------------------------- | ------------------------- |
| 1   | Four bands, from the star to the moon            | kitchen, `objectShapes.test.ts`, `double-tap.spec.ts`                            | Yes                       |
| 2   | Bands do not touch, false rows cross bare floor  | `objectShapes.test.ts`                                                           | Yes                       |
| 3   | Contrast of at least 2                           | `trayShapes.test.ts`; picture                                                    | Yes                       |
| 4   | The same with any icing, baked, 2 and 6 players  | kitchen, `trayShapes.test.ts`                                                    | Yes                       |
| 5   | Under cookies and elves, all controls as before  | kitchen, `objectShapes.test.ts`; the Magnifier had no test (S1)                  | Yes, tested since the fix |
| 6   | Cookies at least 75 % visible, shapes clear      | `objectShapes.test.ts` (unchanged); picture, without icing                       | Yes                       |
| 7   | Other rooms unchanged                            | `roomPictures.test.ts`, existing picture tests                                   | Yes                       |
| 8   | Ignored under 500 ms, works at 500 ms            | `doubleTap.test.ts`, `action.test.ts` (WebSocket)                                | Yes                       |
| 9   | Every kind of Action                             | `deeds.test.ts`, `reduceGame.test.ts`, `light.test.ts`, `waitingPlaces.test.ts`  | Yes                       |
| 10  | An ignored tap does not start the time again     | `doubleTap.test.ts`                                                              | Yes                       |
| 11  | Two players: both count                          | `doubleTap.test.ts`, `action.test.ts` (WebSocket)                                | Yes                       |
| 12  | A step ends the time, a blocked one does not     | `doubleTap.test.ts`                                                              | Yes                       |
| 13  | Toy Workshop                                     | toy                                                                              | Yes                       |
| 14  | Gingerbread Kitchen                              | kitchen (all 12 cookies and the oven), `double-tap.spec.ts`                      | Yes                       |
| 15  | Five slow presses, one double tap                | library, tower                                                                   | Yes                       |
| 16  | Return after a lost connection, new room or game | `doubleTap.test.ts`                                                              | Yes                       |
| 17  | Existing playthroughs                            | `npm run check`; E2E replays of the rooms: only the run of the implementation    | Yes                       |
| 18  | The new message, nothing else changes            | library (every elf, three books, all levels, both languages; `book3` separately) | Yes                       |
| 19  | The old sentence is gone                         | library                                                                          | Yes                       |
| 20  | The group sees the same three cookies            | –                                                                                | **Open**, playtest        |
| 21  | Nobody complains about Action                    | –                                                                                | **Open**, playtest        |
| 22  | The group tries the other books                  | –                                                                                | **Open**, playtest        |

## Blocking issues

None.

## Suggestions (non-blocking)

- **S1. The Magnifier was not tested on the bands** (`content/rooms/gingerbread-kitchen.test.ts`), although criterion 5 names it. **Fixed:** on every tile of a band it does the same as in a copy of the room without bands.
- **S2. A helper for tests added a listener for every press** (`src/server/testPlayers.ts`, `send`). A press that changes no view gets no answer, so the listeners added up and Node warned about a possible leak. **Fixed:** one listener for each phone. The pause is counted as before. It still starts at the first message after the press, which can be about another player; on a very busy computer a test could therefore still press too early.
- **S3. X and then Action within half a second does nothing** (`src/shared/game/reduceGame.ts:79`). This is what the spec says, and it is in the night log. A child who closes a card at once and presses again could feel a dead button. **Left for the playtest** (criterion 21). If it annoys anybody: `closePanel` also calls `withoutLastAction`, and one test changes.

### Fixed with this report

- `npm run check`: ✅ lint, typecheck, Vitest 172 files / 11052 tests.
- The E2E suite was not repeated: only a unit test and a helper for the WebSocket tests changed.
- Node still prints the listener warning for `familyAdventure.test.ts`: `rawFrames` listens once for every room of the adventure. This is harmless, and that code is not part of this story, so it stays.
- The reviewer did not see these fixes.

## Logic

- **Time:** the server passes a clock that only goes forward. The time is kept for each player alone, so two phones cannot block each other.
- **Lost phones, new rooms, saves:** the time is dropped with the connection and in every new room, and it is not in the saved game, so old saves work.
- **Private data:** the time is in no view. The TV gets only the place and the look of a band, not which row is the first one.

## Checklist

- **Compliance:** nothing outside the scope; the plan is ticked off and the deviations are in the night log.
- **Architecture:** `src/shared/` imports nothing new, the rule is in one place of `reduceGame`, there is no new message in the protocol, and the drawing code does not know the room.
- **Quality:** no skipped test, no dead code, no `console.log`. The reviewer read all changed old tests: they got pauses, and none became weaker.
- **Player:** the new sentence is in both languages; no text is in the code.

## Not checked

- The whole E2E suite, and the breakages by hand from the plan.
- Pictures with icing, after the baking and with six elves; the implementation phase looked at such pictures.
- The one failure of the Boiler Room from the night log. It did not come back in this review.
- A real TV, real phones and real Wi‑Fi.
