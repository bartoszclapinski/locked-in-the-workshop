# Plan 033. Family start

- Spec: `docs/specs/033-family-start.md` (story S-12)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-21) – to be confirmed by Bartosz
- Branch: `night/2026-12-20` (night mode, rule 1; otherwise `feat/033-family-start`)

## Approach

The body of `main.ts` moves into a function that gets its opener, its `dist/` and its console from outside, so a test can start the real family mode in its own process with a fake browser. The real opener is one short command of the system.
The TV page asks the browser itself whether it is in full screen (`display-mode: fullscreen`) instead of comparing sizes, and draws one more line in the lobby. The double-click file only checks what is missing and then runs `npm run start`.
Nothing in `src/shared/`, the protocol or the rooms changes.

_Measured_ means: run on 2026-12-21 in throwaway scripts outside the repo, on the development computer (Windows 10, Node 22.12, npm 10.8, Playwright 1.66 with Chromium 161). No browser window was opened. Everything else is read from the code or expected.

### The browser

```ts
// src/server/openBrowser.ts (new)
export interface OpenCommand {
  readonly command: string;
  readonly args: readonly string[];
}
export function openCommand(platform: NodeJS.Platform, url: string): OpenCommand;
/** Starts the command and does not wait for it. `onFailure` is called at most once; nothing is thrown. */
export function runOpener(command: OpenCommand, onFailure: () => void): void;
/** What the family mode uses: one line for the host when the browser cannot be opened. */
export function openBrowser(url: string, warn: (line: string) => void): void;
```

| System     | Command    | Arguments                        |
| ---------- | ---------- | -------------------------------- |
| `win32`    | `cmd.exe`  | `['/d', '/c', 'start', '', url]` |
| `darwin`   | `open`     | `[url]`                          |
| all others | `xdg-open` | `[url]`                          |

- **Windows, quoting.** `start` is a part of `cmd`, not a program. Its first quoted argument is the title of a window, so an empty one is given; Node writes `''` as `""`. The address has only our own fixed text and a number, so nothing in it needs quotes. Do **not** pass `'""'`: Node would escape the quotes. _Measured_ with a harmless program in the place of the browser: it got exactly the address, and `cmd` ended after 25 ms with code 0.
- **No window left behind:** `windowsHide: true`; `cmd` ends at once.
- **Options:** `stdio: 'ignore'`, `detached` everywhere except on Windows, then `unref()`. `xdg-open` may run as long as the browser; without `detached` Ctrl+C would close the browser together with the game.
- **Failure:** the event `error` (_measured_: a missing command gives `ENOENT` there) or `exit` with a code other than 0. Both go to `onFailure`, with a flag so that only the first counts. `spawn` stands in `try`, because it throws for rarer errors.
- The line: `The browser could not be opened. Open http://localhost:3000/tv/ on this laptop yourself.`
- **Limit:** when Windows has no browser for `http`, `start` shows a window of Windows, and we may learn nothing. The address is in the console anyway.

### The start

```ts
// src/server/startGame.ts (new): what `main()` does today, up to the running server
export interface StartDeps {
  readonly distDir: string;
  readonly print: (text: string) => void;
  readonly warn: (text: string) => void;
  readonly openBrowser: (url: string) => void;
}
/** Throws an `Error` whose message is for the host. */
export function startGame(
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
  deps: StartDeps,
): Promise<GameServer>;
```

`main.ts` keeps `DIST_DIR`, the real dependencies, `fail` and the two signals. The order in `startGame` is the one of today: config, rooms, save, code, `dist/`, listening, the printed lines. **The browser comes last**, after `createGameServer` has resolved (so the server listens and `server.port` is the real one) and after all lines. A busy port throws long before.

`config.openBrowser` = `--prod` and `OPEN_BROWSER` is not `0`. So `npm run dev`, which has no `--prod`, can never open anything, also with `OPEN_BROWSER=1`. The value is checked in both modes: `OPEN_BROWSER must be 0 or 1, got "yes".`

After the room code the console prints (`hostLines(opensBrowser)` in `lanAddresses.ts`, next to `startupBanner`):

```
  The TV page is opening in the browser of this laptop.      <- only when it is
  F11 in the browser: full screen on and off.
  Ctrl+C in this window ends the game.
```

