# Review 011: Safe, door and "Room complete" (S-10)

- Spec: `docs/specs/011-safe-and-room-complete.md`
- Plan: `docs/plans/011-safe-and-room-complete.md`
- Branch: `night/2026-12-19` (diff `5b8cbcf..0f965c6`)
- Reviewer: agent `reviewer` (read-only, ran no tests); the main session ran the checks and looked into the failures
- Date: 2026-12-19

## Verdict: ⚠️ fixes needed

One blocking issue: the E2E run is not green, because two new tests of this story are not stable. Reading the code showed no bug in the game.

## Results

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 79 files / 1753 tests passed.
- `npm run test:e2e`: ❌ **2 failed, 60 passed** (Chromium, one full run, 14.9 minutes). Both failures are in `tests/e2e/safe.spec.ts`.
- The two failed tests alone, 4 times each: line 300 failed 1 of 4, line 410 passed 4 of 4.
- The whole `safe.spec.ts` alone, once: 8 of 8 passed.

## Acceptance criteria

"Yes" means: the code does it and a test asserts it. The reviewer judged this by reading; the runs are above.

Short names: **RG**, **PH**, **TV**, **PA** = `reduceGame`, `phoneView`, `tvView`, `playAgain` (`src/shared/game/*.test.ts`),
**SF** = `src/server/safe.test.ts` (real WebSocket), **E2E** = `tests/e2e/safe.spec.ts`, **CL** = `tests/e2e/card-layout.spec.ts`,
**PR** = `content/rooms/packing-room-v1.test.ts`, **RS** = `content/rooms/rooms.test.ts`, **KP** = `src/client/phone/keypad.test.ts`.

| #   | Criterion                          | Test(s)                                                                 | Met?                                                     |
| --- | ---------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------- |
| 1   | Keypad opens with both buttons     | RG, PR, SF, E2E                                                         | Yes                                                      |
| 2   | Digits, fifth digit, C             | KP, E2E                                                                 | Yes                                                      |
| 3   | OK with fewer than 4 digits        | KP, E2E                                                                 | Yes                                                      |
| 4   | Wrong code, also twice             | RG, SF, E2E                                                             | Yes                                                      |
| 5   | Digits stay                        | KP, `phoneModel.test.ts`, E2E                                           | Yes                                                      |
| 6   | Closed and opened again: empty     | E2E                                                                     | Yes                                                      |
| 7   | Only your own digits               | E2E                                                                     | Yes                                                      |
| 8   | The code is never sent             | SF (raw messages), PH, TV                                               | Yes                                                      |
| 9   | Keypad without a connection        | `phoneModel.test.ts`, `phoneSession.test.ts`, SF, E2E 300               | Yes by the unit and integration tests; E2E unstable (B1) |
| 10  | 400 ms without taps                | E2E                                                                     | Yes                                                      |
| 11  | Computer keys                      | `padKeys.test.ts`, E2E                                                  | Yes                                                      |
| 12  | Sentence of the Keen Ear           | PH, PR                                                                  | Yes                                                      |
| 13  | The right code opens safe and door | RG, SF, E2E (pixels)                                                    | Yes                                                      |
| 14  | Keypad open on another phone       | RG, SF                                                                  | Yes                                                      |
| 15  | Safe or door at (6, 0)             | `placedRoom.test.ts`, PR                                                | Yes                                                      |
| 16  | Locked door                        | PR                                                                      | Yes                                                      |
| 17  | Reload after the opening           | SF, E2E                                                                 | Yes                                                      |
| 18  | Action at the door ends the room   | RG, SF, PR (both tiles), E2E                                            | Yes                                                      |
| 19  | Time                               | RG, TV, `doneView.test.ts`                                              | Yes                                                      |
| 20  | Number of elves and dots           | `doneView.test.ts`, TV, E2E 410                                         | Yes; E2E failed in the full run (B1)                     |
| 21  | Late requests after the end        | RG, SF                                                                  | Yes                                                      |
| 22  | Same end screen after a reload     | SF, E2E                                                                 | Yes                                                      |
| 23  | Play again                         | `lobby.test.ts`, SF, E2E                                                | Yes                                                      |
| 24  | Only the host has the button       | PA, E2E                                                                 | Yes                                                      |
| 25  | `notAllowed`                       | SF                                                                      | Yes                                                      |
| 26  | Second game is fresh               | PA, SF                                                                  | Yes, see N2                                              |
| 27  | 60 seconds for a napping player    | `lobby.test.ts`                                                         | Yes                                                      |
| 28  | The button is not where Action was | CL                                                                      | Yes                                                      |
| 29  | Playthrough                        | PR (six elves; Handyman and Keen Ear)                                   | Yes                                                      |
| 30  | All choices of elves, all tiles    | RS                                                                      | Yes                                                      |
| 31  | The digits make the code           | RS                                                                      | Yes                                                      |
| 32  | Mistakes in a room file            | `closeUps.test.ts`, `room.test.ts`, `rules.test.ts`, `roomFile.test.ts` | Yes                                                      |
| 33  | Another object, 3 digits           | RG                                                                      | Yes                                                      |
| 34  | 360×640, both languages            | CL                                                                      | Yes in Chromium, see N1                                  |
| 35  | Card on the TV                     | `doneLayout.test.ts`                                                    | Yes, with assumed letter widths; real fonts: playtest    |

