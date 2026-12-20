# 027. Graphics and HUD

- Story: S-11
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Date: 2026-12-20

## Goal (from the player's perspective)

As a **child** I want Santa's workshop to look like Christmas, with lights, presents and snow behind the window, so that I want to be there.

As a **parent** I want to see on the TV where we are and how long we have been playing, so that nobody has to ask.

As the **host** I want all this without a slower picture on the Christmas laptop, so that the elves still walk smoothly.

## Background

The rooms of 2026-12-20 were compared with file 01 of the design, rendered side by side. **Already there**: tiles, walls, the basic shapes of the furniture, the rune board, the door with its lamp, the six elves, the strip with the players,
the fonts (S-49). **Missing**, and left for this story by the earlier specs: the HUD, and the decorations: garland, window, baubles, presents on the conveyor, the note and the candle on the table.

In the design the decorations belong to the Packing Room. The later rooms have puzzles with parcels, presents and signs, so there a decoration could look like a clue. That is the main risk of this story, next to the speed.

## Scope

- **HUD** over every room: its number and name, a running timer, and the state of the safe in a room that has one.
- **Garland** on both walls and a **window** with the winter night on the left wall, in every room.
- **Baubles** on every Christmas tree.
- **Presents on the conveyor**, and a **note with a candle on the table**, only where the room file asks for them. Today that is the Packing Room.
- **The shadow** under an elf in a room as in the design: wider than in the lobby.
- The language label makes place for the timer.
- `PROTOCOL.md`, `ARCHITECTURE.md`, `GDD.md` (section 8), `content/rooms/README.md`, `src/client/tv/README.md` and, if needed, `tests/e2e/README.md` updated.

## Out of scope

- The golden marker above an object next to an elf, a walking animation, elves that turn (questions 5 and 6).
- The timer on the phone and any other change of the phone, also of its signs ◆ ○ ▲ ▼.
- The total time, the level and the number of all rooms in the HUD; a countdown; "time to midnight" (S-25).
- The state of doors and puzzles other than the safe in the HUD.
- Other colors of walls and floors for single rooms, thumbnails and decorations on the map (S-27), the lobby, the card at the end and the ending.
- Blinking lights, falling snow or any other movement. Sounds (S-26).
- New rooms (S-42 to S-46). They get the HUD, the garland and the window by themselves.

## Rules

### HUD

Positions are on the 1280×720 layout. Sizes are bigger than in the design where it has less than 24 px, because 24 px is the smallest text readable from the sofa.

| Part     | Where                           | Look                                                                                             |
| -------- | ------------------------------- | ------------------------------------------------------------------------------------------------ |
| Number   | top left, 40 px from the edge   | „Pokój 2”, Rubik 24 px, gold                                                                     |
| Name     | under the number                | Fredoka, cream, 36 px; a longer name than those of the GDD gets smaller, but not below 24 px     |
| Timer    | top right, 40 px from the edge  | `mm:ss`, Fredoka 36 px, dark on a cream pill                                                     |
| Safe     | to the left of the timer        | a dark pill with a dot and „Sejf zamknięty” (red dot) or „Sejf otwarty” (green dot), Rubik 24 px |
| Language | under the timer, only in a room | as today; on the other screens it stays where it is                                              |

- The design has a name of 46 px. In the bigger rooms the wall begins about 10 px from the top of the screen, and „Piernikowa kuchnia” would run into it: it is 395 px wide, and there is place for about 345 px.
- **The time counts up**, from the opening of the room. The design counts down from 10 minutes, but nobody loses in this game (GDD section 3), and the result is a time that counts up.
- After an hour the minutes go on: `75:03`.
- The timer stops when the room is completed and shows the same time as the card, which lies over the HUD with its dark layer.
- The number is the place of the room on the list of the adventure, from 1. The design says „Pokój 1 z 4”, but the protocol promises that a room tells nothing about later ones, not even how many there are. The map shows it after every room.
- **Connection lost**: the gold status is in the middle at the top. It is wide, so while it is there the number, the name and the pill of the safe are hidden. The timer goes on and is corrected after the connection returns.

### Decorations

