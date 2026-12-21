# 019. Carried items

- Story: S-36
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Date: 2026-12-20

> **Changed later.** [Spec 034](034-three-weak-points.md) made the half second a rule for every Action, not only for picking up and putting down, and a step of the elf ends it. The texts here stay as they were.

## Goal (from the player's perspective)

As a **child** I want to pick up a parcel, see on my phone what only I can see on it, and carry it where the others tell me, so that I have an important job of my own.

As a **parent** I want a wrong place to cost nothing and no item to be lost for good, so that nobody spoils the room for the others.

As the **author of rooms** (Bartosz) I want to write in the room file only which items there are, where they lie and where they belong, so that no room needs its own code.

## Scope

- **Items** as a new block of the room engine: an elf picks one up, carries it, puts it down anywhere, or puts it in its **place**.
- **Places**: objects of the room that wait for certain items. When a place has all of them, it sets its flag, which opens things like any other flag.
- **A private label**: what is written on an item is seen only on the phone of the player who carries it.
- **The TV** shows items on the floor, above the heads of the elves and on their places. **The phone** shows what its elf carries, and Action is called „Podnieś” or „Połóż” when it does that.
- **A test adventure** with items, for the automatic tests and for Bartosz's playtest.
- `PROTOCOL.md`, `ARCHITECTURE.md`, `GDD.md` (sections 0, 2 and 4), `content/rooms/README.md` and the README files of changed modules updated.

## Out of scope

- Items in the adventure of the family. The Packing Room does not change; the first rooms with items come with later stories.
- The final Packing Room (S-14): letter pages, the shelf, color stations, the conveyor and the scale.
- Furniture from which items are taken, such as a shelf or a sack (question 5).
- Places that need their items in a certain order, or that give an item back.
- Labels that depend on the skill of the elf, and labels drawn at random.
- An item that does something in the hands, like the torch of the Boiler Room (S-40).
- Handing an item directly to another elf; it is put down and picked up.
- Other looks than a parcel and a present. Each room adds the looks it needs.
- Sounds, vibrations and the rest of the HUD (S-11, S-26).

## Rules

### Items

- An item lies on a tile of the floor, is carried by an elf, or is in its place. It blocks nobody: elves walk over it.
- One tile has at most one item, and an elf carries at most one. Every elf can carry every item.
- An elf that carries something walks and uses the Magnifier, keypads, plates and objects as usual.

### What Action does

The first line that fits is used, and nothing else happens.

| Hands | Where the elf stands                                | What happens                                        | Name of the button |
| ----- | --------------------------------------------------- | --------------------------------------------------- | ------------------ |
| empty | on an item                                          | picks it up                                         | Podnieś            |
| empty | anywhere else                                       | as before this story                                | Akcja              |
| full  | next to a place that still waits for this item      | puts the item in its place                          | Połóż              |
| full  | next to another place that is not complete          | keeps the item and gets the place's "wrong" message | Połóż              |
| full  | next to an object that Action can use               | uses the object, e.g. leaves through the door       | Akcja              |
| full  | on a free tile                                      | puts the item down on this tile                     | Połóż              |
| full  | on a tile with another item, or on a pressure plate | keeps the item and gets a message                   | Połóż              |

- "Next to" means the tiles from which the object can be used, as today. Several places next to one elf: one that waits for the item goes first, then the order of the file.
- **A double tap does not undo itself.** For half a second after picking up or putting down, an Action of the same player that would do the opposite is ignored.

### Places

- A place is an object with a list of the items that belong there. An item belongs to at most one place. An item that belongs nowhere is a decoy.
- An item in its place stays there until the next room.
- After each right item but the last one, the player gets „Pasuje!”. With the last one the place is **complete**: it sets its flag, and the player gets the message of the place.
- A complete place is an ordinary object again. A door can therefore wait for a key and then be used.
- With empty hands a place works like any other object: it may have rules and close-ups.

### Nothing gets lost

- When a player disappears, the carried item falls on the tile of the elf. If it cannot lie there, it falls on the nearest tile where it can and to which an elf can walk from there. The returning player has empty hands.
- Nothing can be pushed onto an item. The player gets the message of a blocked push, and somebody can take the item away.
- In a completed room items do nothing. Nobody carries anything into the next room.