## Blocking issues

### B1. Two new E2E tests fail some of the time

`tests/e2e/safe.spec.ts:300` and `:410`, both in `takesTaps` (`:60`): the pad must be visible within 1000 ms.

The Definition of Done asks for a green `npm run test:e2e`. A test that fails some of the time also hides real bugs, and here it can stop the next stories.

- **Line 300, "without a connection the keys look inactive…" (call at `:317`) – the limit is wrong.** The test makes the page lose its connection, and
  then gives it 1 s to be back on the pad. The game waits 500 ms on purpose before the first attempt (`FIRST_DELAY_MS` in `src/client/common/backoff.ts`),
  so only about half a second is left to connect, return to the seat and draw. In both failures the page still said „Brak połączenia – próbuję ponownie…”.
  Criterion 9 sets no time for the return.
  **Fix:** wait for the return with the default limit of Playwright and only then check that the pad takes taps. Leave the limit of 1 s in
  the other uses of `takesTaps`, where the spec asks for it.
- **Line 410, "the tv shows Room complete over the dark room" (`finish` at `:88`) – cause not proven.** After OK the phone was connected and its slots were
  empty, but the answer was not on the screen within 1 s. It failed once in 6 runs. The laptop was slow at that moment: in the trace a single tap on
  the key 7, a moment earlier, took 2.8 s. A slow laptop is therefore the likely cause, but a lost answer is not ruled out.
  **Fix:** first look whether the `keypad` message was sent and when its answer came. If it was only late: this test is about the
  picture on the TV, so its preparation in `finish` does not need the limit of 1 s. Criteria 13 and 18 must keep a test with that limit.

Afterwards: `safe.spec.ts` several times in a row, then one full green run. Do not skip tests and do not turn on retries.

## Suggestions (non-blocking)

- **N1. The longest name of a host is not the longest one** – `tests/e2e/card-layout.spec.ts:303`. The test uses 12 letters, but a repeated name gets a
  number, e.g. "WWWWWWWWWWWW 2" (14 characters), and this player can become the host. Criterion 34 asks for the longest name. It probably fits; nobody
  measured it. Fix: use that name, as `src/client/tv/doneLayout.test.ts` does.
- **N2. A test that depends on the speed of the laptop** – `src/server/safe.test.ts:285`. The second game must show fewer whole seconds than the first, which
  lasts only a little over 1.1 s. A second game of 1 s or more can fail it. It has not failed so far. Fix: compare with the time measured from the second Start.

