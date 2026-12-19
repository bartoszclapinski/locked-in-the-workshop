# Review 013: Light picture for the Christmas laptop (S-47)

- Spec: `docs/specs/013-light-picture.md`
- Plan: `docs/plans/013-light-picture.md`
- Branch: `night/2026-12-19` (diff `270a87d..ec504b7`)
- Reviewer: agent `reviewer` (read-only, ran no tests); the main session ran the checks
- Date: 2026-12-19

## Verdict: ✅ no blocking issues

Ready for the playtest, but not `Done`: criterion 8 (smoothness on the laptop) and criterion 9 (the look from the sofa) are open and need Bartosz.

## Results

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 80 files / 1774 tests passed.
- `npm run test:e2e`: ✅ 92 of 92 passed (Chromium, one full run, 9.7 minutes).

Both ran on `ec504b7`, on the desktop. They say nothing about speed on the laptop.

## Acceptance criteria

"Yes" means: the code does it and a test asserts it. The reviewer judged this by reading; the runs are above.

Short names: **TS** = `tests/e2e/tv-scale.spec.ts`, **SP** = `tests/e2e/sharp-picture.spec.ts`, **PS** = `src/client/tv/pictureSize.test.ts`.

| #   | Criterion                              | Test(s)                                    | Met?               |
| --- | -------------------------------------- | ------------------------------------------ | ------------------ |
| 1   | Size and place for the table           | TS 45 (9 windows × 2 addresses), PS        | Yes                |
| 2   | `?picture=` in a 4K window             | TS 71, PS                                  | Yes                |
| 3   | Same layout with `/tv/` in 4K          | SP 138                                     | Yes                |
| 4   | Sharper than `?picture=720`            | SP 93, limit 0.88                          | Yes                |
| 5   | Language label and QR code in 4K       | SP 282, third case                         | Yes                |
| 6   | 4K tests of spec 012, limits unchanged | SP 93, SP 138, SP 282 with `?picture=2160` | Yes                |
| 7   | Window grows to 4K and back            | TS 96                                      | Yes                |
| 8   | Smooth on the Dell XPS                 | –                                          | **Open**, playtest |
| 9   | Easy to read from the sofa             | –                                          | **Open**, playtest |

The 4K tests were not weakened: all limits of spec 012 are the same, the three tests now also check that the drawing is really 4K, and no old expectation was dropped.
Only the time limit of the layout test grew from 30 to 60 s, as planned, because it has a fourth page.

## Blocking issues

None. The reviewer traced a window that grows past the limit, the scale of texts and camera, and the documents, and found no bug. `src/shared/`, the server, the phone, the protocol and `content/` did not change.

## Suggestions (non-blocking)

- **N1. Criterion 12 of spec 012 now compares something else** – `docs/specs/012-sharp-picture.md:9`. On a 4K screen `/tv/` is now Full HD, so "clearly sharper" than `?picture=720` is harder to see. **Fixed** with a sentence in the note, after this review.
- **N2. `/tv?picture=720` without the slash loses the setting** – `src/server/staticFiles.ts:29`. The redirect to `/tv/` drops everything after `?`, so the page uses Full HD. This is older than S-47 and outside its scope, but it can
  disable the rescue for a slow laptop. Confirmed in the code, not tried in a browser. Fix: keep the query in the redirect, with a case in `http.test.ts`, e.g. in S-12. **Open**; until then write the address with the slash.
- **N3. The blur limit depends on the list of room codes** – `tests/e2e/sharp-picture.spec.ts:72`. A new code could make the test fail at random. **Fixed** with a sentence in the comment, after this review.
- **N4. Time of the letters test** – `tests/e2e/sharp-picture.spec.ts:93`. The reviewer asked whether it is close to its limit of 30 s. It took 11.9 s, so nothing to do.

## Scope and deviations

- Nothing outside the scope: in the game only the constants in `src/client/tv/pictureSize.ts` changed. No deviation from the plan.
- Suggestions N1–N4 of [review 012](012-sharp-picture.md) are still open, as the spec says.
