# Development

How to build, run and change the game. To only play it, see the [README](../README.md) and the [manual](manual/en.md).

Contents: [Getting started](#getting-started) · [How to run](#how-to-run) · [Making a release](#making-a-release) · [How it works](#how-it-works-ai-sdlc) · [Repository map](#repository-map) · [Family night](#family-night)

## Getting started

1. Install Node 22.13+ (https://nodejs.org) and Git.
2. Clone the repository and install dependencies:
   ```bash
   npm install
   npm run check                      # should be green (no tests yet is fine)
   npx playwright install chromium    # browser for E2E tests
   ```
3. Start Claude Code in this folder: `claude`
4. First commands in Claude Code:
   ```
   /status
   /spec S-01
   ```
   Then: approve the spec → `/plan 001` → approve the plan → `/implement 001` → `/review 001`.

CI in `.github/workflows/ci.yml` runs `npm run check` on every push.

## How to run

| Command         | What it does                                                                                                                                                                       |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`   | development: server on port 3000 (WebSocket only) + Vite on 5173 with hot reload                                                                                                   |
| `npm run start` | family night: builds the clients into `dist/`, serves everything from the laptop on port 3000 and opens the TV page. On Windows a double click on `family-night.cmd` does the same |

**Development** – open `http://localhost:5173/tv/` (TV) and `http://localhost:5173/phone/` (phone) on the laptop.
A phone on the same Wi‑Fi can scan the QR code on the TV page or open `http://<laptop-IP>:5173/phone/`.
In dev mode `/` is not redirected, so the short address shown on the TV works only with `npm run start`. Port 5173 must be
free. Every save in `src/server/` or `src/shared/` restarts the server and draws a new room code, so joined phones ask for it again. While there is a saved game the code stays the same, and open pages join by themselves.

**`npm run start`** – the console prints the addresses, for example:

```
Locked in the Workshop is running.
  TV (on this laptop): http://localhost:3000/tv/
  Phones:              http://192.168.1.20:3000/phone/  <- in the QR code
  If phones cannot open the QR address, set LAN_IP to another address and start again.
  Room code:           ZIMA
  The TV page is opening in the browser of this laptop.
  F11 in the browser: full screen on and off.
  Ctrl+C in this window ends the game.
```

The TV page opens by itself in the default browser. `OPEN_BROWSER=0 npm run start` leaves the browser alone (in PowerShell:
`$env:OPEN_BROWSER="0"; npm run start`); `npm run dev` never opens one.

**`family-night.cmd`** (Windows) – a double click starts the same game. It says what to install when Node or `node_modules` is missing, and keeps
its window open when the game stops, so that the reason can be read. On macOS and Linux use `npm run start`.

Opening `http://localhost:3000/` on the laptop leads to the TV page; opening `http://<laptop-IP>:3000/` on a phone
leads to the phone page. The TV shows a QR code and a 4-letter room code; a phone that scans the QR code only asks for a
name, and after **Dołącz** the name appears on the TV. Then everybody picks an elf and taps **Gotowe**; the first player who joined
is the host and gets the **Start** button, which works with at least 2 players, all ready. To start alone at the desk, open the
second phone page in a private window or another browser: **two tabs of one browser share one seat**, and the newer one takes it over. After Start every press of an arrow is one step, and an arrow held longer walks on; on a computer the arrow keys work too. **Akcja** (Space on a computer) uses what stands next to the elf; the answer
appears only on this phone, for 4 seconds. **Lupa** (Enter) opens a close-up of it, also only on this phone; **Zamknij**, Lupa again, Escape or a step closes it.

**When a phone loses the connection** (locked, no Wi‑Fi, page closed) its player is dimmed on the TV with „Drzemie…” and gets the same elf back without
typing anything, also after opening the address again in the same browser. Before Start the seat waits 60 seconds, so a typo in the name is corrected by
closing the page, waiting a minute and joining again. After Start the seat waits as long as anybody is connected; the lobby opens again 10 minutes after the
last phone is gone, or after a restart of the server; finished rooms are saved (see below). For tests these times can be changed with `LOBBY_SEAT_MS` and `GAME_SEATS_MS` (milliseconds).

**From room to room** – when a room is complete, the host taps **Następny pokój**, the TV shows the map of the factory, the elves walk on it for 6 seconds, and the next room of `content/adventure.json` opens with the same elves; after the last one the TV shows the ending of the story, and the host can play again. The adventure has ten rooms on four floors.
`ADVENTURE_DIR=tests/adventures/three-rooms npm run start` plays three small test rooms instead (PowerShell: see `src/server/README.md`).

**A break, or a restart of the laptop** – the game saves itself after every room, and the TV says „Zapisano. To dobry moment na przerwę.” Then the laptop can be switched off. After the next `npm run start` the room code is the same, phones whose page stayed open join by themselves, and the TV says which room comes next. If the laptop got another address in the meantime, everybody scans the new QR code.
The host chooses **Gramy dalej** (marked at first) or **Od początku**. Other people and other elves are fine. A room that was not finished starts again from its beginning.

- The save is one file, `saves/game.json`. It has no names. Do not open it if you play, too: the codes of the rooms can be worked out from it.
- To start anew choose **Od początku**; the old save is replaced after the first finished room. To forget it completely stop the server and delete the file.
- Rehearsals and `npm run dev` write the same file. `SAVES_DIR` names another folder: `SAVES_DIR=saves/rehearsal npm run start` (in PowerShell: `$env:SAVES_DIR="saves/rehearsal"; npm run start`). With `ADVENTURE_DIR` or `GAME_SEED` nothing is saved unless `SAVES_DIR` is set.
- When the game cannot be saved, the TV does not say „Zapisano” and the console says why; the game goes on.

**Language** – every screen starts in Polish and has its own language, remembered in that browser. On a phone tap **English**
(or **Polski**) at the top; on the TV press `L` on the laptop or click the label in the top right corner.

**If phones cannot connect:**

- **Windows firewall** – on the first start Windows asks whether Node.js may use the network. Allow it on
  **private networks**. If you clicked "Cancel", allow Node.js in _Windows Defender Firewall → Allow an app_.
- **Wrong address in the QR code** – a laptop with a VPN, WSL or VirtualBox has several addresses. The console lists all
  of them; start with the right one: `LAN_IP=192.168.1.20 npm run start` (in PowerShell:
  `$env:LAN_IP="192.168.1.20"; npm run start`).
- **Guest Wi‑Fi** – guest networks often isolate devices from each other. Put the laptop and the phones on the
  normal home network.
- **Port 3000 is busy** – the server stops with a message. Close the other program (maybe the game is already
  running) or pick another port: `PORT=3001 npm run start` (in PowerShell: `$env:PORT=3001; npm run start`).

## Making a release

`npm run release` builds two packages into `release/` (not in Git), see [ADR 0006](architecture/adr/0006-downloadable-packages.md):

| File                                             | For                                                              |
| ------------------------------------------------ | ---------------------------------------------------------------- |
| `locked-in-the-workshop-<version>-windows.zip`   | Windows, 64-bit; Node.js is inside, a double click on `PLAY.cmd` |
| `locked-in-the-workshop-<version>-mac-linux.zip` | macOS and Linux with Node.js 22.12 or newer; `sh play.sh`        |

1. Set the new version in `package.json` (`npm version <version> --no-git-tag-version`), and run `npm run check` and `npm run test:e2e`.
2. `npm run release`, unpack the package for Windows into a new folder and play one room.
3. Put both files on a GitHub release with the tag `v<version>`.

The first run downloads the official Node.js for Windows and checks its SHA-256. CI starts the other package on Linux and macOS.

## The website

`npm run site` builds the website into `_site/` (not in Git). The two pages are in `site/pages.mjs`, their texts in `site/texts/` in both languages, and the
films and pictures in `site/media/`. `.github/workflows/site.yml` publishes it with GitHub Pages after every push to `main`, but only while the repository is public.
The download buttons lead to the release with the version of `package.json`.

## How it works (AI SDLC)

```
Backlog ─► /spec ─🚦─► /plan ─🚦─► /implement ─► /review ─🚦─► /playtest ─🚦─► Done
```

🚦 = Bartosz's decision. Details: [docs/sdlc/WORKFLOW.md](sdlc/WORKFLOW.md).

| Claude Code command | What it does                                 |
| ------------------- | -------------------------------------------- |
| `/status`           | backlog state and the next step              |
| `/spec S-NN`        | story specification                          |
| `/plan NNN`         | technical plan (agent `architect`)           |
| `/implement NNN`    | step-by-step implementation with tests       |
| `/review NNN`       | independent review (agent `reviewer`)        |
| `/playtest NNN`     | family playtest scenario / recording results |
| `/adr title`        | new architectural decision                   |

## Repository map

| Path                                                             | What is there                                                          |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `CLAUDE.md`                                                      | instructions for Claude Code (read automatically)                      |
| `.claude/`                                                       | settings, commands (skills), agents, formatting hook                   |
| `docs/product/`                                                  | vision and GDD                                                         |
| `docs/design/`                                                   | visual design (open `.dc.html` in a browser), read-only                |
| `docs/architecture/`                                             | architecture, protocol, ADRs                                           |
| `docs/sdlc/`                                                     | workflow, Definition of Done, review checklist                         |
| `docs/backlog/`                                                  | backlog with milestones                                                |
| `docs/specs/`, `docs/plans/`, `docs/reviews/`, `docs/playtests/` | artifacts of each phase                                                |
| `src/shared/`                                                    | game logic (pure functions)                                            |
| `src/server/`                                                    | Node + WebSocket server                                                |
| `src/client/tv/`, `src/client/phone/`                            | TV (Phaser 4) and phone                                                |
| `content/adventure.json`                                         | the rooms of the adventure, in the order of play                       |
| `content/rooms/`                                                 | rooms as JSON                                                          |
| `content/family-guide/`                                          | the instructions for the family, one page in Polish and one in English |
| `family-night.cmd`                                               | starts the family night with a double click (Windows)                  |
| `content/room-codes.json`                                        | room codes drawn at every start                                        |
| `assets/`                                                        | graphics and sound                                                     |
| `src/client/common/`                                             | code shared by the TV and the phone                                    |
| `tests/e2e/`                                                     | Playwright tests                                                       |
| `tests/integration/`                                             | integration tests with a real server                                   |
| `tests/adventures/`                                              | small rooms for tests, not a part of the game                          |

## Family night

Before Christmas Eve, with internet: `npm install`, one start, and the [checklist for the dress rehearsal](playtests/family-night-checklist.md) on the real TV.

1. Laptop on the charger, laptop and phones on the same Wi‑Fi (not the guest network). Laptop → HDMI → TV.
2. Double-click `family-night.cmd` (or `npm run start`). The TV page opens by itself; F11 gives full screen, and the lobby reminds of it.
3. Phones scan the QR code on the screen and pick their elves.

The players get one printed page: [po polsku](../content/family-guide/pl.md), [in English](../content/family-guide/en.md).
