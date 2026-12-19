# 016. Difficulty: Easy, Normal, Hard

- Story: S-33
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Date: 2026-12-19

## Goal (from the player's perspective)

As a **child** I want a room that I can solve without a parent whispering the answers, so that it is my adventure, too.

As a **parent** I want to play the same factory again with more to find and fewer hints, so that the second evening is not a repetition.

As the **host** I want to choose the difficulty on my phone before Start, and everybody to see it, so that we agree on it together.

## Scope

- **The choice**: Easy, Normal or Hard (Łatwy, Normalny, Trudny) on the phone of the host in the lobby, for the whole adventure. The TV and the other phones show it.
- **Levels as data**: one room file describes the room on Normal and what is different on Easy and on Hard. All three are checked when the server starts.
- **The Packing Room on all three levels**, as the pattern for later rooms. Normal stays exactly as it is today.
- Playthrough tests of the Packing Room on every level, with 2 and with 6 players.
- `PROTOCOL.md`, `ARCHITECTURE.md`, `GDD.md` (sections 3, 5, 8 and 10), `content/rooms/README.md` with a guide for authors of rooms, and the README files of changed modules updated.

## Out of scope

- Random codes (S-34). Until then every level has one fixed code.
- Anything that depends on the number of players (S-35, S-18), the levels of the final Packing Room from file 02 (S-18), and hints after some time (S-19).
- Changing the level during the adventure, or a different one for a single room or player.
- The level on the screens of the game, the map and the results; the HUD is S-11.
- A time limit or a penalty for a wrong code. On every level nobody loses.
- New kinds of conditions, effects, looks or shapes on the TV.

## Rules

### The choice

- The level is Normal until the host changes it. The host can change it as often as they like until Start, also while others are still choosing elves.
- A change does not cancel anybody's Ready and is never a reason why Start is blocked.
- When the host changes, the level stays, and the new host can change it.
- After „Zagraj jeszcze raz” the last level stays chosen and can be changed. When all seats have ended, the next players start with Normal.

### The levels

- It is one room with one map: its size, starting tiles and the places of all objects are the same on every level.
- Normal is the complete room. Easy and Hard say only what is different, so a change of Normal does not have to be repeated where nothing differs.
- A room without data for a level plays on it as Normal. So later rooms can be added before their Easy and Hard are ready.
- The rules about private information, skills of absent elves and wrong codes are the same on every level.

### What the levels change (the pattern for other rooms)

|                              | Easy                          | Normal     | Hard                                   |
| ---------------------------- | ----------------------------- | ---------- | -------------------------------------- |
| Length of the code           | shorter                       | –          | longer                                 |
| Steps                        | fewer                         | –          | more                                   |
| Hints                        | a list of places to look at   | –          | no list                                |
| Who can help ("not for you") | names the elf, with a picture | as on Easy | says only what kind of skill is needed |
| Decoys                       | none                          | none       | a few, always fair                     |

**A decoy is fair** when a careful player can tell it from a real clue: a real digit is always the big one with its place („cyfra 2 z 5”), a decoy is only a number in a sentence.

### The Packing Room

| Object                        | Easy                        | Normal          | Hard                                             |
| ----------------------------- | --------------------------- | --------------- | ------------------------------------------------ |
| Table with a note, everybody  | the three places to look at | 4, the 1st of 4 | 4, the 1st of 5                                  |
| Wall with runes, Blue         | 7, the 1st of 3             | 7, the 2nd of 4 | 7, the 2nd of 5                                  |
| Large present, Green          | 1, the 2nd of 3             | 1, the 3rd of 4 | 1, the 3rd of 5; a decoy for the others          |
| Shaft under the crate, Yellow | 9, the 3rd of 3             | 9, the 4th of 4 | 9, the 4th of 5                                  |
| Conveyor, Orange              | nothing, as on Normal       | nothing         | **new:** 6, the 5th of 5; a decoy for the others |
| Safe                          | 3 digits: 719               | 4 digits: 4719  | 5 digits: 47196                                  |
| Crate and exit door           | as on Normal                | as today        | as on Normal, with fewer hints in the texts      |

- On Easy every digit still needs a skill, but the table tells everybody where the digits are. On Hard the Handyman gets a task, too.
- On Hard the conveyor is used from the four floor tiles in front of it, (1, 1) to (4, 1). It must not take the place of the door at (5, 0).

## Acceptance criteria

**The choice**

