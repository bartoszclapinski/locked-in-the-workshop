# Review 032: Clock Tower (S-46)

- Spec: `docs/specs/032-clock-tower.md`
- Plan: `docs/plans/032-clock-tower.md`
- Branch: `night/2026-12-20`, diff `e7e3965..6b50fde`
- Reviewer: agent `reviewer` (read-only); the main session ran the full checks, confirmed B1 and wrote this report
- Date: 2026-12-21

> **Spoilers.** The sections "Blocking issues", "Suggestions" and "Puzzle" give parts of the solution away.

## Verdict: ⚠️ fixes needed

One blocking issue (B1): one clue on Normal can be read in two ways, and then a second solution fits, which the crank refuses. The fix is a text. Criteria 1–7 and 9–20 are met, criterion 8 is not met on Normal, and criteria 21–22 are the playtest.

## Results

- **`npm run check` on `6b50fde`: ✅** lint, typecheck, Vitest 164 files / 10845 tests.
- **`npm run test:e2e` on `6b50fde`:** ✅ 145 of 145 in 38.5 minutes; `adventure-end.spec.ts` took 2.6 minutes (limit 4).

## Acceptance criteria

**room** = `content/rooms/clock-tower.test.ts`, **server** = `src/server/clockTower.test.ts`, **family** = `src/server/familyAdventure.test.ts`, **shapes** = `src/client/tv/objectShapes.test.ts`, **end** = `tests/e2e/adventure-end.spec.ts`. The numbers are lines.

| #      | Test(s)                                                                                 | Met?                                                                |
| ------ | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| 1      | `content/adventure.test.ts:29`; `src/server/adventureFile.test.ts:31`                   | Yes                                                                 |
| 2      | family (`FLOORS`, `ROOMS`); `factoryLayout.test.ts:115`; end:143                        | Yes; "the same level" is shown indirectly, as for the earlier rooms |
| 3      | family:197, 204, on 3 levels                                                            | Yes; without a WebSocket, as for the earlier rooms                  |
| 4      | `objects.test.ts:264`, 274, 280; `levels.test.ts:163`; `protocol.test.ts:687`, 693, 816 | Yes                                                                 |
| 5      | room:284; `placedRoom.test.ts:226`; `tvView.test.ts:212`                                | Yes                                                                 |
| 6      | room:306, 327, 338                                                                      | Yes                                                                 |
| 7      | room:355 (125 settings × 5 states of the big clock × 2 elves)                           | Yes                                                                 |
| 8      | room:415, 420, 427                                                                      | **No on Normal (B1)**; yes on Easy and Hard                         |
| 9      | room:937 (2–6 players, 5 seeds), 949, 962                                               | Yes; the solver uses the reading of the clue from the tests         |
| 10     | `content/rooms/rooms.test.ts`; room:949 (57 choices)                                    | Yes                                                                 |
| 11     | room:763                                                                                | Yes                                                                 |
| 12     | server:283, four objects, both directions                                               | Yes                                                                 |
| 13     | room:816                                                                                | Yes                                                                 |
| 14     | room:857                                                                                | Yes                                                                 |
| 15     | room:763, tables written by hand for every level                                        | Yes                                                                 |
| 16     | shapes:1135; `roomView.test.ts:373`; end:142 (pixels)                                   | Yes; the look from the sofa is for the playtest                     |
| 17     | shapes:1233, every free tile                                                            | Yes                                                                 |
| 18     | `card-layout.spec.ts:395`, 430 (finds the room by itself)                               | Yes                                                                 |
| 19     | server:116, on 3 levels                                                                 | Yes                                                                 |
| 20     | end:142                                                                                 | Yes                                                                 |
| 21, 22 | –                                                                                       | **Open**, playtest                                                  |

## Blocking issues

### B1. The runes on Normal can be read in two ways, and one reading gives a second solution (criterion 8)

**Where:** `content/rooms/clock-tower.json:122-123`, „Zaraz po kuchni / wstaje stajnia.” / "Right after the kitchen / the stable gets up." Its meaning in the tests is in `content/rooms/testClockTower.ts:38`: the stable is at the _next time of day_.

