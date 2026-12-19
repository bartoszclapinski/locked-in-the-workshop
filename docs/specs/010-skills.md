# 010. Skills: crate, shaft, runes and UV Torch

- Story: S-09
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Date: 2026-12-19

## Goal (from the player's perspective)

As a **child** I want my elf to do something nobody else can, so that the others need me.

As a **parent** I want the room to be possible with any elves we choose, also when there are two of us or a phone goes to sleep, so that the evening
does not end in front of a crate nobody can move.

As the **host** I want all four digits of the safe code to be found by looking, pushing and talking, so that only the safe is left.

## Scope

- **The Strongman pushes the crate** with Action, one tile away from himself. Everybody sees it on the TV.
- **The shaft under the crate** can be used once the crate is off it. Tiny finds the digit 9 there with the Magnifier.
- **The Rune Reader** reads the digit 7 from the rune board, **the UV Torch** sees the digit 1 on the present. The temporary texts disappear.
- **"Not for you" at the shaft**, as at the other objects.
- **Skills without an elf**: a skill whose elf is not in the game, or is napping, belongs to everybody.
- **Engine**: objects that move, a new effect that pushes an object, and objects covered by another one.
- `PROTOCOL.md`, `ARCHITECTURE.md`, `GDD.md` (section 3 and the open question about fewer than 6 players), `content/rooms/README.md` and the README files
  of changed modules updated.

## Out of scope

- Keypad, entering the code, the open safe and door, "Room complete" (S-10). After this story all digits can be found, but the room cannot be finished.
- A task for the Handyman. In the prototype room of the design he has none; he can look at everything that needs no skill.
- An animation of Tiny in the shaft, a beam of light, the golden marker, final graphics (S-11), sounds and vibration (S-26).
- A crate pushed by two people, pulling the crate, a button that puts it back.
- Balance for 2–6 players and difficulty levels (S-18).

## Rules

### Pushing

- The Strongman stands next to the crate and presses Action. The crate moves one tile in the direction away from him; he stays where he is.
- The crate moves only onto a tile an elf could enter: inside the room, without a blocking object and without an elf. Otherwise nothing moves and he
  gets a message.
- The crate may be pushed back onto the shaft. The shaft is then covered again.
- Action still uses the first object in reach **that has rules**, in the order of the room file. The safe and the door are therefore before the crate; the table,
  the present, the runes and the shaft have no rules and never stop a push.

### A covered object

- An object is covered while a blocking object stands on its tile. It cannot be used and looked at, so "Next to you" and the Magnifier pass over it.

### Whose skill it is

- A player has the skill of the own elf, always.
- A player also has every skill whose elf is **not on the floor**: nobody has chosen it, or its player is napping. When that player returns, the skill
  belongs only to them again.
- One rule for all six skills and for both rules and close-ups, so a text never sends players to an elf who is not there.

## Acceptance criteria

**The crate**

1. **Given** the Strongman next to the crate and a free tile behind it, **When** he presses Action, **Then** the crate stands one tile further, he stays, and his
   phone says „Skrzynia przesunięta!” _(unit test for all four directions; integration test)_
2. **Given** the edge of the room, a blocking object or an elf behind the crate, **When** he presses Action, **Then** nothing moves and his phone says „Nie ma
   miejsca, żeby ją pchnąć.” _(unit test for each)_
3. **Given** a moved crate, **When** an elf walks, **Then** the new tile of the crate is blocked and the old one is free. _(unit test; integration test)_
4. **Given** a Strongman in the game, **When** any other elf presses Action at the crate, **Then** the crate stays and the phone says „Ani drgnie. Potrzebny
   Siłacz.” _(unit test for all five elves)_
5. **Given** a push, **When** I look at the TV, **Then** within 1 second the crate slides to its new tile, the old place is empty, and elves in front of the crate
   cover it while those behind it are covered. _(E2E that checks pixels of both places; playtest)_
6. **Given** a TV that was reloaded after a push, **When** it shows the room, **Then** the crate is on its current tile at once. _(integration test)_
7. **Given** Action held down or two players pushing at the same moment, **When** the requests reach the server, **Then** one press is one push, and the pushes
   are handled one after another. _(unit test)_
8. **Given** a game in which the crate was moved, **When** it ends and a new one starts, **Then** the crate is on its starting tile. _(unit test)_
9. **Given** an absent elf whose last tile is now under the crate, **When** its player returns, **Then** it stands on the nearest free tile. _(unit test)_

**The shaft**

10. **Given** the crate on the shaft, **When** any elf stands next to it, **Then** the phone shows „Skrzynia”, and nothing sent to any phone or the TV
    contains the name, the texts or the digit of the shaft. _(unit test; integration test)_
11. **Given** the crate off the shaft, **When** Tiny stands on the shaft or next to it and presses the Magnifier, **Then** only this phone shows the digit 9
    and "digit 4 of 4". _(unit test; integration test; E2E)_