### In the room file

- An **item** has: an id, a look (parcel or present, a present with one of the five colors of the design), a starting tile, a name, and optionally a label. The names of the fields are decided in the plan.
- A **place** adds to an object: the ids of its items, the flag, the message when it is complete, and the message for a wrong item.
- **Levels** may change the name and the label of an item, whether the item is in the room at all, the items of a place and both its messages. The look, the starting tile and the flag are the same on every level.
- A room without items works as before.

## Acceptance criteria

**Picking up and putting down**

1. **Given** an elf with empty hands on an item, **When** the player presses Action, **Then** the elf carries it, and the tile is empty. _(unit test)_
2. **Given** an elf that carries an item, **When** it walks, **Then** the item goes with it, and put down it lies on the tile of the elf. _(unit test)_
3. **Given** an elf that carries an item on a tile with another item or on a plate, **When** the player presses Action, **Then** the item stays in the hands, and the player gets the message. _(unit test)_
4. **Given** each row of the table "What Action does", **When** the player presses Action, **Then** exactly this happens, and the name of the button before the press was the one in the table. _(unit test for every row)_
5. **Given** an elf that has just picked up an item, **When** the second tap comes within half a second, **Then** it still carries it; after half a second the same tap puts it down. The same for putting down. _(unit test)_
6. **Given** an item on the floor, **When** an elf walks over it, **Then** it is not stopped and picks up nothing. _(unit test)_

**Places**

7. **Given** a place that waits for two items, **When** the first one is put there, **Then** the player gets „Pasuje!” and the flag is not set. **When** the second one is, in any order, **Then** the flag is set, and only this player gets the message of the place. _(unit test)_
8. **Given** an item that does not belong to the place, also a decoy, **When** the player presses Action there, **Then** the item stays in the hands, the player gets the "wrong" message, and nothing else changes. _(unit test)_
9. **Given** two places next to one elf, **When** it has an item of the second one, **Then** the item goes to the second one. _(unit test)_
10. **Given** a complete place that is a door with `openWhen`, **When** an elf with empty or full hands presses Action, **Then** the rule of the open door is used. _(unit test)_

**Nothing gets lost**

11. **Given** a player who carries an item, **When** the phone loses the connection, **Then** the item lies on the tile of the elf, another elf can take it, and the returning player has empty hands. _(unit test; integration test)_
12. **Given** the same on a plate or on a tile with another item, **When** it happens, **Then** the item lies on the nearest allowed tile, and an elf can walk to it. _(unit test)_
13. **Given** a crate next to an item, **When** it is pushed towards the item, **Then** it does not move, and the player gets the message of a blocked push. _(unit test)_
14. **Given** items carried, moved and in their places, **When** the next room opens or the game is played again, **Then** nothing of it is left. _(unit test)_
15. **Given** an elf that carries an item, **When** it stands on plates, types a code or looks through the Magnifier, **Then** this works as with empty hands. _(unit test)_
16. **Given** a room without items, **When** it is played, **Then** it is the same as before this story. _(the existing playthroughs of all rooms pass unchanged)_

**The room file**

17. **Given** a room file with one of the mistakes from "Checks of the room file", **When** the server starts, **Then** it stops, and the error names the file, the place and the problem, and the level as in spec 016. _(unit test for every mistake)_
18. **Given** a room with more items on Hard than on Easy, **When** it is read on each level, **Then** it has the items, labels and places of this level. _(unit test)_

**The screens**

