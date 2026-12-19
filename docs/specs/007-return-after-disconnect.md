# 007. Returning after a disconnect

- Story: S-06
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Date: 2026-12-19

## Goal (from the player's perspective)

As a **child** I want to get my own elf back when my phone locks, loses Wi-Fi or I close the page by accident, so that I do not
drop out of the game.

As a **parent** I want it to happen without typing anything, so that I do not have to be the technician.

As the **other players** we want the game to go on while somebody is away, and to see on the TV who is missing.

## Scope

- **A seat** = a player's name, elf, "ready", place in the joining order and, after Start, the tile. It now outlives the connection.
- **`sessionToken`**: a secret the phone gets when it joins and shows when it comes back. The browser of the phone remembers it.
- **Return without a tap**: after a lost connection, a reload, and after closing the page and opening it again or scanning the QR code again.
- **How long a seat waits**: before Start 60 seconds; after Start as long as anybody is connected, and 10 minutes when nobody is.
- **An absent player on the TV**: dimmed, with the text „Drzemie…” / "Napping…"; after Start their elf is not on the floor.
- **One phone per seat**: the newest connection gets it, the older one is told and stops.
- **Noticing a dead connection sooner** on the phone: when the page becomes visible again and when the browser reports that the network is gone or back.
- The TV gets only chosen fields of a player (review 004, N1), and a returning elf always has a tile (review 005, N3).
- `PROTOCOL.md`, `ARCHITECTURE.md`, `GDD.md` and the README files of changed modules updated.

## Out of scope

- Surviving a restart of the server, saving to `saves/` and the "pierogi break" (S-25).
- Moving a seat to another phone, e.g. when a battery dies. Proposed in the night log as a new story.
- A "leave" button and correcting a typed name (see "Edge cases").
- New players joining after Start: still refused with `gameStarted`.
- What happens to the skill of an absent elf in puzzles (S-09, S-18).
- A heartbeat message visible to the phone page (question 5).

## Changes to earlier specs

| Earlier rule                                                      | From now on                                                  |
| ----------------------------------------------------------------- | ------------------------------------------------------------ |
| 002 (11), 004 (12): a player who leaves disappears from the lobby | dimmed first, disappears after 60 s                          |
| 004 (7): the host leaves, the next player takes over              | the same, at once; the first host gets the role back         |
| 004 (14), 005 (10): the last player leaves, the lobby opens again | 10 minutes after the last connection is lost                 |
| 005 (9): the elf of a player who leaves disappears from the strip | it disappears from the floor only; in the strip it is dimmed |
| 006 (16): the tile of the missing elf is free to enter            | unchanged                                                    |

"Absent" below means that the server knows about the loss: at once when the page is closed, within 10 seconds when the phone goes
silent (heartbeat from S-01). The times 60 s and 10 min are counted from that moment.

## Acceptance criteria

**Returning**

1. **Given** a ready player in the lobby, **When** their connection is lost and comes back within 60 seconds, **Then** without a tap they have the
   same name, elf, readiness and place in the order. _(integration test)_
2. **Given** a game after Start, **When** a player's connection is lost and comes back, **Then** without a tap the phone shows the pad with the same
   elf, the elf stands on the tile where it stood, and the next arrow moves it from there. _(integration test; E2E)_
3. **Given** a joined player, before or after Start, **When** they reload the page, or close it and open the address from the QR code again in the
   same browser, **Then** they are back in their seat without typing a name. _(E2E)_
4. **Given** a page that is returning to a seat, **When** it has no answer yet, **Then** it shows „Wracamy do gry…” and not the form. _(unit test of
   the phone model)_
5. **Given** a connection that the server has not yet noticed as lost, **When** the same phone comes back, **Then** it gets its seat at once, there is no
   "Ola 2", and the later end of the old connection does not make the player absent. _(integration test)_
6. **Given** an absent elf whose tile has been taken by another elf, **When** its player returns, **Then** it stands on the nearest free
   tile, the same one every time for the same positions, and nobody else moves. _(unit test)_

**While somebody is away**

7. **Given** the lobby, **When** a player becomes absent, **Then** within 1 second their tile on the TV is dimmed and says „Drzemie…”, and their elf stays
   taken; **When** 60 seconds pass, **Then** the tile is empty and the elf is free. _(integration test with a short time; E2E for the dimming)_
