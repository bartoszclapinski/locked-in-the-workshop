# 028. Room 5: Letter Sorting Room

- Story: S-42
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Date: 2026-12-20

> **Spoilers.** Bartosz plays this room, too. "The room (spoilers)", "Acceptance criteria", "Texts (spoilers)" and "Edge cases" give the solution away. The other sections, "Open questions" and the night log do not.

## Goal (from the player's perspective)

As a **child** I want to look for a lost letter to Santa among many drawers, so that finding it feels like a treasure hunt.

As a **parent** I want everybody to know a different piece of where the letter is, so that we only find it quickly when we talk.

As the **host** I want a room that works differently from the four before it, so that the first floor stays fresh.

## Scope

- **The Letter Sorting Room** („Sortownia listów”): a new room file `content/rooms/letter-sorting-room.json`, 14×10 tiles, on Easy, Normal and Hard.
- **The fifth place in the adventure**, on the first floor after the Boiler Room and before Santa's Bedroom.
- **A new look `drawers`**: a cabinet of drawers for letters, one tile, standing at a wall, with a plate and its sign. It has an open shape (`openWhen`): one drawer pulled out with a white letter in it. Its signs: `star`, `bell`, `heart`, `moon`, `mitten`, `snowflake`, `sun` and `drop`; `mitten` and `snowflake` are new shapes, the others look like the signs of the valves and the reindeer.
- A color of the digit on the card of `drawers` (`--digit`), because its close-up shows a digit.
- Playthroughs on every level with 2 to 6 players, and an E2E scenario.
- The tests that play or list the whole adventure get the new room, without losing what they check.
- `GDD.md` (glossary, a short entry about the room without its solution), `PROTOCOL.md`, `content/rooms/README.md` and the README files of changed modules updated.

## Out of scope

- The sorting room of the large level (S-23): the lift, the route map and the letter for the stable.
- New effects or conditions of the room engine. The room uses only what exists: objects, close-ups, flags, a group of plates and a drawn code.
- Carried letters, a moving conveyor, letters flying through tubes, sounds (S-26).
- Another right drawer on each level or in each game; other random things than the code.

## The room (spoilers)

**Main idea:** the search. A letter to Santa is lost in one of eight drawers. Everybody sees the drawers on the TV, and three players each know one thing about the right one. Only together they point at exactly one drawer.

It differs from the rooms before: nothing is carried (rooms 2, 3 and 10), nothing has an order (room 3) and nothing is set and taken back (room 4). It is a "who is it?" game played on the wall.

### The map

`x` grows to the right and down on the TV, `y` to the left and down. `.` is free floor, `s` a starting tile, `1`–`3` plates in the order of shining.

```
      x 0 1 2 3 4 5 6 7 8 9 10 11 12 13
y 0     . . A B C D . . . . E  E  .  .
y 1     . . . . . . . . . . .  .  .  .
y 2     R . . . . . . . . . .  .  .  .
y 3     R . . . . . . . 1 . .  .  T  .
y 4     F . . . . . . . . . .  .  .  .
y 5     G . . M M M . . . 2 .  .  .  .
y 6     H . . . . . . . . . .  .  .  .
y 7     J . . . . . . . 3 . .  K  K  .
y 8     . . s s s . . . . . .  .  V  .
y 9     . . s s s . C . . . .  .  .  .
```

| Object      | Look           | Tiles                              | Used from                         |
| ----------- | -------------- | ---------------------------------- | --------------------------------- |
| `door`      | `door`         | E (10, 0), (11, 0), does not block | its own tiles                     |
| `runes`     | `runeBoard`    | R (0, 2), (0, 3), does not block   | its own tiles                     |
| `star`      | `drawers`, new | A (2, 0)                           | the tile in front of it           |
| `bell`      | `drawers`      | B (3, 0)                           | the tile in front of it           |
| `heart`     | `drawers`      | C (4, 0)                           | the tile in front of it           |
| `moon`      | `drawers`      | D (5, 0)                           | the tile in front of it           |
| `mitten`    | `drawers`      | F (0, 4)                           | the tile in front of it           |
| `snowflake` | `drawers`      | G (0, 5)                           | the tile in front of it           |
| `sun`       | `drawers`      | H (0, 6)                           | the tile in front of it           |
| `drop`      | `drawers`      | J (0, 7)                           | the tile in front of it           |
| `machine`   | `conveyor`     | M (3, 5), (4, 5), (5, 5)           | the tiles next to it              |
| `tree`      | `tree`         | T (12, 3)                          | the tiles next to it              |
| `table`     | `table`        | K (11, 7), (12, 7)                 | the tiles next to it              |
| `chute`     | `shaft`        | V (12, 8), does not block          | its tile and the tiles next to it |
| `crate`     | `crate`        | C (6, 9)                           | the tiles next to it              |

