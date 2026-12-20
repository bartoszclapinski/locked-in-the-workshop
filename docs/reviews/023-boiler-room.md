# Review 023: Dark room and room 4, Boiler Room (S-40)

- Spec: `docs/specs/023-boiler-room.md`
- Plan: `docs/plans/023-boiler-room.md`
- Branch: `night/2026-12-20`, only the commits with `(023)`: diff `c63e9a1..e7a44d6`; the fix of S1 is `7354915`
- Reviewer: agent `reviewer` (reading and E2E tests); the main session ran `npm run check` and fixed S1
- Date: 2026-12-20

> **Spoilers.** Bartosz plays this room. "Acceptance criteria", "Suggestions" and "Edge cases" give parts of it away. "Verdict", "Results" and "Not checked" do not.

## Verdict: ✅ no blocking issues

Criteria 1–26 are met. The look and the smoothness in 20–22 and the whole of 27 and 28 can only be judged in the playtest.

S-48 and S-49 were done after this story and have their own reviews. Everything below ran on the code that includes them. They did not touch the room file, the rules of the dark or the darkness on the TV.

## Results

- `npm run check`: ✅ green on `6aeac25` and again with the fix of S1 – lint and typecheck clean, Vitest 146 files / 5819 tests passed.
- E2E before the fix: ✅ `adventure-start` 1, `adventure-end` 1, `card-layout` 10, `items` 3, `warehouse` 1, `room` 4 – 20 of 20.
- `adventure-end` with the fix: ✅ 1 of 1.
- The rest of the E2E suite was not repeated.

Everything ran in Chromium on the development computer.

## Acceptance criteria

Criteria are numbered as in the spec. **Room** = `content/rooms/boiler-room.test.ts`, **light** = `src/shared/game/light.test.ts`, **dark** = `src/shared/rooms/dark.test.ts`.

| #      | Test(s)                                                                                                       | Met?                                                            |
| ------ | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| 1      | `content/adventure.test.ts`, `src/server/adventureFile.test.ts`                                               | Yes                                                             |
| 2      | `src/server/familyAdventure.test.ts`, `adventure-start.spec.ts`, `adventure-end.spec.ts`                      | Yes                                                             |
| 3      | light: "lights these tiles…", "lights the same tiles around the elf…"                                         | Yes                                                             |
| 4      | light: "can neither use nor look at…", "has a phone that does not name…", "can do everything as soon as…"     | Yes                                                             |
| 5      | light: "an open close-up in the dark"                                                                         | Yes                                                             |
| 6      | light: "the lantern of a lost player"; `src/server/boilerRoom.test.ts` "still has its light…"                 | Yes                                                             |
| 7      | light: "makes it a room that was never dark…"; `src/shared/game/tvView.test.ts`                               | Yes                                                             |
| 8      | the tests of the other rooms; `tvView.test.ts` "never has these fields in another room"                       | Yes                                                             |
| 9      | dark: every refusal with its text, and the fields per level                                                   | Yes                                                             |
| 10     | `src/shared/game/clearFlag.test.ts`                                                                           | Yes                                                             |
| 11     | `src/shared/rooms/clearedFlags.test.ts`, dark: "a rule that clears the flag"                                  | Yes                                                             |
| 12     | Room: "is completed by %i players with the seed %i…" (2–6 players, 5 seeds, 3 levels), "cannot be completed…" | Yes                                                             |
| 13     | Room: "is completed by every choice of elves"                                                                 | Yes                                                             |
| 14     | Room: "start the steam only with one of the 32 settings…"                                                     | Yes                                                             |
| 15     | Room: "the clues about the valves"; both languages were also compared with the conditions by reading          | Yes                                                             |
| 16     | Room: "on $level the $name"                                                                                   | Yes                                                             |
| 17     | Room: "the door on %s"                                                                                        | Yes                                                             |
| 18     | Room: "only give a message with steam: %s"                                                                    | Yes                                                             |
| 19     | Room: "Hard"                                                                                                  | Yes                                                             |
| 20     | `src/client/tv/darkness.test.ts`, `roomSlides.test.ts`, pixels in both adventure specs                        | Yes, since the fix of S1 also for furniture; **look: playtest** |
| 21     | `darkness.test.ts` "is a cap in the color of %s and two light eyes"                                           | Yes; **look: playtest**                                         |
| 22     | by reading, as the spec says: one layer that is drawn once and then only moved; no mask, shader or filter     | Yes; **smoothness: playtest**                                   |
| 23     | `src/client/tv/objectShapes.test.ts` "a valve"                                                                | Yes                                                             |
| 24     | `card-layout.spec.ts`                                                                                         | Yes, also with the new fonts of S-49                            |
| 25     | `src/server/boilerRoom.test.ts` "is completed and tells no secrets: %s"                                       | Yes                                                             |
| 26     | `adventure-end.spec.ts`                                                                                       | Yes                                                             |
| 27, 28 | –                                                                                                             | **Open**, playtest                                              |

