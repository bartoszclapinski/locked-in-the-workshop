# 002. Lobby: room code, QR and list of players

- Story: S-02
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-18) – to be confirmed by Bartosz
- Date: 2026-12-18

## Goal (from the player's perspective)

As a **child or grandparent with a phone** I want to scan the QR code on the TV, type my name and see it appear
on the TV, so that I know I am in the game without installing anything.

As the **host** (the parent with the laptop) I want the TV to show by itself how to join and who is already in,
so that I do not have to read IP addresses from a console or explain anything.

## Scope

- **Lobby on the TV**, replacing the S-01 connection test scene: title, QR code, typed address, room code,
  list of joined players (0–6).
- **Room code**: the server picks one 4-letter word at random at every start from a list in `content/`
  (MRÓZ, ZIMA, ELFY, SZAL, KULA, PIEC, MIÓD, SOWA, ŻUBR, LODY, IGŁA, BUTY). One server = one room.
  _Changed on 2026-12-22 at the request of Bartosz: MRÓZ, MIÓD, ŻUBR and IGŁA became MAPA, NUTA, LAMA and KOTY, because guests
  without a Polish keyboard would not know how to type them._
  The code is a name, not a text to translate: it is the same in both languages.
  Comparison ignores letter case, surrounding spaces and Polish diacritics (`mroz` = `MRÓZ`, `igla` = `IGŁA`).
- **QR code** generated locally (no internet) from the join address
  `http://<LAN-IP>:<port>/phone/?room=<code without diacritics>`.
- **Choosing the laptop address** when there are several network interfaces: virtual adapters are put last,
  typical home addresses first; the `LAN_IP` environment variable overrides the choice.
- **Joining on the phone**: a form with the name (and the code, if it did not come from the QR), then a waiting screen.
- **Automatic rejoin**: after a dropped connection an already joined phone page sends `join` again by itself.
- Validation of everything on the server; lobby rules (join, leave, name and code rules) as pure functions in `src/shared/`.
- Removal of the S-01 skeleton feature: the Ping button, "Phone N" numbers and the messages `ping`, `pong`, `status`,
  `pinged`. Connection status, reconnecting and the heartbeat stay.
- All new texts in Polish and English in `strings.ts`; Polish is displayed (as in S-01).
- `PROTOCOL.md`, `ARCHITECTURE.md` (the room code travels in `join`, not in the WebSocket address) and `README.md` updated.

## Out of scope

- Elf choice, elf colors and skills on the TV tiles, "ready", the host, the Start button and the TV hint about Start (S-03).
- Language choice and the final string format (S-29).
- `sessionToken`: returning to the same seat and elf after a disconnect, also after reloading the page (S-06).
- Fredoka/Rubik fonts bundled offline and final elf graphics (S-11); system fonts are used until then.
- Opening the browser automatically, instructions for the family (S-12); saving the lobby to `saves/` (S-25).
- Detecting a network change while the server runs; kicking players; several rooms on one server.

## Acceptance criteria

1. **Given** the server is running, **When** the TV page opens, **Then** it shows the title, a QR code, the typed address,
   the 4-letter room code in four boxes, the counter "0 / 6" and six empty places. _(E2E)_
2. **Given** the room code list, **When** the server starts, **Then** the code comes from that list, chosen with a passed-in
   random source; every code has 4 letters and no two codes are equal after removing diacritics. _(unit test)_
3. **Given** a join address, **When** the QR code is built, **Then** it encodes exactly the `joinUrl` sent by the server,
   with the LAN address (never `localhost`) and the room code without diacritics. _(unit + integration test; scanning: playtest)_
4. **Given** a phone opened the address from the QR code, **When** the page loads, **Then** it asks only for the name,
   not for the code. _(E2E)_
5. **Given** a phone opened `/phone/` without a code, **When** the page loads, **Then** it asks for the code and the name,
   and `mroz`, `MROZ`, `Mróz` and `" mróz "` are all accepted for the room `MRÓZ`. _(unit test of comparison + E2E)_
