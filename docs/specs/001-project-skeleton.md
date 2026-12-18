# 001. Project skeleton and TV↔phone ping

- Story: S-01
- Status: Implemented <!-- Draft → Approved → Implemented -->
- Author: Claude Code, approved by: Bartosz
- Date: 2026-12-18

## Goal (from the player's perspective)

As the **host** (the parent with the laptop) I want to start the game with one command and see that a phone
can "talk" to the TV, so that before the family evening I know the laptop, the Wi‑Fi and the phones work together.

As a **child or parent with a phone** I want to open a page on my phone, press a big button and see a reaction
on the TV, so that I know my phone is connected.

As a **developer** (Bartosz + Claude Code) I want a working skeleton (Vite for TV and phone, Node server with `ws`,
shared protocol types, tests at every level), so that every next story only adds features instead of setting up tooling.

## Scope

- Vite with two pages: `/tv/` (Phaser 4) and `/phone/` (plain TypeScript + DOM/CSS), entry points as in `vite.config.ts`.
- Node server (`src/server/main.ts`, run with `tsx`):
  - WebSocket at `/ws?role=tv|phone`,
  - in `--prod` mode it serves the built `dist/` on `0.0.0.0:3000` (TV at `/tv/`, phone at `/phone/`, `/` redirects to `/tv/` for requests from the laptop itself (loopback) and to `/phone/` for requests from other devices),
  - the port can be set (e.g. env `PORT`), so integration tests can run on a free port.
- `npm run dev`: server (`tsx watch`) + Vite dev server (5173, `/ws` proxied to 3000), reachable from phones on the LAN.
- `npm run start`: build + server in `--prod` mode; prints the addresses at which the TV and phones can open the game
  (`http://localhost:3000/tv/` and `http://<LAN-IP>:3000/phone/` for every IPv4 LAN interface).
- Protocol v0 skeleton in `src/shared/protocol.ts`: message types, a `v` field in every message, a pure validation
  function used by the server; unknown or malformed messages are rejected with an `error` message.
- **Ping** end to end: a phone presses a button → server → the TV shows which phone pinged; the phone shows
  the round-trip time.
- Connection status on both screens (connecting / connected / disconnected) and automatic reconnect after
  the server restarts or Wi‑Fi drops.
- Server heartbeat: the server pings every client socket and terminates sockets that stop answering, so a phone that
  vanishes silently (locked screen, lost Wi‑Fi) disappears from the TV count. _(added 2026-12-18 at Bartosz's request
  during planning)_
- Player-facing strings in `src/client/tv/strings.ts` and `src/client/phone/strings.ts` in **Polish and English**;
  Polish is displayed (language choice is S-29).
- Tests: unit (protocol validation), integration with a real WebSocket (server + TV + phone clients),
  Playwright E2E (1 TV + 2 phones).
- `PROTOCOL.md` updated with the new messages; short "how to run" section in `README.md`
  (including the Windows firewall prompt and guest Wi‑Fi isolation from ADR 0002).

## Out of scope

- Room code, QR code, player names, lobby list (S-02).
- Translation format, language choice, completeness check (S-29).
- Elf choice, host, Start (S-03); game state `GameState`, `reduce`, `viewFor*` (from S-03/S-04 onward).
- Isometric room, movement (S-04, S-05).
- `sessionToken` and returning to the same elf (S-06) – the skeleton only reconnects the socket; after reconnect
  the phone may get a different number.
- Family-friendly start: auto-opening the browser, instructions for the family, TV test (S-12).
- Final look: Fredoka/Rubik fonts bundled for offline use, graphics, HUD (S-11). The skeleton uses the night background
  and cream text colors from `docs/design/README.md` and system fonts.
- Saving to `saves/` (S-25).

## Acceptance criteria

1. **Given** a fresh clone, **When** I run `npm install` and `npm run dev`, **Then** the server and Vite start without errors,
   `http://localhost:5173/tv/` shows the TV screen and `http://localhost:5173/phone/` shows the phone screen,
   both with status "connected". _(manual check + E2E smoke)_
