# Review 025: Own fonts (S-49)

- Spec: `docs/specs/025-own-fonts.md`
- Plan: `docs/plans/025-own-fonts.md`
- Branch: `night/2026-12-20`, diff `f1e6441..f13b5b1`; the fix of S1 is `b7bd5ed`
- Reviewer: agent `reviewer` (reading and E2E tests); the main session ran `npm run check` and fixed S1
- Date: 2026-12-20

## Verdict: ✅ no blocking issues

Criteria 1–5 and 7–17 are met, and 18 on the TV. Criterion 6 was only checked by hand in the implementation. Criteria 19 and 20, and the phone in 18, can only be judged in the playtest.

## Results

- `npm run check`: ✅ green on `f13b5b1` and again with the fix of S1 – lint and typecheck clean, Vitest 146 files / 5819 tests passed.
- `npx playwright test tests/e2e/fonts.spec.ts`: ✅ 9 of 9, before and after the fix.
- `elf-choice`, `feeding`, `plates`, `lobby`, `card-layout`, `language`, `pad`, `tv-scale`: ✅ 66 of 66, before the fix, which changes only a test.
- The rest of the E2E suite was not repeated. The night log of the implementation reports 130 tests, all green.
- The SHA-256 of both `.woff2` files are those of the plan.

Everything ran in Chromium on the desktop. Nothing ran in Safari, on the laptop, the TV or real phones.

## Acceptance criteria

Criteria are numbered as in the spec. Files without a folder are in `src/client/tv/`; **E2E** = `tests/e2e/fonts.spec.ts`.

| #      | Test(s)                                                                          | Met?                                                                                 |
| ------ | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 1      | E2E "the TV writes…" and "the phone writes…"; `tests/tooling/phoneFonts.test.ts` | Yes; the big digit of a card only in the unit test                                   |
| 2      | E2E "every letter of the game comes from the font itself…"                       | Yes, on a canvas and in HTML                                                         |
| 3      | `tests/tooling/gameLetters.test.ts`                                              | Yes; see S4                                                                          |
| 4      | `tests/tooling/fontFiles.test.ts`, E2E "both fonts come from the laptop…"        | Yes                                                                                  |
| 5      | E2E "both fonts come from the laptop…", on the built pages                       | Yes                                                                                  |
| 6      | by hand, as the spec says                                                        | Yes according to the implementation; **not repeated here**                           |
| 7      | `tests/tooling/fontFiles.test.ts`                                                | Yes, 70 KB                                                                           |
| 8      | E2E "a font that is a second late…", `fonts.test.ts`                             | Yes                                                                                  |
| 9      | the same E2E test, `phoneFonts.test.ts`                                          | Yes                                                                                  |
| 10     | E2E "fonts later than 3 seconds…" and "without the fonts…", `fonts.test.ts`      | Yes                                                                                  |
| 11     | E2E "both fonts come from the laptop…", `language.spec.ts`, `tv-scale.spec.ts`   | Yes; the change of the scene by reading: the only wait is before Phaser starts       |
| 12     | E2E "the texts of the lobby…", `lobby.spec.ts`, `stripLayout.test.ts`            | Yes, since the fix of S1 also between the texts of the left column                   |
| 13     | `factoryLayout.test.ts`                                                          | Yes                                                                                  |
| 14     | `roomPictures.test.ts`, `feeding.spec.ts`                                        | Yes                                                                                  |
| 15     | `plateLinesLayout.test.ts`, `roomPictures.test.ts`, `plates.spec.ts`             | Yes                                                                                  |
| 16     | `doneLayout.test.ts`, `endingLayout.test.ts`                                     | Yes, with an estimate of 0.6 of the size per letter (the plan measured at most 0.58) |
| 17     | `card-layout.spec.ts`, `pad.spec.ts`, `elf-choice.spec.ts`, `safe.spec.ts`       | Yes; `safe.spec.ts` did not run in this review                                       |
| 18     | E2E "nothing is cut off a letter…"                                               | Yes on the TV; **phone open**, playtest                                              |
| 19, 20 | –                                                                                | **Open**, playtest                                                                   |

## Blocking issues

None.

## Suggestions (non-blocking)

- **S1. "No text covers another one" was tested only in the tiles – fixed with this report.** The story moved the title of the lobby, but nothing compared it with the tagline, the description and the QR code. `tests/e2e/fonts.spec.ts` now measures them in both languages. The game itself was right: at least 18 px are free between tagline and title, 56 px between title and description, 50 px down to the QR code. The test turns red when the title is moved up or the description down.
- **S2. A name that begins with "j" starts 3–4 px further right – open.** `textPadding` in `src/client/tv/fonts.ts` gives the hook of the j space, and Phaser draws after it. `measureText` does not know this space, so the gap before the bold "Start" in a hint and the end of a pill in the strip lose as much. Nothing is cut off or covered. Found by reading only. Fix, if wanted: move texts that are aligned left back by this padding in `addText`.
- **S3. A time limit in an E2E test can fail on a slow machine – open.** `expect(released - tv.start).toBeLessThan(2500)` in the test of the late font is red when opening both pages takes too long, although the game is right. It has not been seen to fail. Fix, if it does: the TV and the phone in separate tests.
- **S4. The check of the characters does not see escapes – open.** `checkSourceLetters` in `tests/tooling/gameLetters.ts` reads the source, so `\u2605` or `&#9733;` would pass. There are none today, and the texts in `strings.ts` and the JSON files are safe, because they are read as data.

## Edge cases that were checked

By reading, together with the tests above:

- **A failed load, an empty list or the time limit** all lead to the font of the device. A font that arrives later changes nothing any more.
- **The connection starts before the wait**, so no message of the server is lost.
- **Two phones at once, disconnects, 2 and 6 players:** no logic changed.
- **Privacy:** no view changed, so the TV gets nothing new.

## Checklist, scope and deviations

- The [checklist](../sdlc/REVIEW_CHECKLIST.md) is met, except what only the playtest can show. Skills in the strip still have 20 px, as before this story.
- `src/shared`, `src/server`, `content`, `package.json` and `docs/design` are unchanged. No new dependency, no ADR needed.
- The deviations in the night log are accepted: the ink is compared with a second drawing, and a swapped font is noticed by the test of the letters.
- Buttons and codes that are not bold get Rubik, although the table of the spec can be read in another way. This follows the answer to question 2 of the spec and is in the night log for Bartosz.

## Not checked

- The look as a whole: nobody judged the pictures of the screens in this review.
- `make_fonts.py` was not run from the original files, and the deliberate breakages of the implementation were not repeated.
- Safari, real phones, the TV and the Christmas laptop.
