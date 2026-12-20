# 026. Saving and resuming between rooms

- Story: S-41
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Date: 2026-12-20

## Goal (from the player's perspective)

As a **child** I want the rooms we have finished to stay finished, so that a break does not take our adventure away.

As a **parent** I want to eat pierogi for an hour, or restart the laptop, and then play on from the next room, so that nobody has to guard the game.

As the **host** I want to choose on my phone whether we play on or start from the beginning, so that nobody has to touch files on the laptop.

## Background

Today the progress is lost in two cases: when the server restarts, and when all phones have been gone for 10 minutes. The adventure takes about an hour, so both can happen on Christmas Eve.

## Scope

- **Saving by itself** on the laptop, every time a room that is not the last one is completed.
- **Playing on**: when there is a saved game, the host chooses in the lobby between „Gramy dalej” and „Od początku”. Playing on opens the first unfinished room.
- **The same room code** after a restart while there is a saved game, so pages that stayed open on the phones join again by themselves.
- **A sentence on the TV between rooms** that the game is saved and a break is safe.
- **Tests never touch the saved game of the family.**
- `PROTOCOL.md`, `ARCHITECTURE.md` ("Saving state"), `GDD.md` (sections 3 and 8), the main `README.md` (breaks, restart, where the save is) and the README files of changed modules updated.

## Out of scope

- Saving inside a room: positions, opened doors, items. A room that was not finished starts again from its beginning.
- Giving back names and elves after a restart. Everybody joins and picks an elf as before every game.
- More than one saved game, a list of games, moving a save to another computer.
- A "pause" or "save" button, a longer wait for absent players than the 10 minutes of spec 007.
- The "time to midnight" counter and the big level (the rest of S-25).

## Rules

### What is saved, and when

- There is **one** saved game. It says: which room was finished last, the times of the finished rooms, the level, the seed of the codes, and the room code.
- It has **no names, elves or tokens**, so nothing personal is written to the disk.
- It is written when a room that is not the last one is completed, before the TV shows the result.
- It is removed when the last room is completed.
- Starting from the beginning does not remove it. It is replaced only when the new game completes its first room, so a wrong choice can be undone by a restart of the server.

### Playing on

- The game goes on in the room that comes after the last finished one in the list **of now**. So a room that was added to the adventure in the meantime is not skipped.
- The level, the codes and the total time are those of the saved game.
- The time spent in the unfinished room before the break is not counted, like the break itself.
- Other people may play on, also more or fewer of them, from 2 to 6, with any elves.
- The room opens right after Start, without the map.

### The choice in the lobby

- It is there only when a saved game can be played on. „Gramy dalej” is chosen at the beginning.
- Only the host can change it, as often as they like until Start. When the host changes, the choice stays.
- With „Gramy dalej” the level cannot be changed. With „Od początku” it can, as today, starting with Normal.
- A change does not cancel anybody's Ready.
- Every time the lobby opens after the seats of a game have ended, „Gramy dalej” is chosen again, if there is a saved game.

### When something is wrong

- A save that is missing, damaged, from another version of the format, or about a room that is not in the list or is now the last one counts as no saved game. The server starts as usual. For all of these except a missing one it prints one line, without the content of the file.
- When the save cannot be written, the game goes on, the server prints one line, and the TV does not say that the game is saved.

### Tests

- The folder of the save can be changed with a setting of the server. With a test adventure (`ADVENTURE_DIR`) or test codes (`GAME_SEED`) nothing is read or saved unless this folder is given, too.

## Acceptance criteria

"An adventure of 3 rooms" means the test rooms of spec 014. "A restart" means that the server is stopped and a new one is started with the same folder of saves.

**Saving**

1. **Given** an adventure of 3 rooms, **When** the first one is completed, **Then** the save is on the disk before the TV gets the result, also when the process is killed right after that. _(integration test)_
2. **Given** a save, **When** we read the file, **Then** it has no name, elf, player id or `sessionToken`. _(unit test; integration test)_
3. **Given** a saved game, **When** the last room is completed, **Then** the save is gone, and after „Zagraj jeszcze raz” or a restart the lobby has no choice. _(integration test)_
4. **Given** an adventure of one room, **When** it is completed, **Then** nothing is saved. _(integration test)_
5. **Given** a write that fails, **When** a room is completed, **Then** the game goes on to the next room, one line is printed, and the TV does not say that the game is saved. _(integration test)_

**Playing on**