2. **Given** a clean working tree, **When** I run `npm run start`, **Then** the clients are built into `dist/`, the server
   listens on `0.0.0.0:3000` and the console prints `http://localhost:3000/tv/` and `http://<LAN-IP>:3000/phone/`
   for every IPv4 LAN interface. _(E2E uses this command; playtest)_
3. **Given** the server runs with `npm run start`, **When** I open `http://localhost:3000/` on the laptop
   (loopback address), **Then** the browser is redirected to `/tv/`; **When** another device opens
   `http://<LAN-IP>:3000/`, **Then** it is redirected to `/phone/`. _(integration test: request from loopback vs
   request with a non-loopback remote address)_
4. **Given** a TV and a phone are connected, **When** the phone presses "Ping", **Then** within 1 second the TV shows
   a visible notice identifying that phone (e.g. "Telefon 2: ping!") and the phone shows the round-trip time in ms.
   _(integration test + E2E)_
5. **Given** a TV and two phones are connected, **When** phone 1 pings, **Then** the TV notice names phone 1
   and phone 2's screen does not change. _(E2E: 1 TV + 2 phones)_
6. **Given** a TV is connected, **When** phones connect and disconnect, **Then** the TV shows the current number of
   connected phones within 1 second. _(integration test + E2E)_
7. **Given** clients are connected, **When** the server is stopped, **Then** the TV and phones show "disconnected"
   (in Polish) within 3 seconds; **When** the server is started again, **Then** they reconnect by themselves and show
   "connected" without reloading the page. _(integration test of the client reconnect logic; playtest)_
8. **Given** a connected client, **When** it sends a message that is not valid JSON, has an unknown `t`, a missing or
   wrong `v`, or wrong field types, **Then** the server replies with `error` (`code: "badMessage"`), does not crash and
   keeps the connection open. _(unit test of validation + integration test)_
9. **Given** a WebSocket connection to `/ws` with a missing or unknown `role`, **When** it connects, **Then** the server
   closes it with a clear close reason and keeps running. _(integration test)_
10. **Given** the TV page at any browser window size, **When** it is displayed, **Then** the 1280×720 Phaser canvas is
    scaled to fit the window while keeping the 16:9 ratio. _(E2E at 1280×720 and 1920×1080; playtest on the TV)_
11. **Given** a real laptop connected to the TV and a real phone (Android or iPhone) on the home Wi‑Fi, **When** the
    phone opens the printed address and presses "Ping", **Then** the TV reacts. _(playtest)_
12. **Given** the repository, **When** I run `npm run check` and `npm run test:e2e`, **Then** both are green,
    and `src/shared/` imports nothing from `server/`, `client/`, Node APIs or Phaser. _(CI / lint rule)_
13. **Given** every player-facing string in the skeleton, **When** I look it up in `strings.ts`, **Then** it exists in
    both Polish and English and no player-facing text is hardcoded elsewhere. _(unit test over `strings.ts` + review)_

14. **Given** a TV and a phone are connected, **When** the phone stops answering heartbeat pings without closing the
    connection (simulated in tests; in real life: locked screen, lost Wi‑Fi), **Then** the server terminates that
    socket and the TV shows the reduced phone count within 10 seconds, and the freed phone number is reused by the next
    phone; a phone that answers normally is never dropped. _(integration test; playtest)_

## What the TV shows

A single Phaser scene (temporary "connection test" scene, replaced by the Lobby in S-02), 1280×720, scaled to fit:

- night background `oklch(0.2 0.03 265)`, game title "Zamknięci w Warsztacie" in cream `oklch(0.96 0.015 85)`,
- connection status to the server (connected / disconnected, reconnecting…),
- number of connected phones ("Połączone telefony: 2"),
- a notice when a ping arrives ("Telefon 2: ping!") in the gold accent `oklch(0.82 0.13 85)`, visible for ~2 s,
  the latest ping replaces the previous one.