1. **Given** a new lobby, **When** the host is ready, **Then** their phone shows the three levels with Normal marked, and the other phones have no such buttons. _(unit test; E2E with 1 TV and 2 phones)_
2. **Given** the lobby, **When** the host taps Hard, **Then** within 1 second the host's phone marks it, and the TV and the phones of the other ready players show „Poziom: Trudny”. Nobody stops being ready. _(unit test; integration test;
   E2E)_
3. **Given** a level chosen, **When** the host taps it again, **Then** nothing changes and nothing is sent to the others. _(unit test; integration test)_
4. **Given** a choice from a player who is not the host or a phone that has not joined, **When** it reaches the server, **Then** the answer is `notAllowed`; after Start it is `gameStarted` for every joined player, and for an unknown level
   `badMessage`. Nothing changes. _(unit test; integration test)_
5. **Given** Hard chosen, **When** the host disappears, **Then** the level is still Hard, and the new host has the buttons and can change it. _(unit test; E2E)_
6. **Given** a TV or a phone that is reloaded in the lobby, **When** it is back, **Then** it shows the chosen level. _(integration test)_
7. **Given** a finished game on Hard, **When** the host presses „Zagraj jeszcze raz”, **Then** Hard is still chosen and can be changed before the next Start. _(unit test; integration test)_
8. **Given** a game or a lobby on Hard, **When** all seats have ended, **Then** the next lobby is on Normal. _(unit test; integration test with short times)_
9. **Given** the host who taps a level and at once Start, **When** both reach the server, **Then** the game opens on that level. _(integration test)_

**The level in the game**

10. **Given** Easy, Normal or Hard chosen, **When** the host presses Start, **Then** the Packing Room opens on this level, and its safe asks for 3, 4 or 5 digits. _(unit test; integration test; E2E for Easy and Hard)_
11. **Given** an adventure of 3 test rooms, where the second one has data for Hard and the others do not, **When** it is played on Hard, **Then** the second one is on Hard and the others are as on Normal. _(unit test; integration test)_
12. **Given** a player who returns, or a TV or a phone reloaded during the game, **When** it is back, **Then** the room is on the same level as before. _(integration test)_
13. **Given** everything sent to the TV and the phones during the game, **When** we search it, **Then** it has neither the code nor the texts of the other levels. _(integration test)_

**The Packing Room**

14. **Given** Normal, **When** the room is played, **Then** every object, text, digit and code is as before this story. _(the existing tests of the room pass unchanged in what they expect)_
15. **Given** each level, **When** it is played with the six elves, each using only the own skill, and again by 2 players, **Then** the code made of the digits found by the players opens the safe, and the room is completed.
    _(playthrough: 3 levels × 2 and 6 players)_
16. **Given** Easy, **When** any elf looks at the table, **Then** the note lists the wall with runes, the present and the shaft under the crate, and has no digit. _(unit test)_
17. **Given** Hard, **When** elves look at the objects, **Then** they see exactly the texts from "Texts"; no text names the elf or the color that can help, and no picture of one is shown. _(unit test)_
18. **Given** Hard and the Handyman on the floor, **When** somebody else looks at the conveyor, **Then** there is no digit from the code in what they see, only the decoy. Without the Handyman everybody finds the digit. _(unit test)_
19. **Given** Hard, **When** an elf stands at (5, 0), **Then** "Next to you", Action and the Magnifier mean the door, not the conveyor. **Given** Easy or Normal, **When** an elf stands at the conveyor, **Then** there is nothing to look at,
    as today. _(unit test)_
20. **Given** each level and any of the 57 choices of 2–6 elves, **When** the checks of all rooms are run, **Then** they pass: every object can be reached, nobody is sent to an elf who does not play, the digits make the code of every keypad,
    the messages are short enough, and no push of the crate makes the room impossible. _(unit tests, the existing ones run for every level)_
21. **Given** the decoys on Hard, **When** we compare them with the code, **Then** none is shown as a digit with a place, and none of these numbers is in the code. _(unit test)_

**The room file**

22. **Given** a room file without data for the levels, **When** it is played on any level, **Then** it is the same room. _(unit test)_
23. **Given** a room file with one of the mistakes from "Checks of the room file", **When** the server starts, **Then** it stops, and the error names the file, the level, the place and the problem. _(unit test for every mistake)_
24. **Given** a room defined in the test with other objects, **When** it has data for Easy and Hard, **Then** it works, and the engine names neither the Packing Room nor its objects. _(unit test)_

**The look**