**Why:** the sentence can also mean "after the kitchen, the stable is the next one to get up". The cuckoo says that nobody gets up by day, so then the day is simply skipped. All 64 settings were compared with the three clues, by the reviewer and again by the main session:

| Reading of the runes     | Settings that fit (kitchen / stable / workshop)             |
| ------------------------ | ----------------------------------------------------------- |
| the next time of day     | evening / night / morning                                   |
| the next one who gets up | evening / night / morning **and morning / evening / night** |

**What happens at the table:** the family finds all three clues, understands them correctly and sets morning / evening / night. The crank says only that one of the small clocks rings at the wrong time. Every clue still fits, so nothing helps them to find the mistake. Nobody is locked in, but Normal is the level of the family playtest.

**Why the tests miss it:** room:427 tries the clue with and without "the morning comes after the night", but not this reading. The edge case in the spec (line 315) has the same gap.

**How to fix** (one of the two; the solution of the room stays the same):

- **a) Another text for the runes – recommended.** For example „Kuchnia wstaje. / Wielki zegar rusza się raz / i wstaje stajnia.” / "The kitchen gets up. / The big clock moves once, / and the stable gets up." The meaning in the tests and the counts 4 / 12 / 2 stay. It is similar to the clue on Hard. Change `clock-tower.json:122-123`, the key in `testClockTower.ts:38`, room:475-476, and `src/server/clockTower.test.ts:50` and 288. Easy and Hard have their own texts. The card gets a third line, so run `card-layout.spec.ts`.
- **b) The table on Normal says „Warsztat wstaje rano.”** Only one setting fits then in every reading, but the level gets easier and the counts change to 2 / 4 / 2 (calculated by the reviewer only).

Both change a text of the approved spec: update the spec (its table of clues, the texts and the edge case at line 315) and write the decision in the night log. With b), or with any text that leaves the second reading open, add this reading to the test at room:427.

## Suggestions (non-blocking)

- **N1. Only one phone gets the news that the tower runs – open, for the playtest** (`clock-tower.json:849-856`). Everybody sees the golden crank on the TV, but nothing tells the others that the runes (Normal, Hard) and the shelf (Hard) now have a digit; before the right time these cards look as before (139-150, 1599-1609). The plan names this risk. It is the same thing as N2 in the review of the library.
- **N2. On Easy a clock that nobody has set "rings at the wrong time" – open, Bartosz decides** (`clock-tower.json:1213-1249`). The message still names the right clock. It is question 1 of the plan.
- **N3. The check of the time in the server test is loose – no change** (`src/server/clockTower.test.ts:149`). It accepts the time before or after a card, because messages of two sockets have no fixed order. The strict proof is room:763.
- **N4. The big clock hides an elf right behind it – for the playtest.** It is in the plan and in the night log.

## Puzzle

- **Solutions:** exactly one on Easy and on Hard. Normal: see B1. All other clues have one clear reading, and Polish and English say the same.
- **No lock:** the reviewer searched all states of the clocks and the crank (505 on each level) with the rules from the JSON; the tower can be started from every one. After that the big clock still shows all four times, so no digit is lost.
- **Two phones at once:** the last Action counts, and a small clock never has two times.
- **2–6 players:** no object needs two skills at once, and a missing skill belongs to everybody. Room:980 loses each of the six elves in the middle of the game, with and without a return.
- **Private information:** the TV gets only the id, look, tiles, open state and sign of an object. A wrong attempt changes nothing on the TV. A clue is only in the open close-up of its own reader.

## Checklist, scope and deviations

- The [checklist](../sdlc/REVIEW_CHECKLIST.md) is met: `src/shared/` stays pure, the room is data, the texts exist in both languages, no test is skipped or weaker, `PROTOCOL.md` is updated. One exception is wanted: on Hard the "not for you" texts do not say who can help (criterion 14).
- Nothing outside the scope. No new dependency, message or state field, and no ADR needed. The deviations in the night log are accepted.