## Checklist

- Passed: plan ticked off with deviations described, purity of `src/shared/`, rules only in `src/shared/`, no code, digits or wrong codes in `TvView`, `keypad`
  and `playAgain` validated and described in `PROTOCOL.md`, room only in `content/`, no skipped tests, time passed in as an argument, disconnect and return,
  texts in both languages, sizes of buttons and texts, files in English.
- Not passed: a stable, green E2E run (B1).
- Looked for and not found: two codes at once, late requests after the end and after "Play again", a replaced phone, a host who leaves at the end,
  differences between 2 and 6 players, leaks of the code. That a late action right after "Play again" is harmless was only read, not tested.
- **Not part of S-10:** commit `0f965c6` (adventure "Santa's Factory" in VISION, GDD and backlog) is in the range, but this report does not judge it.

## Not verified

- iPhone, Firefox, Safari, and the laptop connected to the TV with HDMI.
- The [playtest of 2026-12-19](../playtests/011-2026-12-19.md) with 3 people on Android phones went from the lobby to "Room complete". Return after a lock or a loss
  of Wi-Fi, the language switch and "Play again" were not reported separately. The poor texts on the TV are S-30.

## Fixes (2026-12-19, round 1)

Only tests changed; the game code is the same. The verdict above is from before these fixes.

- **B1, line 300** (`417ba86`): the return after a lost connection is awaited with the default limit of Playwright (5 s).
- **B1, line 410** (`417ba86`): the answer was late, not lost. The old trace was gone, so the same steps were repeated 8 times with a temporary test, with
  up to 24 busy processes on 8 cores: every code sent got exactly one answer, and no connection closed. In the slowest run the page had the pad
  119 ms after the code was sent, but Playwright saw it only after 1.9 s. `finish` now uses the default limit. Criteria 13 and 18 keep the limit of 1 s in
  "the keypad collects four digits…", "the open door and the end are golden…" and "two players find the code…".
- **A third place of the same kind**, found by repeating the file (1 of 24 tests failed): the pad after Start of the second game, in "two players find the
  code…". Its trace shows the answer on the phone 0.23 s after `start`. Criterion 26 sets no time, so it has the default limit, too (`417ba86`).
- **N1** (`a178841`): the end screen is measured with "WWWWWWWWWWWW 2"; it fits in both languages.
- **N2** (`32e0d65`): the time of the second game is compared with the time measured from its Start. With the clock of the first game
  kept on purpose, the test fails as it should.

Results: `npm run check` green (79 files / 1753 tests), `safe.spec.ts` 3 times in a row 24 of 24, then the full `npm run test:e2e` 62 of 62 (14.5 minutes).

Still open: the remaining limits of 1 s also measure the laptop, so a very slow moment can still fail one of them.

## Review, round 2 (2026-12-19)

- Diff: `5b8cbcf..74fdff1`, without `0f965c6`. The agent `reviewer` judged the whole story again, read-only; the main session ran the checks.

### Verdict: ⚠️ fixes needed

One blocking issue (B2): the full E2E run is not green. The reviewer found no blocking issue in the code or the tests, but did not run the E2E tests
and made the verdict depend on a green run.

### Results

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 79 files / 1753 tests passed.
- `npm run test:e2e`: ❌ **1 failed, 61 passed** (Chromium, one full run, 19.7 minutes). Failed: `tests/e2e/return.spec.ts:237`. All 8 tests of `safe.spec.ts` passed.
  The reviewer ran Vitest, lint and typecheck during the first minutes of this run.
- The failed test alone, 8 times, with nothing else started by the review: **1 of 8 failed**, with the same error.

### Findings of round 1