25. **Given** a phone 360×640 in portrait, **When** the host's lobby is shown in either language, also with the longest names in „Czekamy na…”, **Then** everything fits without scrolling, the buttons of the levels and Start are at least
    56 px high and do not overlap, and texts are at least 16 px. _(E2E)_
26. **Given** the chosen level, **When** it is shown on the host's phone, **Then** it differs from the others not only by color. _(E2E or review)_
27. **Given** a phone 360×640, **When** any close-up of any level is shown in either language, **Then** it fits without scrolling. _(E2E, the existing test of the cards run for every level)_
28. **Given** the lobby on the TV in either language, with 0 to 6 players and each level, **When** it is shown, **Then** the level is at least 24 px high at 1280×720 and covers nothing. _(unit test of the layout or E2E; playtest)_
29. **Playtest:** **Given** the family, **When** they play Easy and then Hard, **Then** a child finishes Easy without help from adults, and on Hard the players have to talk more than on Normal.

### Checks of the room file

Each level is checked like a whole room: all checks of specs 008–011 and 014 hold on Easy, Normal and Hard, e.g. a code that is not 1 to 6 digits, a flag nobody sets, or a room that can never be completed. New ones:

- a level other than Easy and Hard (Normal is the room itself), or an unknown field,
- a difference for an object that is not in the room,
- a difference in something that has to be the same on every level: the size of the room, starting tiles, or the look and the tiles of an object.

## Texts

The names of the levels are from the glossary in the GDD. All other new texts are written by Claude.

### In `strings.ts`

| Where                           | Polish                    | English              |
| ------------------------------- | ------------------------- | -------------------- |
| buttons of the host             | Łatwy · Normalny · Trudny | Easy · Normal · Hard |
| above these buttons             | Poziom trudności          | Difficulty           |
| TV and the phones of the others | Poziom: Normalny          | Difficulty: Normal   |

### In the room file, Easy

Everything not listed is as on Normal.

| Where               | Polish                                                                               | English                                                                                                |
| ------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| table, third line   | 3. Cyfry kodu ukryć: na ścianie z runami, na dużym prezencie i w szybie pod skrzynią | 3. Hide the code digits: on the wall with runes, on the large present and in the shaft under the crate |
| runes, for Blue     | „Pierwsza cyfra to tyle, ile dni ma tydzień”                                         | “The first digit is the number of days in a week”                                                      |
| safe, for everybody | Wpisz 3 cyfry i naciśnij OK.                                                         | Type 3 digits and press OK.                                                                            |
| safe, for Purple    | Słyszysz cichy trzask zapadek. Ten sejf ma 3 cyfry.                                  | You hear a quiet click inside. This safe has 3 digits.                                                 |

The first two lines on the table stay.

### In the room file, Hard

Everything not listed is as on Normal, e.g. the titles and the texts for the elf with the skill.

| Where                          | Polish                                                                                | English                                                                                        |
| ------------------------------ | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| runes, for the others          | Ktoś z was na pewno umie to przeczytać.                                               | One of you can surely read this.                                                               |
| present, for the others        | „Paczka numer 8. Nie otwierać przed Wigilią”                                          | “Parcel number 8. Do not open before Christmas Eve”                                            |
| present, second line           | Na kokardzie coś jest, ale gołym okiem tego nie widać.                                | There is something on the bow, but you cannot see it.                                          |
| shaft, for the others          | Głowa się mieści, reszta już nie. Trzeba kogoś mniejszego.                            | Your head fits, the rest does not. It takes somebody smaller.                                  |
| crate, close-up for the others | Spod skrzyni czuć przeciąg. Trzeba kogoś silniejszego.                                | You feel a draught from under the crate. It takes somebody stronger.                           |
| crate, message after Action    | Ani drgnie.                                                                           | It won't budge.                                                                                |
| conveyor, name                 | Taśma                                                                                 | Conveyor                                                                                       |
| conveyor, title for Orange     | Pod klapką                                                                            | Under the cover                                                                                |
| conveyor, text for Orange      | Odkręcasz klapkę. Między kółkami utknęła karteczka.                                   | You unscrew the cover. A note is stuck between the wheels.                                     |
| conveyor, title for the others | Taśma numer 2                                                                         | Conveyor number 2                                                                              |
| conveyor, text for the others  | Stoi w miejscu, a pod klapką coś szeleści. Trzeba kogoś, kto zna się na mechanizmach. | It has stopped, and something rustles under the cover. It takes somebody who knows mechanisms. |
| safe, for everybody            | Wpisz 5 cyfr i naciśnij OK.                                                           | Type 5 digits and press OK.                                                                    |
| safe, for Purple               | Słyszysz cichy trzask zapadek. Ten sejf ma 5 cyfr.                                    | You hear a quiet click inside. This safe has 5 digits.                                         |