6. **Given** a TV and two phones, **When** the phones join as "Ola" and "Kuba", **Then** within 1 second the TV shows both
   names in joining order, the counter "2 / 6" and four empty places, and each phone shows a waiting screen with its own
   name. _(integration test + E2E: 1 TV + 2 phones)_
7. **Given** a wrong room code, **When** the phone joins, **Then** the phone shows a message that the code is wrong and
   the code field, the typed name is kept, the player is not added and the connection stays open. _(integration test + E2E)_
8. **Given** 6 joined players, **When** a seventh phone joins, **Then** it sees that the workshop is full, the TV does not
   change, and after one of the six leaves the seventh can join by pressing the button again. _(integration test)_
9. **Given** a name that is empty, only spaces, or longer than 12 characters after trimming, **When** it is sent,
   **Then** the server rejects it with `badName`; the phone does not let such a name be submitted. Repeated spaces are
   collapsed and control characters are rejected. _(unit test + integration test)_
10. **Given** "Ola" has joined, **When** another phone joins as "ola", **Then** it gets in as "ola 2" (next: "ola 3"),
    and both the TV and that phone show the name with the number. _(unit test + integration test)_
11. **Given** a joined player, **When** their page is closed, **Then** they disappear from the TV within 1 second;
    **When** the phone vanishes silently, **Then** within 10 seconds (the S-01 heartbeat). _(integration test)_
12. **Given** a joined phone that lost its connection, **When** the connection comes back to the same server run,
    **Then** it joins again under the same typed name without any tap. _(integration test; playtest: Wi‑Fi off and on)_
13. **Given** the server was restarted and drew another code, **When** a joined phone reconnects, **Then** it shows the
    code field with the wrong-code message and the name already filled in. _(integration or unit test of the phone model)_
14. **Given** several network interfaces, **When** the server chooses the address, **Then** a home Wi‑Fi address
    (e.g. `192.168.1.20`) wins over known virtual adapters (Hyper-V/WSL, VirtualBox, VMware, Docker); **When** `LAN_IP`
    is set, **Then** that address is used; an invalid `LAN_IP` stops the start with a readable message. _(unit test)_
15. **Given** the laptop has no network address, **When** the TV opens, **Then** instead of the QR code it shows a request
    to connect the laptop to Wi‑Fi and start the game again. _(unit test of the TV model)_
16. **Given** a malformed `join`, a second `join` from an already joined phone, or one of the removed messages (`ping`),
    **When** it arrives, **Then** the server answers with `error`, the connection stays open and the lobby does not change.
    _(unit + integration test)_
17. **Given** the TV page was reloaded or a second TV was opened, **When** it connects, **Then** it immediately shows the
    current code and players. _(integration test)_
18. **Given** every text added in this story, **When** I look it up in `strings.ts`, **Then** it exists in Polish and
    English. _(unit test over `strings.ts`)_
19. **Given** a real TV and a phone on the home Wi‑Fi, **When** the phone camera scans the QR code from about 2 m,
    **Then** the join form opens; names are readable from the sofa. _(playtest)_

## What the TV shows

Reference: `docs/design/01-zamknieci-w-warsztacie-pokoj-1.dc.html`, section „Lobby, wybór elfa, trasa do sań”, screen
„TV · lobby” (1280×720, padding 72, left column 560, gap 64).

Left column:

- gold label „Gra na święta · 2–6 graczy”, title „Zamknięci w Warsztacie”, the two-sentence description from the design,
- the QR code: dark modules on a cream rounded square with a quiet zone, **about 220 px instead of the 150 px placeholder**,
  so that it can be scanned from the sofa (see open question 5),
- next to it „Wejdź na **192.168.1.20:3000** i wpisz kod” (the design's „elfy.gra” would need a DNS server; in family-night
  mode `/` already redirects phones to `/phone/`) and four cream boxes with the code, with diacritics.

Right column:

- heading „Elfy w warsztacie” and the gold counter „2 / 6”,
- a 2×3 grid of tiles: a joined player = a dark tile with a neutral (gray) elf silhouette and the name; an empty place =
  a dashed tile „Czekamy na elfa…”. Colors and skills on the tiles come with S-03.