8. **Given** a game after Start, **When** a player becomes absent, **Then** within 1 second their elf disappears from the floor, the strip shows
   them dimmed with „Drzemie…”, the other elves stay where they are and can enter the tile. _(integration test; E2E)_
9. **Given** a game after Start with somebody connected, **When** a player is absent for longer than 10 minutes, **Then** their seat still waits.
   _(unit or integration test with short times)_
10. **Given** the host is absent in the lobby, **When** others are connected, **Then** the first connected player is the host and can press Start; **When**
    the first host returns before Start, **Then** they are the host again. _(unit test; integration test)_
11. **Given** an absent player in the lobby, **When** everybody, including them, is ready, **Then** Start works, and they return straight to
    the pad. If they were not ready, the host sees their name in „Czekamy na: …” until they return or 60 seconds pass. _(unit test; integration test)_

**When nobody is left**

12. **Given** a game after Start, **When** all players are absent and one returns within 10 minutes, **Then** the game goes on with the elves where they
    stood, and the others can still return. _(integration test with short times)_
13. **Given** a game after Start, **When** all players have been absent for 10 minutes, **Then** the TV shows the empty lobby with the same code, and the
    old seats cannot be returned to. _(integration test with a short time)_

**When the return is not possible**

14. **Given** a page that still knows the typed name, **When** its seat no longer exists and the lobby is open, **Then** it joins by itself as a new
    player with that name, as today. _(integration test)_
15. **Given** a page that was just loaded, **When** its seat no longer exists, **Then** it shows the ordinary form without an error, or „Elfy już grają…” if a
    game is on, and forgets the old token. _(unit test of the phone model)_
16. **Given** a token remembered for another room code than the one in the address, **When** the page is opened, **Then** the token is not used and the form is
    shown. _(unit test)_

**One seat, one phone**

17. **Given** a joined page, **When** the same browser opens a second one, **Then** the second one takes the seat, and the first shows „Grasz już w innej karcie.”
    with the button „Graj tutaj”. The first does not take the seat back by itself, only after a tap, also when it was offline while the second one
    came. _(integration test; E2E)_

**A dead connection**

18. **Given** a joined phone, **When** the browser reports that the network is gone, **Then** the buttons become inactive at once. **When** the
    network is back or the page becomes visible again, **Then** the phone opens a new connection at once, without waiting for the old one to
    end, and returns to its seat. _(unit test of the connection with fake events; playtest)_
19. **Given** a phone that has opened a new connection, **When** messages sent earlier over the old one reach the server after that, **Then** they
    move nothing. _(integration test)_

**Privacy**

20. **Given** any course of the game, **When** we look at all messages to the TV, all messages to other phones and the server log, **Then** no `sessionToken`
    is there. _(integration test; the log: review)_
21. **Given** a wrong, made-up or malformed token, **When** it is sent in `join`, **Then** nobody's seat is taken. _(integration test)_
22. **Given** a joined phone, **When** we look at the browser storage, **Then** it holds the language, the token, the room code and a random id of
    the page that took the seat last, but not the name.
    _(E2E)_

## What the TV shows

Reference: `docs/design/01-zamknieci-w-warsztacie-pokoj-1.dc.html`, „TV · lobby” and „TV · widok wspólny”. The design has no look for an
absent player, so it is our addition and stays small:

- **Lobby**: the tile of an absent player keeps the elf and the name, but is dimmed, and „Drzemie…” replaces the skill. No ready mark.
- **Room**: the same in the strip. The elf is not on the floor, so it neither stands in the way nor holds anything.
- **Return**: the tile or the strip looks normal again and the elf appears at once on its tile, without a slide across the room.
- The hint with the host's name always names a connected host. If nobody is connected, the general hint is shown.

Everything here is public. The token never reaches the TV.

## What the phone shows

The same for every elf; nothing private in this story apart from the token, which is never displayed.

| Situation                                 | Screen                                                                         |
| ----------------------------------------- | ------------------------------------------------------------------------------ |
| connection lost                           | as today: the last screen, inactive, and „Brak połączenia – próbuję ponownie…” |
| page opened again, waiting for the answer | „Wracamy do gry…”                                                              |
| seat taken over by a newer page           | „Grasz już w innej karcie.” and one big button „Graj tutaj”                    |

New texts:

