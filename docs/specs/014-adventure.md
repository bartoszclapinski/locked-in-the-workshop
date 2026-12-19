# 014. Adventure: from room to room

- Story: S-31
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Date: 2026-12-19

## Goal (from the player's perspective)

As a **child** I want to go on to the next room with my elf, so that the adventure does not stop after three minutes.

As a **parent** I want to see the time of the room and of the whole way so far, so that we can cheer after every room and have a break without losing time.

As the **host** I want to open the next room from my phone when everybody is ready, so that nobody has to touch the laptop or choose elves again.

## Background

Today one room opens after Start and the game ends with it. The adventure "Santa's Factory" (GDD section 10) is an ordered list of the rooms that exist. **Only the Packing Room exists now**, so the list has one
entry and the family sees no difference yet. This story builds the way between rooms; S-37 adds the second room to the list.

## Scope

- **The list of rooms** in a file in `content/`, checked when the server starts. Adding a room to the adventure = a room file and one entry in the list.
- **The next room**: after a room that is not the last one, the host presses „Następny pokój” on the phone, and the next room opens with the same players and elves.
- **Total time** of the finished rooms on the TV.
- **The end** after the last room, with „Zagraj jeszcze raz” as today. A new game starts in the first room.
- **A way to test it with more rooms**: the server can be started with another adventure, made of small test rooms that are not in `content/`.
- `PROTOCOL.md`, `ARCHITECTURE.md`, `GDD.md` (section 3, when a game ends), `content/rooms/README.md` and the README files of changed modules updated.

## Out of scope

- The factory map and the elves walking to the next room (S-32). Until then the next room simply appears.
- A new real room (S-37 and later), difficulty (S-33), random codes (S-34).
- Saving and resuming after a restart of the laptop, or after everybody was away for more than 10 minutes (S-41).
- The name of the room and a running timer during the game (S-11), the ending of the story (S-38), a list of best times.
- Going back to a finished room, skipping a room, choosing the first room, and giving up in the middle.

## Rules

### The list

- The order in the file is the order of play. It has at least one room, and every room at most once.
- A room that does not exist yet is not on the list (GDD section 10). A listed room without a file is a typing mistake, so the server does not start.
- A room file that is not on the list is allowed; it is checked by the tests as today, but not played.

### Going on

- After a room that is not the last one, only the host can go on. There is no time limit.
- The next room starts like a new game: elves on its starting tiles, nothing pushed, opened or found, no message and no close-up.
- Players, names, elves, the joining order and the host stay. Nobody chooses an elf or presses Ready again.
- A napping player stays in the game and still has the elf. On return the elf stands on its starting tile of the current room, or the nearest free one.
- Nobody new can join until the end of the adventure, also between rooms.

### The time

- The time of a room runs from the moment it opens to the moment it is completed. **The time on the "Room complete" screen does not count.**
- Every room time is rounded down to a second, and the total is the sum of these, so the numbers on the TV always add up.

### The end

- After the last room the host can play again: everybody goes back to the elf choice, as in spec 011. The next game starts in the first room, with the total at 0.
- Playing again is possible only after the last room, going on only before it.
- As today, the game is over 10 minutes after the last phone has lost the connection. Until S-41 the progress is then lost, also between rooms.

## Acceptance criteria

"An adventure of 3 rooms" below means test rooms of different sizes.

**The list**

1. **Given** the files in `content/`, **When** the server starts, **Then** the adventure is the Packing Room, and it opens after Start. _(unit test; integration test)_
2. **Given** a list with one of the mistakes from "Checks of the list", **When** the server starts, **Then** it stops, and the error names the file and the problem. _(unit test for every mistake)_
3. **Given** a second room file, **When** its id is added to the list, **Then** it is played after the first one, without any change in code. _(unit test; integration test)_

**Going on**

4. **Given** an adventure of 3 rooms and the first one completed, **When** the host presses „Następny pokój”, **Then** within 1 second the TV shows the second room with all elves on its starting tiles, and every phone
   shows the pad. _(unit test; integration test; E2E with 1 TV and 2 phones)_
   _Changed by criterion 4 of [spec 015](015-factory-map.md): first the map of the factory for 6 seconds, then the second room._
5. **Given** flags, pushed objects, messages, open close-ups and wrong codes in the first room, **When** the second one opens, **Then** none of them is left, also when both rooms use the same ids of
   objects and flags. _(unit test; integration test)_
