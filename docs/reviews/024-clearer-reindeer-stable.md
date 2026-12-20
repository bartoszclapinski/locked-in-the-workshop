# Review 024: Clearer Reindeer Stable (S-48)

- Spec: `docs/specs/024-clearer-reindeer-stable.md`
- Plan: `docs/plans/024-clearer-reindeer-stable.md`
- Branch: `night/2026-12-20`, diff `8ed52f4..4715930`
- Reviewer: agent `reviewer` (by reading only); the main session ran `npm run check` and one E2E file
- Date: 2026-12-20

> **Spoilers**, as in the spec: the names of some reindeer and feeds.

## Verdict: ✅ no blocking issues

Criteria 1–20 are met. Criteria 21 and 22, and how the feed looks from the sofa (17), can only be judged in the playtest.

## Results

- `npm run check`: ✅ green on `4715930` and again with the small fix S2 below – lint and typecheck clean, Vitest 142 files / 5788 tests passed.
- `npx playwright test tests/e2e/feeding.spec.ts`: ✅ 3 of 3 passed with the fix S2 (Chromium, 27 seconds).
- The full E2E suite was not repeated in this review. The night log of the implementation reports 121 tests, all green.

Everything ran on the desktop. Nothing ran on the laptop, the TV or real phones.

## Acceptance criteria

Criteria are numbered as in the spec. Files without a folder are in `src/client/tv/`; **E2E** = `tests/e2e/feeding.spec.ts`.

| #      | Test(s)                                                                                    | Met?                                        |
| ------ | ------------------------------------------------------------------------------------------ | ------------------------------------------- |
| 1, 2   | `content/rooms/reindeer-stable.test.ts`                                                    | Yes                                         |
| 3      | `tests/e2e/card-layout.spec.ts`, which reads the texts from the room files                 | Yes; not run in this review                 |
| 4      | `feedings.test.ts`, `feedLines.test.ts`, E2E                                               | Yes                                         |
| 5      | `feedings.test.ts`, E2E                                                                    | Yes                                         |
| 6      | `feedings.test.ts`, E2E (a refused feed)                                                   | Yes                                         |
| 7      | `feedings.test.ts`, E2E with the real timer                                                | Yes                                         |
| 8      | `feedings.test.ts`                                                                         | Yes                                         |
| 9      | `feedings.test.ts`, `tvModel.test.ts`, E2E (reload)                                        | Yes                                         |
| 10     | `tvModel.test.ts`                                                                          | Yes                                         |
| 11     | `roomView.test.ts`, E2E                                                                    | Yes                                         |
| 12     | `roomView.test.ts`, `feedings.test.ts`                                                     | Yes                                         |
| 13     | `feedLines.test.ts`                                                                        | Yes; the agent also read all 56 sentences   |
| 14     | `roomPictures.test.ts`, E2E                                                                | Yes, with the fonts of the desktop; see S3  |
| 15     | `objectShapes.test.ts`, E2E (pixels)                                                       | Yes                                         |
| 16     | `objectShapes.test.ts`, `roomView.test.ts`                                                 | Yes                                         |
| 17     | `objectShapes.test.ts`                                                                     | Yes for the shapes; **look open**, playtest |
| 18     | `objectShapes.test.ts`, E2E (reload)                                                       | Yes                                         |
| 19     | the existing tests                                                                         | Yes; of the E2E tests only the new file ran |
| 20     | `src/server/reindeerStable.test.ts`, unchanged; the server and the protocol did not change | Yes                                         |
| 21, 22 | –                                                                                          | **Open**, playtest                          |

## Blocking issues

None.

## Suggestions (non-blocking)

- **S1. A lower time limit in an E2E test can fail on a slow machine – open.** `tests/e2e/feeding.spec.ts:130` expects more than 5 s from `since` to the end of the sentence, but `since` is taken only after the elf has walked away, and the 8 s run from the feeding. If the walk and the first check take more than 3 s, the test is red with correct code. It has not been seen to fail. Fix: measure from just before the Action. The exact 8 s are held by `feedings.test.ts`.
- **S2. A needless default value – fixed with this report.** `eaten` (and `sign`) of `reindeer` in `src/client/tv/reindeerShapes.ts` were optional, although the only caller always passes both. A new caller that forgot `eaten` would have got an empty trough without an error.
- **S3. The sentences are close to the floor – known, for S-49.** The margin is 10 px in Polish and 3 px in English, the latter only with gingerbread, which nobody eats. Wider letters of another `system-ui`, for example on the Christmas laptop, can make the top one of three sentences touch the floor. S-49 must measure this again.

## Edge cases that were checked

By reading, together with the tests above:

- **Two phones at once:** the server handles one feeding after the other; one view with both gives two sentences.
- **Disconnects:** a dropped bucket is in no object, so there is no sentence. The TV compares with its last view after a lost connection, and the timer does not depend on the connection.
- **Privacy:** the TV gets nothing new. After the first of two buckets the trough is full, so it does not tell that a second one is missing.
- **2 and 6 players:** no difference in this code.

## Checklist, scope and deviations

- The [checklist](../sdlc/REVIEW_CHECKLIST.md) is met, except the suggestions above and what only the playtest can show.
- The scope is points 1–3 of [playtest 022](../playtests/022-2026-12-20.md), with the README corrections named in the plan.
- The one deviation in the night log, flat keys in `strings.ts`, is accepted. No new dependency, no ADR needed.

## Not checked

- The drawings: in this review nobody looked at them as pictures.
- The deliberate breakages of the night log; they were not repeated.
- Reading from the sofa, the TV and the Christmas laptop.
