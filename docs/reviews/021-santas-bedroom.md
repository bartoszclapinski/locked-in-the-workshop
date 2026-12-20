# Review 021: Santa's Bedroom and the ending of the story (S-38)

- Spec: `docs/specs/021-santas-bedroom.md`
- Plan: `docs/plans/021-santas-bedroom.md`
- Branch: `night/2026-12-19`, diff `4a09409..6a81686`
- Reviewer: agent `reviewer` (read-only, also ran targeted tests); the main session ran the full checks and compared the texts with the spec
- Date: 2026-12-20

> **No solution here.** This report names the objects only in general terms. The spec and the plan it links to do have spoilers.

## Verdict: ✅ no blocking issues

Criteria 1–29 are met. Criteria 30 and 31, and the looks in 19 and 26, can only be judged in the playtest.

## Results

On `6a81686`:

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 127 files / 4489 tests passed.
- `npm run test:e2e`: ✅ 115 of 115 passed (Chromium, one full run, 15.4 minutes).
- Texts: every text pair in the room file was compared with the tables of the spec by a throwaway script. Both languages match everywhere.

Everything ran on the desktop. Nothing ran on the laptop, the TV or real phones.

## Acceptance criteria

Criteria are numbered as in the spec.

Short names: **ROOM** = `content/rooms/santas-bedroom.test.ts`, **SRV** = `src/server/santasBedroom.test.ts`, **E2E** = `tests/e2e/santas-bedroom.spec.ts`, **END** = `tests/e2e/ending.spec.ts`.

| #     | Test(s)                                                                        | Met?                                                                   |
| ----- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| 1     | `content/adventure.test.ts`, `src/server/adventureFile.test.ts`                | Yes                                                                    |
| 2     | `src/server/familyAdventure.test.ts`, E2E                                      | Yes                                                                    |
| 3     | `src/client/tv/factoryLayout.test.ts`                                          | Yes, with the real list, in both languages                             |
| 4, 5  | `src/shared/game/waitingPlates.test.ts`                                        | Yes, to the millisecond at the limits                                  |
| 6     | both earlier `plates.test.ts` files                                            | Yes, they are unchanged and pass                                       |
| 7     | `src/shared/rooms/waitingPlates.test.ts`                                       | Yes                                                                    |
| 8     | ROOM                                                                           | Yes, 2 to 6 players with 5 seeds on every level, from phone views only |
| 9     | `content/rooms/rooms.test.ts`, ROOM                                            | Yes, all 57 groups of elves                                            |
| 10–17 | ROOM                                                                           | Yes; for 12 see S3                                                     |
| 18    | `src/shared/game/tvView.test.ts`, `src/client/tv/endingView.test.ts`, SRV, E2E | Yes                                                                    |
| 19    | `src/client/tv/endingFlight.test.ts`, END                                      | Yes; **look open**, playtest                                           |
| 20    | `src/client/tv/endingLayout.test.ts`, `endingFlight.test.ts`                   | Yes                                                                    |
| 21    | SRV, END                                                                       | Yes, END reloads a real page                                           |
| 22    | `src/shared/game/tvView.test.ts`, `src/client/tv/roomView.test.ts`             | Yes                                                                    |
| 23    | SRV, E2E                                                                       | Yes                                                                    |
| 24    | `src/shared/rooms/rules.test.ts`                                               | Yes                                                                    |
| 25    | `src/client/tv/roomPictures.test.ts`                                           | Yes                                                                    |
| 26    | `src/client/tv/objectShapes.test.ts`                                           | Yes for the shapes; **look open**, playtest                            |
| 27    | `tests/e2e/card-layout.spec.ts`                                                | Yes                                                                    |
| 28    | SRV                                                                            | Yes, the raw messages of the TV and the phones on every level          |
| 29    | E2E                                                                            | Yes                                                                    |
| 30–31 | –                                                                              | **Open**, playtest                                                     |

## Blocking issues

None.

## Suggestions (non-blocking)

- **S1. Documents without Prettier formatting – fixed with this report.** `content/rooms/README.md`, `docs/architecture/PROTOCOL.md`, `docs/night-log/2026-12-19.md` and `docs/backlog/BACKLOG.md` failed `prettier --check`. `npm run check` does not run Prettier, so nothing showed it.
- **S2. Two groups of plates that wait for each other are accepted – open.** `refuseNeverShining`, `src/shared/rooms/plates.ts:123`, only asks whether another group sets the flag. If A waits for B and B for A, both stay dark forever and the server still starts. Found by reading, not reproduced.
  No room does this, and the plan names it as a known risk. Refuse such a circle before a later room uses `shinesWhen` in more than one group.
- **S3. Most English close-up texts are not tested – open.** `statesOn` in ROOM compares the Polish lines; "say the same in English" covers only the clues. A wrong color or elf name in another English text would pass. Today all of them are right (see "Results"). Add the English lines to the table.
- **S4. `PROTOCOL.md` promised a check that the message reader does not make – fixed with this report.** `readEnding`, `src/shared/protocol.ts:358`, checks the number of sentences, not the limit of 60 characters. The reader of the room file enforces it, and `PROTOCOL.md` now says so.

## Edge cases that were checked

- **A player is lost or returns while plates wait or are held:** what the group remembered is dropped and the plates are judged again; no old hold survives (tests).
- **Plates that set off other plates:** the repetition ends, because it goes on only when a new flag is set and flags are never removed (read).
- **Two phones finish the room at the same moment:** the second action changes nothing (read).
- **Playing again:** the scene of the ending starts from the beginning (read; END and E2E play it).
- **Privacy:** the sentences of the ending leave the server only with the end of the last room, and the TV is not told that plates are waiting (tests and read).
- **Light picture:** the ending uses the shared scaling; only the sleigh moves (read).
- **Saves:** there are none before S-41, as the spec says.

## Checklist, scope and deviations

- The [checklist](../sdlc/REVIEW_CHECKLIST.md) is met, except S1–S4 and what only the playtest can show.
- No test is skipped or weakened. The steps moved out of `src/server/warehouse.test.ts` and `tests/e2e/warehouse.spec.ts` keep their checks.
- The deviations in the night log are accepted. The moved clock and starting tiles follow an existing check of all rooms, and the spec has a note about them.
- No new dependency and no new message.

## Not checked

- The picture of the ending and the new furniture: in this review nobody looked at them.
- Contrast of the two new phone cards as numbers.
- The deliberate breakages of the night log; they were not repeated.
- Smoothness on the Christmas laptop, reading from the sofa, and a real phone that loses Wi-Fi in the finale.