6. **Given** the second room, **When** it opens on the TV, **Then** nothing of the first room is left in the picture, and elves and objects stand at once on their tiles; they do not slide from the old ones. _(E2E; unit test
   where the logic allows)_
7. **Given** the second room, **When** a player gets the first message there, **Then** the phone shows it, also when it has the same number as the last one of the first room. _(unit test of the phone model)_
8. **Given** 2 and 6 players, **When** the second room opens, **Then** names, elves, joining order and host are as before. _(unit test)_
9. **Given** a completed room that is not the last one, **When** a player who is not the host looks at the phone, **Then** there is no button, but a sentence that says who can press it. When the host disappears, the next one
   gets the button. _(unit test; E2E)_
10. **Given** a request to go on from a player who is not the host, from a phone that has not joined, before Start, during a room or after the last room, **When** it reaches the server, **Then** the answer is `notAllowed` and nothing
    changes. _(unit test; integration test)_
11. **Given** a request to play again after a room that is not the last one, **When** it reaches the server, **Then** the answer is `notAllowed` and nothing changes. _(unit test; integration test)_
12. **Given** the host presses „Następny pokój” twice quickly, **When** both taps reach the phone, **Then** exactly one room is opened, none is skipped and no error is shown. _(E2E)_
13. **Given** a player who naps when the second room opens, **When** they return, **Then** they have the same elf, on its starting tile of the second room or the nearest free one. _(unit test; integration test)_
14. **Given** the TV or a phone that is reloaded in the second room or on the screen between rooms, **When** it is back, **Then** it shows the same as the others. _(integration test)_
15. **Given** the screen between rooms, **When** somebody new tries to join, **Then** the answer is `gameStarted`. _(integration test)_

**The time**

16. **Given** rooms that took 161 999 ms and 200 999 ms, **When** the second one is completed, **Then** the TV shows `03:20` for the room and `06:01` in total. _(unit test with the time passed in)_
17. **Given** 5 minutes between the end of the first room and „Następny pokój”, **When** the second room is completed, **Then** these 5 minutes are in neither time. _(unit test)_
18. **Given** the first room of an adventure, **When** it is completed, **Then** no total is shown, because it would be the same number. _(unit test)_

**The end**

19. **Given** an adventure of 3 rooms, **When** the last one is completed, **Then** the TV says „Koniec przygody” instead of „Pokój ukończony” and shows the total, and the host has „Zagraj jeszcze raz”. _(unit test; integration test;
    E2E)_
20. **Given** the end of an adventure, **When** the host presses „Zagraj jeszcze raz” and the game is started again, **Then** it opens the first room and the total counts from 0. _(unit test; integration test; E2E)_
21. **Given** an adventure of one room, as in `content/` today, **When** it is completed, **Then** the TV and the phones show exactly what they show now: „Pokój ukończony”, the time and „Zagraj jeszcze raz”. _(the existing tests of S-10
    pass unchanged in what they expect)_
22. **Given** everybody's phones gone for 10 minutes in the second room or before it, **When** somebody joins again, **Then** the lobby is open and a new game starts in the first room. _(unit test; integration test with short times)_

**Secrets and look**

23. **Given** everything sent to the TV and the phones while the first room is played, **When** we search it, **Then** it has nothing from the files of later rooms: no code, text, object or id. _(integration test)_
24. **Given** the "Room complete" card in either language, **When** there are 2 or 6 elves, the longest name of a host and a total over an hour, **Then** all texts fit in the card and are at least 24 px at 1280×720. _(unit test of
    the layout; playtest)_
25. **Given** a phone 360×640 in portrait, **When** the screen between rooms is shown in either language with the longest name of a host, **Then** everything fits without scrolling, texts are at least 16 px, the button is at least
    56 px high, and it is not where Action was. _(E2E)_
26. **Playtest:** **Given** the test adventure on the TV and real phones, **When** the family goes from room to room, **Then** everybody understands without help who presses what.

### Checks of the list

- the file is missing, is not JSON or has an unknown field,
- the list is empty, or an entry is not the id of a room,
- the same room twice,
- a room without a file, or with an invalid file (the error names that file),
- a room that can never be completed, because no rule in it completes it.

## Texts

All in `strings.ts`. Written by Claude; the design has no such screen except „Pokój ukończony”.