- Each `drawers` object has the `sign` of its id. "The tile in front of it" is (x, 1) on the wall with the door and (1, y) on the wall with the runes.
- Two **rows** of four drawers: on the wall with the door star, bell, heart, moon; on the wall with the runes mitten, snowflake, sun, drop. The ends of the rows are star, moon, mitten and drop.
- Starting tiles: Strongman (2, 8), Handyman (3, 8), Tiny (4, 8), UV Torch (2, 9), Rune Reader (3, 9), Keen Ear (4, 9).
- Plates: (8, 3), (9, 5), (8, 7), group `pedals`, flag `machineOn`.
- `tileWidth` is 72, as in rooms 2–4. Nothing can be pushed, and there are no items.
- The plan may move a tile when a check of `content/rooms` asks for it (corners, plates next to close-ups), without changing the rows of drawers.

### The way to the exit

1. **The pedals.** The sorting machine starts when enough elves hold the pedals together (flag `machineOn`). Then the door works, and on Normal and Hard the counter of the machine shows a digit.
2. **The clues.** The Rune Reader at the runes, the Keen Ear at the tree (a sparrow chirps) and the UV Torch at the table (invisible ink) each know one thing about the right drawer.
3. **The drawer.** Action at a drawer opens it. The right one is the **snowflake**: it sets `letterFound`, stays open, and its close-up shows the letter with a digit, for everybody. A wrong drawer only gives a message and costs nothing.
4. **The other digits** are under the crate (Strongman), in the chute (Tiny), on the counter of the running machine (Handyman, Normal and Hard) and on the runes after the letter is found (Rune Reader, Hard).
5. **The door** is a part of the machine. Without `machineOn` it only gives a message; with it there is a keypad, and the right code opens it (flag `doorOpen`). One elf goes out.

**The clues**

| Who, where             | Easy                                | Normal                                       | Hard                                                |
| ---------------------- | ----------------------------------- | -------------------------------------------- | --------------------------------------------------- |
| Rune Reader, the runes | it is the drawer with the snowflake | the star, the moon, the snowflake or the sun | it hangs right next to the sun or next to the heart |
| Keen Ear, the tree     | it is on the wall with the runes    | it is not on the wall with the door          | it is not on the wall with the door                 |
| UV Torch, the table    | it is not the sun                   | not the sun, not the heart, not the bell     | it is not at the end of a row                       |

On Normal and Hard exactly one of the eight drawers fits all three clues, and without any one of them at least two do:

- Normal: all three → snowflake; without the runes → mitten, snowflake, drop; without the tree → star, snowflake, moon; without the table → snowflake, sun.
- Hard: all three → snowflake; without the runes → snowflake, sun; without the tree → bell, snowflake; without the table → snowflake, drop.
- Easy: the runes alone name the drawer; the others confirm it.

**The digits**

| Digit | Where, who                                    | When          | Easy | Normal | Hard |
| ----- | --------------------------------------------- | ------------- | ---- | ------ | ---- |
| 1     | the letter in the snowflake drawer, everybody | `letterFound` | yes  | yes    | yes  |
| 2     | under the crate, Strongman                    | any time      | yes  | yes    | yes  |
| 3     | in the chute, Tiny                            | any time      | yes  | yes    | yes  |
| 4     | the counter of the machine, Handyman          | `machineOn`   | –    | yes    | yes  |
| 5     | the runes, Rune Reader                        | `letterFound` | –    | –      | yes  |

The usual rule holds: the skill of an elf who is not on the floor belongs to everybody. Every object has at most one skill whose clue and digit could be shown at the same moment, so a shared skill never hides another one (the runes show the clue before the letter is found and the digit after it).

### The levels

|                          | Easy                                            | Normal                        | Hard                                        |
| ------------------------ | ----------------------------------------------- | ----------------------------- | ------------------------------------------- |
| Pedals                   | 2 plates, hold 2 seconds                        | 2 or 3 plates, hold 3 seconds | 2 or 3 plates, stepped on within one second |
| Clues about the drawer   | the runes name it                               | have to be combined           | have to be thought through                  |
| Code, drawn at the start | 3 digits                                        | 4 digits                      | 5 digits, never a 7                         |
| Hints                    | the keypad and a wrong drawer say where to look | –                             | "not for you" without names                 |
| Decoy number             | –                                               | –                             | the 7 in the letter („I am 7 years old”)    |