| Finding                            | Status                                                                                                                       |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| B1, return after a lost connection | Fixed; criterion 9 sets no time, and the other assertions are all there                                                      |
| B1, "Room complete" on the TV      | Fixed; criteria 13 and 18 keep the limit of 1 s in "two players find the code…". "Late, not lost" could not be checked again |
| Start of the second game           | Accepted; criterion 26 sets no time                                                                                          |
| N1, the longest name               | Fixed                                                                                                                        |
| N2, time of the second game        | Fixed, not weakened (by calculation, no mutation was run)                                                                    |

### Acceptance criteria

All 35 criteria of the spec have a test, and by reading the code all are met. The table of round 1 still holds, with two changes: the E2E tests of
criteria 9 and 20 passed in this run, and criterion 34 is now measured with the longest name (Chromium only).

### Blocking issue

#### B2. The test of a napping elf in the room fails some of the time

`tests/e2e/return.spec.ts:253`, "a napping elf leaves the floor and is dimmed in the strip until it returns". After `kuba.close()` the strip on the TV must
say „Drzemie…” within 1000 ms. In both failures it still said „Mały”.

- **Why it blocks:** the test is from S-07, and this story did not change it, but the story changed code on its path: `updateLobby` in `src/server/hub.ts`,
  `gameAfterLobbyChange`, `src/client/tv/mirror.ts` and `RoomScene.ts`. So it is an affected scenario, and the Definition of Done asks for it to be green.
- **Cause: not proven.** In the traces the page closed at once (82 ms in the first one), and the TV still had the old text about 1.1 s and 0.8 s after the
  close began, at the last look of Playwright. Just before, the test takes three screenshots of the canvas, 1.7–2.6 s each in the first trace, so a TV page
  that is still busy is a likely cause. The traces do not contain the WebSocket messages, so a late or lost `tvView` is not ruled out.
  It is also not known whether the test was already unstable before this story.
- **How to fix:** first record when the server sends the `tvView` with the absent player, when the TV page receives it and when the text changes.
  Run the same test on `5b8cbcf` to see whether this story made it slower. If the game is late, fix the game.
  If only the screenshots are in the way, let the test measure the second at a moment when the TV is not busy with them.
  **Do not simply remove the limit:** criterion 8 of `docs/specs/007-return-after-disconnect.md` asks for 1 second.

Afterwards: this test several times in a row, then one full green run. Do not skip tests and do not turn on retries.

### Suggestions (non-blocking)

- **N3. Preparation steps with a limit of 1 s** – `tests/e2e/safe.spec.ts:51` (`walkOlaToTheSafe`) and `:68` (`openKeypad`). They also prepare tests that are
  not about speed, so the same kind of failure can come back. Fix: the default limit in these helpers, and `WITHIN_A_SECOND` passed explicitly
  in "the keypad collects four digits…" (criterion 1) and "two players find the code…" (criteria 13 and 18).

### Checklist

Everything passes except the green E2E run (B2). "Not verified" of round 1 still applies.

## Fixes (2026-12-19, round 2)

Only tests and the configuration of the tools changed; the game code is the same. The verdict of round 2 is from before these fixes.

- **B2** (`d243d45`): the cause is found, and it is neither the strip on the TV nor a lost message. The test browser drew the TV with the processor (SwiftShader), in a
  process with a higher priority than the server of the game. The server then got no processor time for up to 1.9 s, and it noticed the closed
  phone late. Temporary measurements in the server and the page, removed afterwards, show it:
  - During these gaps the server used 0–16 ms of its own processor time, so it was waiting, not working.
  - The TV changed the text within about 0.1 s after the server had sent the view.

  | Drawn by                       | Code      | From closing the phone to „Drzemie…” | Over the limit of 1 s |
  | ------------------------------ | --------- | ------------------------------------ | --------------------- |
  | processor                      | this one  | 145–3238 ms                          | 10 of 17              |
  | processor, no screenshots      | this one  | 161–1217 ms                          | 2 of 8                |
  | processor                      | `5b8cbcf` | 344–1357 ms                          | 2 of 10               |
  | graphics card (`--enable-gpu`) | this one  | 13–34 ms                             | 0 of 16               |

  The test was therefore already unstable before S-10. The load of the laptop changed between the runs, so the table does not tell whether S-10 made it
  slower. The tests now use the graphics card. The limit of 1 s stays.