| Where                                                    | Polish                                    | English                               |
| -------------------------------------------------------- | ----------------------------------------- | ------------------------------------- |
| phone, button of the host between rooms                  | Następny pokój                            | Next room                             |
| phone, the others between rooms                          | Następny pokój otworzy Ola.               | Ola can open the next room.           |
| TV, at the bottom between rooms                          | Idziemy dalej? Ola naciska Następny pokój | Shall we go on? Ola presses Next room |
| TV, under the time, from the second finished room on     | Razem 06:01                               | In total 06:01                        |
| TV, above the title after the last of at least two rooms | Koniec przygody                           | The end of the adventure              |

„Brawo, elfy! · Spójrz na telewizor.” on the phones, the title of the room, „Czas 02:41 · 6 elfów” and the texts for playing again stay as in spec 011.

## What the TV shows

Reference: `docs/design/01-zamknieci-w-warsztacie-pokoj-1.dc.html`, the block `done` of the screen „TV · widok wspólny · 1280×720”.

- **Between rooms**: the card of spec 011 over the finished room. New: the line with the total, and the sentence at the bottom that names the host and the button.
- **The next room** appears at once. The route „Trasa do sań” from the design is replaced by the factory map of S-32.
- **After the last room**: the same card with „Koniec przygody”.
- Nothing new moves or is drawn in every frame, so the picture stays light (GDD section 10, "Hardware").

## What the phone shows

The golden end screen of spec 011. It is the same for all elves; only the host has the button, „Następny pokój” or, after the last room, „Zagraj jeszcze raz”. Nothing on it is private. Taps are ignored for 400 ms after every change of the
screen, as before.

## System impact

- **Protocol** (`src/shared/protocol.ts`, `PROTOCOL.md`); `v` stays `0`:
  - phone → server **`nextRoom`**, new, without fields; checks as in criterion 10. `playAgain` is now refused before the end of the adventure,
  - `phoneView` with the screen `done`, and `tvView` with the scene `roomDone`, say whether there is a next room,
  - `tvView` with `roomDone` also has the total in seconds. The names of the fields are decided in the plan.
- **Game state (`GameState`)**: which room of the adventure is played, and the times of the finished ones. The clock of a room starts when it opens.
- **Lobby state**: none. It stays started during the whole adventure.
- **Where the rules are**: the order, going on, the times and the end are pure functions in `src/shared`. The server reads the files; the hub no longer has one fixed room.
- **Rooms / content**: a new file with the list; the format of a room file does not change. The list holds only ids, no texts. S-32 may add floors and names.
- **Test adventure**: a setting of the server for tests, like `LOBBY_SEAT_MS`. Without it the adventure from `content/` is played. The test rooms are small and not a part of the game.
- **New ADR needed?** No. ADR 0003 and 0004 cover it: rules in pure functions, content as JSON. `nextRoom` is a new message, but changes no rule of the protocol, like `playAgain` in spec 011.

## Edge cases

- **2 vs 6 players**: the same. Every room has starting tiles for all six elves.
- **The host's phone falls asleep on the screen between rooms**: the next connected player gets the button, and the host gets it back on return.
- **Everybody is napping on this screen**: the sentence at the bottom of the TV is gone until somebody returns. After 10 minutes the game is over and the progress is lost. For a long break one phone has to stay awake until S-41 is done.
- **Somebody has gone home**: their elf naps in every next room, and the skill belongs to everybody, as in spec 010.
- **A late step, Action, Magnifier or code from the finished room**: before the next room opens it changes nothing and is no error, as in spec 011. A step that arrives just after it has opened moves the elf one tile, which harms nothing.
- **Two phones at once**: only the host can go on, so there is one request. A second one finds an open room and is refused.
- **The laptop is restarted**: the adventure starts from the beginning (S-41).

## Open questions

Answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz (details in `docs/night-log/2026-12-19.md`):

- [x] **1. Who opens the next room?** The host, with a button on the phone. Going on by itself after a few seconds would cut the cheering short and leave no moment for a break.
- [x] **2. Does the time between rooms count?** No. A break for pierogi should not spoil the result.
- [x] **3. How can the way between rooms be tried while only one room exists?** With small test rooms and a setting of the server. The real list keeps one room, and nothing unfinished gets into the family's game.
- [x] **4. Can the host start from the beginning in the middle of the adventure?** No. It is not in the story, and a second button invites mistakes. A restart of the server does it.
- [x] **5. What ends the adventure before Santa's Bedroom exists?** The same card with „Koniec przygody” and the total. The ending of the story comes with S-38.