- The hint about the host pressing Start is not shown yet, because Start does not exist before S-03.

When the server connection is lost, a visible status message appears over the lobby; when connected, no status is shown.

## What the phone shows

Every phone shows the same; there is no private information in this story. Portrait, night background, cream text,
no reference screen in the design, so it follows the style of „Telefon · wybór elfa” (heading, rounded fields, one big
pill button at the bottom).

1. **Join form**: title, name field (max 12 characters, no autocorrect), code field (only without a code from the QR or
   after a wrong code), a big „Dołącz” / "Join" button (at least 58 px high), disabled while disconnected or while a field
   is empty. Errors appear next to the field in simple words.
2. **Waiting screen** after joining: „Cześć, Ola!” and „Jesteś w warsztacie. Patrz na telewizor.”
3. **Connection status** as in S-01, visible on both screens.

## System impact

- **Protocol** (`src/shared/protocol.ts`, `PROTOCOL.md`), `v` stays `0`:
  - phone → server: `join { room, name }` (`sessionToken?` comes with S-06),
  - server → phone: `welcome { playerId, name }`, now the answer to a successful `join`, not to connecting; `name` is the
    final name (criterion 10). `isHost` comes with S-03, `sessionToken` with S-06,
  - server → TV: `lobbyInfo { room, joinUrl, players: [{ id, name }] }` on connect and after every change;
    `joinUrl` is `null` without a network,
  - `error` codes: `badMessage`, `wrongRoom`, `roomFull`, `badName`, `alreadyJoined`. The phone picks the player's text by
    `code` from `strings.ts`; `message` stays a technical text in English (this corrects the draft table),
  - removed: `ping`, `pong`, `status`, `pinged`.
- **Game state (`GameState`)**: none yet. The lobby state (code, players in joining order) has pure functions in
  `src/shared/`, and the server holds it; S-03 builds on it.
- **Privacy**: names live only in the server's memory. They are not logged and not stored in the phone's browser storage.
- **Dev mode**: `joinUrl` points to the Vite port (5173), so the QR code also works with `npm run dev`.
- **Rooms / content**: a new list of room codes in `content/`; no room files.
- **New ADR needed?** No. The messages follow the existing protocol draft; `qrcode` is already in `package.json`.

## Edge cases

- **1 player / 6 players**: the list works for 0–6; the 2-player minimum matters only for Start (S-03).
- **Two phones join at once**: the server handles them one after another; with one free place exactly one gets in.
- **Double tap on Join**: the button is blocked until the answer arrives; a second `join` gets `alreadyJoined`.
- **A phone that has not joined** is not shown on the TV and takes no place.
- **Return before the heartbeat notices the loss**: the old connection may still hold the place for up to 10 s, so the
  phone can appear as "Ola 2", or see "full" with 6 players and has to press the button again. S-06 fixes this.
- **Someone leaves**: the other tiles move up, with no gaps.
- **A typo in the name**: reload the page and join again (the old place is freed on reload).
- **Long names, emoji, Polish letters**: allowed up to 12 characters; the TV shrinks or shortens text that does not fit.
- **Wrong address chosen for the QR** (e.g. a VPN): the console still prints all addresses; the host restarts with `LAN_IP`.

## Open questions

Answered by Claude in night mode on 2026-12-18, to be confirmed by Bartosz (details in `docs/night-log/2026-12-18.md`):

- [x] **1. Where does the room code come from and how long does it live?** A random word from a fixed list of 12 easy
      Polish words, new at every server start, diacritics optional when typing.
- [x] **2. What happens when two players have the same name?** The second one gets a number ("Ola 2") instead of an error,
      so nobody is stuck on the form and automatic rejoin always works.
- [x] **3. Which address goes into the QR code when the laptop has several?** One, chosen automatically (virtual adapters
      last), with `LAN_IP` as a manual override.
- [x] **4. What about a seventh phone?** It is refused with a friendly message; there are no spectators.
- [x] **5. May the QR code be bigger than in the design?** Yes, about 220 px instead of 150 px. It fits in the same column,
      and a 150 px code would probably be too small to scan from the sofa.