## What the TV shows

- **Lobby**: „Poziom: Normalny” as a short text in the right column, where the elves and the hint about Start are. The design of the lobby (`docs/design/01-zamknieci-w-warsztacie-pokoj-1.dc.html`, the lobby of „TV · widok wspólny · 1280×720”) has no such text,
  so its size and colors are those of the other small texts there. The exact place is decided in the plan.
- **The room**: the same picture on every level. The TV does not say where anything is hidden, and nothing new is drawn.

## What the phone shows

- **The host, after „Gotowe”**: „Poziom trudności” and three buttons in one group above Start, with the chosen one marked by a frame or a sign and by color. The look follows the switch Łatwy / Normalny / Trudny at the top of `docs/design/02-pakowalnia-wersja-docelowa.dc.html`.
- **The other ready players**: the line „Poziom: …” above the sentence about who will press Start.
- **The elf choice**: nothing new, because the list of six elves fills the screen.
- **In the room**: the close-ups of the chosen level, by elf as in the tables above. What an elf sees is still private.

## System impact

- **Protocol** (`src/shared/protocol.ts`, `PROTOCOL.md`); `v` stays `0`:
  - phone → server: a **new message** with the chosen level. Order of checks: unknown level → `badMessage`; not joined → `notAllowed`; after Start → `gameStarted`; not the host → `notAllowed`,
  - `lobbyInfo` and `phoneView` say which level is chosen. Names of the fields are decided in the plan,
  - the table of later messages in `PROTOCOL.md` has `start` with an optional `difficulty`. It is replaced by the new message, because everybody has to see the choice before Start.
- **Lobby state**: the chosen level. It stays through Start and the whole adventure, and goes back to Normal when the last seat ends.
- **Game state (`GameState`)**: whether it needs the level, or takes it from the lobby, is decided in the plan. The level of a running game cannot change.
- **Where the rules are**: making the room of a level out of the file, and all checks, are pure functions in `src/shared/rooms`. The server loads and checks all three levels of every room at the start.
- **Rooms / content**: the room file gets an optional part with the differences for Easy and Hard. The format is decided in the plan. Files without it stay valid, also the test rooms.
- **Phone**: a close-up of the conveyor is new, so its card needs colors like those of the other looks.
- **New ADR needed?** No. ADR 0004 already says that the difficulty is a parameter of a room and not a separate file. The new message changes no rule of the protocol, and there is no new dependency.

## Edge cases

- **2 vs 6 players**: the level does not depend on their number. With 2 players most skills belong to everybody, so on Hard they see fewer "not for you" texts and may never meet a decoy.
- **A player leaves or returns during the game**: the skill moves as before, and the open close-up changes by the rules of the level.
- **Two players tap a level at once** while the host is changing: only the choice of the host at that moment counts; the other one gets `notAllowed`.
- **The host's phone loses the connection**: the buttons look inactive, and nothing is sent later, as with Start.
- **The host is not ready**: they go back to the elf choice, so the buttons are not there, and the level stays.
- **Nobody is connected in the lobby, but the seats still wait**: the level stays until the last seat ends.
- **The laptop is restarted**: Normal (saving is S-41).
- **The same family plays a second level**: the digits they know are partly the same, until S-34 draws them.

## Open questions

Answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz (details in `docs/night-log/2026-12-19.md`):

- [x] **1. Where does the host choose?** On the phone, on the screen with Start, with Normal marked from the beginning. A separate screen would be one more step for every game, and the list of elves leaves no place.
- [x] **2. What is different in the Packing Room?** Easy: 3 digits, and the note says where to look. Hard: 5 digits, a task for the Handyman at the conveyor and two decoys. The crate and all skills are needed on every level, so nobody loses their task.
- [x] **3. Do the "not for you" texts on Hard still name the elf?** No, only the kind of skill. It is the simplest "fewer hints" from the GDD, and Easy and Normal keep the names and the pictures.
- [x] **4. May the map differ between levels?** No. The GDD says one room with one map, and the same places keep the rooms easy to test. Only what objects say and do is different.
- [x] **5. What happens to the level after the game?** It stays for „Zagraj jeszcze raz”, and new players after an empty lobby start with Normal.