**Who starts the server with `--prod`.** Only `npm run start` in `package.json`, and only `playwright.config.ts` runs it → `OPEN_BROWSER: '0'` there. All other servers of the tests cannot open anything: `ownServer.ts` and `testServer.ts` call `createGameServer`, and `runMain` in `main.test.ts` starts `main.ts` without `--prod`. CI runs only `npm run check`.
The new `startGame.test.ts` uses `--prod`, always with a fake opener.

### The redirect

`directoryLocation` in `staticFiles.ts` gets the query as it came, from the first `?`: `/tv?picture=720` → `/tv/?picture=720`. The path is still built only from the folders inside `dist/`, so it begins with exactly one `/`, and a query after it cannot lead to another host. Line ends cannot be in it, because the HTTP parser of Node refuses them.
`/?picture=720` still loses it. The spec asks only for `/tv`, and all documents name `/tv/?picture=720`.

### `family-night.cmd`

```bat
@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto no_node
node -e "const [a, b] = process.versions.node.split('.').map(Number); process.exit(a > 22 || (a === 22 && b >= 12) ? 0 : 1)"
if errorlevel 1 goto old_node
if not exist "node_modules\.package-lock.json" goto no_modules
call npm run start <nul
if errorlevel 1 goto failed
exit /b 0
```

After it one label for every problem, each with a text in Polish and one in English, then `:wait` with `pause` and `exit /b 1`. A `title` and a comment at the top say what the file is.

| Label         | Polish                                                                                                                         | English                                                                                                          |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `:no_node`    | Brakuje programu Node.js. Zainstaluj go ze strony https://nodejs.org (potrzebny jest internet) i uruchom ten plik jeszcze raz. | Node.js is missing. Install it from https://nodejs.org (this needs the internet) and run this file again.        |
| `:old_node`   | Ten Node.js jest za stary. Zainstaluj nowszy (co najmniej 22.12) ze strony https://nodejs.org (potrzebny jest internet).       | This Node.js is too old. Install a newer one (at least 22.12) from https://nodejs.org (this needs the internet). |
| `:no_modules` | Gra nie jest jeszcze zainstalowana. Otwórz terminal w tym folderze i wpisz: npm install (potrzebny jest internet).             | The game is not installed yet. Open a terminal in this folder and type: npm install (this needs the internet).   |
| `:failed`     | Gra się zatrzymała. Jeśli to nie było celowe, powód jest powyżej.                                                              | The game has stopped. If you did not mean it, the reason is above.                                               |

- **Line ends must be CRLF.** `.gitattributes` has `* text=auto eol=lf`. _Measured_: the same file with LF does not run at all (`'evel' is not recognized…`, `? was unexpected at this time`). So `*.cmd text eol=crlf` in `.gitattributes`, `[*.cmd]` with `end_of_line = crlf` in `.editorconfig`, and a test. An editor or a tool may still write LF: convert the file, the test tells.
- **Polish letters:** UTF-8 **without** a BOM, and `chcp 65001` before the first of them. _Measured_: „Otwórz”, „się zatrzymała” and „MRÓZ” are right in the console of Windows 10. The texts stand in the file itself and not in `content/`, because it must be able to speak when nothing else works.
- **`call`** is needed: `npm` is a `.cmd` too, and without `call` the file would end with it and never reach `pause`.
- **`<nul`** only at this call. _Measured_ with a small server in the place of the game: without it Ctrl+C asks `Terminate batch job (Y/N)?`, and „n” leads to the message anyway. With it nothing is asked: the server gets the signal and ends, the message comes, one key closes the window. Closing the window with X is fine, too.
- **Installed or not:** npm writes `node_modules\.package-lock.json` at the end of an installation, so an interrupted one is noticed as well.
- No `(…)` blocks with a path in them, because a bracket in the name of a folder would end the block.
- _Measured_: started as by a double-click (`cmd /c ""<path>" "` from another folder), in a folder with spaces and brackets; without Node on the PATH; without `node_modules`; with a busy port. Every time the right text, the wait and exit code 1.

### Full screen

```ts
// src/client/tv/fullScreen.ts (new)
export function needsReminder(hostname: string, isFullScreen: boolean): boolean; // `localhost` and `127.0.0.1` only
/** Calls `onChange` at once and after every change. */
export function watchFullScreen(
  hostname: string,
  fullScreen: Pick<MediaQueryList, 'matches' | 'addEventListener'>,
  onChange: (needed: boolean) => void,
): void;
```

`main.ts` gives it `location.hostname` and `matchMedia('(display-mode: fullscreen)')`.

