# 017. Random codes

- Story: S-34
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Date: 2026-12-19

## Goal (from the player's perspective)

As a **child** I want the safe to have a new code in every game, so that my brother who played yesterday cannot simply type it.

As a **parent** I want to play the Packing Room again and still need everybody's clues, so that a second game is not only a race.

As the **author of rooms** (Bartosz) I want to write in the room file only that a code is drawn and where its digits are, so that a close-up and the safe can never disagree.

## Scope

- **Drawn codes**: at every Start the server draws the codes of all rooms of the adventure from a seed. The close-ups and the keypad of a room use the same drawn code.
- **The room file** can say that a code is drawn, how long it is and which digits it must not have. Fixed codes still work.
- **The Packing Room** uses a drawn code on Easy, Normal and Hard, with a new text of the runes, because the old one gives away a 7.
- **A fixed seed** for tests, so that a game can be repeated exactly.
- `ARCHITECTURE.md`, `GDD.md` (sections 5 and 10), `content/rooms/README.md` and the README files of changed modules updated.

## Out of scope

- Drawing anything else: places of the clues, decoys, texts, weights (S-16), orders of colors.
- Drawn values inside a sentence, e.g. a riddle for every digit (question 1).
- Remembering the codes of earlier games, so that they are not repeated.
- Saving the game (S-41). It will have to save the drawn codes or their seed.
- New screens, messages of the protocol, sounds or graphics.

## Rules

### Drawing

- The codes are drawn when the host presses Start, also after „Zagraj jeszcze raz”. They stay the same until this game ends, whoever leaves, returns or reloads the page.
- Every room draws its own code. Knowing the code of one room says nothing about the next one.
- All digits of a drawn code are different. Every allowed digit can be at every place, also 0 at the first one.
- The same seed, adventure and level always give the same codes. Without a fixed seed every Start gets a new one.
- The seed and the codes never leave the server: they are in no message, and the server does not print them, because Bartosz plays, too.

### In the room file

- A drawn code has a name in its room. A digit in a close-up says which code it belongs to and its place, and a keypad says which code opens it. Nobody writes the value of a digit.
- The length and the digits that must not be drawn may be different on every level.
- A room may have several drawn codes, and fixed ones next to them. A room without drawn codes works as before, e.g. the three test rooms.

### The Packing Room

|                  | Easy                  | Normal                       | Hard                                   |
| ---------------- | --------------------- | ---------------------------- | -------------------------------------- |
| Length           | 3                     | 4                            | 5                                      |
| Never drawn      | –                     | –                            | 2 and 8, the numbers of the decoys     |
| Where digits are | runes, present, shaft | table, runes, present, shaft | table, runes, present, shaft, conveyor |

The places of the digits, the skills and the decoys are as in spec 016. Only the values change.

## Acceptance criteria

**Drawing**

1. **Given** the same seed, room and level, **When** the code is drawn twice, **Then** it is the same. _(unit test)_
2. **Given** many seeds and each level of the Packing Room, **When** codes are drawn, **Then** each has the right length and only different digits, every allowed digit appears at every place, and on Hard there is never a 2 or an 8. _(unit test)_
3. **Given** an adventure of two rooms that draw a code in the same way, **When** it is started with many seeds, **Then** the codes of the two rooms are usually different. _(unit test)_
4. **Given** a server without a fixed seed, **When** a game is started, **Then** it gets a new seed from a source of randomness that a test can replace. _(integration test)_
5. **Given** a finished game, **When** the host presses „Zagraj jeszcze raz” and Start, and this Start gets another seed, **Then** the safe opens with the code of the new seed and refuses the old one. _(integration test)_

**In the game**

6. **Given** many seeds and each level, **When** the room is played by the six elves, each using only the own skill, and again by 2 players, **Then** the code made of the digits that the players have found opens the safe, and the room is completed.
   _(playthrough: 3 levels × 2 and 6 players)_
7. **Given** each level, **When** the close-ups with a digit are opened, **Then** they show the places 1 to 3, 4 or 5, each once, and the length of the code as before. _(unit test)_
8. **Given** a drawn code that starts with 0, **When** it is typed, **Then** the safe opens; without the 0 it cannot be sent, because a slot is empty. _(unit test)_
9. **Given** the codes 719, 4719 and 47196 of spec 016, **When** one is typed and it is not the drawn one, **Then** it is a wrong code like any other. _(unit test)_
10. **Given** a game, **When** a player loses the connection and returns, or a TV or a phone is reloaded, **Then** the digits in the close-ups and the code of the safe are the same as before. _(integration test)_
11. **Given** an adventure of several rooms, **When** the players go to the next room, **Then** its close-ups and its keypad use the code of that room. _(unit test; integration test)_
12. **Given** everything sent to the TV and the phones during a whole game, **When** we search it, **Then** it has neither a code nor the seed, and a digit is sent only to the phone that has its close-up open. _(integration test)_
13. **Given** the output of the server during a game, **When** we read it, **Then** it has neither a code nor the value of the seed. _(integration test)_

**The room file**

14. **Given** a room defined in the test with two drawn codes and a fixed one on other objects, **When** it is played, **Then** each keypad opens only with its own code, and the engine names neither the Packing Room nor its objects. _(unit test)_
15. **Given** a room without drawn codes, **When** it is played with any seed, **Then** it is the same room as before this story. _(unit test; the existing tests of the three test rooms pass unchanged in what they expect)_
16. **Given** a room file with one of the mistakes from "Checks of the room file", **When** the server starts, **Then** it stops, and the error names the file, the place and the problem, and the level as in spec 016. _(unit test for every mistake)_
17. **Given** each level, any of the 57 choices of 2–6 elves and several seeds, **When** the checks of all rooms are run, **Then** they pass, as in criterion 20 of spec 016. _(unit tests)_