6. **Given** the first of 3 rooms completed on Hard, **When** the server restarts, two players join and the host presses Start, **Then** the second room opens on Hard, on its starting tiles, with the codes that it would have had without the restart. _(integration test; E2E with 1 TV and 2 phones)_
7. **Given** a saved game with a first room of 161 999 ms, **When** the second room is completed after a restart in 200 999 ms, **Then** the TV shows `03:20` and `06:01` in total. _(unit test)_
8. **Given** a restart in the middle of the second room, **When** the group plays on, **Then** the second room starts from its beginning, and the total has no time of the first attempt. _(integration test)_
9. **Given** a restart during the result of a room or during the walk on the map, **When** the group plays on, **Then** the next room opens, and the finished one is in the total. _(integration test)_
10. **Given** all phones gone for 10 minutes in the second room, with the server still running, **When** players join again, **Then** the lobby offers to play on, and the second room opens after Start. _(integration test with short times)_
11. **Given** a game saved by 3 players, **When** 2 or 6 players with other names and elves play on, **Then** the room opens for them and can be completed. _(unit test for 2 and 6; integration test for one case)_
12. **Given** a save after room A, **When** a new room B is added right after A, **Then** playing on opens B. _(unit test)_
13. **Given** a game that was played on, **When** its next room is completed, **Then** the save says so, and a second restart goes on from there. _(integration test)_
14. **Given** a game that was played on, **When** the map is shown after its room, **Then** all rooms finished before the restart are lit on it. _(unit test)_

**The choice**

15. **Given** a saved game, **When** the host is ready, **Then** their phone shows the choice with „Gramy dalej” marked, the name of the room and the saved level, and no buttons of the levels. The other phones have no choice. _(unit test; E2E)_
16. **Given** the choice, **When** the host taps „Od początku”, **Then** within 1 second their phone marks it and shows the levels, and the TV and the other ready phones show the level as today. Nobody stops being ready. _(unit test; integration test; E2E)_
17. **Given** „Od początku”, **When** the host presses Start, **Then** the first room opens on the chosen level with new codes and a total of 0, and the saved game is still on the disk until this room is completed. _(integration test)_
18. **Given** no saved game, **When** the lobby is open, **Then** the TV and the phones look exactly as they do today. _(the existing tests pass unchanged in what they expect)_
19. **Given** a request to change the choice, **When** it comes from a phone that has not joined, from a player who is not the host, or when there is no saved game, **Then** the answer is `notAllowed`; after Start it is `gameStarted` for every joined player. A value that is not allowed is `badMessage`. _(unit test; integration test)_
20. **Given** „Gramy dalej”, **When** the host's phone asks for another level, **Then** the answer is `notAllowed` and nothing changes. _(unit test)_
21. **Given** a TV or a phone that is reloaded in the lobby, or a new host, **When** the view comes, **Then** it shows the choice made before. _(unit test; integration test)_

**The room code**

22. **Given** a saved game, **When** the server restarts, **Then** the room code is the same, and a phone page that stayed open joins again with the typed name, without a tap, and shows the choice of an elf. _(integration test; E2E)_
23. **Given** no saved game that can be played on, **When** the server starts, **Then** it draws a code as today. The same when the saved code is not on the list of codes any more. _(unit test)_

**Mistakes and tests**

24. **Given** a file that is not JSON, is cut off, has a wrong type or value in any field, has another version or an unknown room, **When** the server starts, **Then** it runs, offers nothing to play on and prints one line. _(unit test for every case; integration test for one)_
25. **Given** `ADVENTURE_DIR` or `GAME_SEED` without a folder for saves, **When** a game is played, **Then** nothing is read from or written to `saves/`. _(unit test of the settings; integration test)_

**Secrets and look**

26. **Given** everything sent to the TV and the phones and everything printed, **When** we search it, **Then** the seed and the codes are not there. Of the saved game only the name of the room to play and the level are sent. _(integration test)_
27. **Given** a phone 360×640 in portrait, **When** the host's lobby is shown with either choice, in either language, with the longest name of a room and the longest names in „Czekamy na…”, **Then** everything fits without scrolling, the buttons are at least 56 px high and texts at least 16 px. _(E2E)_
28. **Given** the chosen game, **When** it is shown on the host's phone, **Then** it differs from the other one not only by color. _(E2E or review)_
29. **Given** the TV at 1280×720, **When** the lobby or the card between rooms is shown with the new texts, in either language and with the longest names, **Then** they fit, cover nothing and are at least 24 px. _(unit test of the layout; E2E)_
30. **Playtest:** **Given** a finished room on the Christmas laptop, **When** the family takes a break, the laptop is restarted and the game is started again, **Then** they play on without help.

## Texts

All in `strings.ts`; names of rooms come from `content/adventure.json`. Written by Claude; the design has no such screen.