- They are only a picture: they block nobody, cannot be used and have no name on any phone.
- **A decoration never looks like a clue.** Nothing of it touches the lamp of a door, a rune board or a sign of a reindeer; a bulb that would is left out. It never covers an elf, an item or furniture that stands in front of it.
- **No decoration has exactly the color of an elf**, because this color means a player. The baubles therefore get a slightly different shade than in the design.
- **The window** is two tiles wide, beside the rune board, on the side away from the corner, as in the design. A room without a rune board or without this place has no window.
- **Presents on the conveyor and the note with the candle** are a new optional field `decor` of an object in the room file: `presents` for a `conveyor`, `noteAndCandle` for a `table`. An object that is a place for items cannot have it, and neither can another look. It is the same on every level.
- In a dark room the garland and the window are as dark as the wall, and appear with the light. The HUD can always be seen.

### Speed

- Nothing is animated, and nothing uses a filter, a shader, a mask or particles (GDD section 10, "Hardware").
- A second on the timer draws only the timer again: not the strip, the name, the room or the furniture.
- The decorations are drawn when the room is drawn, not in every frame.

## Texts

| Polish                      | English                     |
| --------------------------- | --------------------------- |
| „Pokój 2”                   | "Room 2"                    |
| „Sejf zamknięty”            | "Safe locked"               |
| „Sejf otwarty”              | "Safe open"                 |
| the name from the adventure | the name from the adventure |

## Acceptance criteria

**HUD**

1. **Given** the adventure of the family, **When** a room opens, **Then** the TV shows its number and its name from `content/adventure.json` in the language of the TV. _(unit test for every room; E2E for the first two)_
2. **Given** an open room, **When** somebody presses `L`, **Then** the number, the name and the safe change the language, and the timer goes on. _(E2E)_
3. **Given** a room that has just opened, **When** 5 seconds pass and nobody does anything, **Then** the timer has gone from `00:00` or `00:01` to `00:05` (±1 s), and the server has not sent a message to the TV because of the time. _(unit test with a clock; integration test; E2E)_
4. **Given** a room open for 65 seconds, **When** the TV page is loaded again, **Then** its first picture has `01:05` (±1 s). _(unit and integration test)_
5. **Given** a running timer, **When** new views of the same room come, also slightly late ones, **Then** it never goes back. **When** the next room opens, **Then** it starts again from `00:00`. _(unit test)_
6. **Given** a completed room, **When** the card is shown, **Then** the timer stands still at the time of the card. _(unit test)_
7. **Given** the Packing Room, **When** the safe opens, **Then** the pill changes from „Sejf zamknięty” with a red dot to „Sejf otwarty” with a green one. **Given** a room without a safe, **Then** there is no pill. _(unit test; E2E)_
8. **Given** every room of the adventure and all ten names of the GDD in both languages, **Then** no part of the HUD touches the walls, the furniture, the language label or another part. _(unit test with measured widths)_
9. **Given** a lost connection, **When** the status is shown in either language, **Then** it covers no text. _(unit test of the layout; E2E)_
10. **Given** a running timer, **When** a digit changes, **Then** neither the pill nor the other digits move. _(unit test of the layout or E2E)_
11. **Given** a dark room, **Then** the HUD looks as in any other. _(E2E or screenshot in the review)_

**Decorations**

12. **Given** the Packing Room, **When** it is put next to file 01 of the design, **Then** the garland, the window, the baubles, four presents on the conveyor, the note and the candle are there, in the same places. _(screenshots in the implementation and the review)_
13. **Given** every room of the adventure, **Then** no bulb and no part of the window touches a door lamp, a rune board or a sign, and everything is between the top of the walls and the floor. _(unit test)_
14. **Given** every decoration, **Then** none of its colors is equal to a color of an elf. _(unit test)_
15. **Given** the Parcel Warehouse, the Reindeer Stable and Santa's Bedroom, **Then** their conveyors and tables have no presents, note or candle. _(unit test of the room files)_
16. **Given** a room file with an unknown `decor`, one that does not fit the look, or one on a place for items, **When** it is read, **Then** the server does not start, and the error names the file and the field. **Given** a level that changes `decor`, **Then** it is refused, too. _(unit test)_
17. **Given** a dark room, **Then** its garland and window cannot be seen outside the light, and can when the room is no longer dark. _(E2E or screenshot in the review)_
18. **Given** all playthroughs of all rooms and levels, **Then** they pass unchanged. _(existing tests)_

