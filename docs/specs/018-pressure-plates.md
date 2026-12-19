# 018. Pressure plates

- Story: S-35
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Date: 2026-12-19

## Goal (from the player's perspective)

As a **child** I want to stand on a shining plate and shout to the others to do the same, so that something happens only because we did it together.

As a **parent** I want the number of plates to fit the number of players, so that two of us can finish the room and six of us are not bored.

As the **author of rooms** (Bartosz) I want to write in the room file only where the plates are, how many are needed and what they switch on, so that no room needs its own code.

## Scope

- **Pressure plates** as a new block of the room engine: groups of plates on the floor that elves hold by standing on them at once. A held group sets a flag, which opens things like any other flag.
- **The number of needed plates** depends on the number of elves on the floor.
- **Two ways to hold**: for a few seconds, or stepping on in the same second (GDD section 6). Both can be different on Easy, Normal and Hard.
- **The TV** shows the plates and how the holding goes. **The phone** of an elf on a plate tells its player to stay.
- **A test adventure** with plates, for the automatic tests and for Bartosz's playtest.
- `PROTOCOL.md`, `ARCHITECTURE.md`, `GDD.md` (sections 0 and 4), `content/rooms/README.md` and the README files of changed modules updated.

## Out of scope

- Plates in the adventure of the family. The Packing Room does not change; the first rooms with plates come with later stories.
- The final Packing Room (S-13) and darkness around the plates (S-40).
- Things that work only as long as somebody stands on a plate, e.g. a door that closes again (question 3).
- A crate or a carried item that holds a plate (question 4).
- Levers of the finale held with a button on the phone (S-24).
- Colors or symbols that tell two groups apart, sounds, vibrations and the rest of the HUD (S-11, S-26).

## Rules

### Plates

- A plate is one tile of the floor. It blocks nobody. An elf presses it by standing on it, with no button. Two elves never share a tile, so every plate needs its own elf.
- Plates belong to a **group**. The group has an order of plates, and only the first ones, as many as are needed now, **shine**. The others are dark and do nothing.
- When all shining plates are held as the group asks, the group is **done**: it sets its flag, and every player who stands on one of its shining plates gets its message. A done group stays done until the next room, whoever steps off.

### How many are needed

- The room file gives the number for 2, 3, 4, 5 and 6 elves. With one elf it is always 1, so that nobody is stuck when all the others have lost the connection.
- What counts is the number of elves **on the floor now**. A napping player cannot stand anywhere, so their elf does not count.
- When somebody disappears or returns, the number changes at once and plates go dark or start to shine. A group that is done stays done.

### How they are held

A group has exactly one of these two:

| Way           | What it asks for                                                                                                              |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **Hold**      | all shining plates are occupied without a break for the given number of seconds (1 to 10)                                     |
| **Same time** | all shining plates are stepped on within 1 second, from the first one to the last; then the group is done at once, no holding |

- **Hold**: the time starts when the last shining plate gets its elf. It starts again from zero when an elf steps off, or when the number of needed plates changes.
- **Same time**: a plate that was stepped on waits for 1 second. Then it **goes out**, although the elf still stands on it, and does not count until somebody steps on it again.
- A plate that starts to shine under an elf counts as stepped on at that moment.
- The server measures the time. It looks at it 4 times a second, so holding may take up to a quarter of a second longer, never shorter.

### With the rest of the room

- An elf on a plate can do everything as usual: look through the Magnifier, use an object, type a code. This does not let go of the plate.
- Nothing can be pushed onto a plate. The player gets the same message as at a wall.
- In a completed room plates do nothing.

### In the room file

- A group says: its tiles in order, the numbers for 2–6 elves, the way of holding, the flag and the message. The names of the fields are decided in the plan.
- The tiles are the same on every level, because it is one room with one map. The numbers, the way of holding and the message may differ.
- A room may have several groups. The author makes sure that the players can tell them apart, e.g. by placing them far from each other.
- A room without plates works as before.

### Recommended numbers for authors

From GDD section 6, for `content/rooms/README.md`:

