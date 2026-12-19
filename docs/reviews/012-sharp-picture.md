# Review 012: Sharp picture on the TV (S-30)

- Spec: `docs/specs/012-sharp-picture.md`
- Plan: `docs/plans/012-sharp-picture.md`
- Branch: `night/2026-12-19` (diff `64e78aa..57ef3d3`)
- Reviewer: agent `reviewer` (read-only, ran no tests); the main session ran the checks
- Date: 2026-12-19

## Verdict: ✅ no blocking issues

Ready for the playtest, but not `Done`: criterion 11 (smoothness on the laptop) and criterion 12 (the TV) are open and need Bartosz.

## Results

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 80 files / 1771 tests passed.
- `npm run test:e2e`: ✅ 79 of 79 passed (Chromium, one full run, 9.6 minutes).

## Acceptance criteria

"Yes" means: the code does it and a test asserts it. The reviewer judged this by reading; the runs are above.

Short names: **TS** = `tests/e2e/tv-scale.spec.ts`, **SP** = `tests/e2e/sharp-picture.spec.ts`, **PS** = `src/client/tv/pictureSize.test.ts`.

| #   | Criterion                        | Test(s)                                                          | Met?                                                                                                                      |
| --- | -------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 1   | Size and place for the table     | TS 29 (all 8 rows), PS                                           | Yes                                                                                                                       |
| 2   | 1280×720 looks as before         | the existing picture tests, with their expectations as they were | Yes; only the sizes in TS changed, as the spec says                                                                       |
| 3   | Letters have more pixels in 4K   | SP 78                                                            | Yes                                                                                                                       |
| 4   | Same layout in three sizes       | SP 110                                                           | Yes for the tested elements, see N1. Single letters of the room code can be up to 1.33 px off (⚠️ decision 2 of the plan) |
| 5   | Change of size in a running game | SP 147, SP 207 (status pill)                                     | Yes, see N2                                                                                                               |
| 6   | Only `devicePixelRatio` changes  | TS 76                                                            | Yes, emulated; real zoom and a second screen: playtest                                                                    |
| 7   | Language label                   | SP 248, both sizes                                               | Yes                                                                                                                       |
| 8   | QR code                          | SP 248, 3 points of every module                                 | Yes, by comparing pixels; a scan with a real phone: playtest                                                              |
| 9   | `?picture=`                      | TS 52, PS                                                        | Yes                                                                                                                       |
| 10  | Second game                      | SP 311                                                           | Yes                                                                                                                       |
| 11  | Smoothness on the laptop         | measured only on the desktop, see below                          | **Open**                                                                                                                  |
| 12  | Comparison on the TV             | –                                                                | **Open**, playtest                                                                                                        |

## Blocking issues

None. The reviewer traced these paths in the code and in the source of Phaser, and found no bug: making the texture of the empty place again, the camera after a
change of size, a change before the first view or during a slide, and the clickable area of the language label. `src/shared/`, the server, the phone, the protocol and `content/` did not change.

Criterion 11 does not block the review, because no change of the code can close it: it needs the laptop.

## Smoothness

Copied from the [night log](../night-log/2026-12-19.md); the review did not measure again. Measured once on 2026-12-19, 10 seconds each, with 6 elves of which two walked all the time.
Computer: **the desktop**, i7-7700K, GeForce RTX 3080 Ti, 144 Hz monitor, headed Chromium. **These numbers prove nothing about the laptop with integrated Intel graphics.**

| Window    | Address         | Drawing   | Average      | Frames over 34 ms | Longest frame | Our work in a frame (99% / longest) |
| --------- | --------------- | --------- | ------------ | ----------------- | ------------- | ----------------------------------- |
| 1920×1080 | `/tv/`          | 1920×1080 | 143.9 frames | 0%                | 7.2 ms        | 1.1 / 1.5 ms                        |
| 3840×2160 | `/tv/`          | 3840×2160 | 143.9 frames | 0%                | 7.3 ms        | 1.2 / 1.8 ms                        |
| 3840×2160 | `?picture=1080` | 1920×1080 | 143.9 frames | 0%                | 7.2 ms        | 1.2 / 1.6 ms                        |
| 3840×2160 | `?picture=720`  | 1280×720  | 143.9 frames | 0%                | 7.2 ms        | 1.2 / 1.6 ms                        |

WebGL textures before and after 5 changes of size there and back: lobby 30 and 30, room 21 and 21.

## Suggestions (non-blocking)

- **N1. Compare more elements in the bigger windows** – `tests/e2e/sharp-picture.spec.ts:92`. Criterion 4 says "every element", but the dashed empty place, the hint, the furniture and the
  "Room complete" card are not compared above 1280×720. The empty place matters most: it has a scale of its own in `LobbyScene.ts`, and no test would notice a wrong one.
- **N2. Check an elf by pixels at 1920×1080 in the running game** – `tests/e2e/sharp-picture.spec.ts:183`. The tiles come from the hidden DOM, which does not depend on the drawing.
- **N3. Shrink the window to 1×1 from 1920×1080** – `tests/e2e/tv-scale.spec.ts:67`. Now the drawing is already 1280×720 before, so the size cannot show a mistake.
- **N4. One pixel at unusual Windows scales** – `src/client/tv/pictureSize.ts:21`. A suspicion, not verified: `innerWidth` is rounded, so e.g. 225% on a 4K screen could give 2159 lines and a slightly soft picture. It is within the ±1 px of criterion 1.

## Scope and deviations

- Nothing outside the scope, and no deviation that is missing in the night log.
- Commit `f3a0190` (hardware in the GDD, story S-47) is in the range, but it is Bartosz's own and not judged here.
- The default of 4K follows the approved spec, but not the newer decision in section 10 of the GDD (at most Full HD). S-47 corrects this. Until then, the laptop should open `/tv/?picture=1080`.