- **Comparing pictures** (`9721d37`): a consequence of the graphics card. Two pictures of a still screen differ by 1 of 255 in up to 47 color values, so the first full
  run failed in `room.spec.ts:77` (61 of 62). `changedPixels` now compares them with the tolerance of 3 that `countPixels` already had. It is used in
  `room`, `language` and `elf-choice`, also where a change is expected, because there the noise alone would have passed the test.
- **N3** (`83fc9e1`): `walkOlaToTheSafe` and `openKeypad` have the default limit; "the keypad collects four digits…" and the opening of the safe in
  "two players find the code…" pass `WITHIN_A_SECOND`.
- **Lint** (`5c8e946`): not from the review. `npm run check` failed on scripts in `.night/`, which git ignores, so ESLint skips this folder now, too.

Results: `npm run check` green (79 files / 1753 tests), `return.spec.ts` and `safe.spec.ts` 3 times 48 of 48, `room`, `language` and `elf-choice` 3 times 45 of 45,
then the full `npm run test:e2e` 62 of 62 (8.6 minutes; before 14.5–19.7).

Still open: on a computer without a graphics card Chromium goes back to drawing with the processor, and the limits of 1 s can fail again.

## Review, round 3 (2026-12-19)

- Diff: `5b8cbcf..f1fb92e`, without `0f965c6`. The agent `reviewer` judged the whole story again by reading only; the main session ran the checks.

### Verdict: ✅ done

No blocking issues. The story can go to the playtest.

### Results

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 79 files / 1753 tests passed.
- `npm run test:e2e`: ✅ green – 62 of 62 (Chromium, one full run, 8.6 minutes).

### Findings of the earlier rounds

| Finding                            | Status                                                                                                                         |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| B1, return after a lost connection | Fixed                                                                                                                          |
| B1, "Room complete" on the TV      | Fixed; criteria 13 and 18 keep the limit of 1 s in other tests                                                                 |
| B2, the napping elf                | Fixed; the test and its limit of 1 s are unchanged, and it passed in this run. The measurements of the cause were not repeated |
| N1, N2, N3                         | Fixed, no test weakened                                                                                                        |
| Tolerance when comparing pictures  | Accepted; it can hide only a color change of at most 3 of 255, and the checks that a picture has changed became stricter       |

### Acceptance criteria

All 35 criteria have a test and are met. The table of round 1 still holds, with the changes from round 2. Criterion 34 is checked in Chromium only,
and criterion 35 with assumed letter widths.

### Blocking issues

None.

### Suggestions (non-blocking)

- **S1. Drawing with the processor can also happen at home** – so far only the night log says it. If the browser of the laptop has hardware acceleration off,
  the TV page could slow down the server, as it did in the tests. This was not measured in a normal browser.
  Fix: add the check of `chrome://gpu` to S-12 or to the steps of the playtest.
- **S2. The E2E tests go back to the processor silently** – `playwright.config.ts:14`. Then the limits of 1 s fail at random again, and nobody sees why.
  Fix: print the WebGL renderer once per run, or warn about "SwiftShader".
- **S3. Every room must have a keypad** – `content/rooms/rooms.test.ts:129`. The first room without a safe would fail `npm run check`, although its file is valid.
  Fix in the story that adds such a room: ask for a keypad only in `packing-room-v1`.
- **S4. Documents** – the backlog had no link to this review, and the plan did not name the causes found in round 2. Fixed together with this report.

### Checklist

Everything passes; S4 was the only gap. "Not verified" of round 1 still applies: iPhone, Safari, Firefox, and the laptop connected with HDMI.
