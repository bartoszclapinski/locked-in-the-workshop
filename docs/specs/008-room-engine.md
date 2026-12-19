# 008. Room engine: objects, conditions, effects

- Story: S-07
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Date: 2026-12-19

## Goal (from the player's perspective)

As a **child** I want to see a crate, a safe and a door in the workshop, walk up to them and press Action, so that I find out what
they are for.

As a **parent** I want the phone to say in one short sentence why something does not work and who can help, so that the children know
what to do next without me.

As the **author of rooms** (Bartosz) I want to describe objects and their rules in a JSON file, so that a new room needs no new code.

## Scope

- **Objects in the room file**: where they stand, what they look like, whether they block the way, and from which tiles they can be used.
- **Furniture of the Packing Room** in `content/rooms/packing-room-v1.json`, on the tiles from the design.
- **Collisions with objects**, also when a player returns after a disconnect.
- **Objects on the TV** as simple shapes in the sizes and colors of the design.
- **Action button** on the phone (Space on a computer).
- **Rules of an object**: conditions and effects of Action, evaluated on the server. First types: conditions `skill` and `flag`, effects
  `message` and `setFlag`.
- **Private message**: a short text only on the phone of the player who pressed Action.
- **Strict check of the room file** at server start and in the tests.
- `PROTOCOL.md`, `ARCHITECTURE.md`, `content/rooms/README.md` and the README files of changed modules updated.

## Out of scope

- Magnifier, private panels, names of objects and "Next to you" (S-08, as in the backlog). Spec 006 mentioned "Next to you" under S-07;
  the backlog decides.
- Pushing the crate, the shaft, the runes and the UV Torch (S-09). What happens to skills nobody has chosen is also decided there.
- Keypad, code, key, opening the door, "Room complete" (S-10). The room cannot be finished yet.
- Final graphics: window, garland, presents on the conveyor, candle and note on the table, HUD, the marker above an object (S-11).
- Conditions and effects that no story uses yet (`hasItem`, `giveItem`, `playerOnTile`, `moveObject`…). Each comes with its story.
- Difficulty, random values, timers.

## Furniture of the Packing Room

From file 01 of the design (`BLOCK`, `near()`, `scene()`). The order is also the priority: when several objects with rules are in reach, Action
uses the first one.

| Object        | Tiles                  | Blocks | Can be used from    | Action in this story |
| ------------- | ---------------------- | ------ | ------------------- | -------------------- |
| tree          | (0, 0)                 | yes    | next to it          | no rules             |
| conveyor      | (1, 0)–(4, 0)          | yes    | next to it          | no rules             |
| table         | (5, 2), (6, 2)         | yes    | next to it          | no rules             |
| rune board    | on the left wall       | no     | (0, 2), (0, 3)      | no rules             |
| large present | (2, 4)                 | yes    | next to it          | no rules             |
| shaft         | (4, 5) under the crate | no     | on it or next to it | no rules             |
| safe          | (7, 0)                 | yes    | next to it          | message              |
| door          | on the right wall      | no     | (5, 0), (6, 0)      | message              |
| crate         | (4, 5)                 | yes    | next to it          | message by skill     |

"Next to it" = one step along the grid, not diagonally. From (6, 0) both the safe and the door are in reach, so Action uses the safe, as in
the design.

## Acceptance criteria

**The room**

1. **Given** the packing room, **When** the game starts, **Then** its objects stand on the tiles from the table, and every elf stands on its
   starting tile from spec 005. _(unit test)_
2. **Given** an elf next to a tile with a blocking object, **When** the player presses the arrow towards it, **Then** the elf stays, and
   nobody gets an error. _(unit test for every blocking object; integration test)_
3. **Given** the tiles in front of the rune board and the door, **When** an elf walks there, **Then** it can enter them. _(unit test)_
4. **Given** every file in `content/rooms/`, **When** all blocking objects stand in their places, **Then** every elf can walk from its starting
   tile to at least one tile from which each object can be used, and one elf standing still on any tile does not cut off any other free
   tile. _(unit test over all rooms)_
5. **Given** an absent elf whose tile has been taken, **When** its player returns, **Then** it never appears on a tile with a blocking
   object. _(unit test)_

**Action**