`needed` of the pedals: Easy 2 for every number of elves; Normal and Hard `{ 2: 2, 3: 2, 4: 3, 5: 3, 6: 3 }`, as `content/rooms/README.md` recommends.

## Acceptance criteria

**The adventure**

1. **Given** the adventure of the family, **When** it is read, **Then** the first floor has the Boiler Room and then the Letter Sorting Room, and the attic Santa's Bedroom. _(unit test)_
2. **Given** the completed Boiler Room, **When** the host presses „Następny pokój”, **Then** the map shows six names, and after the walk the Letter Sorting Room opens with the same elves and level. After it the bedroom opens in the same way. _(integration test; E2E)_
3. **Given** a game saved after the Boiler Room or after the Letter Sorting Room, **When** it is resumed, **Then** the right next room opens. _(the existing tests of S-41 with the new list)_

**The drawers**

4. **Given** a room file with a `drawers` object, **When** it is read, **Then** it needs one of the eight signs, may have `openWhen`, and a wrong sign is refused with the place. _(unit test)_
5. **Given** each level and each of the eight drawers, **When** an elf presses Action in front of it before the letter is found, **Then** only the snowflake sets `letterFound` and opens its close-up; every other drawer gives the same message and changes nothing. _(unit test)_
6. **Given** the letter is found, **When** an elf presses Action at any drawer, **Then** the snowflake opens its close-up again and the others give a message; nothing else changes. _(unit test)_
7. **Given** Normal and Hard, **When** the three clues are compared with the eight drawers by their sign, row and place in the row, **Then** exactly one fits, and without any one clue at least two do. On Easy the clue of the Rune Reader names the snowflake. _(unit test of the table of clues, with the texts read by the reviewer)_

**The room**

8. **Given** each level and 2, 3, 4, 5 and 6 players with several seeds, **When** they play by real steps, each using only the skills they have, and read clues and digits from their own phones, **Then** they complete the room. _(playthrough)_
9. **Given** each level and any of the 57 choices of 2–6 elves, **When** the checks of all rooms are run, **Then** they pass. _(the existing tests of `content/rooms`)_
10. **Given** each object, state and level, **When** every elf looks at it, **Then** only the elf of the tables above sees the clue or the digit, or everybody if this elf is not on the floor; the letter is seen by everybody. _(unit test)_
11. **Given** no `machineOn`, **When** an elf uses the door, **Then** there is no keypad and a message comes. **Given** `machineOn`, **Then** the keypad opens, and after the right code Action completes the room. _(unit test)_
12. **Given** the pedals of each level, **When** too few elves stand on them, or they come too late on Hard, **Then** the machine does not start; with enough of them it starts and stays on. _(unit test)_
13. **Given** Hard, **When** we read all "not for you" texts, **Then** none names an elf or a color of an elf, and none has a picture of one. No code has a 7. _(unit test)_
14. **Given** a text changed on Normal, **When** a copy of it on Easy or Hard is forgotten, **Then** a test of the room finds it. _(unit test)_

**The screens**

15. **Given** the room, **When** the TV shows it, **Then** the eight drawers stand at their walls, each with its own sign, and the eight signs have different shapes, not only different colors. The snowflake drawer is drawn open after the letter is found. _(unit test of the shapes; playtest for the look)_
16. **Given** a phone 360×640, **When** any close-up of the room or the keypad is shown in either language, **Then** it fits without scrolling, and the digit of the letter can be read on its card. _(E2E)_
17. **Given** everything sent during a game in this room, **When** we search it, **Then** the TV gets no clue, digit or code, nor which drawer is right before it is opened, and a phone gets a clue only while its elf looks at it. _(integration test)_
18. **Given** 1 TV and 2 phones, **When** the players go through the whole room on Easy, **Then** the room is completed, and the game goes on to the bedroom. _(E2E)_

**Playtest**

19. **Playtest:** **Given** the family on Normal with 3–4 players, **When** nobody explains the room, **Then** it takes 5–10 minutes, and the players find the drawer by talking rather than by opening all of them.
20. **Playtest:** from the sofa the eight signs can be told apart, and everybody understands "the wall with the door" and "the wall with the runes".

## What the TV shows

