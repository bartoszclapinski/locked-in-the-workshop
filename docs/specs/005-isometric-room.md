# 005. Isometric room on the TV

- Story: S-04
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Date: 2026-12-19

## Goal (from the player's perspective)

As a **child** I want to see my elf standing in Santa's workshop right after Start, so that I feel the game has begun and
I know where I am.

As a **parent** I want to see on the TV which elf belongs to whom, so that I can help the others find theirs.

As the **host** I want the room to appear by itself after I press Start, so that I do not have to touch the laptop.

## Scope

- **Room scene on the TV** instead of the temporary „Zaczynamy!” screen: an isometric floor made of tiles and two back walls.
- **Elves** of all players on their starting tiles, in their colors, drawn in the right order (the one closer to the
  viewer covers the one behind).
- **Player strip** at the bottom of the TV: color, name and skill of every player.
- **The first room file**, `content/rooms/packing-room-v1.json`, with the size of the room, the size of a tile and the starting tile
  of every elf. It is checked when the server starts and in the tests.
- **Isometric projection and drawing order** as pure functions in `src/shared/iso`.
- **Game state**: Start creates the room with the position of every elf; the TV gets it in `tvView`.
- `PROTOCOL.md`, `ARCHITECTURE.md` (tile sizes), `content/rooms/README.md` and the README files of changed modules updated.

## Out of scope

- Moving, collisions and the phone pad (S-05). The elves stand still, and the phone keeps its „Zaczynamy! Patrz na telewizor.”
- Objects (crate, safe, table, Christmas tree, present, shaft), conditions and effects (S-07). The room is empty.
- Door, window, rune board, garland, final graphics, fonts, and the HUD with the room name, timer and safe (S-11).
- The large map with 44 px tiles and darkness (S-20).
- Returning to the same elf after a disconnect (S-06).
- Choosing a room, going to the next room, ending the game.

## Acceptance criteria

1. **Given** 2 or 6 ready players, **When** the host taps Start, **Then** within 1 second the TV shows the room with exactly
   one elf per player, each in its color on its starting tile, and the lobby is gone. _(integration test with 2 and 6 players +
   E2E: 1 TV + 2 phones)_
2. **Given** the packing room, **When** the game starts, **Then** the elves stand on the tiles from the table "Starting tiles", whatever
   the joining order. _(unit test)_
3. **Given** the packing room, **When** I project its tiles, **Then** the results are the same as in the design: the middle of
   the starting tiles is at the pixels from the table, and the room with its walls and floor edge takes x 272–1008 and y 78–614
   (rounded) on the 1280×720 screen. _(unit test)_
4. **Given** elves on different tiles, **When** the drawing order is computed, **Then** the elf with the bigger `x + y` comes later,
   whatever the order of the players. _(unit test)_
5. **Given** the Strongman on (4, 4) and Tiny on (5, 5), **When** I look at the TV, **Then** Tiny covers part of the Strongman and not the
   other way round, and both can be recognized. _(screenshot in the implementation and the review; playtest)_
6. **Given** the room is open, **When** I look at the strip, **Then** it shows every player in joining order with the color of the
   elf, the name and the skill name. _(E2E)_
7. **Given** the TV at 1280×720 with 6 players and 12-character names, **When** I look at the room in both languages, **Then** no
   text leaves its pill, and the strip, the room, the status and the language label do not overlap. _(screenshots; playtest)_
8. **Given** the room is open, **When** somebody presses `L`, **Then** the skill names change language, and the elves stay where they
   were. _(E2E)_
9. **Given** the game is on, **When** a player leaves, **Then** their elf disappears from the room and the strip, and the others stay
   on their tiles. _(unit + integration test)_
10. **Given** the game is on, **When** the last player leaves, **Then** the TV shows the lobby; **When** new players start again,
    **Then** they stand on the starting tiles of their elves. _(unit + integration test)_
11. **Given** the TV page was reloaded or a second TV was opened after Start, **When** it connects, **Then** it immediately shows the room
    with the current positions. _(integration test)_
12. **Given** the connection to the server is lost, **When** the room is open, **Then** the room stays on the TV with the status message on
    top. _(unit test of the TV model; review)_
13. **Given** a room file with a missing or wrong field (size or tile width that is not a positive whole number, an elf without a
    starting tile, a tile outside the room, two elves on one tile), **When** it is loaded, **Then** the server does not start and the
    error names the file and the problem. _(unit test)_
