# 015. Factory map between rooms

- Story: S-32
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Date: 2026-12-19

## Goal (from the player's perspective)

As a **child** I want to see our elves walk through the factory to the next room, so that I know how far we have come and how far Santa is.

As a **parent** I want to see all rooms and floors of the way, so that I can tell whether we play one more room before the pierogi.

As the **host** I want one press to be enough to go on, so that the map does not add another thing to explain.

## Background

Since S-31 the host presses „Następny pokój” on the phone after a finished room, and the next room appears at once. This story puts the map between the two: press → map with the walk → next room.
The content has only the Packing Room, so the family sees no map until S-37 adds the second room. Until then it can be seen with the three test rooms (`ADVENTURE_DIR`, spec 014).

## Scope

- **The map on the TV**: a cross-section of the factory with its floors and rooms; finished rooms lit, the next one marked, the others dark.
- **The walk**: all elves of the game go together from the finished room to the next one, also up to another floor, with a "you are here" marker above them.
- **The next room opens by itself** when the walk is over. The server decides when.
- **Floors and names** of rooms in Polish and English in the list of the adventure, for the real one and the test one, checked when the server starts.
- **The phones** say that the elves are on their way.
- `PROTOCOL.md`, `ARCHITECTURE.md`, `GDD.md` (sections 1, 3 and 8), `content/rooms/README.md` and the README files of changed modules updated. A note in spec 014 that this spec changes its criterion 4.

## Out of scope

- A new real room (S-37 and later). The map before the first room and after the last one; the ending of the story is S-38.
- Thumbnails of rooms, as in the design, and decorations (S-11, S-27). Names of players and times of single rooms on the map.
- The name of the room during the game (S-11), sounds (S-26), saving (S-41).
- Choosing a room on the map, going back, skipping the walk.

## Rules

### The way

- The "Room complete" card stays as it is, with no time limit. It is the place for a break. „Następny pokój” now starts the walk.
- The map is on the screen for **6 seconds**: about 1 second standing in the finished room, at most 4 seconds of walking, and the rest standing in the next room. Then the next room opens.
- Nobody can speed the walk up, stop it or change anything during it.
- The time of the next room starts when it opens, so **the walk does not count**.

### The map

- It shows exactly the rooms on the list, so a room that does not exist yet is left out, and so is a floor without rooms (GDD section 10).
- The lowest floor is at the bottom, and a roof is above the highest one.
- On the lowest floor the way goes from left to right, on the next one from right to left, and so on. The stairs are at the end of every floor, so the walk is always one room far, or one floor up.
- The name of every room is always readable, also of the dark ones: children can see where Santa sleeps from the start.
- The three kinds of rooms differ not only by color: a finished one is lit and has a ✓, the next one has a golden frame, a later one is dark.

### The elves

- Every player's elf is on the map. The elf of a napping player walks with the others and is dimmed, as in the strip under the room.

## Acceptance criteria

"The test adventure" is the one of spec 014, now with two floors: the first two rooms on the lower one and the third on the upper one.

**The list**

1. **Given** the files in `content/`, **When** the server starts, **Then** the adventure is the Packing Room on the ground floor, with names in both languages. _(unit test)_
2. **Given** a list with one of the mistakes from "Checks of the list", **When** the server starts, **Then** it stops, and the error names the file, the place and the problem. _(unit test for every mistake)_
3. **Given** a second room file, **When** its id, name and floor are added to the list, **Then** the room is played and is on the map, without any change in code. _(unit test; integration test)_

**The way** (criterion 4 replaces criterion 4 of spec 014)

4. **Given** the first room of the test adventure completed, **When** the host presses „Następny pokój”, **Then** within 1 second the TV shows the map and no phone shows the pad; 6 seconds later (±0.5 s) the TV shows the second room
   with all elves on its starting tiles, and every phone the pad. _(unit test; integration test with a short time; E2E with 1 TV and 2 phones)_