|                 | Easy           | Normal         | Hard      |
| --------------- | -------------- | -------------- | --------- |
| 2 or 3 elves    | 2 plates       | 2 plates       | 2 plates  |
| 4, 5 or 6 elves | 2 plates       | 3 plates       | 3 plates  |
| Way             | hold 2 seconds | hold 3 seconds | same time |

A finale in which everybody is needed writes 2, 3, 4, 5 and 6.

## Acceptance criteria

**Holding**

1. **Given** a group that needs 2 plates and 3 seconds, **When** elves stand on both, **Then** after 2.9 seconds its flag is not set, and after 3 seconds it is. _(unit test)_
2. **Given** the same group held for 2 seconds, **When** one elf steps off and on again, **Then** 3 whole seconds are needed from that moment. _(unit test)_
3. **Given** only one of the two elves on a plate, **When** any time passes, **Then** the group is not done. _(unit test)_
4. **Given** a done group, **When** all elves step off, or a player disappears or returns, **Then** its flag stays set, also for a door with `openWhen`. _(unit test)_
5. **Given** a group of the kind "same time", **When** the last shining plate is stepped on at most 1 second after the first one, **Then** the group is done at once. _(unit test)_
6. **Given** the same group, **When** the last one is stepped on later, **Then** the group is not done, and the first plate has gone out. **When** then everybody steps off and on again within 1 second, **Then** it is done. _(unit test)_
7. **Given** a group that is done, **When** it happens, **Then** exactly the players who stand on its shining plates get its message, once. _(unit test)_
8. **Given** a server with real connections, **When** two players hold their plates and send nothing more, **Then** the group is done by itself, and the TV and the phones get their new views. _(integration test)_

**The number of players**

9. **Given** a group with the numbers 2, 2, 3, 3, 3, **When** it is played by 2, 3, 4, 5 and 6 elves, **Then** as many plates shine as the file says, always the first ones, and the group can be done with them. _(unit test for every number)_
10. **Given** 4 elves and 3 needed plates, two of them held, **When** the player of the fourth elf loses the connection, **Then** two plates shine, and the group is done after the full time counted from that moment. _(unit test; integration test)_
11. **Given** 3 elves and 2 needed plates, both held, **When** a fourth player returns before the time is over, **Then** three plates shine, and the group is not done until the third one is held, too. _(unit test)_
12. **Given** a player on a plate, **When** the phone loses the connection, **Then** the plate is free. _(unit test)_
13. **Given** only one elf on the floor, **When** it holds the first plate, **Then** the group can be done. _(unit test)_

**With the rest of the room**

14. **Given** an elf on a plate, **When** the player opens and closes a close-up or types a code, **Then** the time of holding goes on. _(unit test)_
15. **Given** a crate next to a plate, **When** it is pushed towards the plate, **Then** it does not move, and the player gets the message of a blocked push. _(unit test)_
16. **Given** a room with two groups, **When** one is done, **Then** the other one is not, and each sets only its own flag. _(unit test)_
17. **Given** a group in progress or done, **When** the next room opens or the game is played again, **Then** nothing of it is left. _(unit test)_
18. **Given** a room without plates, **When** it is played, **Then** it is the same as before this story. _(the existing playthroughs of the Packing Room and the three test rooms pass unchanged)_

**The room file**

19. **Given** a room file with one of the mistakes from "Checks of the room file", **When** the server starts, **Then** it stops, and the error names the file, the place and the problem, and the level as in spec 016. _(unit test for every mistake)_
20. **Given** a group that is different on Easy and on Hard, **When** the room is read on each level, **Then** it has the numbers and the way of holding of this level, on the same tiles. _(unit test)_

**The screens**

