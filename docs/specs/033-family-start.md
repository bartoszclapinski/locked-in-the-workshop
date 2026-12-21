# 033. Family start

- Story: S-12
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-21) – to be confirmed by Bartosz
- Date: 2026-12-21

## Goal (from the player's perspective)

As the **host** I want to start the game on the laptop with one double-click and see it on the TV at once, so that nobody waits for a "technician" on Christmas Eve.

As a **parent or child** I want one short page that says how to join and what the buttons do, so that I can play without somebody explaining everything.

As **Bartosz** I want a list of things to check on the real laptop, TV and phones, so that the dress rehearsal on December 23 finds the problems and not Christmas Eve.

## What works already

`npm run start` builds the pages, starts the server and prints the address of the TV page, the addresses for the phones and the room code (S-01, S-02). The TV shows the QR code, the short address and the code.
A busy port, a missing network and a wrong `LAN_IP` have readable messages. None of this changes, except for the lines named in criterion 5.

## Scope

1. **The browser opens by itself.** When the server of `npm run start` is ready, the TV page opens in the default browser of the laptop.
2. **A file to double-click**, `family-night.cmd` in the main folder (Windows), which does the same as `npm run start` and keeps its window open when something goes wrong.
3. **Full screen.** The lobby on the TV reminds the host of F11 as long as the browser is not in full screen.
4. **The screen does not go dark.** While the TV page is visible, it asks the browser to keep the screen on, because nobody touches the laptop during the game.
5. **Instructions for the family**, one page in Polish and one in English, without spoilers.
6. **A checklist for the dress rehearsal** on the Christmas laptop, the real TV and real phones ("test on the TV" in the backlog).
7. **`/tv?picture=720` keeps its setting.** Today the redirect to `/tv/` loses it (N2 of [review 013](../reviews/013-light-picture.md)), and it is the rescue for a slow laptop.

## Out of scope

- An installer, a program without Node, a shortcut on the desktop, starting with Windows; a file to double-click for macOS or Linux (`npm run start` works there).
- Starting the browser in full screen or in kiosk mode, choosing a browser, closing it at the end.
- Changing the settings of Windows (firewall, sleep, scaling), and testing the network from the game.
- A warning in the game that the browser draws with the processor. It is a point of the checklist.
- Keeping the screens of the phones on: browsers allow it only on secure pages, and the phones use plain `http`. A phone that locks returns by itself (spec 007).
- Instructions inside the game (a tutorial, a help button), sound (S-26), readability fixes after the playtest (S-28).
- Doing the test on the TV itself. The night run only prepares it; Bartosz does it.

## Acceptance criteria

**One command**

1. **Given** the laptop with the game installed, **When** the host runs `npm run start`, **Then** after the server has started to listen, the default browser gets exactly one request to open `http://localhost:<port>/tv/`, with the port that is really used. _(unit test of the command for Windows, macOS and Linux; integration test with a fake opener; playtest)_
2. **Given** `npm run dev`, **When** the server starts or restarts after a change of a file, **Then** no browser is opened. _(test)_
3. **Given** the variable `OPEN_BROWSER=0`, **When** the host runs `npm run start`, **Then** no browser is opened and the rest is as today. Any value other than `0` and `1` stops the start with a readable message, like the other variables. The E2E tests use it, so a test run never opens a window. _(test)_
4. **Given** a computer where the browser cannot be opened, **When** the game starts, **Then** the console says so in one line, and the server goes on. _(test)_
5. **Given** the game has started, **When** the host looks at the console, **Then** next to the addresses of today they see that the TV page is being opened (only when it is), that F11 gives full screen, and that Ctrl+C ends the game. _(unit test)_
6. **Given** the port is busy, **When** the host starts the game, **Then** the message of today is shown and no browser is opened. _(test)_

**The file to double-click**

7. **Given** Windows and the installed game, **When** somebody double-clicks `family-night.cmd`, also in a folder whose path has spaces, **Then** the game starts as with `npm run start`. _(run on Windows during the implementation; playtest)_
8. **Given** Node or `node_modules` is missing, **When** the file is run, **Then** it says what to install and that this needs the internet, and the window waits for a key. The same wait comes after any other failed start, so the message can be read. _(run on Windows during the implementation)_
9. **Given** the installed laptop without internet, **When** the game is started, **Then** it starts and opens, because nothing is downloaded. _(playtest)_

**The TV page**

10. **Given** the TV page is opened on the laptop (`localhost` or `127.0.0.1`) and its window does not cover the whole screen, **When** the lobby is shown, **Then** it says „Pełny ekran: klawisz F11” / "Full screen: the F11 key"; **When** the window covers the whole screen, **Then** the reminder disappears within 1 second, and it returns when full screen ends. _(unit test of the rule; E2E)_
11. **Given** the TV page is opened with another address, for example in the browser of the TV itself, **When** the lobby is shown, **Then** there is no reminder, because there is no F11 key. _(unit test)_
12. **Given** any lobby, with 0 to 6 players, with a saved game and in both languages, **When** the reminder is shown, **Then** it covers and moves nothing. It is never shown in rooms, on the map or in the ending. _(unit test or E2E; a look at the picture)_
13. **Given** a browser that can keep the screen on, **When** the TV page is visible, **Then** it asks for it, and asks again when the page becomes visible after being hidden. _(unit test with a fake; E2E if Chromium allows it)_
14. **Given** a browser that cannot do it or refuses, **When** the page opens, **Then** everything works as today, without a message for the players and without an error in the console. _(unit test)_
15. **Given** the server of `npm run start`, **When** the browser opens `/tv?picture=720`, **Then** it is redirected to `/tv/?picture=720`; without `?` the redirect is as today, and it always stays on this host. _(integration test)_