5. **Given** the map, **When** any phone sends a step, Action, Magnifier, a code or the closing of a close-up, **Then** nothing changes and there is no error. _(unit test; integration test)_
6. **Given** the map, **When** a request to go on or to play again reaches the server, **Then** the answer is `notAllowed`, nothing changes, and no room is skipped. _(unit test; integration test)_
7. **Given** the host presses „Następny pokój” twice quickly, **When** both taps reach the phone, **Then** there is one walk to one room, and no error is shown. _(E2E)_
8. **Given** a walk of 6 seconds, **When** the next room is completed, **Then** these seconds are in neither its time nor the total. _(unit test with the time passed in)_
9. **Given** the last room completed, or an adventure of one room as in `content/` today, **When** the game ends, **Then** there is no map, and the TV and the phones show the same as before this story. _(the existing tests pass
   unchanged in what they expect)_

**The picture**

10. **Given** the walk from the first to the second room of the test adventure, **When** the TV shows the map, **Then** it has both floors, all three names, the first room finished, the second one next, the third one dark, and the
    sentence with the name of the next room. _(unit test of the view; E2E)_
11. **Given** the walk from the second to the third room, **When** the elves go, **Then** they go to the stairs, up and into the room, and never through a ceiling. _(unit test of the path)_
12. **Given** any two neighbouring rooms of a map with 1–4 floors and 1–3 rooms on each, **When** the elves walk, **Then** they start in the finished room, end in the next one at most 5 seconds after the map has appeared, and
    the marker is above them all the time. _(unit test)_
13. **Given** the ten rooms of GDD section 10 in either language and 6 elves, **When** the map is laid out, **Then** every text is at least 24 px at 1280×720 and inside its place, the elves fit in a room, and nothing covers a name or
    goes beyond the screen. _(unit test of the layout)_
14. **Given** a player who loses the connection or returns during the walk, **When** the TV gets the news, **Then** their elf is dimmed or bright again, and the walk goes on from where it was. _(unit test)_
15. **Given** the map, **When** the language of the TV is switched with `L`, **Then** all texts change and the walk goes on from where it was. _(unit test or E2E)_
16. **Given** the map, **When** we look at what is drawn in every frame, **Then** only the elves and the marker move; the factory and the texts are drawn once, without filters, shaders or particles. _(review)_

**Returning, secrets and phones**

17. **Given** the TV or a phone that is reloaded during the walk, **When** it is back, **Then** it shows the map or the screen of the walk, and the next room at the same moment as the others. The TV may show the walk from its
    beginning. _(integration test)_
18. **Given** a player who naps when the walk ends, **When** they return, **Then** they have the same elf, on its starting tile of the new room or the nearest free one. _(unit test; integration test)_
19. **Given** everybody's phones gone during the walk, **When** it ends, **Then** the next room is open and waits for them, and when the seats have ended, the lobby opens and no room appears later. _(integration test with short times)_
20. **Given** everything sent while the first room is played, **When** we search it, **Then** it has nothing of later rooms, also not their names; during the walk the TV gets only the floors and names. _(integration test)_
21. **Given** a phone 360×640 in portrait, **When** the screen of the walk is shown in either language, **Then** it fits without scrolling, texts are at least 16 px, and there is no button. _(E2E)_
22. **Playtest:** **Given** the test adventure on the laptop with the TV, **When** the family goes to the next room, **Then** the walk is smooth, the names can be read from the sofa, and a child can show where the elves are and
    where they are going.

### Checks of the list

All checks of spec 014 stay. New ones:

- a floor without a name or without rooms, or a room without a name; a name without one of the languages,
- more than 4 floors, or more than 3 rooms on a floor: the map has no place for them.

## Texts

The interface texts are in `strings.ts`, the names of floors and rooms in `content/adventure.json`. Names of rooms come from the glossary in the GDD; the others are written by Claude.