**Why not the sizes.** `document.fullscreenElement` stays empty when the browser itself is in full screen (_measured_). Comparing `innerWidth` with `screen.width` needs the zoom, which no page can read, and in a test the emulated window has a screen of 1920×1080, so the answer would depend on the test. The media query is the state of the browser itself.
_Measured_ in Chromium in its new headless mode, with a window put into full screen by the browser: `false` in a normal and in a maximized window, `true` in full screen, `false` after it, also at a scaling of 125% and 250% and a zoom of 150% and 80%. The event `change` came 2 to 5 ms after it. So no tolerance and no timer is needed, and one second is easy.

**The way to the screen.** `TvModel` gets `remindsOfFullScreen: boolean` (at first `false`; `applyMessage` and `applyStatus` keep it). `lobbyView` makes `fullScreen: string` of it, empty when there is nothing to say, like `notice`. The other views do not read it, so rooms, the map and the ending cannot show it.
The callback changes the model and calls `refresh()`, as a message does. The first call comes before anything is drawn, so the line does not flash. The mirror gets `tv-full-screen`; the canvas draws again because the view is a new object. The texts are `fullScreen` in `strings.ts`: „Pełny ekran: klawisz F11” / "Full screen: the F11 key".

**The place:** x = 72, y = 654 (`LEFT`, `LEVEL_TOP`), 24 px, not bold, `palette.soft`. The same line as the level, which begins at x = 696.

| Neighbor                                       | Where             | Gap                                                                  |
| ---------------------------------------------- | ----------------- | -------------------------------------------------------------------- |
| QR code, address, code                         | end at y = 648    | the letters begin below 652 (existing test of the level)             |
| the message about the network                  | ends at y = 648   | the same                                                             |
| the level, or „Dalej: …” with the longest room | begins at x = 696 | _measured_: the reminder is 265 px wide (English 255), so to x = 337 |
| the lower edge                                 | 720               | letters end above 690, as the level                                  |

### The screen stays on

```ts
// src/client/tv/wakeLock.ts (new)
/** Asks now and every time the page is visible again. A browser that cannot or refuses changes nothing. */
export function keepScreenOn(
  wakeLock: Pick<WakeLock, 'request'> | undefined,
  page: Pick<Document, 'visibilityState' | 'addEventListener'>,
): void;
```

The browser itself ends the lock when the page is hidden, so nothing has to be released by hand. A refusal is caught without a word, and not tried again until the page is hidden and shown. `main.ts` gives `'wakeLock' in navigator ? navigator.wakeLock : undefined`.
_Measured_: `localhost` and `127.0.0.1` are secure pages and have it; the address of the network is not and does not. The headless shell of the E2E tests refuses (`NotAllowedError`), which all existing tests now check as criterion 14; Chromium in its new headless mode allows it.

### Instructions

`content/family-guide/pl.md` and `en.md`: one `#` title and the five `##` sections of the spec. Buttons are written **bold**, exactly as in the game, and only buttons, keys and the name of the file are bold, so a test can compare them. The file names no room, object or code.

`tests/tooling/familyGuide.test.ts` is the right place: `vitest.config.ts` collects `tests/tooling/**/*.test.ts`, and the folder in `content/` stays only for the family.

## Files

| File                                                                                              | Change                             |
| ------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `src/server/staticFiles.ts`                                                                       | change – the query in the redirect |
| `src/server/startGame.ts`, `openBrowser.ts`                                                       | new, each with a test              |
| `src/server/main.ts`, `config.ts`, `lanAddresses.ts`                                              | change                             |
| `playwright.config.ts`                                                                            | change – `OPEN_BROWSER: '0'`       |
| `family-night.cmd`                                                                                | new                                |
| `.gitattributes`, `.editorconfig`                                                                 | change – CRLF for `*.cmd`          |
| `src/client/tv/fullScreen.ts`, `wakeLock.ts`                                                      | new, each with a test              |
| `src/client/tv/tvModel.ts`, `lobbyView.ts`, `mirror.ts`, `LobbyScene.ts`, `strings.ts`, `main.ts` | change                             |
| `content/family-guide/pl.md`, `en.md`                                                             | new                                |
| `docs/playtests/family-night-checklist.md`                                                        | new                                |
| `tests/tooling/familyNight.test.ts`, `familyGuide.test.ts`                                        | new                                |
| `tests/e2e/full-screen.spec.ts`                                                                   | new, on the shared server          |
| `README.md`, `ARCHITECTURE.md`, READMEs of `src/server`, `src/client/tv`, `tests/e2e`             | change                             |

