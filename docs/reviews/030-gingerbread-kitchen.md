# Review 030: Gingerbread Kitchen (S-44)

- Spec: `docs/specs/030-gingerbread-kitchen.md`
- Plan: `docs/plans/030-gingerbread-kitchen.md`
- Branch: `night/2026-12-20`, diff `3a57a18..c716350`; N2 is fixed in the commit after it
- Reviewer: agent `reviewer` (read-only); the main session ran the checks, corrected one sentence and wrote this report
- Date: 2026-12-21

> **Spoilers.** The sections "Suggestions" and "Puzzle" give parts of the solution away.

## Verdict: ✅ no blocking issues

Criteria 1–19 are met. Criteria 20–21 are the playtest.

## Results

- **`npm run check` on `c716350`: ✅** lint, typecheck, Vitest 160 files / 8779 tests.
- **`npm run test:e2e` on `c716350`:** ✅ 143 of 143 in 32.1 minutes. After it only Markdown changed.

## Acceptance criteria

**room** = `content/rooms/gingerbread-kitchen.test.ts`, **server** = `src/server/gingerbreadKitchen.test.ts`, **family** = `src/server/familyAdventure.test.ts`, **shapes** = `src/client/tv/objectShapes.test.ts`, **end** = `tests/e2e/adventure-end.spec.ts`.

| #      | Test(s)                                                                                                                                                                                                 | Met?                                            |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| 1      | `content/adventure.test.ts`; `src/server/adventureFile.test.ts` "is three rooms on the ground floor, …" on 3 levels                                                                                     | Yes                                             |
| 2      | family "goes through all its rooms with the same elves on the same level…"; `factoryLayout.test.ts` "the map of the family has eight rooms on four floors, …"; end                                      | Yes; the whole adventure is played on Easy only |
| 3      | family "plays on in the Gingerbread Kitchen after the Toy Workshop", "plays on in Santa's Bedroom after the Gingerbread Kitchen", on 3 levels                                                           | Yes                                             |
| 4      | `objects.test.ts` "a big cookie"; `protocol.test.ts` (three signs, refusals)                                                                                                                            | Yes                                             |
| 5      | room "of %s comes and goes with every press, and nothing else changes", "of %s never changes after the baking"                                                                                          | Yes                                             |
| 6      | room "is tried with every pattern, and one of them is right", "repaired and used by %s bakes only the recipe", "names the first shape that is not right when %s"                                        | Yes                                             |
| 7      | room "not repaired and used by %s never bakes", "stays repaired, and is repaired by everybody when the Handyman is not on the floor"                                                                    | Yes                                             |
| 8      | room "fit together only the pattern of the spec", "leave at least two patterns without any one of them"; the reviewer compared the 9 clues in both languages with the rules that the test uses for them | Yes                                             |
| 9      | room "is completed by %i players with the seed %i…", "…who bake once with one cookie missing", 2–6 players on 3 levels                                                                                  | Yes                                             |
| 10     | `content/rooms/rooms.test.ts`; room "is completed by every choice of elves"                                                                                                                             | Yes                                             |
| 11     | room "shows the elf with the skill, or everybody…", "shows the others only who can help…"                                                                                                               | Yes                                             |
| 12     | room "has no keypad before the baking", "opens its keypad with %s after the baking…"                                                                                                                    | Yes                                             |
| 13     | room "Hard": no names or colors, no helpers, 200 seeds without an 8                                                                                                                                     | Yes                                             |
| 14     | room, the same tables, written by hand for every level                                                                                                                                                  | Yes                                             |
| 15     | shapes "a cookie"; end, the pixels of the icing and `data-open`                                                                                                                                         | Yes; the look from the sofa is for the playtest |
| 16     | shapes "are not hidden by the furniture, plain and with icing: %s"                                                                                                                                      | Yes                                             |
| 17     | `card-layout.spec.ts`, which finds the room by itself; end, the gold digit of the oven                                                                                                                  | Yes                                             |
| 18     | server "is completed after a wrong pattern and tells no secrets", on 3 levels                                                                                                                           | Yes                                             |
| 19     | end "two players go from the Toy Workshop to the end of the story, and start again"                                                                                                                     | Yes                                             |
| 20, 21 | –                                                                                                                                                                                                       | **Open**, playtest                              |

## Blocking issues

None.

## Suggestions (non-blocking)

- **N1. On the TV the wrong cookies look like a row – open, Bartosz decides.** A row of the recipe lies on a slant, down to the right (`content/rooms/gingerbread-kitchen.json`, the tiles of the cookies). But two exactly horizontal lines on the screen also have one star, one heart and one moon each: `star3`–`heart2`–`moon1` and `star4`–`heart3`–`moon2`. The main session saw the same in the picture of the room. Many clues speak about "its row"; a family that reads horizontally puts icing on the wrong cookies, and the oven only says that the recipe is different. Nobody is locked in, because the horizontal reading leaves incomplete rows at both ends, but it can cost much time. The plan names only the mix-up with four cookies of one shape. Possible fixes: a light band or tray under every true row, or a clearer sentence, e.g. "The first row is the star, the heart and the moon nearest the oven." Both change the approved spec, so nothing was changed. Watch it with criterion 20.
- **N2. `GDD.md` said that the elves put icing on "by walking on them" – fixed.** An elf stands on a cookie and presses Action.
- **N3. A quick double tap on a cookie undoes itself – open.** The icing comes and goes at once. The spec accepts it under "Edge cases". It is the same question about the engine as N2 of [review 029](029-toy-workshop.md), and easier to see here. Watch it in the playtest.
- **N4. The test "three different shapes" is weaker than its comment – open, small.** `src/client/tv/objectShapes.test.ts:344` compares coordinates and boxes, so the same shape in another size would pass, too. The real pictures are clearly different.

## Puzzle

The reviewer played 450 random games (3 levels, 2–6 players, up to 500 actions, with players who leave and come back). The room could be completed from the state at the end of every one. A repaired oven, baked gingerbread and an open door are never undone, and the icing cannot change after the baking. The order of the rules is right on every level. The TV gets only the look, sign, tiles and open state of an object, and a wrong attempt changes none of them. Polish and English agree with the spec.

The oven's card says that its door has come off, while the TV shows it in place. This is question 1 of the plan and is still open for Bartosz.

## Checklist, scope and deviations

- The [checklist](../sdlc/REVIEW_CHECKLIST.md) is met: `src/shared/` stays pure, the room is data, the texts exist in both languages, no test is skipped, `v` stays `0`.
- The tests of the older rooms are not weaker: the part of the Toy Workshop in `adventure-end.spec.ts` keeps every assertion, and the other lists only grew. The kitchen is an exception in the check "differs from Normal at the start", as the Toy Workshop is; the game of Easy that does not complete Normal covers it.
- Nothing outside the scope. No new dependency, no ADR needed. The deviations in the night log are accepted.

## Not checked

- The room on a real TV, with six elves on the tray, and the cards on real phones.
- Losing a player in this room is tested by the rules, not with a real WebSocket.
- The 30 deliberate breakages of the implementation were not repeated.