19. **Given** items on the floor, in hands and in places, **When** the TV shows the room, **Then** each is drawn where it is, at the right depth among elves and furniture, and a carried one slides together with its elf. _(unit test of the shapes and the order; E2E by the hidden text; playtest for the look)_
20. **Given** an elf that carries an item while its player has a close-up open, **When** we look at the TV, **Then** both the item and the magnifier above the elf can be seen. _(unit test of the shapes)_
21. **Given** an elf that carries an item with a label, **When** we look at its phone, **Then** the card shows the name and the label without pressing anything. After putting it down they are gone. _(unit test; E2E)_
22. **Given** an elf that carries an item next to an object with a close-up, **When** we look at its phone, **Then** the card also has the line „Obok ciebie: …”, and the Magnifier opens the close-up. _(unit test; E2E)_
23. **Given** an elf on an item with empty hands, **When** we look at its phone, **Then** the card says what lies here, without the label. _(unit test)_
24. **Given** a phone 360×640, **When** the cards about items and the three names of the button are shown in either language, **Then** they fit without scrolling and are not cut, and no button moves. _(E2E)_
25. **Given** everything sent during a game with items, **When** we search it, **Then** a label was sent only to the phone whose elf carried the item, and no message says which items belong to a place or which one is a decoy. _(integration test)_
26. **Given** a TV that is reloaded, **When** it comes back, **Then** all items are where they were. _(integration test)_

**The test adventure and the playtest**

27. **Given** 1 TV and 2 phones in the test adventure, **When** the players carry the items to their places, with one mistake on the way, **Then** the door opens, and they can leave. _(E2E)_
28. **Given** the rooms of the test adventure on each level, **When** they are played with 2 and with 6 players, **Then** they can be completed. _(playthrough)_
29. **Given** the adventure of the family, **When** the game is started normally, **Then** it is the same as before, with no test room on the list. _(the existing test of the adventure)_
30. **Playtest:** **Given** the family in the test adventure, **When** nobody explains the items, **Then** within a minute a child carries one and reads its label aloud, and everybody sees from the sofa who carries what. On the Christmas laptop the picture stays smooth.

### Checks of the room file

All checks of specs 008–011, 014 and 016–018 stay, on every level. New ones:

- two items with the same id, an unknown look or color, a present without a color, or a parcel with one,
- a missing name, or a name, label or message that is not in both languages,
- a starting tile outside the room, on a tile of a blocking object, on a starting tile of an elf, on a plate, or on the tile of another item,
- a place without items, with more than 6, with an item that is not in the room on this level, or with the same item twice,
- an item that belongs to two places,
- a place without a flag or one of its messages,
- a place that can be pushed,
- a place with the look of a table or a conveyor and more than 2 items for each of its tiles, because the TV has no room to draw them.

A flag that a place sets counts as set for the check of flags that nobody sets. The limit of 70 characters for messages is checked by a test, as before; the plan sets one for labels, so that they fit the card.
The tests of all rooms in `content/rooms/` also check that every elf can walk to every item and to every place.

## What the TV shows

The look is from `docs/design/02-pakowalnia-wersja-docelowa.dc.html`, stage "2–4 · Zadania" (carried things, the stack of parcels) and "5 · Wysyłka" (presents).

| Where        | Look                                                                                                                         |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| on the floor | a small box in the middle of its tile: a brown parcel with tape, or a colored present with a golden ribbon                   |
| carried      | the same box above the head of the elf, a little smaller. The „?” of the design on a parcel with a label, so that others ask |
| in its place | on top of a table or a conveyor, side by side. In an object with another look it is not seen: the item went inside           |

- Nothing pulses or glows. An item is drawn again only when it moves or its elf does (GDD section 10, "Hardware").
- The TV does not write names or labels of items, how many are missing, or where an item belongs.

## What the phone shows

- **Carrying**: the card of file 02 ("4 · Waga · niesiesz paczkę") in the colors of a parcel: „Niesiesz”, the name of the item, its label on a light sheet, and one sentence. Without a label there is only the name and another sentence.
- **Standing on an item** with empty hands: „Tu leży”, its name and one sentence.
- The order in the card: an open close-up, then the carried item, then the item on the floor, then „Obok ciebie”, the plate, and the usual hint. Both cards about items have the line „Obok ciebie: …” when the Magnifier would show something.
- The big button is called what it will do. Its place, size and color do not change.
- The label is private. Everything else about items can be seen by everybody on the TV.

## Texts

Written by Claude. Names, labels and messages of places are in the files of the rooms.