## Not checked

- The room on a real TV, the cards on real phones, and how smoothly the Christmas laptop draws the room.
- Losing a player in this room is tested by the rules, not with a real WebSocket.
- The deliberate breakages of the implementation and the 1026 games of the architect were not repeated.

## Fixes (2026-12-21, round 1)

The verdict above is from before these fixes.

- **B1** (`a2bfd2e`), option a): the runes on Normal now say „Kuchnia wstaje. / Wielki zegar rusza się raz / i wstaje stajnia.” / "The kitchen gets up. / The big clock moves once, / and the stable gets up." The text counts moves of the big clock, so "the next one who gets up" is no longer a way to read it. The solution, the counts 4 / 12 / 2, Easy and Hard stay as they were.
  The tests were changed first and failed with the old text. They compare the exact text and its meaning, but no test can prove that a sentence has only one reading; the next review should read it again. The test about night → morning now also covers the runes on Hard. The card with its third line fits a 360×640 phone in both languages (`card-layout.spec.ts`).
  The spec (table of clues, texts, edge cases) and one line of the plan are updated.
- **N1, N2, N4**: not changed; they are for the playtest or for Bartosz. **N3**: no change was needed.

Results: `npm run check` green (164 files / 10845 tests), the full `npm run test:e2e` 145 of 145 (38.4 minutes).

## Review, round 2 (2026-12-21)

- Diff: `e7e3965..deb58fc`; the fix is `a2bfd2e`, after it only Markdown changed.
- Reviewer: agent `reviewer` (read-only); the main session ran the checks and wrote this section.

### Verdict: ✅ done, no blocking issues

**B1 is fixed.** The reviewer compared all 64 settings with the clues again, with a script and with other readings of every text. With the new runes on Normal only evening / night / morning fits, with and without night → morning. "The next one who gets up" is no longer a possible reading: from the morning to the evening the clock moves twice. Easy and Hard also have one solution in every plausible reading. Polish and English say the same, and no old wording is left in the room, the tests or the spec.

**No test got weaker.** The changed test about night → morning (room:426) selects the same settings on Normal and is stricter on Hard.

**Acceptance criteria:** 1–20 are met, **criterion 8 now also on Normal** (room:414, 419, 426); 21–22 are the playtest. The other rows of the table above still hold, but the fix moved the lines of **room** by one: up to 427 one lower, after 476 one higher.

### Results

- **`npm run check` on `deb58fc`: ✅** lint, typecheck, Vitest 164 files / 10845 tests.
- **E2E on `deb58fc`: ✅ 18 of 18** in 13 minutes, only `adventure-end.spec.ts` (2.6 minutes, limit 4) and `card-layout.spec.ts`. The whole suite was not repeated: the fix phase reported 145 of 145, and no code changed after its commit.

### Suggestions (non-blocking)

- **N5 (new). The cuckoo on Normal has a weaker second reading – open, Bartosz decides** (`content/rooms/clock-tower.json`, the shelf). „W dzień nie wstaje nikt, / a każdy o innej porze.” can be heard as "each at a time other than the day". Then two may share a time, and four settings fit instead of one. It does not block: the natural reading is "all at different times", and the other one would only repeat the first half of the sentence. If the family stumbles here, a possible text is „W dzień nie wstaje nikt / i nikt nie wstaje razem.” / "Nobody gets up by day, / and no two get up together." The solution and the counts stay. It changes the JSON, the key in `testClockTower.ts`, `CUCKOO_CLUE` in the room test and the spec.
- **N1, N2, N4** stay open for the playtest or for Bartosz. **N3**: no change.

### Checked again, nothing found

Every state of the clocks (505 on each level, by script) can still lead to the running tower. Two phones at once, a lost player, 2 and 6 players, the data sent to the TV, the checklist and the scope were checked by reading.

### Not checked

A real TV, real phones and the Christmas laptop. Losing a player in this room is tested by the rules, not with a real WebSocket.
