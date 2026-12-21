# Review 031: Rune Library (S-45)

- Spec: `docs/specs/031-rune-library.md`
- Plan: `docs/plans/031-rune-library.md`
- Branch: `night/2026-12-20`, diff `10c6508..1ea46d2`; N4 is fixed in the commit after it
- Reviewer: agent `reviewer` (read-only); the main session ran the full checks and wrote this report
- Date: 2026-12-21

> **Spoilers.** The sections "Suggestions" and "Puzzle" give parts of the solution away.

## Verdict: ✅ no blocking issues

Criteria 1–20 are met. Criteria 21–22 are the playtest.

## Results

- **`npm run check` on `1ea46d2`: ✅** lint, typecheck, Vitest 162 files / 9584 tests.
- **`npm run test:e2e` on `1ea46d2`: ✅** 144 of 144 in 34.8 minutes; `adventure-end.spec.ts` took 2.2 minutes (limit 4). After it only one comment and Markdown changed.

## Acceptance criteria

**room** = `content/rooms/rune-library.test.ts`, **server** = `src/server/runeLibrary.test.ts`, **family** = `src/server/familyAdventure.test.ts`, **shapes** = `src/client/tv/objectShapes.test.ts`, **end** = `tests/e2e/adventure-end.spec.ts`. The numbers are lines.

| #      | Test(s)                                                                                                           | Met?                                                                                               |
| ------ | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 1      | `content/adventure.test.ts:28`; `src/server/adventureFile.test.ts:31`, on 3 levels                                | Yes                                                                                                |
| 2      | family:90; `factoryLayout.test.ts:114` (nine names, four floors); end:99                                          | Yes; the whole adventure is played on Easy only, "the same level" is shown indirectly (family:120) |
| 3      | family:187, 194, on 3 levels                                                                                      | Yes; with the real adventure files, without a WebSocket, as for the earlier rooms                  |
| 4      | `objects.test.ts:195` (refusals from 228, other looks from 260); `levels.test.ts:157`, 196                        | Yes                                                                                                |
| 5      | `placedRoom.test.ts:199`; `tvView.test.ts:191`; `protocol.test.ts:676` and the refusals near 802                  | Yes                                                                                                |
| 6      | room:243, 260                                                                                                     | Yes                                                                                                |
| 7      | room:278, 288, 300                                                                                                | Yes                                                                                                |
| 8      | room:320, 329 (all 625 settings), 345 (Easy)                                                                      | Yes                                                                                                |
| 9      | room:374, 378; the reviewer compared the 9 clues in both languages with the predicates in `testRuneLibrary.ts:46` | Yes                                                                                                |
| 10     | room:865 (2–6 players, 5 seeds), 878 (57 choices of elves), 891                                                   | Yes                                                                                                |
| 11     | `content/rooms/rooms.test.ts`; room:878                                                                           | Yes                                                                                                |
| 12     | room:694, 708, 714                                                                                                | Yes                                                                                                |
| 13     | room:749, 759                                                                                                     | Yes                                                                                                |
| 14     | room:795, 811, 823                                                                                                | Yes                                                                                                |
| 15     | room:694, tables written by hand for every level and both languages                                               | Yes                                                                                                |
| 16     | shapes:998; `roomView.test.ts:354`; end:99 (pixels)                                                               | Yes; the look from the sofa is for the playtest                                                    |
| 17     | shapes:1051, 1079                                                                                                 | Yes                                                                                                |
| 18     | `card-layout.spec.ts:394` (finds the room by itself), 430 (keypad), 36 (the gold digit)                           | Yes                                                                                                |
| 19     | server:96, 137, 194, on 3 levels                                                                                  | Yes                                                                                                |
| 20     | end:99                                                                                                            | Yes                                                                                                |
| 21, 22 | –                                                                                                                 | **Open**, playtest                                                                                 |

## Blocking issues

None.

## Suggestions (non-blocking)

- **N1. One message can lead players away from the book with the digit – open, Bartosz decides.** After the right spell the phone says that one of the books glows. Action at book 1, 2 or 4 then says „Tych ksiąg już nie ruszamy.” / "We leave these books alone now." (`content/rooms/rune-library.json:199`, 337, 643), in the plural. A child who tries book 1 first may stop trying books; the TV shows no glow, and on Normal and Hard the keypad names no places. Nobody is locked in, but it may cost time (a suspicion, not seen at a table). Possible fix: „Ta księga już odpoczywa.” / "This book is resting now.", as in the close-up. It is a text of the approved spec, so nothing was changed. Watch it with criterion 21.
- **N2. Only one phone gets the news about the right spell – open.** The message goes to the player at the door, and the TV does not change. On Normal nothing says that the runes now have a digit, and on Hard nothing says so for the runes or the shelf; "1 of 4" on the cards is the only hint. The spec wants this, and the plan names part of it under "Risks". Watch it in the playtest.
- **N3. Some pairs can translate without talking – no change.** When the Rune Reader, Keen Ear and UV Torch are all missing, every phone can read all three clues. These pairs still need each other for a digit or the repair. This is the usual rule for missing skills.
- **N4. An outdated comment in `src/client/tv/RoomScene.ts:109` – fixed.** A turned page draws the room again, too.
- **N5. A small gap in the server test – open, small.** `fixed()` in `src/server/runeLibrary.test.ts` copies only four fields of a player, so a new field in the view of the TV would pass unless it had one of the searched texts. There is no leak today.

## Puzzle

All 57 choices of 2–6 elves complete all three levels. The order of the rules is right on every level: no page turns after the spell, and the repair does not repeat. Two players at one book turn two pages; a page turned just before the door is used gives only the message about a wrong spell. Pages and repair stay when a player leaves, and the game can be completed with each elf lost (room:910). The TV gets only the look, sign, tiles and open state of an object, and an attempt at the door changes none of them. The drawing on the rune board gives no false clue. Polish and English agree with the spec, apart from one shorter English line, which the plan explains.

## Checklist, scope and deviations

- The [checklist](../sdlc/REVIEW_CHECKLIST.md) is met: `src/shared/` stays pure, the room is data, the texts exist in both languages, no test is skipped, `v` stays `0`.
- Existing tests are not weaker: lists only grew, and both replays now compare the signs, too. The library is an exception in the check "differs from Normal at the start", as the two rooms before it; the game of Easy that does not complete Normal covers it.
- Nothing outside the scope. No new dependency, no ADR needed, no change of the protocol code or the server code. The deviations in the night log are accepted.
- Question 1 of the plan (Action at the third book after the spell) settles a contradiction in the spec and still waits for Bartosz.

## Not checked

- The room on a real TV, the cards on real phones, and how smoothly the Christmas laptop draws the room when several players turn pages.
- Losing a player in this room is tested by the rules, not with a real WebSocket.
- The deliberate breakages of the implementation and the 1026 games of the architect were not repeated.