6. **Given** any elf except the Strongman next to the crate, **When** the player presses Action, **Then** their phone shows „Ani drgnie. Potrzebny
   Siłacz.” within 1 second, and the crate stays. _(integration test; E2E)_
7. **Given** an elf next to the safe or in front of the door, **When** the player presses Action, **Then** the phone shows the message from the table
   "Texts". _(unit test; the playthrough of the room)_
8. **Given** an elf that has no object with rules in reach, **When** the player presses Action, **Then** the phone shows „Tu nic nie da się zrobić.”
   _(unit test)_
9. **Given** a message on one phone, **When** we look at all messages sent to the TV and to the other phones, **Then** its text is not there.
   _(integration test)_
10. **Given** a message on the phone, **When** 4 seconds pass, **Then** it disappears; **When** the player presses Action again earlier, **Then** the new
    message replaces it and stays for its own 4 seconds, also if the text is the same. _(unit test with fake time)_
11. **Given** a message on the phone, **When** the language is switched, **Then** the message is shown in the other language. _(E2E)_
12. **Given** a player who reloaded the page or returned after a disconnect, **When** the pad appears, **Then** no old message is shown. _(integration
    test)_
13. **Given** Action held down for 3 seconds (finger or Space), **When** it is released, **Then** it counted as one press. _(E2E)_
14. **Given** a phone page in a computer browser after Start, **When** Space is pressed, **Then** it is Action, also when an arrow has the focus; before
    Start Space works as usual in the browser. _(E2E)_
15. **Given** an `action` from a phone that has not joined, or before Start, **When** it reaches the server, **Then** the answer is `notAllowed` and
    nothing changes. _(integration test)_
16. **Given** a phone that lost the connection, **When** Action is pressed, **Then** the button is inactive and the press is not sent later. _(unit
    test of the phone model)_

**The engine**

17. **Given** an object with several rules, **When** Action is used on it, **Then** only the first rule whose conditions are all met is applied, with
    all its effects in order. _(unit test)_
18. **Given** a small test room with a lever that sets a flag and a gate whose message depends on that flag, **When** one player uses the lever and
    **another** one the gate, **Then** the gate answers differently than before the lever. The engine code names neither of them.
    _(unit test with a room defined in the test)_
19. **Given** a game in which flags were set, **When** it ends and a new one starts, **Then** no flag is set. _(unit test)_
20. **Given** a room file with one of the mistakes from the list "Checks of the room file", **When** it is loaded, **Then** the server does not start, and
    the error names the file, the place and the problem. _(unit test for every mistake)_
21. **Given** the TV after Start, **When** we look at `tvView`, **Then** an object has only the fields needed to draw it; rules, conditions, texts and
    flags are not there. _(unit test; integration test)_

**Look**

22. **Given** the TV after Start, **When** I look at the room, **Then** I can recognize the tree, conveyor, table, rune board, present, safe, door and crate,
    and elves in front of an object cover it, while elves behind it are covered. _(unit test of the drawing order; screenshots; playtest)_
23. **Given** a phone 360×640 in portrait, **When** the pad is open in either language, also with the longest message, **Then** everything fits without
    scrolling, Action is at least 56×56 px, does not overlap the arrows, and the arrows do not move when a message appears. _(E2E for the sizes;
    playtest)_

### Checks of the room file

- a missing field, a wrong type, or **an unknown field** (until now unknown fields were ignored; with optional fields a typo would go unnoticed),
- an unknown look, condition or effect type, or an unknown elf in `skill`,
- two objects with the same id; an object or a tile to use it from outside the room,
- two blocking objects on one tile; a blocking object on a starting tile,
- a text without Polish or English, or written as a plain string,
- a condition on a flag that no effect in the room sets.

## Texts

In the room file, except for the last one, which is the same in every room and belongs to the `strings.ts` of the phone:

| When                     | Polish                                         | English                                 |
| ------------------------ | ---------------------------------------------- | --------------------------------------- |
| crate, not the Strongman | Ani drgnie. Potrzebny Siłacz.                  | It won't budge. You need the Strongman. |
| crate, the Strongman \*  | Dasz radę ją przesunąć, ale jeszcze nie teraz. | You can move it, but not just yet.      |
| safe \*                  | Sejf jest zamknięty. Potrzebny kod.            | The safe is locked. It needs a code.    |
| door                     | Zamknięte na klucz.                            | The door is locked.                     |
| nothing to use           | Tu nic nie da się zrobić.                      | There is nothing to do here.            |
| name of the button       | Akcja                                          | Action                                  |