21. **Given** a room with plates, **When** the TV shows it, **Then** shining, occupied, dark, gone out and done plates can be told apart, and elves and furniture are drawn over them. _(unit test of the shapes; E2E by the hidden text; playtest for the look)_
22. **Given** at least one elf on a shining plate of a group that is not done, **When** we look at the TV, **Then** it says how many plates are occupied and how many are needed, and while they are held also how many seconds are left, in the language of the TV. _(unit test; E2E)_
23. **Given** a 1280×720 picture, both languages, 6 players and two groups in progress, **When** the TV shows their lines, **Then** they cover neither the strip with the players nor the floor of a 16×12 room, and are not cut. _(unit test of the layout)_
24. **Given** an elf on a shining plate with nothing next to it, **When** we look at its phone, **Then** the card tells the player to stay, with the number of occupied and needed plates. In a group "same time" whose plate has gone out it says to step off and on again together. _(unit test; E2E)_
25. **Given** an elf on a plate next to an object with a close-up, **When** we look at its phone, **Then** the card shows „Obok ciebie” as before, and the Magnifier works. _(unit test)_
26. **Given** a phone 360×640, **When** the card about the plate is shown in either language, **Then** it fits without scrolling, and no button moves. _(E2E)_
27. **Given** everything sent to the TV and the phones, **When** we search it, **Then** there is neither the flag of a group, nor its message before it is done, nor the number of plates needed with other numbers of players. _(integration test)_
28. **Given** a TV or a phone that is reloaded while plates are held, **When** it comes back, **Then** the TV shows the same plates and seconds. The reloaded phone's elf leaves the floor only as long as it is absent, as in spec 007. _(integration test)_

**The test adventure and the playtest**

29. **Given** 1 TV and 2 phones in the test adventure, **When** both elves walk to the shining plates and wait, **Then** the door opens, and they can leave. _(E2E)_
30. **Given** the rooms of the test adventure on each level, **When** they are played with 2 and with 6 players, **Then** they can be completed. _(playthrough)_
31. **Given** the adventure of the family, **When** the game is started normally, **Then** it is the same as before, with no test room on the list. _(the existing test of the adventure)_
32. **Playtest:** **Given** the family in the test adventure, **When** nobody explains the plates, **Then** within a minute a child says what to do, and everybody sees from the sofa which plates shine. On the Christmas laptop the picture stays smooth.

### Checks of the room file

All checks of specs 008–011, 014, 016 and 017 stay, on every level. New ones:

- a group without plates, or with more than 6,
- a plate outside the room, on a tile of a blocking object, on a starting tile of an elf, or on the tile of another plate, also of another group,
- a missing number for 2, 3, 4, 5 or 6 elves, or one that is not a whole number,
- a number smaller than 2, bigger than the number of elves, or bigger than the number of plates in the group,
- a number that gets smaller with more elves, because then a player who disappears would make the room harder,
- no way of holding, or both at once; seconds that are not a whole number from 1 to 10,
- a missing flag or message, or a message that is not in both languages. The limit of 70 characters is checked by a test, as for other messages.

A flag that a group sets counts as set for the check of flags that nobody sets. The tests of all rooms in `content/rooms/` also check that every elf can walk to every plate.

## What the TV shows

The look is from `docs/design/02-pakowalnia-wersja-docelowa.dc.html`, stage "1 · Prąd": a square a little smaller than its tile, with a thinner square inside.

| Plate             | Look                                                                                    |
| ----------------- | --------------------------------------------------------------------------------------- |
| shining, empty    | yellow, with a light around it on the floor                                             |
| shining, occupied | brighter yellow, with a stronger light, so that it is also seen from under the elf      |
| dark or gone out  | gray; one that has gone out still has the light around it, weaker, because it is needed |
| done              | gray with a golden square inside; the plates that were not needed look the same         |

Nothing pulses or fades. Plates are drawn again only when one of them changes (GDD section 10, "Hardware").

While an elf stands on a shining plate of a group that is not done, the bottom right corner, above the strip with the players, has the lines of the design: „Płyty 2 / 3” and, when all are held, „Trzymajcie 3 s”, counting down in whole seconds. In a group "same time" the second line is „Wejdźcie razem”. A plate that has gone out does not count as occupied in the number, also on the phone.
With several groups in progress each one has its own lines, in the order of the file.

## What the phone shows

- The pad as always. An elf on a shining plate of a group that is not done gets the card about the plate: a title, one sentence, and a row of small squares, filled for the occupied plates and dashed for the missing ones, as in file 02.
- The order in the card: an open close-up, then „Obok ciebie”, then the plate, then the usual hint.
- The message of a done group is shown for 4 seconds, like every other one.
- Every elf sees the same; plates do not depend on skills. Nothing here is private.

## Texts