**Instructions and checklist**

16. **Given** somebody who has never seen the game, **When** they read the instructions in their language, **Then** they know everything listed under "The instructions for the family". Each version fits on one printed A4 page. _(review; playtest)_
17. **Given** the two versions, **When** they are compared, **Then** they have the same sections in the same order, the names of buttons are exactly those of the game, and no solution, code or main idea of a room is given away. _(test for the sections; review)_
18. **Given** the dress rehearsal, **When** Bartosz goes through the checklist, **Then** every point says what to do, what should happen and what to do if it does not. _(review; playtest)_
19. **Given** the repository, **When** `npm run check` and `npm run test:e2e` run, **Then** both are green and no browser window is opened. _(checks)_
20. **Given** the Christmas laptop, the real TV and two phones, **When** a person other than Bartosz starts the game only with the instructions, **Then** the lobby is on the TV in full screen and a phone has joined, without help. _(playtest)_

## What the TV shows

Only the lobby changes: one small line in the lower margin on the left, under the QR code, at the height of the line with the difficulty, in the same soft color and size. When there is no network, it stands under that message in the same place.
The design (`01-zamknieci-w-warsztacie-pokoj-1.dc.html`, lobby) has no such line; this is a small addition. All other screens stay as they are.

## What the phone shows

Nothing changes.

## The instructions for the family

`content/family-guide/pl.md` and `content/family-guide/en.md`. Short sentences, addressed to the players:

1. **Start** (for the host): laptop on the charger, HDMI cable, home Wi‑Fi; double-click the file; F11.
2. **Join**: the phone on the same Wi‑Fi, not the guest one; scan the QR code or type the address and the code; name, elf, „Gotowe”; the host picks the difficulty and presses „Start”.
3. **Play**: one press of an arrow is one step; „Akcja”, „Lupa”; every phone sees something different, so tell the others what you see; nobody can lose.
4. **A break**: the game is saved after every room; „Gramy dalej”.
5. **When something does not work**: a phone does not open the page, a locked phone, a dark or cut-off TV picture, a stuttering picture, starting again.

## The checklist for the dress rehearsal

`docs/playtests/family-night-checklist.md`, in English, for the Dell XPS and the 4K TV:

- before, with internet: Node, `npm install`, one start; then a start without internet,
- the firewall question, the address in the QR code when there is a VPN or a virtual adapter,
- the browser: it opens, F11, drawing with the graphics card (`chrome://gpu` or `edge://gpu`), smoothness, `/tv/?picture=720` as the rescue,
- the TV: nothing cut off at the edges, texts readable from the sofa,
- the screen stays on for longer than the sleep time of Windows; sleep and the lid,
- phones: an Android and, if there is one, an iPhone; lock and return,
- a restart after the first room and „Gramy dalej”; the save of the rehearsal is removed at the end, so that Christmas Eve begins at the first room.

It points to the criteria of other stories that still wait for the TV instead of copying them.

## System impact

- **Protocol**: none. **`GameState`**: none. **Rooms**: none; `content/` gets the two pages of instructions.
- **Server**: `config.ts` (`OPEN_BROWSER`), a small module that opens the browser with a command of the system, the lines in the console, the redirect in `staticFiles.ts`.
- **TV**: the reminder in the lobby (a rule in a pure function, texts in `strings.ts`) and keeping the screen on.
- **Tests**: `OPEN_BROWSER=0` in `playwright.config.ts` and wherever else a test starts the server with `--prod`.
- **Documents**: `README.md` ("How to run", "Family night"), `ARCHITECTURE.md` ("Running"), `src/server/README.md`, `src/client/tv/README.md`.
- **New dependency?** No. **New ADR needed?** No: the browser is opened with commands that the system already has.

## Edge cases

- **The game is started twice**: the second start says that the port is busy and opens nothing; the first game goes on.
- **A TV page is still open from before**: it connects again by itself, and the start opens one more tab. Several TV pages are allowed and show the same.
- **The laptop has no network**: the browser opens all the same, and the TV asks to connect the laptop to Wi‑Fi, as today.
- **A window that is maximized but not in full screen**: the reminder stays, because the bars of the browser are still there.
- **The zoom of the browser or the scaling of Windows (125–250%)**: the reminder must follow the real full screen, not the number of pixels. A rounding difference of a pixel or two does not count.
- **The laptop is on battery or in power saving mode**: the browser may refuse to keep the screen on. The instructions therefore ask for the charger, and the checklist for the sleep settings.
- **The lid is closed**: Windows puts the laptop to sleep and the game cannot prevent it. The checklist says so.
- **2 vs 6 players, disconnect, two phones at once**: nothing here depends on them.

## Open questions

Answered by Claude in night mode on 2026-12-21, to be confirmed by Bartosz (details in `docs/night-log/2026-12-20.md`):

- [x] **1. How is the TV page opened?** In the default browser, with a reminder of F11. Starting Chrome or Edge directly in full screen would depend on which one is installed and does not work reliably when that browser is already open.
- [x] **2. Is there a file to double-click besides `npm run start`?** Yes, for Windows. The measure of success in the vision is an evening without a "technician", and a terminal needs one.
- [x] **3. Where are the instructions, and in what form?** Two Markdown pages in `content/`, one for each language, to be read on a screen or printed. A page inside the game would be a new screen shortly before Christmas Eve.
- [x] **4. Should the game keep the screen on?** Yes. The players use only their phones, so Windows may think that nobody is there and turn the TV picture off in the middle of a room.
- [x] **5. Does the game check whether the graphics card draws (S1 of [review 011](../reviews/011-safe-and-room-complete.md))?** No, it is a point of the checklist. It has to be looked at once on one laptop, not every evening by the family.
