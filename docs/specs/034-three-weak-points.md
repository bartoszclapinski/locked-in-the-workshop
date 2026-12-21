# 034. Three weak points before the playtest

- Story: S-50
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-21) – to be confirmed by Bartosz
- Date: 2026-12-21

> **Spoilers.** Bartosz plays these rooms, too. This spec gives away parts of the Toy Workshop, the Gingerbread Kitchen and the Rune Library. The night log does not.

## Goal (from the player's perspective)

As a **player in the Gingerbread Kitchen** I want to see on the TV which cookies are one row, so that we follow the recipe and not a line that only looks like a row.

As a **child who taps twice** I want the second tap to do nothing, so that my message stays and my move is not undone.

As a **player in the Rune Library** I want a message about this one book only, so that I go on and try the others.

## Scope

The three points that Bartosz approved on 2026-12-21:

1. **Rows on the floor** (N1 of [review 030](../reviews/030-gingerbread-kitchen.md)): the TV marks the four rows of cookies in the Gingerbread Kitchen.
2. **A quick second tap of Action is ignored** in all rooms (N2 of [review 029](../reviews/029-toy-workshop.md), N3 of [review 030](../reviews/030-gingerbread-kitchen.md)). Today this is so only for picking up and putting down (spec 019).
3. **One message in the Rune Library** (N1 of [review 031](../reviews/031-rune-library.md)), in Polish and English.

The documents that describe this are updated: `PROTOCOL.md` ("Half a second"), the README files of changed modules, and a "Changed later" note in specs 019, 029, 030, 031 and 032, as spec 022 has.

## Out of scope

- All other notes of these reviews, e.g. N2 of review 031 (only one phone gets the news about the spell) and the drawing of the oven.
- The recipe, clues, codes, levels, maps and all other texts. The cards still say that the rows are counted from the oven.
- Numbers of the rows on the TV, or a sign of which row is the first one.
- The Magnifier, the arrows, the keypad and the buttons of the host.
- A sign on the phone that a tap was ignored; sound and vibration (S-26).

## Acceptance criteria

**Rows on the floor**

1. **Given** the Gingerbread Kitchen on any level, **When** the TV shows it, **Then** there are exactly four bands on the floor, and each one joins the star, the heart and the moon with the same distance from the oven, including the floor between them. _(unit test: the bands against the tiles of the cookies)_
2. **Given** the bands, **Then** no two of them touch or overlap, so the lines that only look like rows (e.g. `star3`–`heart2`–`moon1`) cross bare floor. _(unit test)_
3. **Given** the colors of the bands, **Then** the band stands out from both colors of the floor, and the dark edge of a cookie from the band, with a contrast of at least 2 each. _(unit test of the colors; a look at the picture)_
4. **Given** any icing, the baked gingerbread, and any number of players, **Then** the four bands look the same as each other and never change. _(unit test)_
5. **Given** a band, **Then** it is under the cookies and the elves, it blocks nobody, and Action, the Magnifier and "Next to you" work on its tiles as before. _(unit test; the existing playthroughs)_
6. **Given** the furniture and the bands, **Then** every cookie is still at least 75 % visible (criterion 16 of spec 030), and the three shapes and the icing can be told apart as before. _(existing unit tests; a look at the picture)_
7. **Given** any other room, **Then** its picture is the same as before. _(existing unit tests)_

**A quick second tap**

8. **Given** a player whose Action has just been carried out, **When** the same player presses Action again within 500 ms without a step in between, **Then** nothing changes: no flag, item, object, message or close-up. After 500 ms the same press works. _(unit test at 499 and 500 ms; integration test with a real WebSocket)_
9. **Given** criterion 8, **Then** it is true for every kind of Action: using an object, a push, picking up and putting down, an Action that only gives a message ("nothing here", a refused item, "too dark"), and one that opens a close-up. _(unit test for each kind)_
10. **Given** an ignored tap, **Then** it does not start the time again. A child who taps without a pause gets one Action about every half a second, and never a button that stays dead. _(unit test)_
11. **Given** two players, **When** they press Action one right after the other, also at the same object, **Then** both are carried out. _(unit test; integration test)_
12. **Given** an Action, **When** the elf then takes a step, **Then** the next Action works at once, because it is meant for another place. A blocked step does not count as a step. _(unit test)_
13. **Given** the Toy Workshop, **When** a player taps twice quickly at a toy with a right or a wrong note, **Then** the message of the first tap stays, and no second note is played. After the repair of the train the second tap does not play it. _(unit test with the real room)_
14. **Given** the Gingerbread Kitchen, **When** a player taps twice quickly on a cookie, **Then** it has icing, or has lost it, once. After the repair of the oven the second tap does not bake. _(unit test with the real room; E2E: two quick taps on a phone, the TV shows the icing)_
15. **Given** the books of the Rune Library and the big clock of the Clock Tower, **When** a player presses Action five times with pauses of 500 ms, **Then** they move five times; two quick taps move them once. _(unit test with the real rooms)_
16. **Given** a player who loses the connection and returns, a new room or a new game, **Then** the first Action works at once. _(unit test)_
17. **Given** every room, level and choice of elves, **When** the existing playthroughs run, **Then** they pass. _(existing tests)_