Written by Claude. Texts of single rooms are in their files.

| Where                    | Polish                                                          | English                                                        |
| ------------------------ | --------------------------------------------------------------- | -------------------------------------------------------------- |
| TV, number               | Płyty 2 / 3                                                     | Plates 2 / 3                                                   |
| TV, time left            | Trzymajcie 3 s                                                  | Hold on 3 s                                                    |
| TV, same time            | Wejdźcie razem                                                  | Step on together                                               |
| Phone, title             | Stoisz na płycie                                                | You are on a plate                                             |
| Phone, hold              | Zostań tu! Liczy się dopiero, gdy wszystkie świecące są zajęte. | Stay here! It only counts when all the shining ones are taken. |
| Phone, title, gone out   | Za wcześnie!                                                    | Too early!                                                     |
| Phone, gone out          | Zejdź z płyty. Umówcie się i wejdźcie wszyscy naraz.            | Step off. Agree on a signal and all step on at once.           |
| Glossary: pressure plate | płyta naciskowa                                                 | pressure plate                                                 |

## System impact

- **Protocol**: no new messages and no new rule, so `v` stays `0`. A room in `tvView` also gets the plates with their state and, for a group in progress, the occupied and needed number and the seconds left. `phoneView` also gets the state of the plate under the elf, or `null`.
  Standing is known from the tile, so the planned message `hold` is not needed for plates; `PROTOCOL.md` says so.
- **Game state (`GameState`)**: since when plates are held or stepped on, by the clock of the server, and which groups are done (the flag may be enough; decided in the plan). A save (S-41) needs only what is done, because a hold in progress may start again.
- **Where the rules are**: pure functions in `src/shared` with the time passed in. The `tick` that the server already has, every 250 ms, also asks the game whether a hold is over. It sends nothing when no view has changed.
- **Rooms / content**: the room file gets an optional description of groups of plates, also in `levels`. No file in `content/` gets plates in this story.
- **Tests**: a new test adventure next to `tests/adventures/three-rooms`, started with `ADVENTURE_DIR`. It has one group that is held and one that is stepped on at the same time, and a door behind them.
- **New ADR needed?** No. ADR 0003 already says that the server decides and the logic is pure, ADR 0004 that rooms are data, and `ARCHITECTURE.md` plans the time of plates as a `tick`. There is no new dependency.

## Edge cases

- **2 vs 6 players**: see "How many are needed". With more elves than plates the others are free to do something else; the room decides whether there is anything to do.
- **A phone goes to sleep while the others hold**: fewer plates are needed, so the group may be done without this player. Accepted (question 2); the full time has to be held again, so a short loss of the network does not open anything by itself.
- **A returning elf** comes back to its tile or the nearest free one. When this is a shining plate, it counts as stepped on.
- **An elf only walks over a plate**: it counts while it is there. In a group that is held this changes nothing.
- **Two elves go to the same plate**: the first one gets it, the other one is blocked, as on every tile.
- **The last step and the loss of a player at the same moment**: the server handles one after the other, and after each the rules above hold.
- **The room is completed while plates are held**: the group does not get done any more.
- **The server restarts**: the game is lost until S-41.

## Open questions

Answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz (details in `docs/night-log/2026-12-19.md`):

- [x] **1. Which plates are needed when there are fewer players?** The first ones in the file shine, the rest are dark. The alternative, "any two of the three", lets the players choose the two closest ones, and a child would not know why a shining plate is not needed.
- [x] **2. Who counts as a player?** Elves on the floor now, not those who pressed Start. Otherwise one empty battery could stop the family for good.
- [x] **3. Do plates have to be held for good?** No. Once done, they stay done, as in file 02, where the light stays on. Doors that close again would need somebody to stay behind, and with 2 players this easily ends in a dead end. It can be added later.
- [x] **4. May a crate stand on a plate?** No, it cannot be pushed there. Otherwise a crate could take a needed plate for good. A puzzle in which the crate replaces an elf would be a new story.
- [x] **5. Is "stepping on in the same second" part of this story?** Yes. File 02 and the GDD give it as the Hard level of this block, and without it rooms could not be finished on three levels. The limit is always 1 second, not set by rooms.