- **The room** as the rooms before, 14×10 tiles of 72 px, with the HUD of S-11 (no safe pill, because there is no safe).
- **A cabinet of drawers** (`drawers`) is new: a wooden cabinet a little higher than an elf, with three rows of small drawers and a cream plate with its sign at the top. Open, one drawer is pulled out with a white letter in it. The style follows the shelves with drawers of `docs/design/03-noc-przed-wigilia-duzy-poziom.dc.html` (the sorting room wing), simplified to one cabinet per tile.
- **The signs**: star, moon, heart, sun and drop as on the valves, bell as on the reindeer; mitten and snowflake are new. On the plate they are dark on cream, so that they differ by shape.
- **The sorting machine** is a `conveyor`, the tree has its baubles, the table, the crate and the chute look as in the rooms before. The pedals are pressure plates as in rooms 2 and 10.
- The TV does not show which drawer is right before it is opened, and it shows no letters on the floor.

## What the phone shows

- Close-ups, the keypad, messages and the cards of the plates as before. What each elf sees is in "The room (spoilers)"; the words are in "Texts".
- The open letter is a card of the look `drawers`: cream paper with dark text and a digit in its own color.

## Texts (spoilers)

Written by Claude. A line break in a close-up is „/”. The plan may shorten a text that does not fit, without changing what it says. All texts are in the room file.

**Names and messages**

| What                           | Polish                                                                                           | English                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Room                           | Sortownia listów                                                                                 | Letter Sorting Room                                                          |
| `door`                         | Drzwi sortowni                                                                                   | Sorting room door                                                            |
| `runes`                        | Ściana z runami                                                                                  | Wall with runes                                                              |
| `star` … `drop`                | Szuflada z gwiazdką / dzwonkiem / sercem / księżycem / rękawiczką / śnieżynką / słońcem / kroplą | Drawer with the star / bell / heart / moon / mitten / snowflake / sun / drop |
| `machine`                      | Sortownica                                                                                       | Sorting machine                                                              |
| `tree`                         | Choinka z wróbelkiem                                                                             | Tree with a sparrow                                                          |
| `table`                        | Stół z kopertami                                                                                 | Table with envelopes                                                         |
| `chute`                        | Zsyp na listy                                                                                    | Letter chute                                                                 |
| `crate`                        | Skrzynia z listami                                                                               | Crate of letters                                                             |
| Pedals, message                | Sortownica ruszyła! Drzwi działają.                                                              | The sorting machine is running! The door works.                              |
| Right drawer                   | Jest! List do Mikołaja!                                                                          | Here it is! The letter to Santa!                                             |
| Wrong drawer                   | Same rysunki bałwanków. To nie ta szuflada.                                                      | Only drawings of snowmen. Not this drawer.                                   |
| Wrong drawer, Easy             | To nie ta. Runy wiedzą, która szuflada.                                                          | Not this one. The runes know which drawer.                                   |
| Any other drawer, letter found | List już znaleziony. Teraz drzwi!                                                                | The letter is found. Now the door!                                           |
| Door, machine off              | Drzwi są częścią sortownicy. Najpierw pedały!                                                    | The door is part of the machine. Pedals first!                               |
| Right code                     | Klik! Drzwi otwarte!                                                                             | Click! The door is open!                                                     |
| Room completed                 | Listy posortowane, Mikołaj je przeczyta!                                                         | Letters sorted, Santa will read them!                                        |

**Close-ups.** "Others" is what players without the skill see. On Easy and Normal it has a picture of the elf.