No reference screen exists in `docs/design/` for this temporary scene; colors from `docs/design/README.md`.
The real lobby is in `01-zamknieci-w-warsztacie-pokoj-1.dc.html` (lobby section) and belongs to S-02.

## What the phone shows

Same for every phone (no elves yet, no private information in this story):

- connection status (connecting / connected / disconnected),
- its own label, "Telefon N" (number assigned by the server),
- one big "Ping" button (thumb-friendly, at least 64 px high), disabled while disconnected,
- the last round-trip time ("Odpowiedź: 23 ms").

Portrait layout, night background and cream text as on the TV.

## System impact

- **Protocol** (`src/shared/protocol.ts`, `PROTOCOL.md`), all messages carry `v: 0`:
  - phone → server: `ping { id: number }` (the phone measures RTT locally from `id`),
  - server → phone: `welcome { phoneNumber }` _(skeleton form; S-02/S-06 extend it with `playerId`, `sessionToken`, `isHost`)_,
    `pong { id }`, `error { code, message }`,
  - server → TV: `status { phones: number }` (sent on connect and on every phone connect/disconnect),
    `pinged { phoneNumber }`.
  - `status` and `pinged` are skeleton messages, to be replaced by `lobbyInfo` / `tvView` in later stories.
  - Heartbeat uses WebSocket protocol-level ping/pong frames (answered automatically by browsers), not JSON messages;
    documented in `PROTOCOL.md`.
- **Game state (`GameState`)**: none yet. The server keeps only connection bookkeeping (connected sockets,
  phone numbers) in the network layer.
- **Rooms / content**: none.
- **New ADR needed?** No – this implements ADR 0001 and 0002 and adds diagnostic messages without changing the
  protocol rules. `PROTOCOL.md` is updated.

## Edge cases

- **2 vs 6 phones**: up to 6 phones (and more, without a limit in this story) can connect and ping at the same time;
  every ping reaches the TV and every phone gets its own `pong`. The integration test uses 6 phones.
- **Phone numbering**: a new phone gets the lowest free number; the number is freed on disconnect
  (no identity persistence until S-06).
- **Two phones ping at once**: both pings are delivered; the TV shows the latest one, the counter of phones is unaffected.
- **Rapid tapping**: every tap sends a ping; the server does not throttle in this story.
- **More than one TV** (e.g. the laptop and a second tab): every TV receives `status` and `pinged`.
- **No TV connected**: phones still get `pong`; nothing breaks.
- **Disconnect / server restart**: clients retry with backoff (e.g. 0.5 s → max 3 s) indefinitely and show the status.
- **Port 3000 taken**: the server exits with a readable message saying the port is busy.
- **Firewall / guest Wi‑Fi**: phones cannot connect – documented in `README.md` (ADR 0002); no in-game detection.
- **Phone screen locked / browser in background**: the socket may drop silently; the server heartbeat removes the phone
  from the count within 10 s (criterion 14); on return the phone reconnects automatically and may get a new number.

## Open questions

All resolved on 2026-12-18 (Bartosz accepted the proposals):

- [x] **What exactly does "ping" look like?** A "Ping" button on the phone; the TV shows "Telefon N: ping!" for ~2 s
      and the phone shows the round-trip time in ms (criteria 4–5). A sound on the TV is deferred to S-26.
- [x] **How much of the "family start" goes into S-01?** `npm run start` only builds, serves and prints the addresses;
      opening the browser automatically, full-screen hints and instructions for the family stay in S-12.
- [x] **Language on the skeleton screens?** Every string defined in Polish and English in `strings.ts`, only Polish
      displayed; the format and language choice are defined in S-29 (which may reshape `strings.ts`).
- [x] **Several TVs at once?** Allowed, broadcast to all TVs; the rule "one TV per game" may be set in S-02.
- [x] **Heartbeat** (change requested by Bartosz during planning): server-side ping/terminate in S-01 (criterion 14).
- [x] **Redirect from `/`** (change requested by Bartosz): loopback → `/tv/`, other devices → `/phone/` (criterion 3).