## Blocking issues

None.

## Suggestions (non-blocking)

- **S1. No test noticed furniture that is seen in the dark – fixed with this report.** The E2E tests looked only at empty floor, so the line of `placeLight` in `src/client/tv/RoomScene.ts` that hides the furniture could be lost. `tests/e2e/adventure-end.spec.ts` now also looks at the sign of a valve far from the light: not one pixel of it in the dark, and it is there with the steam. Without that line the test is red (tried). The game itself was right. The lines for the flat things and for items have no such check; the only item here is the lantern, which is always lit.
- **S2. The fixed hint does not suit the lantern – open.** `src/client/phone/card.ts:122` shows „Tylko ty to widzisz. Powiedz innym, zanim to położysz.” under „Idź przodem, inni widzą dzięki tobie.” It may confuse a child. The plan chose to leave it (choice 4), so Bartosz decides after the playtest.
- **S3. The spec describes another darkness – open.** The section "What the TV shows" says that the darkness lies over the room. In the code it covers the floor and the walls, and things are hidden by their tile, because one layer would cover the head of the elf with the lantern. The plan and the night log say so. When Bartosz confirms it, the spec should get one line.
- **S4. A turn of a valve draws the whole room again – open.** It changes `open`, so `RoomScene.show` calls `drawRoom`. That is how every object works, and criterion 22 holds, because the darkness is not drawn again. But valves are turned more often than anything before. Watch it on the Christmas laptop.

## Edge cases

**By a test:** another item in the hands in the dark; a keypad in the dark; each of the six elves lost with the lantern, with and without coming back; a quick return before the loss is noticed; a wrong setting and then the right one; an open close-up of another player when a flag is cleared; a group without the Strongman; on Hard two elves start in the dark; the lantern can be seen wherever it can lie.

**Only by reading:**

- **Two phones at once:** the server takes one action after another, so two presses on one valve open and close it, as the spec accepts.
- **Loops and deadlocks:** plates never clear a flag, and the flags that end the dark, open keypads or belong to plates cannot be cleared. The lantern always falls on a tile that can be reached.
- **Leaks:** the TV gets positions in the dark, as the spec says, but no names, ids of items, clues or digits.
- **A reloaded TV** after the steam starts without the fade.

## Checklist and scope

- The [checklist](../sdlc/REVIEW_CHECKLIST.md) is met, except what only the playtest can show.
- `src/shared` stays pure. No new dependency, `docs/design` is unchanged, no ADR needed. No test is skipped.
- The deviations in the [night log](../night-log/2026-12-19.md) are accepted. The one that differs from the words of the spec (S3) still needs Bartosz.

## Not checked

- The rest of the E2E suite, and the breakages of the plan: they were not repeated.
- The look as a whole: nobody judged pictures of the room in this review.
- Safari, real phones, the TV, the Christmas laptop, and how long the room takes.