14. **Given** all files in `content/rooms/`, **When** `npm run test` runs, **Then** each of them is checked by the same rules.
    _(unit test)_

### Starting tiles

From file 01 of the design (`ELVES[].start`). The pixel is the middle of the tile, where the feet of the elf are.

| Elf         | Tile (x, y) | Pixel (x, y) |
| ----------- | ----------- | ------------ |
| Strongman   | 4, 4        | 616, 452     |
| Handyman    | 6, 4        | 712, 500     |
| Tiny        | 5, 5        | 616, 500     |
| UV Torch    | 1, 3        | 520, 356     |
| Rune Reader | 1, 1        | 616, 308     |
| Keen Ear    | 6, 1        | 856, 428     |

## What the TV shows

Reference: `docs/design/01-zamknieci-w-warsztacie-pokoj-1.dc.html`, screen „TV · widok wspólny · 1280×720”, function `scene()`.

- **Background**: dark blue with a warm glow in the middle of the screen (in the lobby the glow is on the left).
- **Floor**: 8×7 tiles, 96×48 px each, in two alternating shades of wood, with thin joints and a visible 18 px front edge.
- **Walls**: two back walls, 150 px high and 0.16 of a tile thick, in warm red with planks, a brown board at the floor and a light one at the top. The
  right one is a little lighter than the left one. They are plain: nothing on them suggests that it can be used.
- **Elves**: the drawing known from the lobby, with a shadow, about 74 px high, feet in the middle of the tile.
- **Player strip**, centered at the bottom: one dark pill per player with a circle in the color of the elf, the name (24 px,
  a long one shrinks to 20 px) and below it the skill name (20 px). The design writes the color and the skill in 15 and 12 px;
  players look for their name, and the circle already shows the color.
- **Language label and status** as on the other screens.

Everything here is public: names, elves and positions.

## What the phone shows

Nothing new and nothing private: after Start every phone still shows its elf and „Zaczynamy! Patrz na telewizor.” until S-05.

## System impact

- **Protocol** (`src/shared/protocol.ts`, `PROTOCOL.md`), as in the draft ("room, elf positions"); `v` stays `0`:
  - `tvView` gets `room { id, cols, rows, tileWidth }`, and every player in it also has `tile { x, y }`,
  - no new message, nothing changes for the phones.
- **The TV gets the room from the server** and does not read the room file. From S-07 that file holds the codes and the solutions,
  which must not reach any client.
- **Game state (`GameState`)**: its first version with the id of the room and the tile of every elf, in `src/shared/game`. It is
  created at Start and removed when the last player leaves. Names and elves stay where they are today.
- **Rooms / content**: `content/rooms/packing-room-v1.json`, only with the fields this story uses. S-07 extends the schema and this
  file. It has no player-facing text yet, because the room name is not shown before S-11.
- **Texts**: no new ones. The TV text „Zaczynamy!” / "Here we go!" is removed with the temporary screen; the phone keeps its own.
- **New ADR needed?** No. ADR 0003 and 0004 already decide this; no new dependency and no protocol rule changes.

## Edge cases

- **2 vs 6 players**: elves nobody has chosen are not in the room, and their starting tiles stay empty. The strip stays centered.
- **A player disconnects** (until S-06): after up to 10 s the elf disappears and cannot come back to this game.
- **Two elves close to each other**: starting tiles differ, so they never stand on one tile; only the drawings may overlap.
- **The number of players changes while the room is open**: only the elves and the strip are drawn again, without a flash.
- **The server restarts**: as before, a new code and an empty lobby on the TV.
- **The TV window has another size** (1080p, a window on the laptop): the whole picture is scaled, as in the lobby.

## Open questions

Answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz (details in `docs/night-log/2026-12-18.md`):

- [x] **1. How big are the tiles?** 96 px, as in file 01 of the design. `CLAUDE.md` says 72 px for small rooms, but the design uses 72 px
      only in the final 16×12 Packing Room (file 02), and the design wins. The size is a field of the room file.
- [x] **2. Is the room empty or does it have furniture?** Empty. Objects come with the engine in S-07; drawing them now would mean
      temporary code, and a crate that does nothing would confuse the players.
- [x] **3. Where does a player find their name?** In the strip at the bottom, not above the elf. The starting tiles are so close that
      names over the elves would cover other elves.
- [x] **4. Does every elf have its own starting tile, or every place in the joining order?** Every elf, as in the design. The puzzles
      can then count on who starts where.