\* Temporary: S-09 replaces it with pushing, S-10 with the keypad. The message of the safe does not say how many digits the code has, because
in the design only the Keen Ear hears that.

## What the TV shows

Reference: `docs/design/01-zamknieci-w-warsztacie-pokoj-1.dc.html`, screen „TV · widok wspólny · 1280×720”, function `scene()`.

- The room from spec 005 with the furniture: shapes, sizes and main colors from the design, without the details left for S-11.
- The safe and the door look closed. The shaft is drawn on the floor, and the crate stands on it.
- Pressing Action shows nothing on the TV.
- Everything here is public: which objects there are and where they stand.

## What the phone shows

Reference: the same file, the phone next to the TV.

- **Action**: a big round button in the color of the elf at the bottom right, 100 px as in the design. The place for the Magnifier stays empty until
  S-08. It reacts to the press at once, like the arrows.
- **Message**: a short text above the buttons, big enough to read at a glance. **Private**: only the player who pressed sees it, and has to tell the
  others.
- **By elf**: the Strongman gets another message at the crate than everybody else. All other messages are the same for every elf.

## System impact

- **Protocol** (`src/shared/protocol.ts`, `PROTOCOL.md`), as in the draft; `v` stays `0`:
  - phone → server: `action`, without fields. The server decides which object it concerns. Not joined or before Start → `notAllowed`,
  - `phoneView` gets the current message of this player or none. Room texts travel in both languages (`{ pl, en }`, spec 003), and the general one as a
    code. Two identical messages in a row must be distinguishable (criterion 10),
  - `tvView` gets the list of objects: id, look and place,
  - after an action a `phoneView` goes only to the phones whose view has changed. After a move still only the TV gets a message.
- **Game state (`GameState`)**: flags that are set, and the last message of every player. Positions of objects do not change yet, so they stay in the
  room file.
- **Where the rules are**: conditions and effects in `src/shared/rooms`, applied by `reduceGame`. The phone does not know what is next to the elf.
- **Time**: hiding a message after 4 seconds is only display, so the phone does it. No `tick` is needed.
- **Rooms / content**: the schema is extended; `packing-room-v1.json` gets the furniture. It holds no digits of the code yet.
- **Existing tests**: tests that walk through tiles which are now blocked get another route; the expectations stay as strict as they are.
- **New ADR needed?** No. ADR 0004 already decides about objects, conditions and effects in JSON; no dependency and no protocol rule changes.

## Edge cases

- **2 vs 6 players**: the same rules. The message at the crate names the Strongman even when nobody has chosen this elf; S-09 has to solve that
  before the room can be finished.
- **Two phones at one object at once**: the server handles them one by one, and each gets its own message.
- **An elf stands in front of the door or the safe**: the safe can be used from (7, 1) and (6, 0), so one elf never blocks it.
- **A player disconnects right after Action**: flags that were set stay; the message is gone.
- **Action at the same moment as a move**: handled in the order of arrival, so the object next to the elf at that moment counts.
- **The first moment after Start**: taps and Space are ignored for 400 ms, as on every new screen.
- **The TV is reloaded**: the objects come with the first `tvView`.
- **For S-09**: in the corner (7, 1) the crate can never be moved again. The safe can then be used only from (6, 0), so the room can still be
  finished. A quick script found no place of the crate that splits the floor; S-09 has to turn this into a test.

## Open questions

Answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz (details in `docs/night-log/2026-12-18.md`):

- [x] **1. How much of the puzzle belongs to this story?** Only the engine, the furniture and messages. The backlog gives pushing to S-09 and the safe to
      S-10. Until then the Strongman gets a temporary message.
- [x] **2. Who sees the message after Action?** Only the player who pressed. This is the first private information of the game, and the players have to
      talk to each other from the start.
- [x] **3. How long does a message stay?** 4 seconds. The design has 2.4, which is too short for a seven-year-old to look down from the TV and read it.
- [x] **4. What does Space do when an arrow has the focus?** Action, as in the GDD. Enter still presses the focused arrow.
- [x] **5. Is an unknown field in a room file an error?** Yes. Otherwise a typo in an optional field would silently change a puzzle.
