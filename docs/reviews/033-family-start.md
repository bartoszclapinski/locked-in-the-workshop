# Review 033: Family start (S-12)

- Spec: `docs/specs/033-family-start.md`
- Plan: `docs/plans/033-family-start.md`
- Branch: `night/2026-12-20`, diff `b95986f..7cfd79d`
- Reviewer: agent `reviewer` (read-only); the main session checked the suggestions, fixed them and wrote this report
- Date: 2026-12-21

## Verdict: ✅ done, no blocking issues

The code follows the spec and the plan. Criteria 9 and 20 can only be checked on the real laptop and TV. Five small suggestions (S1–S5) were fixed together with this report, only in texts and one test.

## Results

- **`npm run check` on `7cfd79d`: ✅** lint, typecheck, Vitest 170 files / 10900 tests; run by the reviewer and again by the main session.
- **`npm run test:e2e` on `7cfd79d`: ✅** 150 of 150 in one run, 40.6 minutes. This is the single full run that the implementation phase did not have.
- **Extra repeats** of `full-screen.spec.ts` by the reviewer, next to the full run on the same server, had failures: 3 of 50 in one set, 50 of 210 in two others. The 50 were refused connections after the full run had stopped its server. One of the 3 was read: the TV was still in the game of another test (S4).
- **After the fixes:** see "Fixed with this report".

## Acceptance criteria

"By hand" was done in the implementation phase (night log) and not repeated here.

| #   | Criterion                                             | Test or evidence                                                     | Met?                            |
| --- | ----------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------- |
| 1   | The browser is opened once, after listening           | `openBrowser.test.ts`, `startGame.test.ts`                           | Yes; a real browser: playtest   |
| 2   | Never in dev                                          | `config.test.ts`, `startGame.test.ts`                                | Yes                             |
| 3   | `OPEN_BROWSER`                                        | `config.test.ts`, `startGame.test.ts`, `playwright.config.ts`        | Yes                             |
| 4   | The browser cannot be opened: one line, game goes on  | `openBrowser.test.ts`, `startGame.test.ts`                           | Yes                             |
| 5   | Lines in the console                                  | `lanAddresses.test.ts`, `startGame.test.ts`                          | Yes                             |
| 6   | Busy port: message, no browser                        | `startGame.test.ts`, `main.test.ts`                                  | Yes                             |
| 7   | Double click, path with spaces                        | `familyNight.test.ts` (content of the file); by hand                 | Yes; a real click: playtest     |
| 8   | No Node or `node_modules`: message, the window waits  | By hand, as the spec allows                                          | Yes                             |
| 9   | Start without internet                                | Checklist                                                            | **Open**, playtest              |
| 10  | Reminder of F11 appears and disappears within 1 s     | `fullScreen.test.ts`, `lobbyView.test.ts`, `full-screen.spec.ts`     | Yes; the real F11 key: playtest |
| 11  | No reminder at another address                        | `fullScreen.test.ts`                                                 | Yes                             |
| 12  | It covers and moves nothing, lobby only               | `roomView.test.ts`, `full-screen.spec.ts`; 4 of 6 pictures looked at | Yes                             |
| 13  | Asks to keep the screen on, and asks again            | `wakeLock.test.ts`, `full-screen.spec.ts`                            | Yes; a real screen: playtest    |
| 14  | The browser cannot or refuses                         | `wakeLock.test.ts`                                                   | Yes                             |
| 15  | The redirect keeps the query and stays on this host   | `http.test.ts`                                                       | Yes                             |
| 16  | Instructions complete, one A4 page                    | Read; A4 measured again after the fixes                              | Yes                             |
| 17  | Two equal versions, exact button names, no spoilers   | `familyGuide.test.ts`; read                                          | Yes                             |
| 18  | Every point of the checklist has Do, Expected, If not | Read                                                                 | Yes                             |
| 19  | Both commands green, no browser window                | Results above                                                        | Yes                             |
| 20  | Somebody else starts the game                         | –                                                                    | **Open**, playtest              |

## Blocking issues

None.

## Suggestions (non-blocking), all fixed

- **S1. The English page did not say how to switch to English** (`content/family-guide/en.md`, "Joining"). Every screen starts in Polish, so an English reader looked for **Join** and saw „Dołącz”.
- **S2. "Your elf is waiting" was not always true** (both pages). In the lobby the place ends after 60 seconds (`SEAT_LIMITS.lobbyMs`, `src/shared/lobby/lobby.ts:33`).
- **S3. Two rescues in the checklist did not survive a double click** (`docs/playtests/family-night-checklist.md:36`, `:52`). `LAN_IP` was set for one terminal only, and the file always opens the page without `?picture=720`. The checklist now says how to keep both.
- **S4. The first full-screen test depended on the test before it** (`tests/e2e/full-screen.spec.ts`). It waited 5 seconds for the lobby, although a game left behind may last almost as long. It now waits `SEAT_ENDS` (10 seconds), like the other tests. What it checks is the same.
- **S5. A second double click builds the pages again under the running game** (`package.json:13`, `vite.config.ts:20`): the build empties `dist/` before the busy port is noticed, so a page that loads just then could be missing. Found by reading, not reproduced. Both pages now say not to open the file again. **The cause stays**; checking the port before the build would be a change of its own.

### Fixed with this report

- `npm run check`: ✅ lint, typecheck, Vitest 170 files / 10900 tests.
- E2E: `fonts.spec.ts` and `full-screen.spec.ts`, in this order, 15 of 15. The whole suite was not repeated: no game code changed.
- Both pages, printed to a PDF with letters of 11 pt and margins of 15 mm, are still one A4 page. **The English one is almost full** (995 of 1009 px), so the next sentence there has to replace another one.
- The reviewer did not see these fixes.

## Checklist

- **Compliance:** nothing outside the scope; the plan is ticked off and the deviations are in the night log.
- **Architecture:** `src/shared/`, the protocol, `GameState`, `TvView` and the rooms are unchanged, so no new private data can reach the TV.
- **Quality:** no skipped test, no dead code, `console` only in `main.ts`. Two phones at once and a lost phone do not touch this code.
- **Player:** the new text on the TV is in both languages and 24 px high. The texts of `family-night.cmd` are in the file itself (logged: it must speak without Node).
- **`family-night.cmd`, by reading:** CRLF everywhere and kept by `.gitattributes`, the path is quoted, UTF-8 is set before the first Polish letter, every failure waits for a key.

## Not checked

- `family-night.cmd` was not run in this review.
- A real opening of the browser, the real F11 key, Edge, Firefox and Arc, and Ctrl+C in the window of the file.
- A start without internet, whether the TV really stays on, and the laptop on its battery.
- `setx LAN_IP` followed by a double click, and the names of settings in Windows, browsers and TVs.
- macOS and Linux: only the command that opens the browser is tested.