**The message in the Rune Library**

18. **Given** `spellDone` and any level, **When** any elf presses Action at `book1`, `book2` or `book4`, **Then** the message is the one from "Texts", in both languages, and nothing else changes. `book3` opens its close-up with the digit, as before. _(unit test)_
19. **Given** the room file, **Then** the old sentence is in it no more. _(unit test)_

**Playtest**

20. **Playtest:** **Given** the family in the Gingerbread Kitchen, **When** somebody says "the second row", **Then** all look at the same three cookies.
21. **Playtest:** nobody complains that Action "does not work", also when a child turns pages or moves the big clock.
22. **Playtest:** after the spell the group tries the books until it finds the one that glows.

## What the TV shows

- **A band** is a long light strip on the floor, like a baking tray or a sheet of baking paper, from the star to the moon of one row. On the screen it lies on a slant, down to the right, as the row does. It is flat, and between two bands there is a strip of bare floor.
- It must not look like a pressure plate (yellow or gray squares) or like icing. The plan picks the exact color.
- There is no such drawing in `docs/design/`. Nothing moves, so it is light for the Christmas laptop.
- Which row is the first one is still said only by the phones.
- Everything else, also in the other rooms, stays as it is.

## What the phone shows

- One message changes (below).
- After an ignored tap nothing new appears. The button looks pressed under the finger, as always, and the last message stays for its usual time.
- What is private stays private: no player gets anything that was not sent to them before.

## Texts

| What                                                     | Polish                                       | English                                          |
| -------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------ |
| `book1`, `book2`, `book4` after `spellDone`, today       | Zaklęcie działa! Tych ksiąg już nie ruszamy. | The spell works! We leave these books alone now. |
| `book1`, `book2`, `book4` after `spellDone`, from now on | Zaklęcie działa! Ta księga już odpoczywa.    | The spell works! This book is resting now.       |

The new sentence is the one that the close-up of these books has already.

## System impact

- **Protocol**: no new message, `v` stays `0`. `PROTOCOL.md` says that the half a second is now for every `action`. If the TV cannot get the bands with the fields of today, `tvView` may get one optional field; it holds only what everybody sees on the floor.
- **Game state (`GameState`)**: the time of the last use of the hands (`handsUsedAt`) becomes the time of the last Action of a player. It is not in the saved game, so old saves work.
- **Rooms**: `gingerbread-kitchen.json` says where the bands are; the drawing code must not know this room. `rune-library.json` gets the new sentence in three places.
- **Tests that change on purpose**: those that expect a second Action at the same moment to work, e.g. "pressed twice gives two messages that differ" in `src/server/action.test.ts` and "counts a refused item as a try" in `src/shared/game/items.test.ts`. They get a pause of 500 ms and still check the same. No other test may become weaker. Playthroughs and E2E replays must leave the pause after every Action, not only after items.
- **New dependency?** No. **New ADR needed?** No: ADR 0004 already says that rooms are data, and the rule about double taps exists since spec 019.

## Edge cases

- **2 vs 6 players**: the time is counted for each player alone. With six elves on the tray parts of the bands are covered; the rest still shows the direction.
- **Two phones at the same object**: both count, so two players can still undo each other. This is a disagreement, not a double tap.
- **A quick step and Action**: Action, step, Action works at any speed (criterion 12). For items this is new, too: until now a step did not end the half a second.
- **Slow Wi‑Fi**: the server measures the time between the taps when they arrive. Two deliberate presses that arrive together count as one; the player sees it on the TV and presses again.
- **The first tap was refused or did nothing**: it counts as well, or the second one would hide its message.
- **Somebody else changes the object within the half a second**: the second tap is ignored all the same.
- **The Action that completes the room**: after it nothing can be changed, as before.
- **Action, then the Magnifier**: the Magnifier works at once.
- **Restart of the server**: the times are lost, so the first Action works.

## Open questions

Answered by Claude in night mode on 2026-12-21, to be confirmed by Bartosz (details in `docs/night-log/2026-12-21.md`):

- [x] **1. How long is a "quick second tap"?** 500 ms, the number that carrying already has. One rule for all rooms is easier to feel and to explain. A shorter time, e.g. 300 ms, would let the slower double taps of children through.
- [x] **2. Does a step end this time?** Yes. A player who presses, walks on and presses again means it.
- [x] **3. Does an Action that only gives a message count, too?** Yes. The approved story says that a second tap must not hide a message.
- [x] **4. How are the rows marked?** With a light band under every row. Numbers could be taken for digits of the code, and a new sentence on the phone would not help those who look at the TV.
- [x] **5. What does the new message say?** The sentence that the close-up of the same book already has, after „Zaklęcie działa!”. It says nothing about the other books and does not give away where the digit is.