| Where                         | Polish                                                 | English                                                        |
| ----------------------------- | ------------------------------------------------------ | -------------------------------------------------------------- |
| Button, empty hands           | Podnieś                                                | Pick up                                                        |
| Button, full hands            | Połóż                                                  | Put down                                                       |
| Card, carrying                | Niesiesz                                               | You are carrying                                               |
| Card, carrying, with a label  | Tylko ty to widzisz. Powiedz innym, zanim to położysz. | Only you can see this. Tell the others before you put it down. |
| Card, carrying, without label | Zanieś to we właściwe miejsce.                         | Take it to the right place.                                    |
| Card, on the floor            | Tu leży                                                | Lying here                                                     |
| Card, on the floor, sentence  | Naciśnij Podnieś, żeby to zabrać.                      | Press Pick up to take it.                                      |
| Card, line                    | Obok ciebie: {nazwa}                                   | Next to you: {name}                                            |
| Message, right item           | Pasuje!                                                | It fits!                                                       |
| Message, cannot lie here      | Tu tego nie położysz. Zrób krok dalej.                 | You cannot put it here. Take a step.                           |
| Glossary: carried item        | przenoszony przedmiot                                  | carried item                                                   |
| Glossary: right place         | właściwe miejsce                                       | right place                                                    |

## System impact

- **Protocol**: no new messages and no new rule, so `v` stays `0`: picking up and putting down are the existing `action`. A room in `tvView` also gets the items: look, color, whether it has a label, and where each one is. `phoneView` gets the carried item with its label, the name of the item under the elf, and what Action will do. `toast` gets two new codes.
- **Game state (`GameState`)**: where every item is (a tile, an elf or a place), and when each player last picked up or put down. The places of items must be in a save (S-41).
- **Where the rules are**: pure functions in `src/shared`. What Action will do is decided in one function, used by the rules and by the view of the phone, so the button cannot lie.
- **Rooms / content**: the room file gets optional items and places, also in `levels`. No file in `content/` gets items in this story.
- **Tests**: a new test adventure next to `tests/adventures/pressure-plates`, started with `ADVENTURE_DIR`: two places, private labels that say what belongs where, a decoy on Hard, and a door behind them.
- **New ADR needed?** No. ADR 0003 already says that the server decides and the logic is pure, and ADR 0004 that rooms are data. There is no new dependency.

## Edge cases

- **2 vs 6 players**: nothing depends on the number of players. With two, more walking; with six, the number of items decides whether everybody has something to carry. This is up to the room.
- **Two elves want the same item**: only one can stand on its tile, so it gets it.
- **Two players put an item in the same place at once**: the server handles one after the other; the second one may complete it.
- **An elf returns to a tile with an item**: it stands on it, with empty hands.
- **A player disappears in the half second after a tap**: the item falls as always.
- **A short loss of the network** also drops the item. The player picks it up again (question 3).
- **An item lies next to a door or a safe**: on the tile of the item Action picks it up first. With the item in the hands, Action uses the door.
- **All elves carry decoys**: they can always put them down on free tiles.
- **The room is completed while somebody carries an item**: nothing happens to it; the next room starts with its own items.
- **The server restarts**: the game is lost until S-41.

## Open questions

Answered by Claude in night mode on 2026-12-20, to be confirmed by Bartosz (details in `docs/night-log/2026-12-19.md`):

- [x] **1. What happens with an item in a wrong place?** The place refuses it, and the elf keeps it. The alternative, accepting everything and checking at the end, is harder for children and can be added for a Hard room later.
- [x] **2. Can an item be put down anywhere?** Yes, on every free tile. Otherwise an elf with a decoy could never have empty hands again, and nobody could pass an item on.
- [x] **3. What happens to the item of a player who disappears?** It falls on the floor at once. If it waited for the player, one empty battery could stop the family for good.
- [x] **4. Does the carrier have to press the Magnifier to see the label?** No, the card shows it at once, as in file 02. The Magnifier stays free for the objects around.
- [x] **5. Can items lie on furniture at the start, e.g. on a shelf?** Not in this story. They lie on the floor, so it is always clear which one is picked up. The room that needs a shelf or a sack adds it.