| Where | Polish                    | English                                 |
| ----- | ------------------------- | --------------------------------------- |
| TV    | Drzemie…                  | Napping…                                |
| phone | Wracamy do gry…           | Coming back to the game…                |
| phone | Grasz już w innej karcie. | You are already playing in another tab. |
| phone | Graj tutaj                | Play here                               |

## System impact

- **Protocol** (`src/shared/protocol.ts`, `PROTOCOL.md`), following the draft; `v` stays `0`:
  - `join { room, name, sessionToken? }`. After the room code the token is checked: a known one returns the seat and `name` is ignored, also after Start and
    with a full lobby. An unknown one is ignored and the ordinary checks follow (`gameStarted`, `badName`, `roomFull`). The phone may then send an empty
    name; the resulting `badName` is not shown as an error (criterion 15). A token that is not a string is `badMessage`,
  - `welcome { playerId, name, sessionToken }`,
  - new `error` code `replaced`, sent to the older connection when a newer one takes its seat; that connection counts as not joined from then on,
  - `lobbyInfo.players[]` and `tvView.players[]` get `connected: boolean`. In `tvView` the `tile` of an absent player is `null`,
  - `hostId` and `hostName` mean the first **connected** player.
- **Token**: random, at least 128 bits, created by the server and passed into the pure functions or kept outside them. It is kept apart from the data that
  views are made of. A new seat always gets a new token.
- **Game state**: a seat knows whether its player is connected; `GameState` keeps the tile of an absent elf. Collisions count only elves that are on
  the floor.
- **Time**: the rules get the passing of time from the server, so the tests do not wait for minutes; both times are settings of the server for tests.
- **Phone storage**: `localStorage` with the token, the room code and a random id of the page that took the seat last (criterion 17). If it is blocked, everything works as long as the page is not reloaded.
- **Rooms / content**: none.
- **New ADR needed?** No. `sessionToken` is already in `ARCHITECTURE.md` and in the protocol draft; no dependency and no module boundary changes.

## Edge cases

- **2 vs 6 players**: the same rules. With 2 players and one absent, the other can still walk. In a lobby with 6 seats a seventh person hears
  "full" until an absent player's 60 seconds pass.
- **Several phones return at once** (the router restarts): each takes its own seat. If their tiles are taken, they are placed one by one in the
  order they arrive.
- **Return at the very moment the time runs out**: the server handles one thing after another; either the seat is returned or criteria 14–15 apply.
- **The server restarts**: the tokens are unknown. The pages behave as in spec 002: usually another code, so they ask for it.
- **A typo in the name**: until now a reload was enough. Now the player closes the page, waits a minute and joins again.
- **A phone passed to another child**: it is still the same seat; the elf does not care who holds it.
- **Starting the game over with the same people**: closing all pages opens the lobby only after 10 minutes; restarting the server is quicker.
- **Trying the game on one laptop**: two ordinary tabs of one browser now share a seat (criterion 17). Use a second browser or a private window. The
  README must say so.
- **A QR scanner with its own built-in browser** does not share the storage with Safari or Chrome, so it is a different phone for us.
- **A short silent loss without any event from the browser**: presses may still arrive together when Wi-Fi returns (review 006, N1). This story makes
  it rarer, but does not exclude it.

## Open questions

Answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz (details in `docs/night-log/2026-12-18.md`):

- [x] **1. How long does a seat wait?** Before Start 60 seconds: enough to unlock the phone or scan the code again, and short enough not to block the
      host. After Start as long as anybody plays, and 10 minutes when nobody is connected, so that a router restart does not end the game.
- [x] **2. What happens to the elf of an absent player in the room?** It disappears from the floor and comes back to its tile or the nearest free one. A standing
      elf could lock others in a narrow passage, and one that can be walked through would cover another elf.
- [x] **3. What does the TV call an absent player?** „Drzemie…” / "Napping…": short enough for the strip, the same for every gender, and it does not worry a
      child.
- [x] **4. Two pages with the same token?** The newest wins. The server cannot tell a second tab from a phone whose old connection has silently died, and the
      second case is the one that happens at the table.
- [x] **5. Should the phone get a heartbeat message, to notice silence by itself?** Not now. It would be a new protocol rule, and browser events cover
      a locked phone and Wi-Fi switched off. If the playtest shows phones that stay „Połączono” while napping on the TV, it is the next step.