| Where                                                   | Polish                                | English                           |
| ------------------------------------------------------- | ------------------------------------- | --------------------------------- |
| phone of the host, above the choice                     | Zapisana gra                          | Saved game                        |
| phone of the host, the two buttons                      | Gramy dalej / Od początku             | Play on / From the start          |
| TV and all ready phones, in the place of the level line | Dalej: Kotłownia · Normalny           | Next: Boiler Room · Normal        |
| TV, on the card between rooms                           | Zapisano. To dobry moment na przerwę. | Saved. A good moment for a break. |

The name of the room in the table is an example; the real one is taken from the list.

## What the TV shows

Reference: `docs/design/01-zamknieci-w-warsztacie-pokoj-1.dc.html`, „TV · lobby” and the block `done`. The design file 03 has the idea of a short note „Zapisano po…”, but no lobby with a saved game.

- **Lobby**: the line under the hint, where the level is today, says which room comes next and the level. With „Od początku” it is the line of today.
- **Between rooms**: one more line on the card, only when the game was really saved. After the last room it is not there.
- Nothing moves and nothing is drawn in every frame, so the picture stays light (GDD section 10, "Hardware").

## What the phone shows

| Who                        | With „Gramy dalej”                                            | With „Od początku”                           |
| -------------------------- | ------------------------------------------------------------- | -------------------------------------------- |
| the host, ready            | the choice, the line with the room and the level, Start       | the choice, the buttons of the levels, Start |
| the others, ready          | the line with the room and the level, who will start the game | the level, who will start the game, as today |
| everybody who picks an elf | as today                                                      | as today                                     |

Nothing here is private. How the host's screen makes room for the choice (for example a smaller picture of the elf) is decided in the plan; without a saved game the screen does not change.

## System impact

- **Protocol** (`src/shared/protocol.ts`, `PROTOCOL.md`); `v` stays `0`. Names are decided in the plan:
  - phone → server: one new message with the choice, checked as in criterion 19,
  - `lobbyInfo` and the lobby screens of `phoneView` say whether there is a saved game, the name of its next room in both languages, its level, and what is chosen,
  - `tvView` with `roomDone` says whether the game was saved.
- **Lobby state**: what can be played on, and the choice.
- **Game state (`GameState`)**: no new fields. A game can now open in a room other than the first one, with times and a seed from before. The seed has to be passed on explicitly there (S4 of [review 017](../reviews/017-random-codes.md)).
- **Where the rules are**: making a save from the state, checking a save and opening a game from it are pure functions in `src/shared`. Only `src/server` reads and writes the file.
- **The file**: JSON in `saves/`, which Git ignores. It has a version of the format. It is written so that a cut-off write does not destroy the previous save.
- **Rooms / content**: none.
- **New ADR needed?** No. Saving as JSON in `saves/` is already in `ARCHITECTURE.md` and ADR 0003. What changes there: one file instead of one for every room code, and saving after a room instead of after every change.

## Edge cases

- **2 vs 6 players**: the same rules; the group may have another size after the break.
- **The break begins in the middle of a room**: the TV does not warn. Up to 10 minutes without any phone the room waits as it is; later, or after a restart, it starts again from its beginning.
- **Only some phones fall asleep**: nothing changes, the game goes on as in spec 007.
- **Who is the host after a restart**: the player who joins first. With open pages it may be any of the family.
- **A phone whose page was closed or reloaded before it came back**: the old token is unknown, so it shows the form, as in spec 007, and the name has to be typed again.
- **The laptop gets another address after the restart**: open pages cannot find it. Everybody scans the new QR code.
- **A game left over from a rehearsal**: the TV and the host's phone say which room comes next, and „Od początku” starts anew.
- **Codes after a change of a room file**: the codes of an unfinished room may be different from those before the break. This harms nothing, because the room starts from its beginning.
- **Two servers at once**: the second one cannot use the same port. With another port both would write the same save; the last one wins.
- **Power is cut while the save is written**: the previous save is still there, or the new one.
- **Two phones at once**: only the host can change the choice. A change that arrives after Start is refused.

## Open questions

Answered by Claude in night mode on 2026-12-20, to be confirmed by Bartosz (details in `docs/night-log/2026-12-20.md`):

- [x] **1. Is the progress inside a room saved, too?** No, only finished rooms. The story says "between rooms", a room takes 5–10 minutes, and half a room would need the positions, items and plates of players who may not come back.
- [x] **2. How do the players come back?** Through the lobby, picking elves again. It takes half a minute, works with other people and other phones, and no names are written to the disk.
- [x] **3. What is chosen at the beginning when there is a saved game?** „Gramy dalej”, because that is why it was saved. The TV says which room comes next, and a wrong choice does not destroy the save.
- [x] **4. Does the room code stay the same after a restart?** Yes, while there is a saved game. Otherwise everybody would have to type the new code.
- [x] **5. What happens to the time of the unfinished room?** It is not counted. The result is then a little better than the truth, but nobody is punished for a break.
