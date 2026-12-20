# Review 027: Graphics and HUD (S-11)

- Spec: `docs/specs/027-graphics-and-hud.md`
- Plan: `docs/plans/027-graphics-and-hud.md`
- Branch: `night/2026-12-20`, diff `69d9a8e..ef19d77`; S1 is fixed in the commit of this report
- Reviewer: agent `reviewer` (reading, no Playwright); the main session ran `npm run check`, three E2E files and fixed S1
- Date: 2026-12-20

## Verdict: ✅ no blocking issues

Criteria 1–20 are met; 12 (the Packing Room next to design file 01) needs Bartosz's eyes. Criteria 21–23 are the playtest.

## Results

- `npm run check`: ✅ green on `ef19d77` and again with the fix of S1 – lint and typecheck clean, Vitest 154 files / 6127 tests passed.
- `hud.spec.ts`, `fonts.spec.ts`, `sharp-picture.spec.ts`: ✅ 22 of 22 with the fix of S1.
- The rest of the E2E suite was not repeated. The night log of the implementation reports the whole `npm run test:e2e` green.

Everything ran in Chromium on the development computer.

## Acceptance criteria

| #     | Test(s)                                                                                                                        | Met?                                                         |
| ----- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| 1     | `hudView.test.ts` (every room, pl and en); `familyAdventure.test.ts` (`placeOf`, every level); `tvView.test.ts`; `hud.spec.ts` | Yes                                                          |
| 2     | `hud.spec.ts` step 1                                                                                                           | Yes; "the timer goes on" is read from the mirror             |
| 3     | `roomTime.test.ts` (fake clock, a wrong code changes only the phone); `hudView.test.ts`; `hud.spec.ts` (frame count)           | Yes                                                          |
| 4     | `roomTime.test.ts` (65 000 ms, also with a real WebSocket); `tvModel.test.ts` "fresh page after 65 s"                          | Yes                                                          |
| 5     | `tvModel.test.ts` (late views in every order, another room, the same room after map or lobby); `roomTime.test.ts`              | Yes                                                          |
| 6     | `hudView.test.ts` (`clockSeconds`); `tvModel.test.ts` (`openedAt` null on `roomDone`)                                          | Yes                                                          |
| 7     | `hudView.test.ts`; `hud.spec.ts` (text, `data-safe`, colors of the dot, no pill in room 2)                                     | Yes                                                          |
| 8     | `hudLayout.test.ts` (5 rooms × 10 names × 2 languages × 3 safe states × 3 times); widths in the browser in `fonts.spec.ts`     | Yes                                                          |
| 9     | `hudLayout.test.ts`; `hud.spec.ts`                                                                                             | Yes; since S1 the test uses the numbers of the drawing       |
| 10    | `hudLayout.test.ts` (cells of `11:11` and `20:58`); `hud.spec.ts` (edges of the pill)                                          | Yes                                                          |
| 11    | `hud.spec.ts` (pixels of the HUD the same in dark and light)                                                                   | Yes                                                          |
| 12    | screenshots, compared by the implementer only                                                                                  | **Partly** – Bartosz looks                                   |
| 13    | `wallDecor.test.ts` (closed and open; the sign areas cover what is drawn)                                                      | Yes                                                          |
| 14    | `objectDecor.test.ts` (more than 3 apart in some channel, above the E2E tolerance)                                             | Yes                                                          |
| 15    | `familyAdventure.test.ts` (every level)                                                                                        | Yes                                                          |
| 16    | `objects.test.ts`; `levels.test.ts`; `adventureFile.test.ts`                                                                   | Yes; a level is parsed again through `readRoom`              |
| 17    | `hud.spec.ts`                                                                                                                  | Yes                                                          |
| 18    | the existing playthroughs                                                                                                      | Yes; edited tests leave out only the time and the timer pill |
| 19    | `wallDecor.test.ts` (at most 1200, the most in a room is 1006)                                                                 | Yes                                                          |
| 20    | `hud.spec.ts` (only single digits go through `fillText`, nothing changes outside the pill)                                     | Yes                                                          |
| 21–23 | –                                                                                                                              | **Open**, playtest                                           |

## Blocking issues

None.

## Suggestions (non-blocking)

- **S1. The test of criterion 9 checked a copy of the numbers – fixed with this report.** `STATUS` in `src/client/tv/hudLayout.ts` repeated the numbers written into `addStatusPill`. `addStatusPill` (`src/client/tv/sceneParts.ts`) now reads `STATUS`; the picture is the same (centre 34, radius 24).
- **S2. `textBox`, `labelBox` and `statusBox` are used only by tests – open.** They describe the layout next to the constants they use, and `statusBox` now describes the real pill, so they were left where they are. Move them to `testGeometry.ts` if Bartosz prefers.
- **S3. `openedAt ?? 0` in `src/client/tv/roomView.ts:72` – open.** It cannot happen today; if it ever did, the timer would show the whole time since the page opened. Safer: `{ seconds: 0 }`.
- **S4. A server restart while the TV page stays open – open, known from the plan.** If the TV comes back only when the same room is open again, `Math.min` in `src/client/tv/tvModel.ts:54-55` keeps the older moment until the page is reloaded. Fix if seen: option 2b of the plan.
- **S5. Speed – open, for criterion 21.** The decorations are Phaser `Graphics` in the still layer; WebGL may still go through their paths in every frame. The budget of 1200 points keeps it small. If the Christmas laptop is slow, draw the still layer into one texture per room. The wall decorations are a separate `Graphics` object (`src/client/tv/RoomScene.ts:239`), not the one of the walls as the plan said; the difference is negligible.
- **S6. Test first and a flaky test – process.** The night log says some tests were run red only afterwards, and one unit test failed once after step 10. A possible candidate is the lower bound `>= 1200` after a `setTimeout` of 1200 ms in `src/server/roomTime.test.ts:124` (Node may fire about 1 ms early). Both runs of this review were green.
- **S7. Criterion 23 – playtest note.** In the Parcel Warehouse the garland of six colours hangs over coloured parcels. Watch whether the children take the bulbs for a clue.

## Checklist, scope and deviations

- The [checklist](../sdlc/REVIEW_CHECKLIST.md) is met: `src/shared/` stays pure (`viewForTv` gets `now`), the TV gets nothing private, new text is in both languages in `src/client/tv/strings.ts`, the protocol change is in `PROTOCOL.md` and validated with negative tests, `v` stays `0`.
- Nothing outside the scope. No new dependency, no ADR needed.
- The deviations in the night log are accepted. The changed lines of the old tests were read: no expectation was weakened.

## Not checked

- Nobody compared the rooms with the design by eye in this review.
- The deliberate breakages of the implementation were not repeated.
- Real TV, real phones, the Christmas laptop.