| Object, state, who                | Title PL / EN                           | Lines PL                                                                  | Lines EN                                                                                |
| --------------------------------- | --------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `runes`, Rune Reader, Easy        | Runy elfów / Elf runes                  | „List leży w szufladzie / ze śnieżynką.”                                  | “The letter is in the drawer / with the snowflake.”                                     |
| `runes`, Rune Reader              | Runy elfów / Elf runes                  | „Szukaj gwiazdki, księżyca, / śnieżynki albo słońca.”                     | “Look for the star, the moon, / the snowflake or the sun.”                              |
| `runes`, Rune Reader, Hard        | Runy elfów / Elf runes                  | „Wisi tuż obok słońca / albo tuż obok serca.”                             | “It hangs right next to the sun / or right next to the heart.”                          |
| `runes`, found, Rune Reader, Hard | Nowe runy / New runes                   | Runy się zmieniły: / to cyfra                                             | The runes have changed: / it is a digit                                                 |
| `runes`, others                   | Dziwne znaki / Strange signs            | Runy przeczyta tylko Niebieski, czyli Tłumacz run.                        | Only Blue, the Rune Reader, can read the runes.                                         |
| `runes`, others, Hard             | Dziwne znaki / Strange signs            | Ktoś musi znać stare pismo elfów.                                         | Somebody has to know the old elf writing.                                               |
| `tree`, Keen Ear, Easy            | Wróbelek / The sparrow                  | Wróbel ćwierka: / „Na ścianie z runami!”                                  | The sparrow chirps: / “On the wall with the runes!”                                     |
| `tree`, Keen Ear                  | Wróbelek / The sparrow                  | Wróbel ćwierka: / „Nie na ścianie z drzwiami!”                            | The sparrow chirps: / “Not on the wall with the door!”                                  |
| `tree`, others                    | Choinka / The tree                      | Ktoś tu ćwierka. Zrozumie to tylko Fioletowy, czyli Słuch.                | Something is chirping. Only Purple, the Keen Ear, can make it out.                      |
| `tree`, others, Hard              | Choinka / The tree                      | Ktoś tu ćwierka. Trzeba bardzo dobrego ucha.                              | Something is chirping. It takes a very good ear.                                        |
| `table`, UV Torch, Easy           | Latarka UV / UV Torch                   | Świeci napis: / „Nie słońce.”                                             | A sign glows: / “Not the sun.”                                                          |
| `table`, UV Torch                 | Latarka UV / UV Torch                   | Świeci napis: / „Nie słońce, nie serce, nie dzwonek.”                     | A sign glows: / “Not the sun, not the heart, not the bell.”                             |
| `table`, UV Torch, Hard           | Latarka UV / UV Torch                   | Świeci napis: / „Nie na końcu rzędu.”                                     | A sign glows: / “Not at the end of a row.”                                              |
| `table`, others                   | Stół z kopertami / Table with envelopes | Jest tu niewidzialny napis. Przeczyta go tylko Zielony, czyli Latarka UV. | There is an invisible sign here. Only Green, the UV Torch, can read it.                 |
| `table`, others, Hard             | Stół z kopertami / Table with envelopes | Coś tu napisano, ale w zwykłym świetle tego nie widać.                    | Something is written here, but ordinary light does not show it.                         |
| a drawer, closed, all             | the name of the drawer                  | Pełna listów. / Akcja ją otworzy.                                         | Full of letters. / Action opens it.                                                     |
| `snowflake`, found, all           | List do Mikołaja / Letter to Santa      | „Kochany Mikołaju! / Proszę o sanki.” / to cyfra                          | “Dear Santa! / Please bring me a sledge.” / it is a digit                               |
| `snowflake`, found, all, Hard     | List do Mikołaja / Letter to Santa      | „Kochany Mikołaju! Mam 7 lat. / Proszę o sanki.” / to cyfra               | “Dear Santa! I am 7 years old. / Please bring me a sledge.” / it is a digit             |
| `machine`, on, Handyman           | Licznik listów / Letter counter         | Licznik pokazuje cyfrę                                                    | The counter shows a digit                                                               |
| `machine`, on, others             | Sortownica / Sorting machine            | Licznik się zaciął. Naprawi go tylko Pomarańczowy, czyli Złota rączka.    | The counter is stuck. Only Orange, the Handyman, can fix it.                            |
| `machine`, on, others, Hard       | Sortownica / Sorting machine            | Licznik się zaciął. Musi go obejrzeć ktoś, kto umie naprawiać.            | The counter is stuck. Somebody who can repair things must look.                         |
| `machine`, on, all, Easy          | Sortownica / Sorting machine            | Maszyna szumi. / Drzwi już działają.                                      | The machine is humming. / The door works now.                                           |
| `machine`, off, all               | Sortownica / Sorting machine            | Maszyna stoi. / Ruszy, gdy elfy nacisną pedały.                           | The machine is still. / It starts when elves press the pedals.                          |
| `crate`, Strongman                | Pod skrzynią / Under the crate          | Na podłodze ktoś zgubił cyfrę                                             | Somebody has lost a digit on the floor                                                  |
| `crate`, others                   | Ciężka skrzynia / Heavy crate           | Podniesie ją tylko Czerwony, czyli Siłacz.                                | Only Red, the Strongman, can lift it.                                                   |
| `crate`, others, Hard             | Ciężka skrzynia / Heavy crate           | Trzeba kogoś naprawdę silnego.                                            | It takes somebody really strong.                                                        |
| `chute`, Tiny                     | W zsypie / In the chute                 | Na ściance zsypu jest cyfra                                               | There is a digit on the wall of the chute                                               |
| `chute`, others                   | Za wąsko / Too narrow                   | Wciśnie się tam tylko Żółty, czyli Mały.                                  | Only Yellow, Tiny, can squeeze in.                                                      |
| `chute`, others, Hard             | Za wąsko / Too narrow                   | Trzeba się tam wcisnąć.                                                   | Somebody has to squeeze in.                                                             |
| `door`, machine off               | Drzwi sortowni / Sorting room door      | Drzwi stoją. / Najpierw musi ruszyć sortownica.                           | The door does not move. / The sorting machine has to start first.                       |
| `door`, machine on, keypad        | Drzwi sortowni / Sorting room door      | Wpisz 4 cyfry i naciśnij OK.                                              | Type 4 digits and press OK.                                                             |
| `door`, machine on, keypad, Easy  | Drzwi sortowni / Sorting room door      | Wpisz 3 cyfry i naciśnij OK. / Są w liście, pod skrzynią i w zsypie.      | Type 3 digits and press OK. / They are in the letter, under the crate and in the chute. |
| `door`, machine on, keypad, Hard  | Drzwi sortowni / Sorting room door      | Wpisz 5 cyfr i naciśnij OK.                                               | Type 5 digits and press OK.                                                             |
| `door`, open                      | Drzwi otwarte / The door is open        | Naciśnij Akcję, żeby wyjść z sortowni.                                    | Press Action to leave the sorting room.                                                 |