`gameServer.ts`, `loopback.ts`, `listenError.ts`, `package.json`, `pictureSize.ts`, the other scenes and everything in `src/shared/` and `src/client/phone/` do not change.

### Existing tests that change

| Step | Test                                   | Why                                                                                                                                                                                                              |
| ---- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2    | `config.test.ts`                       | `openBrowser: false` in the whole config                                                                                                                                                                         |
| 5    | `tvModel.test.ts`, `lobbyView.test.ts` | the new field in the whole model and in two whole views                                                                                                                                                          |
| 5    | `sharp-picture.spec.ts`, „QR code”     | its part ends at y = 662, so the top of the new letters would be taken for the lower edge of the QR code, and the test would stay green without measuring it. Height 240 instead of 250; the QR code ends at 648 |

No test is removed or gets a softer limit. `main.test.ts` does not change; it proves that the move to `startGame.ts` changed nothing.

## Steps

Each step: tests first and see them fail, then code, `npm run check`, tick, commit. The minutes are the size of a step in the scale of the workflow, not a forecast. From step 3 on, start the game by hand only with `OPEN_BROWSER=0`.

- [x] 1. **The redirect keeps the setting** (15 min). Commit `fix(033): /tv?picture=720 keeps its setting`.
  - `http.test.ts`: `/tv?picture=720` → 301 to `/tv/?picture=720`; two question marks and an address in the query (`/tv?next=//example.com`) stay behind `/tv/?`; `//tv?a=1` → `/tv/?a=1`; `/tv%2f..?a=1` → `/?a=1`; without `?` the existing tests.
- [x] 2. **The start as a function, and the setting** (45 min). Nothing is opened yet. Commit `refactor(033): the start of the game can be tested, with the setting OPEN_BROWSER`.
  - `config.test.ts`: on with `--prod`; off with `0`; on with `1`; off without `--prod`, also with `1`; `''`, `2`, `yes`, ` 0` are refused in both modes with the name and the value.
  - `startGame.test.ts`, in the process of the test, with `PORT=0`, a temporary `SAVES_DIR` and a temporary `dist/` with `tv/index.html` (CI has no built pages): `--prod` serves `/tv/` and prints the address with the real port; a missing `dist/` and a busy port are errors with the messages of today.
  - Code: `config.ts`, `startGame.ts`, `main.ts`, `playwright.config.ts` (before anything can open). `main.test.ts` stays green unchanged.
- [ ] 3. **The browser opens** (60 min). Commit `feat(033): the tv page opens by itself`.
  - `openBrowser.test.ts`: the exact command for `win32`, `darwin` and `linux`. `runOpener` with real processes: a command that does not exist and `node -e "process.exit(3)"` → `onFailure` exactly once; exit code 0 → never.
  - `startGame.test.ts`: with `--prod` the fake opener gets exactly one address, `http://localhost:<port>/tv/`, and a request made **inside** the opener is already answered with 200 (1); without `--prod`, also with `OPEN_BROWSER=1` (2), with `OPEN_BROWSER=0` (3) and with a busy port (6): never. An opener whose command does not exist: one line, and afterwards `/tv/` still gives 200 and `close()` ends (4).
  - `lanAddresses.test.ts`: `hostLines` with and without the first line (5). The existing tests of `startupBanner` stay.