12. **Given** Tiny in the game, **When** another elf uses the Magnifier there, **Then** the close-up says that only Yellow, Tiny, can get in, with his picture.
    _(unit test for all five elves)_

**Runes and torch**

13. **Given** the Rune Reader at the rune board, **When** the Magnifier is pressed, **Then** only this phone shows the digit 7 and "digit 2 of 4". _(unit test; E2E)_
14. **Given** the UV Torch next to the present, **When** the Magnifier is pressed, **Then** only this phone shows the digit 1 and "digit 3 of 4". _(unit test; E2E)_
15. **Given** any of the four digits on a phone, **When** we look at everything sent to the TV and to the phones that have not opened it, **Then** the digit and its
    texts are not there. _(integration test)_

**Skills without an elf**

16. **Given** a game without the Strongman, **When** any player presses Action next to the crate, **Then** it moves. _(unit test)_
17. **Given** a game without Tiny, the Rune Reader or the UV Torch, **When** any player uses the Magnifier at the place of the missing elf, **Then** this phone
    shows the digit. _(unit test for each)_
18. **Given** any choice of 2–6 elves, **When** they play, **Then** the crate can be moved off the shaft and every digit can be opened by somebody.
    _(unit test over all 57 choices)_
19. **Given** a napping elf, **When** another player uses its skill, **Then** it works. **When** its player returns, **Then** it works only for the returned player,
    and a close-up that is still open on another phone changes to "not for you". _(unit test; integration test)_
20. **Given** any players on the floor, **When** a phone shows a close-up with a helper, **Then** the helper is another elf who is on the floor. _(unit test over all
    rooms and all choices of elves)_

**Open close-ups**

21. **Given** an open close-up of the crate or the shaft, **When** the crate is pushed so that this object can no longer be used from the tile of the looking
    elf, **Then** the close-up closes, and the magnifier above this elf disappears. Other open close-ups stay. _(unit test)_
22. **Given** elves near the crate, **When** it is pushed, **Then** "Next to you" is right on every phone, and only phones on which something changed get a message.
    _(integration test)_

**No dead ends**

23. **Given** any tile the crate can be pushed to, **When** no elf stands still in the way, **Then** the floor is in one piece and every object except a covered one
    can be used from at least one tile. _(unit test that tries all pushes)_
24. **Given** the whole room, **When** the steps of the design are played in order, with the six elves and again with only the Handyman and the Keen Ear, **Then**
    the digits 4, 7, 1 and 9 have been found at places 1–4. _(playthrough of the room)_

**Room file and look**

25. **Given** a room file with one of the mistakes from the list "Checks of the room file", **When** it is loaded, **Then** the server does not start, and the error
    names the file, the place and the problem. _(unit test for every mistake)_
26. **Given** a room defined in the test with another object that can be pushed and another skill, **When** it is played, **Then** it works, and the engine names
    neither the crate nor the Strongman. _(unit test)_
27. **Given** a phone 360×640 in portrait, **When** any new close-up, name or message is shown in either language, **Then** it meets criterion 23 of spec 009.
    _(E2E over all close-ups)_

### Checks of the room file

- a pushing effect without a text for a blocked way, or with that text in only one language,
- a pushing effect on an object that does not block, has more than one tile, or has its own list of tiles to use it from (they would not move with it),
- an unknown field, as in spec 008.

## Texts

Polish texts are from file 01 of the design; the English ones are translations. " · " separates lines.

### Close-ups

| Object     | Name (pl / en)                        | Who    | Title (pl / en)               | Text (pl)                                                                                  | Text (en)                                                                      | Extra          |
| ---------- | ------------------------------------- | ------ | ----------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ | -------------- |
| rune board | as before                             | Blue   | Runy elfów / Elf runes        | „Druga cyfra to tyle, ile dni ma tydzień”                                                  | “The second digit is the number of days in a week”                             | digit 7, 2 / 4 |
| present    | as before                             | Green  | Latarka UV / UV Torch         | Na kokardzie coś świeci pod lampą                                                          | Something on the bow glows under the lamp                                      | digit 1, 3 / 4 |
| shaft      | Szyb wentylacyjny / Ventilation shaft | Yellow | W szybie / In the shaft       | Między kurzem leży zwinięta karteczka                                                      | A rolled-up note lies in the dust                                              | digit 9, 4 / 4 |
|            |                                       | others | Za wąsko / Too narrow         | Głowa się mieści, reszta już nie. Do szybu wejdzie tylko Żółty, czyli Mały.                | Your head fits, the rest does not. Only Yellow, Tiny, can get into the shaft.  | helper: Yellow |
| crate      | as before                             | Red    | Ciężka skrzynia / Heavy crate | Dla ciebie to nie problem. Stań z boku i naciśnij Akcję, a pchniesz ją w przeciwną stronę. | No problem for you. Stand beside it and press Action to push it the other way. |                |

"Who" means everybody who has this skill according to the rules above. All other close-ups of spec 009 stay.