| Where                  | Polish                                              | English                                                 |
| ---------------------- | --------------------------------------------------- | ------------------------------------------------------- |
| TV, title of the map   | Fabryka Mikołaja                                    | Santa's Factory                                         |
| TV, under the factory  | Następny pokój: Stajnia reniferów                   | Next room: Reindeer Stable                              |
| floors, when they come | Parter · Pierwsze piętro · Drugie piętro · Strych   | Ground floor · First floor · Second floor · Attic       |
| phone, title           | W drogę!                                            | Off we go!                                              |
| phone, text            | Elfy idą do następnego pokoju. Spójrz na telewizor. | The elves are walking to the next room. Look at the TV. |

Only the ground floor is in `content/` now; the other floors come with their first rooms.

## What the TV shows

Reference for the look: `docs/design/01-zamknieci-w-warsztacie-pokoj-1.dc.html`, the screen „TV · trasa do sań (między pokojami)”: background, title, golden finished room, golden frame of the next one, dark later ones.
GDD section 10 wins over its row of five thumbnails: the map is a cross-section of a house with floors.

- The title at the top, the factory in the middle, the sentence with the next room at the bottom. The name of every floor is at its side.
- A room is a simple box with its name. A finished one has warm light; its picture inside is not a part of this story.
- The elves are the same drawings as in the room, smaller, next to each other in joining order. A golden arrow above them says "you are here" without words.
- The language label and the message about a lost connection are as on the other screens.

## What the phone shows

A quiet screen in the style of the end screen: „W drogę!” and the sentence below. It is the same for all elves and the host, has no button, and nothing on it is private.
When the room opens, the pad appears. Taps are ignored for 400 ms after the change, as before.

## System impact

- **Protocol** (`src/shared/protocol.ts`, `PROTOCOL.md`); `v` stays `0`:
  - `tvView` gets a new scene with the map: floors with names of rooms, which room is finished and which is next, and the players (elf, connected). No ids of rooms,
  - `phoneView` gets a new screen for the walk,
  - no new message from the phone; `nextRoom` now starts the walk and is refused during it. Names of the fields are decided in the plan.
- **Game state (`GameState`)**: that the elves are on their way, and since when.
- **Where the rules are**: starting the walk and opening the room are pure functions in `src/shared`, with the time passed in. The server only has the clock that calls them.
- **Server setting**: the length of the walk can be shortened for tests, like `LOBBY_SEAT_MS`. Without it 6 seconds.
- **Rooms / content**: `content/adventure.json` changes from a list of ids to floors with rooms (id and name). The format of a room file does not change.
- **New ADR needed?** No. ADR 0003 and 0004 cover it: the server decides, rules are pure functions, names are data. A new scene and a new screen change no rule of the protocol.

## Edge cases

- **2 vs 6 players**: the same walk; six elves fit in a room of the map.
- **The host disappears during the walk**: nothing to do, the room opens by itself.
- **Somebody new wants to join**: refused with `gameStarted`, as between rooms.
- **The TV is connected only after the walk**: it shows the next room at once.
- **The TV loses the connection during the walk**: the map stays with the message about the connection, the elves stand in the next room, and after the return the TV shows what is played.
- **A step sent just before the walk ends**: if it arrives after the opening, it moves the elf one tile, which harms nothing.
- **Two TVs**: both show the same map; their walks may differ by a moment.
- **The laptop is restarted**: the adventure starts from the beginning (S-41).

## Open questions

Answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz (details in `docs/night-log/2026-12-19.md`):

- [x] **1. When is the map shown, and who ends it?** After „Następny pokój”, for 6 seconds, and then the room opens by itself. A second press on the map would be one more thing to explain, and the card before it already waits for everybody.
- [x] **2. Are the names of later rooms visible?** Yes, as in the design. The way to Santa is the goal of the story, and a name gives away no solution.
- [x] **3. Does the map also come before the first room?** No. The story says "between rooms", and with one room there is nothing to show. It can be added later.
- [x] **4. Does a napping elf walk too?** Yes, dimmed. Otherwise a child whose phone has fallen asleep during the break would look for the elf in vain.
- [x] **5. "You are here" as words or a sign?** A golden arrow that moves with the elves. Small children cannot read yet, and the map has many texts already.