**The Packing Room**

18. **Given** each level, **When** Blue reads the runes, **Then** the text is the one from "Texts", and no text of the room describes the value of a digit. _(unit test; review)_
19. **Given** Hard, **When** we compare the decoys with the digits that can be drawn, **Then** none of their numbers can be in the code. _(unit test)_
20. **Given** 1 TV and 2 phones, **When** the players find the digits on their phones and type them, **Then** the safe opens. The test reads the digits from the phones, like a player. _(E2E)_
21. **Given** a phone 360×640 and any drawn digits, **When** the close-ups are shown in either language, **Then** they fit without scrolling, as before. _(E2E, the existing test of the cards)_
22. **Playtest:** **Given** the family, **When** they play the Packing Room twice in a row, **Then** in the second game they again look for the digits and talk, and nobody types the old code with success.

**The fixed seed**

23. **Given** a server started with a fixed seed, **When** two games are started, **Then** both have the same codes, and the server says at its start that the seed is fixed, without its value. _(unit test; integration test)_
24. **Given** a fixed seed that is not valid, **When** the server starts, **Then** it stops with an error that names the setting. _(unit test)_

### Checks of the room file

All checks of specs 008–011, 014 and 016 stay, on every level. New ones:

- a drawn code with a length that is not 1 to 6, or with more digits than are left after the forbidden ones,
- a forbidden digit that is not a whole number from 0 to 9, or is there twice,
- a digit or a keypad with the name of a code that is not in the room,
- a place of a digit beyond the length of its code, also when only one level makes the code shorter,
- a digit that has both a drawn code and a fixed value, or a keypad with both,
- a drawn code that no keypad uses, or with a place that no close-up shows: nobody could find it out.

## Texts

Written by Claude. Only the line of the runes for Blue changes; everything else is as in spec 016.

| Level        | Polish                                  | English                                                 |
| ------------ | --------------------------------------- | ------------------------------------------------------- |
| Easy         | „Kto to czyta, zna pierwszą cyfrę kodu” | “Whoever reads this knows the first digit of the code”  |
| Normal, Hard | „Kto to czyta, zna drugą cyfrę kodu”    | “Whoever reads this knows the second digit of the code” |

## What the TV shows

Nothing new. The TV never shows a digit of the code, as before.

## What the phone shows

- **The close-ups with a digit**: the same cards as in specs 009, 010 and 016, with the drawn digit. The runes have the new text.
- **The safe**: the same keypad, with 3, 4 or 5 slots.
- What an elf sees is still private, by the skills of spec 010.

## System impact

- **Protocol**: no change. `digit` and `keypad` in `phoneView` keep their fields, and `v` stays `0`.
- **Game state (`GameState`)**: the codes of a game have to come from its state, either as the seed or as the drawn codes. Which one is decided in the plan. It has to be something that S-41 can save.
- **Where the rules are**: drawing is a pure function in `src/shared` with the seed passed in (ADR 0003). Only the server takes a random seed.
- **Rooms / content**: the room file gets a description of drawn codes, with differences for the levels; the names of the fields are decided in the plan. `packing-room-v1.json` has no code and no value of a digit any more.
- **Server**: a setting for the fixed seed, like the other settings meant for tests. The family never needs it.
- **Existing tests**: those that type 719, 4719 or 47196 in the real Packing Room, or expect its digits, get the code from a fixed seed or from the close-ups. What else they check stays.
- **New ADR needed?** No. ADR 0003 already says that randomness comes through a seed, and ADR 0004 that rooms are data. There is no new dependency.

## Edge cases

- **2 vs 6 players**: the code does not depend on their number.
- **A player leaves or returns during the game**: the skill moves as before, and the digit is the same for whoever sees it.
- **Two players type at once**: as in spec 011, both against the same code.
- **The host changes between Start and the next room**: nothing changes, the codes belong to the game.
- **All seats have ended**: the next game draws new codes.
- **The laptop is restarted**: the game is lost until S-41, so the next one has new codes.
- **The same code twice in a row**: possible, about once in 5000 games on Normal. Accepted.
- **A guessed code**: it still works and costs nothing, as in spec 011.

## Open questions

Answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz (details in `docs/night-log/2026-12-19.md`):

- [x] **1. What do the runes say, when the digit is no longer always a 7?** A neutral sentence about the place of the digit. A riddle for each of the ten digits would be nicer, but it needs texts that depend on a drawn value; the big digit is on the card anyway.
- [x] **2. May a digit be repeated in a code?** No. With „cyfra 2 z 4” and „cyfra 3 z 4” both showing a 7, a child could think that they have found the same clue twice. There are still 5040 codes on Normal.
- [x] **3. What about the decoys on Hard?** They stay 8 and 2, and these digits are not drawn. Otherwise a decoy could be a real digit, which spec 016 calls unfair.
- [x] **4. When are the codes drawn?** At Start, for the whole adventure, as the GDD says. Not at the start of the server, because „Zagraj jeszcze raz” has to give new ones.
- [x] **5. Does Bartosz see the code or the seed on the laptop?** No, because he plays, too. Tests can fix the seed.