### Messages after Action at the crate

| When               | Polish                          | English                                 |
| ------------------ | ------------------------------- | --------------------------------------- |
| it has moved       | Skrzynia przesunięta!           | The crate has moved!                    |
| the way is blocked | Nie ma miejsca, żeby ją pchnąć. | There is no room to push it.            |
| without the skill  | Ani drgnie. Potrzebny Siłacz.   | It won't budge. You need the Strongman. |

## What the TV shows

Reference: `docs/design/01-zamknieci-w-warsztacie-pokoj-1.dc.html`, screen „TV · widok wspólny · 1280×720”, function `scene()`.

- The crate on its current tile. It slides like an elf that takes a step, in the same time.
- The shaft on the floor, seen as soon as the crate is off it.
- Who pushes is seen only from where the elf stands. Digits, close-ups and messages are never on the TV. The small magnifier above a looking elf stays.

## What the phone shows

Reference: the same file, the phone next to the TV (`vRunyOk`, `vUvOk`, `vSzybOk`, `vSzybNo`, `vCrateOk`).

- **Red**: pushing with Action, and the close-up that explains it. **Blue**, **Green**, **Yellow**: their own digit. **Orange** and **Purple**: nothing new.
- **Colors of the cards** from the design: the torch has a dark violet card with a glowing green digit, the shaft a dark gray one with the digit on a piece of
  paper. The runes keep the brown card.
- **Private**: the digits and messages. Players have to say them aloud.
- The pad does not announce a taken-over skill. A player discovers it at the object, where the phone shows the secret instead of "not for you".

## System impact

- **Protocol** (`src/shared/protocol.ts`, `PROTOCOL.md`): no new message and no new field; `v` stays `0`.
  - `objects[].tiles` in `tvView` are the current tiles,
  - after an `action` the TV and other phones also get their view if it has changed. The general rule stays; the sentence about "only `phoneView`" is corrected.
- **Game state (`GameState`)**: the current tile of objects that have been moved. The room file keeps the starting tiles.
- **Where the rules are**: pushing, covering and whose skill it is in `src/shared`. The phone and the TV compute none of them.
- **Rooms / content**: one new effect type; `packing-room-v1.json` gets the texts from the tables and now holds all four digits. `tvView` keeps picking its
  fields one by one.
- **The TV canvas** must draw moved furniture again (N3 of review 008).
- **Existing tests**: where a test expects "not for you", its game now needs the elf with that skill on the floor, also the Keen Ear at the safe (criterion 11 of spec
  009). Tests of the temporary texts get the new ones. No expectation gets weaker.
- **New ADR needed?** No. ADR 0004 says that rooms have effects and that a new block type comes with a spec and a test.

## Edge cases

- **2 players**: with the Handyman and the Keen Ear everybody can do everything the room needs. There are fewer secrets, but each digit is still only on one phone.
- **A phone that loses the connection for a second**: its skill is free for this second, so an open "not for you" may show the digit for a moment. Accepted: a
  revealed digit spoils little, a missing skill would stop the game.
- **The player who pushes in place of a napping Strongman**: the crate stays where it is after he returns.
- **The crate in a corner or at a wall**: it may get stuck in (0, 1), (0, 6), (7, 1) and (7, 6). A quick script tried all 45 tiles the crate can reach: the floor never splits,
  and everything can still be used. At (7, 1) the safe can be used only from (6, 0), at (0, 2) and (0, 3) the runes from one tile. Criterion 23 turns this into a test.
- **An elf in a narrow place**: together with the crate, one standing elf can close the way to others. That player can step away; a napping elf is not on the floor.
- **The crate next to the table or the present**: "Next to you" names the table, while Action pushes the crate. Accepted, because otherwise the crate could
  not be pushed from there.
- **The Strongman at (7, 1), (5, 0) or (6, 0)**: Action belongs to the safe or the door, so he cannot push from there. The script counted with this.
- **A quick second press after a push**: the crate is out of reach, so the phone shows the general message.
- **A crate pushed onto the shaft while Tiny is looking**: the close-up closes. While an elf stands on the shaft, the crate cannot be pushed there.

## Open questions

Answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz (details in `docs/night-log/2026-12-18.md`):

- [x] **1. What happens to a skill nobody has chosen?** Everybody has it. Any choice of elves can then finish the room, no text has to be changed for a
      substitute, and S-18 can still replace it with something finer.
- [x] **2. And when the elf is napping?** The same, until its player returns. A flat battery must not end the evening.
- [x] **3. How does Tiny enter the shaft: with the Magnifier or with Action?** With the Magnifier, as in the design. His elf does not disappear into the shaft; Action there
      answers „Tu nic nie da się zrobić. Spróbuj Lupy.”
- [x] **4. Can the crate be pushed everywhere, also back onto the shaft?** Yes, as in the design. It never makes the room impossible.
- [x] **5. Does the Handyman get a task?** No. The design has none in this room, and a new puzzle is a decision for Bartosz.
