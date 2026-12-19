# Review 010: Skills (S-09)

- Spec: `docs/specs/010-skills.md`
- Plan: `docs/plans/010-skills.md`
- Branch: `night/2026-12-18` (diff `ac0b642..e739f62`)
- Reviewer: agent `reviewer` (read-only); the main session ran the checks
- Date: 2026-12-19

## Verdict: ✅ done, ready for the playtest

No blocking issues. Real phones, the view from the sofa and the smoothness of the slide are left to the playtest.

## Results

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 73 files / 1490 tests passed.
- `npm run test:e2e`: ✅ green – 52 tests passed (Chromium, one run, 10.1 minutes).
- The reviewer ran only `src/server/skills.test.ts` (6 passed). The rest of the review, and all suggestions, come from reading the code and tests.

## Acceptance criteria

Short names: **PR** = `content/rooms/packing-room-v1.test.ts`, **RS** = `content/rooms/rooms.test.ts`,
**RG** = `src/shared/game/reduceGame.test.ts`, **GS** = `src/shared/game/gameState.test.ts`,
**SK** = `src/server/skills.test.ts` (real WebSocket), **E2E** = `tests/e2e/skills.spec.ts`. Numbers are lines.

| #   | Criterion                          | Test(s)                                                                          | Met?                                                         |
| --- | ---------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| 1   | Push in four directions            | RG 421, PR 73, SK 61                                                             | Yes                                                          |
| 2   | Blocked way                        | RG "against %s only says that there is no room", PR 73                           | Yes                                                          |
| 3   | New tile blocked, old one free     | `src/shared/game/floor.test.ts` 70, SK 87                                        | Yes                                                          |
| 4   | Other elves cannot push            | PR 85 (five elves), RG 460                                                       | Yes                                                          |
| 5   | Slide and covering on the TV       | E2E 30 (pixels), `objectShapes.test.ts`, `slide.test.ts`                         | Yes; the time on the canvas is not measured, see N1          |
| 6   | Reloaded TV                        | SK 87, E2E 30                                                                    | Yes                                                          |
| 7   | One press is one push, in order    | RG 471 and 478, `tests/e2e/action.spec.ts` 38 (held finger)                      | Yes                                                          |
| 8   | A new game resets the crate        | GS 363                                                                           | Yes                                                          |
| 9   | Return to a tile under the crate   | GS 201                                                                           | Yes                                                          |
| 10  | Covered shaft                      | PR 342, `src/shared/rooms/placedRoom.test.ts` 103, SK 126                        | Yes, read as in the night log (the TV knows the id); see N3  |
| 11  | Tiny finds 9, place 4              | PR 130 and 323, SK 126, E2E 132                                                  | Yes                                                          |
| 12  | "Too narrow" for the others        | PR 323 (five elves), E2E 132                                                     | Yes                                                          |
| 13  | Runes: 7, place 2                  | PR 130 and 323, E2E 132                                                          | Yes                                                          |
| 14  | Torch: 1, place 3                  | PR 130 and 323, E2E 132                                                          | Yes                                                          |
| 15  | Digits are private                 | SK 159 (raw messages), E2E 132                                                   | Yes                                                          |
| 16  | No Strongman                       | PR 95 (five elves), RG 460                                                       | Yes                                                          |
| 17  | No Tiny, Rune Reader or UV Torch   | PR 331                                                                           | Yes                                                          |
| 18  | All 57 choices of elves            | RS 300, number of choices fixed in RS 65                                         | Yes                                                          |
| 19  | Napping elf                        | RG 301, `src/shared/game/phoneView.test.ts` 137, SK 196                          | Yes                                                          |
| 20  | The helper is another elf here     | RS 104                                                                           | Yes                                                          |
| 21  | Close-ups close after a push       | RG 488, 496, 507 and 518                                                         | Yes; the magnifier on the TV is proven indirectly, see N2    |
| 22  | "Next to you", only changed phones | SK 61 and 105                                                                    | Yes                                                          |
| 23  | No dead end                        | RS 277 (45 tiles, 108 pushes)                                                    | Yes, for objects with rules or close-ups (see the night log) |
| 24  | Playthrough                        | PR 130 (six elves), PR 143 (Handyman and Keen Ear)                               | Yes                                                          |
| 25  | Mistakes in a room file            | `rules.test.ts` 83 and the next cases, `room.test.ts` 212, `roomFile.test.ts` 40 | Yes; the file name is checked for one mistake                |
| 26  | Another object and skill           | RG 355 (a present pushed by the Keen Ear)                                        | Yes                                                          |
| 27  | 360×640, both languages            | `tests/e2e/card-layout.spec.ts` 180                                              | Yes in Chromium; real phones: playtest                       |

## Blocking issues

None.

## Suggestions (non-blocking)

- **N1. The slide is not tested on the canvas** – `tests/e2e/skills.spec.ts:39-48`. The 1-second limit is checked on the attribute of the
  mirror, and the pixels only after the slide. If the crate jumped, or was drawn late, the test would still pass. Fix: look at it in the
  playtest, or move the position out of `RoomScene.placeStanding` and unit test it.
- **N2. No test over a real connection that a push closes the close-up of another player** – `src/server/skills.test.ts`. The unit tests
  check only `inspecting`; both views are built from it, so the code is right today. Fix: Kuba looks at the crate, Ola pushes it, Kuba gets
  `closeUp: null` and the TV `looking: false`.
- **N3. The first messages are not searched for secrets of the shaft** – `src/server/skills.test.ts:129-131`. Recording starts after Start
  and the first `tvView`. PR 342 covers the phone views next to the crate. Fix: search the first messages, too.
- **N4. An outdated test title** – `tests/e2e/room.spec.ts:77` says that Action changes nothing on the TV, which is no longer true for the
  Strongman. Fix: "Action without the skill changes nothing on the tv".

## Checklist

- Passed: nothing outside the scope, plan ticked off with deviations described, purity of `src/shared/`, rules only in `src/shared/`, no
  names, texts or digits in `TvView`, `PROTOCOL.md` up to date (no new messages), room only in `content/`, no skipped tests, disconnect
  and return, texts in both languages, "not for you" names and shows the helper, files in English.
- Older tests: none weakened without the plan asking for it. The cases removed from `objects.test.ts` are in `placedRoom.test.ts`.
- Not from this story: „Zamknij” may be 44 px high instead of 56 px (N4 of review 009, for Bartosz).
- Saves do not exist yet. When they are added, they must include the moved objects (`movedTiles`).
- Not verified: real phones, Firefox, Safari, a real TV, whether a 7-year-old understands the texts.

## To check in the playtest

1. Is the slide of the crate smooth, also when an elf steps onto its old tile at once? Can everybody see the shaft from the sofa?
2. A double tap on Action replaces „Skrzynia przesunięta!” with „Tu nic nie da się zrobić. Spróbuj Lupy.” Is that confusing?
3. With the crate next to the table or the present, the phone names that object, but Action pushes the crate. Is that clear?
4. Do children understand „Za wąsko” and go to Tiny?
5. Lock the phone of the Strongman or Tiny: do the others find out that they can now do it, and is the return clear?
6. With 2 players: is it still fun when everybody has the missing skills? Is the Handyman bored?
7. On real phones: the glow of the torch, the turned piece of paper, and whether everything fits.
8. Push the crate into a corner and back onto the shaft: does the family still find all four digits?