"to cyfra" / "it is a digit" stands for the digit card, which the phone draws by itself with „cyfra 1 z 4”; the plan writes a fitting last line.

## System impact

- **Protocol**: no new messages, so `v` stays `0`. Looks get `drawers`, and an object with a sign may be a cabinet of drawers with one of eight signs. `PROTOCOL.md` is updated.
- **Game state (`GameState`)**: no new field.
- **Rooms**: `drawers` joins the looks with `sign` and with `openWhen`, and its card gets a digit color. Nothing else in the engine changes.
- **Rooms / content**: the new room file with its tests, and its entry on the first floor of `content/adventure.json`. The files of other rooms do not change.
- **Tests**: those that play, save or list the whole adventure get the new room. The E2E tests of the whole adventure are already long; the plan should keep them under their time limits, e.g. by starting from a saved game.
- **New ADR needed?** No. ADR 0004 already says that rooms are data. There is no new dependency.

## Edge cases

- **2 players**: both stand on the two pedals together, then both are free; all clues and digits belong to them, because the other four skills belong to everybody.
- **6 players**: three hold the pedals while three read the clues, so everybody has something to do at once.
- **The drawer is guessed**: possible with up to eight tries, each with a walk. Accepted, because a mistake costs nothing in any room; reading three clues is quicker. The digits still need the skills and the pedals.
- **Two elves open drawers at once**: each gets the message of its own drawer; the snowflake sets the flag once.
- **The letter is found before the machine runs, or the other way round**: both orders work; only the door needs the machine.
- **A player disappears on a pedal**: fewer plates are needed, as in every room with plates. What is done stays done.
- **A player disappears while reading the letter**: the letter can be read by everybody, again and again.
- **A second game**: the code is new, the right drawer is the same (question 3).
- **The server restarts**: the game resumes before this room or the next one (S-41).

## Open questions

Answered by Claude in night mode on 2026-12-20, to be confirmed by Bartosz (details in `docs/night-log/2026-12-20.md`):

- [x] **1. What is the main idea of the room?** A search among eight drawers, in which three players each know one thing about the right one. It follows the sorting room of design file 03 („Regały z szufladami…”), and nothing is carried, because rooms 2, 3 and 10 already carry.
- [x] **2. Does opening a wrong drawer cost anything?** No. A mistake costs nothing in any room; eight walks are slower than three clues.
- [x] **3. Is the right drawer drawn at random, or different on each level?** No, the same snowflake, as the valves of room 4. Only the code is drawn. A drawn drawer would need a new kind of randomness in the engine.
- [x] **4. Does the door need the machine?** Yes. Otherwise the pedals would be needed on Normal and Hard only for one digit, and on Easy for nothing.
- [x] **5. Who reads the found letter?** Everybody. Finding it is the reward of the whole group, and it keeps the letter readable when a player disappears.