**Speed**

19. **Given** any room of the adventure, **Then** all its decorations together have at most 1200 corner points. For comparison: the furniture of the Reindeer Stable has about 1700, and that of the Boiler Room about 2100. _(unit test)_
20. **Given** an open room in which nobody moves, **When** a second passes, **Then** only the timer is drawn again. _(test or review)_
21. **Playtest:** **Given** the Dell XPS laptop on the 4K TV, **When** elves walk in the Reindeer Stable, **Then** there are no visible jerks, also not in the rhythm of the timer, and Chrome shows mostly 50 frames per second or more (as criterion 8 of [spec 013](013-light-picture.md)).

**Playtest**

22. **Playtest:** the name of the room and the timer can be read from the sofa.
23. **Playtest:** nobody takes a decoration for a clue or tries to use it.

## What the TV shows

Reference: `docs/design/01-zamknieci-w-warsztacie-pokoj-1.dc.html`, screen „TV · widok wspólny · 1280×720”: the HUD is in its HTML, the decorations are in the function `scene()` ("garland", "window", and the baubles, presents, note and candle under "drawables").
The differences from the design are listed above, each with its reason: the size and the order of time, the number of rooms, the place of the language label, bulbs left out at the lamp, and the shade of the baubles.

Everything in the HUD is public. The state of the safe can already be seen in the room.

## What the phone shows

No change, for any elf. No private information gets to the TV.

## System impact

- **Protocol**: no new message, `v` stays `0`. `tvView` gets:
  - in `room`, with `room` and `roomDone`: `name{pl,en}` and `number` (from 1),
  - with `room`: `elapsedMs`, the time since the opening at the moment of sending. The TV counts on by itself. A view that differs only in this time is not sent.
  - in an object: `decor?`.
- The promise "while a room is played the TV gets nothing about later ones" stays true.
- **Game state (`GameState`)**: no change; `startedAt` and the list of the adventure are enough.
- **Rooms / content**: the optional field `decor`, used twice in `packing-room-v1.json`. Names come from `content/adventure.json`, where they are already.
- **Saved games**: no change.
- **Existing tests**: those that compare the whole picture must leave out the place of the timer, and only this place; those that compare whole views get the new fields. No check may be weakened otherwise.
- **New ADR needed?** No. No new dependency, protocol rule or structure.

## Edge cases

- **2 vs 6 players**: no difference; the HUD is at the top, the strip with the players at the bottom.
- **A player disconnects, or everybody does**: the timer goes on, as the time of the result does today.
- **Two phones open the safe at once**: the pill follows the state from the server, so it changes once.
- **A break**: the walk and the card between rooms do not count. A saved game opens the next room with its right number and `00:00`.
- **Two TV pages**: both show the same time, up to a second apart.
- **The tab of the TV was in the background**: the timer is right as soon as it is drawn again, because it is counted from a clock and not from frames.
- **A test adventure with one room**: „Pokój 1” and its name from the list.
- **A crate or a shelf in front of the window or the garland**: it covers them, as it covers the wall.

## Open questions

Answered by Claude in night mode on 2026-12-20, to be confirmed by Bartosz (details in `docs/night-log/2026-12-20.md`):

- [x] **1. Does the timer count up or down?** Up, as the GDD says. A countdown would look as if somebody could lose.
- [x] **2. „Pokój 2” or „Pokój 2 z 5”?** „Pokój 2”. The total would break a rule of the protocol, and the map shows it after every room.
- [x] **3. What is in the place of the safe in rooms without one?** Nothing. The lamp above the door shows the rest.
- [x] **4. Do the bigger rooms get the decorations, too?** The garland, the window and the baubles yes. Presents, the note and the candle only in the Packing Room, because in the others they could look like items or clues.
- [x] **5. The golden marker above an object near an elf?** Not now. The design has one player, and with six there would be up to six markers; the phone already says „Obok ciebie”.
- [x] **6. Walking and turning elves?** Not now. The design does not have them, and this is the last moment to risk the speed on the laptop.