- [ ] 4. **The file to double-click** (45 min). Commit `feat(033): the game starts with a double click on Windows`.
  - `tests/tooling/familyNight.test.ts`: every line ends with CRLF, no BOM; `chcp 65001` stands before the first letter outside ASCII; `call npm run start <nul` and `cd /d "%~dp0"` are there; the oldest Node in it is the one of `engines` in `package.json`.
  - By hand on this computer, always with `OPEN_BROWSER=0`, `PORT=3190` and `SAVES_DIR` in a temporary folder, so that no browser opens and the saved game stays. The path of this repository already has spaces.
    - `cmd /d /c ".\family-night.cmd" <nul`: the game starts, and `http://localhost:3190/tv/` answers; end it. `<nul` lets `pause` go on; write `.\`, because some terminals do not look in the current folder;
    - once more while 3190 is busy: the message of today, then the text and the wait (6, 8);
    - with `PATH=C:\Windows\System32`: the text about Node (8). A copy of only this file in an empty folder with spaces: the text about `npm install` (8);
    - with the limit in a copy raised to 99: the text about the old Node;
    - once in a real hidden console (`Start-Process -WindowStyle Hidden`), without `<nul`: after a failed start the process is still there and waits. Stop only the processes that were started for this.
- [ ] 5. **The reminder of F11** (45 min). Commit `feat(033): the lobby reminds of full screen`.
  - `fullScreen.test.ts`: `localhost` and `127.0.0.1` need it, `192.168.1.20` never (11); with a fake query: one call at once, then one for each change.
  - `lobbyView.test.ts`: the text in both languages, with and without a network, with a saved game; empty in full screen (10). `tvModel.test.ts`: a message and a lost connection keep the field. `roomView.test.ts`: a room, the map and the ending have no `fullScreen` (12).
  - Code: the files of the TV and the part in `sharp-picture.spec.ts`. Run `lobby`, `language`, `elf-choice` and `sharp-picture` of the E2E tests.
- [ ] 6. **The screen stays on** (30 min). Commit `feat(033): the tv page keeps the screen on`.
  - `wakeLock.test.ts`, with a fake: a visible page asks once; hidden → nothing, visible → again (13); a page that opens hidden asks only when it is seen; without `wakeLock`, and with a refusal every time, nothing is thrown and there is no unhandled rejection (14).
- [ ] 7. **E2E** (60 min). Commit `test(033): full screen and the reminder on a real page`. Run the file, then the whole suite.
  - `full-screen.spec.ts`, **real full screen without a window:** the test starts its own browser, `chromium.launch({ channel: 'chromium' })` (the new headless mode, which `npx playwright install chromium` installs), with `viewport: null` and `deviceScaleFactor: undefined`, and changes the window with CDP: `Browser.getWindowForTarget`, then `Browser.setWindowBounds` with `windowState`. The shared headless shell cannot do this (_measured_).
    - normal and maximized: the reminder is there; full screen: gone within 1 s; normal: back within 1 s (10);
    - the page has asked for the screen and got it, and asks again after a `visibilitychange` (13). An init script counts the requests; no page error.
  - `full-screen.spec.ts`, **the picture**, with a fake server and at 1280×720. An init script gives the page a fake answer only for `(display-mode: fullscreen)`, which the test can change. 0 and 6 players, the longest „Dalej: …”, no network, both languages:
    - `edgesOf` the part x 40–640, y 649–720: inside 72–632 and 652–690;
    - with the reminder switched off and on, `changedOutside` this part is 0, so nothing else moves or is covered (12).
  - Look at the pictures: 0 players, 6 players with a saved game, no network.
  - **Proof, not committed:** the browser opened before listening → step 3 must fail; the reminder at y = 640 → step 7. Write the results in the night log.
- [ ] 8. **The instructions** (45 min). Commit `docs(033): instructions for the family in Polish and English`.
  - `tests/tooling/familyGuide.test.ts`: the headings of each file are exactly the expected list, written in pairs, Polish and English (17); every bold text is a text of `phone/strings.ts` in the language of the file, or `F11`, or `family-night.cmd`; „Dołącz”, „Gotowe”, „Start”, „Akcja”, „Lupa” and „Gramy dalej” (and the English ones) are there; no name of a room from `content/adventure.json`, and no number of three digits or more except `720` and the port `3000`.
  - By hand: every point of the spec is there; both pages printed to a PDF from a simple HTML page with letters of 11 pt are one A4 page (16).
- [ ] 9. **The checklist** (30 min). Test: `npm run check`; every point has the three parts "Do", "Expected", "If not" (18). Commit `docs(033): checklist for the dress rehearsal`.
  - The points of the spec, and: F11 really makes the reminder disappear, in the browser of that laptop; the file downloaded as a ZIP may be stopped once by the protection of Windows; the save `saves/game.json` is removed at the end.
  - Links to the stories with the status `Playtest` in the backlog, not copies.
- [ ] 10. **Documents** (30 min). Test: `npm run check`. Commit `docs(033): the family start in the documents`.
  - `README.md`: the table of commands, the new example of the console, `OPEN_BROWSER`, `family-night.cmd`, "Family night" with links to the instructions and the checklist, the repository map.
  - `ARCHITECTURE.md`, "Running": the browser, `OPEN_BROWSER`, the sentence about S-12 goes away; "Size of the TV picture": the reminder; one sentence about the screen lock.
  - READMEs: `src/server` (`startGame.ts`, `openBrowser.ts`, how tests avoid a browser), `src/client/tv` (`fullScreen.ts`, `wakeLock.ts`), `tests/e2e` (`full-screen.spec.ts` with its own browser). `BACKLOG.md`: S-12. N2 of review 013 is closed in the night log.

### Criteria

| Criterion                         | Step    | Test                                                                       |
| --------------------------------- | ------- | -------------------------------------------------------------------------- |
| 1. The browser opens once         | 3       | `openBrowser.test.ts`, `startGame.test.ts`; the real browser: **playtest** |
| 2. Never in dev                   | 2, 3    | `config.test.ts`, `startGame.test.ts`                                      |
| 3. `OPEN_BROWSER`                 | 2, 3    | `config.test.ts`, `startGame.test.ts`                                      |
| 4. It cannot be opened            | 3       | `openBrowser.test.ts`, `startGame.test.ts`                                 |
| 5. The console                    | 3       | `lanAddresses.test.ts`                                                     |
| 6. A busy port                    | 2, 3, 4 | `startGame.test.ts`, `main.test.ts` (existing), by hand                    |
| 7. The double click               | 4       | `familyNight.test.ts`, by hand; **playtest**                               |
| 8. Something is missing           | 4       | by hand                                                                    |
| 9. Without internet               | –       | **playtest** (checklist)                                                   |
| 10. The reminder                  | 5, 7    | `fullScreen.test.ts`, `lobbyView.test.ts`, `full-screen.spec.ts`           |
| 11. Another address               | 5       | `fullScreen.test.ts`                                                       |
| 12. Covers nothing, only in lobby | 5, 7    | `roomView.test.ts`, `full-screen.spec.ts`, a look at the pictures          |
| 13. The screen stays on           | 6, 7    | `wakeLock.test.ts`, `full-screen.spec.ts`; the real screen: **playtest**   |
| 14. A browser that cannot         | 6       | `wakeLock.test.ts`; all E2E tests (the headless shell refuses)             |
| 15. The redirect                  | 1       | `http.test.ts`                                                             |
| 16. The instructions              | 8       | review, a printed page; **playtest**                                       |
| 17. Two equal versions            | 8       | `familyGuide.test.ts`, review                                              |
| 18. The checklist                 | 9       | review; **playtest**                                                       |
| 19. Green, and no window          | 7, 10   | `npm run check`, `npm run test:e2e`                                        |
| 20. Somebody else starts it       | –       | **Bartosz**, playtest                                                      |

## Risks and questions

- **The real F11 key was not pressed.** The measurement used the full screen of the browser through its debugging connection, which should be the same state. If a browser does not report it, the reminder stays in the lobby, and nothing else is wrong. It was not checked in Edge, Firefox or Arc, which is the default browser of the development computer. A point of the checklist.
- **The real browser was not opened by this command**, only a harmless program in its place. The first real opening is for Bartosz.
- **Ctrl+C in the file** was measured with a small server, not with the game.
- **A server that already runs on port 3100** is used again by Playwright (as today), also one without `OPEN_BROWSER=0`; it opened its browser earlier, not because of the tests.
- **The own browser in `full-screen.spec.ts`** needs the full Chromium next to the headless shell. Both are installed here; somebody who installed only the shell gets a clear error of Playwright.
- **Other lobby tests now see one more line.** The pictures they compare come from the same page, so they stay equal; only the part in `sharp-picture.spec.ts` needs a change. The whole suite runs in step 7.
- **Wake lock and Windows.** On battery the browser may refuse, and the lid always wins. That is why the instructions ask for the charger.
- **The texts of `family-night.cmd` stand in the file** and not in `content/` or `strings.ts`, against the letter of `CLAUDE.md`, for the reason above. Both languages are there. For the night log.
- **The console of the server stays English**, as it is today, also with the three new lines. The instructions tell the family what they need.
- **Node 22.13 in `README.md`, 22.12 in `package.json`.** The tools for development ask for 22.13, playing does not. The file checks 22.12.

There are no open questions: those of the spec are decided, and nothing here needs a new decision.

## ADR

Needed? No. No new library, no change of the protocol or of the structure: the browser is opened with commands of the system, the rest are functions of the browser that the page already runs in. `startGame.ts` only moves what `main.ts` does.
