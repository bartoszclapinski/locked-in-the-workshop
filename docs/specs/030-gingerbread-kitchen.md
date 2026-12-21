# 030. Room 7: Gingerbread Kitchen

- Story: S-44
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-21) – to be confirmed by Bartosz
- Date: 2026-12-21

> **Changed later.** [Spec 034](034-three-weak-points.md) marked the rows on the floor, and made a quick second Action of the same player do nothing, so what "Edge cases" says about double taps is no longer true. The texts here stay as they were.

> **Spoilers.** Bartosz plays this room, too. "The room (spoilers)", "Acceptance criteria", "Texts (spoilers)" and "Edge cases" give the solution away. The other sections, "Open questions" and the night log do not.

## Goal (from the player's perspective)

As a **child** I want to walk on a giant baking tray and decorate gingerbread, so that everybody sees on the TV what I have made.

As a **parent** I want everybody to know a different piece of the recipe, so that we have to put it together aloud.

As the **host** I want a cheerful room at the start of the second floor, where a mistake is only a bit of icing.

## Scope

- **The Gingerbread Kitchen** („Piernikowa kuchnia”): a new room file `content/rooms/gingerbread-kitchen.json`, 14×10 tiles, on Easy, Normal and Hard.
- **The seventh place in the adventure**, on a new floor, the second one („Drugie piętro”), after the Toy Workshop and before Santa's Bedroom. The map then has four floors, the most that it allows.
- **A new look `cookie`**: a big gingerbread flat on the floor, one tile. Its sign is its shape: `star`, `heart` or `moon`. It has an open shape (`openWhen`): it has icing.
- Playthroughs on every level with 2 to 6 players, and an E2E scenario.
- The tests that play, save or list the whole adventure get the new room, without losing what they check.
- `GDD.md` (glossary, a short entry about the room without its solution), `PROTOCOL.md`, `content/rooms/README.md` and the README files of changed modules updated.

## Out of scope

- New effects or conditions of the room engine. The room uses only rules, flags that are set and taken back, close-ups and a drawn code.
- A pattern drawn at random, a time limit, burnt gingerbread, several colors of icing, pictures in a close-up.
- Carried items, pressure plates and pushed objects in this room.
- A new drawing of the oven: it uses the look `boiler`.

## The room (spoilers)

**Main idea:** the picture. Twelve big cookies lie on the floor as a tray of three shapes and four rows. Some of them get icing, and three players each know a part of the pattern. The group makes the picture together, walking on it, and sees it grow on the TV.

The nearest older room is room 4: there, too, things are switched on and off, and a lever tests them. Here the clues are about places in a picture, not about single things: shapes, rows and counting. Nothing is carried (rooms 2, 3 and 10), searched for (room 5) or played in an order (rooms 3 and 6).

### The map

`x` grows to the right and down on the TV, `y` to the left and down. `.` is free floor, `s` a starting tile. `A` is a star, `H` a heart and `M` a moon.

```
      x 0 1 2 3 4 5 6 7 8 9 10 11 12 13
y 0     . . S S S . . O O . E  E  .  .
y 1     . . . . . . . . . . .  .  .  .
y 2     R . . . . A . H . M .  .  .  .
y 3     R . . . . . . . . . .  .  X  .
y 4     . . . . . A . H . M .  .  .  .
y 5     . . . . . . . . . . .  .  .  .
y 6     . s s s . A . H . M .  .  .  .
y 7     . s s s . . . . . . .  .  .  .
y 8     . . . . . A . H . M .  N  N  .
y 9     . . V . . . . . . . .  .  .  .
```

| Object               | Look          | Tiles                              | Used from                         |
| -------------------- | ------------- | ---------------------------------- | --------------------------------- |
| `door`               | `door`        | E (10, 0), (11, 0), does not block | its own tiles                     |
| `oven`               | `boiler`      | O (7, 0), (8, 0)                   | the tiles next to it              |
| `runes`              | `runeBoard`   | R (0, 2), (0, 3), does not block   | its own tiles                     |
| `star1` to `star4`   | `cookie`, new | A (5, 2), (5, 4), (5, 6), (5, 8)   | its own tile                      |
| `heart1` to `heart4` | `cookie`      | H (7, 2), (7, 4), (7, 6), (7, 8)   | its own tile                      |
| `moon1` to `moon4`   | `cookie`      | M (9, 2), (9, 4), (9, 6), (9, 8)   | its own tile                      |
| `shelf`              | `shelf`       | S (2, 0), (3, 0), (4, 0)           | the tiles next to it              |
| `table`              | `table`       | N (11, 8), (12, 8)                 | the tiles next to it              |
| `crate`              | `crate`       | X (12, 3)                          | the tiles next to it              |
| `shaft`              | `shaft`       | V (2, 9), does not block           | its tile and the tiles next to it |

- **A row** is a star, a heart and a moon at the same distance from the oven. The first row is the nearest one (`y` = 2), the fourth one is the farthest (`y` = 8).
- The cookies do not block. An elf walks on them, and uses the one on which it stands.
- Starting tiles: Strongman (1, 6), Handyman (2, 6), Tiny (3, 6), UV Torch (1, 7), Rune Reader (2, 7), Keen Ear (3, 7).
- `tileWidth` is 72, as in rooms 2–6. No tile is in reach of two objects, and no single elf standing still cuts the floor in two.
- The plan may move furniture when a check of `content/rooms` asks for it, but not change the shapes and rows of the tray.

### The way to the exit

1. **The icing.** Action on a plain cookie gives it icing, and on one with icing takes it off again. All are plain at the start.
2. **The recipe.** The Rune Reader at the runes, the Keen Ear at the shelf (a mouse whispers) and the UV Torch at the table (invisible ink) each know a part of the pattern.
3. **The oven.** Its door has come off. The Handyman repairs it (flag `ovenReady`). Then Action of any elf at the oven bakes. With the right pattern the gingerbread is ready (flag `baked`), and the oven is hot. With another one nothing changes, and it costs nothing.
4. **The digits.** Two can be found at any time; the others appear when the gingerbread is ready. From then on the icing cannot be changed.
5. **The door.** Before `baked` it only says that it waits for the smell of gingerbread. After it there is a keypad, and the right code opens it (flag `doorOpen`). One elf goes out.

The repair, the clues, the icing and the first two digits can be done in any order and at the same time.

### The patterns

`#` is a cookie with icing, `-` a plain one; the rows are counted from the oven.

| Level  | Stars, rows 1–4 | Hearts, rows 1–4 | Moons, rows 1–4 | With icing |
| ------ | --------------- | ---------------- | --------------- | ---------- |
| Easy   | `# # # #`       | `# - - -`        | `- # # -`       | 7          |
| Normal | `# - - #`       | `- # # -`        | `# # # -`       | 7          |
| Hard   | `- # # -`       | `# # # -`        | `- # # #`       | 8          |

| Who, where             | Easy                             | Normal                                                            | Hard                                                                          |
| ---------------------- | -------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Rune Reader, the runes | all stars                        | stars: only the first and the fourth row                          | two stars, in neighbouring rows, neither of them at an end                    |
| Keen Ear, the shelf    | hearts: only the first row       | a heart has icing exactly where the star of its row has none      | a moon has icing exactly where the star and the heart of its row are the same |
| UV Torch, the table    | moons: the second and third rows | two cookies with icing in every row, but only one in the last row | one heart is plain: in the last row in which the star is plain, too           |

Of the 4096 patterns exactly one fits all three clues of a level. Without the clue of the runes, the shelf or the table there are: Easy 16, 16, 16; Normal 16, 2, 16; Hard 15, 16, 16.

**What the oven says to a wrong pattern.** On Easy it names the first shape that is not right yet, in the order stars, hearts, moons. On Normal and Hard it only says that the recipe is different.

**The digits**

| Digit | Where, who                 | When     | Easy | Normal | Hard |
| ----- | -------------------------- | -------- | ---- | ------ | ---- |
| 1     | under the crate, Strongman | any time | yes  | yes    | yes  |
| 2     | in the shaft, Tiny         | any time | yes  | yes    | yes  |
| 3     | the hot oven, everybody    | `baked`  | yes  | yes    | yes  |
| 4     | the table, UV Torch        | `baked`  | –    | yes    | yes  |
| 5     | the mouse, Keen Ear        | `baked`  | –    | –      | yes  |

The usual rule holds: the skill of an elf who is not on the floor belongs to everybody. Every object needs at most one skill at a time.

### The levels

|                          | Easy                                 | Normal                | Hard                                 |
| ------------------------ | ------------------------------------ | --------------------- | ------------------------------------ |
| Clues                    | one shape each, said directly        | have to be combined   | have to be thought through           |
| A wrong pattern          | the oven names the shape             | the oven only says no | the oven only says no                |
| Code, drawn at the start | 3 digits                             | 4 digits              | 5 digits, never an 8                 |
| Hints                    | the keypad says where the digits are | –                     | "not for you" without names          |
| Decoy number             | –                                    | –                     | the 8 on the recipe („Piec 8 minut”) |

## Acceptance criteria

**The adventure**

1. **Given** the adventure of the family, **When** it is read, **Then** it has four floors, the second floor has the Gingerbread Kitchen, and the attic Santa's Bedroom. _(unit test)_
2. **Given** the completed Toy Workshop, **When** the host presses „Następny pokój”, **Then** the map shows four floors and eight names, none of them cut, and after the walk the kitchen opens with the same elves and level. After it the bedroom opens in the same way. _(integration test; unit test of the names; E2E)_
3. **Given** a game saved after the Toy Workshop or after the kitchen, **When** it is resumed, **Then** the right next room opens. _(integration test)_

**The tray**

4. **Given** a room file with a `cookie`, **When** it is read, **Then** it needs one of the three signs, may have `openWhen`, and a wrong or missing sign is refused with the place. _(unit test)_
5. **Given** each level and each cookie before `baked`, **When** an elf on its tile presses Action, **Then** its icing changes, no other cookie does, and a second press changes it back. **Given** `baked`, **Then** nothing changes. _(unit test)_
6. **Given** each level and `ovenReady`, **When** any of the 4096 patterns is baked, **Then** `baked` is set for exactly the one in the table; every other one stays as it is and gives the message of its level. _(unit test)_
7. **Given** an oven that is not repaired, **When** any elf uses it with the right pattern, **Then** `baked` is not set. Only the Handyman repairs it, and it stays repaired. _(unit test)_
8. **Given** all 4096 patterns, **When** they are compared with the three clues of a level, **Then** exactly one fits, and without any one clue at least two do. _(unit test of the table of clues, with the texts read by the reviewer)_

**The room**

9. **Given** each level and 2, 3, 4, 5 and 6 players with several seeds, **When** they play by real steps, each using only the skills they have, and read clues and digits from their own phones, **Then** they complete the room. On every level one game also comes back from a wrong pattern. _(playthrough)_
10. **Given** each level and any of the 57 choices of 2–6 elves, **When** the checks of all rooms are run, **Then** they pass. _(the existing tests of `content/rooms`)_
11. **Given** each object, state and level, **When** every elf looks at it, **Then** only the elf of the tables above sees the clue or the digit, or everybody if this elf is not on the floor. Digits 3 to 5 are seen only after `baked`. _(unit test)_
12. **Given** no `baked`, **When** an elf uses the door, **Then** there is no keypad. **Given** `baked`, **Then** the keypad opens, and after the right code Action completes the room. _(unit test)_
13. **Given** Hard, **When** we read all "not for you" texts, **Then** none names an elf or a color of an elf, and none has a picture of one. No code has an 8. _(unit test)_
14. **Given** a text changed on Normal, **When** a copy of it on Easy or Hard is forgotten, **Then** a test of the room finds it. _(unit test)_

**The screens**

15. **Given** the room, **When** the TV shows it, **Then** the three shapes differ by more than color, and a cookie with icing is drawn differently from a plain one also without color. When its icing changes, the picture on the TV changes. _(unit test of the shapes; E2E or playtest for the look)_
16. **Given** all furniture of the room, **When** the TV shows it, **Then** every cookie is at least 75 % visible while no elf stands on it or in front of it. _(unit test)_
17. **Given** a phone 360×640, **When** any close-up of the room or the keypad is shown in either language, **Then** it fits without scrolling, and every digit can be read on its card. _(E2E)_
18. **Given** everything sent during a game in this room, **When** we search it, **Then** the TV gets no clue, digit, code or right pattern, and a phone gets a clue only while its elf looks at it. _(integration test)_
19. **Given** 1 TV and 2 phones, **When** the players go through the whole room on Easy, **Then** the room is completed, and the game goes on to the bedroom. _(E2E)_

**Playtest**

20. **Playtest:** **Given** the family on Normal with 3–4 players, **When** nobody explains the room, **Then** it takes 5–10 minutes, and the players understand by themselves that the rows are counted from the oven.
21. **Playtest:** from the sofa everybody can tell the three shapes apart and sees which cookies have icing, also with six elves on the tray.

## What the TV shows

- **The room** as the rooms before, 14×10 tiles of 72 px, with the HUD of S-11 (no safe pill, because there is no safe).
- **A cookie** (`cookie`) is new: a big brown gingerbread, flat on the floor and almost as wide as its tile, in the shape of a star, a heart or a moon. There is no drawing of it in `docs/design/`; its brown and its cream icing are those of the gingerbread bucket of the Reindeer Stable.
  - Plain: only the dough with a darker edge.
  - With icing (open): a thick cream line along the edge and three colored sweets in the middle.
- Elves walk over the cookies and are drawn above them. Nothing on them moves, so they are light for the Christmas laptop.
- **The oven** is the boiler of room 4: with the fire out before the gingerbread is ready, hot and steaming after it.
- The TV does not show which cookies are right, how many are missing, or the numbers of the rows.
- The table, the shelf, the crate, the shaft and the door look as in the rooms before.

## What the phone shows

- Close-ups, the keypad and messages as before. What each elf sees is in "The room (spoilers)"; the words are in "Texts".
- The shapes are words on the phone and shapes on the TV, so two languages can be used at one table.
- The numbers of the rows are words („pierwszy”), never digits, so that nobody takes them for digits of the code.

## Texts (spoilers)

Written by Claude. A line break in a close-up is „/”. The plan may shorten a text that does not fit, without changing what it says. All texts are in the room file, only the name of the floor is in `adventure.json`.

**Names and messages**

| What                        | Polish                                        | English                                        |
| --------------------------- | --------------------------------------------- | ---------------------------------------------- |
| Room                        | Piernikowa kuchnia                            | Gingerbread Kitchen                            |
| Floor                       | Drugie piętro                                 | Second floor                                   |
| `door`                      | Drzwi kuchni                                  | Kitchen door                                   |
| `oven`                      | Piec                                          | Oven                                           |
| `runes`                     | Tablica z runami                              | Board with runes                               |
| `star1` to `star4`          | Piernikowa gwiazdka                           | Gingerbread star                               |
| `heart1` to `heart4`        | Piernikowe serce                              | Gingerbread heart                              |
| `moon1` to `moon4`          | Piernikowy księżyc                            | Gingerbread moon                               |
| `shelf`                     | Półka z przyprawami                           | Shelf of spices                                |
| `table`                     | Stół z przepisem                              | Table with the recipe                          |
| `crate`                     | Skrzynia z mąką                               | Crate of flour                                 |
| `shaft`                     | Szyb                                          | Shaft                                          |
| Icing on                    | Piernik ma lukier!                            | The gingerbread has icing!                     |
| Icing off                   | Lukier zlizany. Mniam!                        | You licked the icing off. Yum!                 |
| A cookie after `baked`      | Gotowe! Tych pierników już nie ruszamy.       | Done! We leave this gingerbread alone now.     |
| Oven repaired               | Drzwiczki naprawione! Piec może już piec.     | The oven door is fixed! We can bake now.       |
| Wrong pattern, Easy, stars  | Jeszcze nie. Sprawdźcie gwiazdki!             | Not yet. Check the stars!                      |
| Wrong pattern, Easy, hearts | Jeszcze nie. Sprawdźcie serca!                | Not yet. Check the hearts!                     |
| Wrong pattern, Easy, moons  | Jeszcze nie. Sprawdźcie księżyce!             | Not yet. Check the moons!                      |
| Wrong pattern, Normal, Hard | Jeszcze nie. W przepisie lukier jest inaczej. | Not yet. The icing in the recipe is different. |
| Right pattern               | Upieczone! Ale pachnie!                       | Baked! What a smell!                           |
| Right code                  | Klik! Drzwi otwarte!                          | Click! The door is open!                       |
| Room completed              | Pierniki gotowe! Mikołaj będzie zachwycony!   | The gingerbread is ready! Santa will love it!  |

**Close-ups.** "Others" is what players without the skill see. On Easy and Normal it has a picture of the elf. Action at an object that has nothing else to do opens its close-up.

| Object, state, who                       | Title PL / EN                            | Lines PL                                                                                                          | Lines EN                                                                                                                  |
| ---------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `runes`, Rune Reader, Easy               | Runy elfów / Elf runes                   | „Wszystkie gwiazdki / mają lukier.”                                                                               | “All the stars / have icing.”                                                                                             |
| `runes`, Rune Reader                     | Runy elfów / Elf runes                   | „Gwiazdki z lukrem: / tylko rząd pierwszy i czwarty.”                                                             | “Stars with icing: / only the first and the fourth row.”                                                                  |
| `runes`, Rune Reader, Hard               | Runy elfów / Elf runes                   | „Dwie gwiazdki mają lukier. / Są w sąsiednich rzędach, ale żadna w skrajnym.”                                     | “Two stars have icing. / They are in neighbouring rows, but neither in an end row.”                                       |
| `runes`, others                          | Dziwne znaki / Strange signs             | Runy przeczyta tylko Niebieski, czyli Tłumacz run.                                                                | Only Blue, the Rune Reader, can read the runes.                                                                           |
| `runes`, others, Hard                    | Dziwne znaki / Strange signs             | Ktoś musi znać stare pismo elfów.                                                                                 | Somebody has to know the old elf writing.                                                                                 |
| `shelf`, Keen Ear, Easy                  | Mysz szepcze / A mouse whispers          | „Z serc lukier ma / tylko to w pierwszym rzędzie.”                                                                | “Of the hearts, only the one / in the first row has icing.”                                                               |
| `shelf`, Keen Ear                        | Mysz szepcze / A mouse whispers          | „Serce ma lukier zawsze tam, gdzie gwiazdka w jego rzędzie go nie ma, / i tylko tam.”                             | “A heart has icing wherever the star in its row has none, / and only there.”                                              |
| `shelf`, Keen Ear, Hard                  | Mysz szepcze / A mouse whispers          | „Księżyc ma lukier, gdy gwiazdka i serce w jego rzędzie są takie same: / oba z lukrem albo oba bez. Inaczej nie.” | “A moon has icing when the star and the heart in its row are the same: / both with icing or both without. Otherwise not.” |
| `shelf`, others                          | Półka z przyprawami / Shelf of spices    | Ktoś tu cichutko piszczy. Usłyszy go tylko Fioletowy, czyli Słuch.                                                | Somebody squeaks very quietly. Only Purple, the Keen Ear, can hear it.                                                    |
| `shelf`, others, Hard                    | Półka z przyprawami / Shelf of spices    | Ktoś tu cichutko piszczy. Trzeba bardzo dobrego ucha.                                                             | Somebody squeaks very quietly. It takes a very good ear.                                                                  |
| `shelf`, `baked`, Keen Ear, Hard         | Mysz szepcze / A mouse whispers          | „Mniam! Zapamiętaj cyfrę”                                                                                         | “Yum! Remember the digit”                                                                                                 |
| `shelf`, `baked`, all, Easy and Normal   | Półka z przyprawami / Shelf of spices    | Mysz je okruszki piernika. / Nie ma czasu na rozmowy.                                                             | The mouse is eating gingerbread crumbs. / It has no time to talk.                                                         |
| `table`, UV Torch, Easy                  | Latarka UV / UV Torch                    | Świeci przepis: / „Księżyce z lukrem: tylko rząd drugi i trzeci.”                                                 | The recipe glows: / “Moons with icing: only the second and the third row.”                                                |
| `table`, UV Torch                        | Latarka UV / UV Torch                    | Świeci przepis: / „W każdym rzędzie dwa pierniki z lukrem, w ostatnim tylko jeden.”                               | The recipe glows: / “Two with icing in every row, but only one in the last row.”                                          |
| `table`, UV Torch, Hard                  | Latarka UV / UV Torch                    | „Piec 8 minut. / Tylko jedno serce jest bez lukru: w ostatnim rzędzie, w którym gwiazdka też go nie ma.”          | “Bake for 8 minutes. / Only one heart is plain: in the last row where the star is plain, too.”                            |
| `table`, `baked`, UV Torch, Normal, Hard | Latarka UV / UV Torch                    | Na przepisie świeci cyfra                                                                                         | A digit glows on the recipe                                                                                               |
| `table`, `baked`, all, Easy              | Stół z przepisem / Table with the recipe | Przepis się udał. Brawo!                                                                                          | The recipe worked. Bravo!                                                                                                 |
| `table`, others                          | Pusta kartka / Empty sheet               | Przepis wygląda na pusty. Przeczyta go tylko Zielony, czyli Latarka UV.                                           | The recipe looks empty. Only Green, the UV Torch, can read it.                                                            |
| `table`, others, Hard                    | Pusta kartka / Empty sheet               | Przepis wygląda na pusty, ale tylko w zwykłym świetle.                                                            | The recipe looks empty, but only in ordinary light.                                                                       |
| `crate`, Strongman                       | Pod skrzynią / Under the crate           | Na podłodze jest cyfra                                                                                            | There is a digit on the floor                                                                                             |
| `crate`, others                          | Ciężka skrzynia / Heavy crate            | Coś pod nią jest. Podniesie ją tylko Czerwony, czyli Siłacz.                                                      | Something is under it. Only Red, the Strongman, can lift it.                                                              |
| `crate`, others, Hard                    | Ciężka skrzynia / Heavy crate            | Coś pod nią jest. Trzeba kogoś naprawdę silnego.                                                                  | Something is under it. It takes somebody really strong.                                                                   |
| `shaft`, Tiny                            | W szybie / In the shaft                  | Ktoś napisał mąką cyfrę                                                                                           | Somebody wrote a digit in flour                                                                                           |
| `shaft`, others                          | Za wąsko / Too narrow                    | W środku coś się bieli. Wciśnie się tam tylko Żółty, czyli Mały.                                                  | Something white is inside. Only Yellow, Tiny, can squeeze in.                                                             |
| `shaft`, others, Hard                    | Za wąsko / Too narrow                    | W środku coś się bieli. Trzeba się tam wcisnąć.                                                                   | Something white is inside. Somebody has to squeeze in.                                                                    |
| a cookie, plain, all                     | its name                                 | Jeszcze bez lukru. Akcja go doda. / Rzędy liczcie od pieca.                                                       | No icing yet. Action adds it. / Count the rows from the oven.                                                             |
| a cookie, with icing, all                | its name                                 | Ma lukier. Akcja go zdejmie. / Rzędy liczcie od pieca.                                                            | It has icing. Action takes it off. / Count the rows from the oven.                                                        |
| a cookie, `baked`, all                   | its name                                 | Upieczony i pachnący! / To dla Mikołaja.                                                                          | Baked, and it smells lovely! / This is for Santa.                                                                         |
| `oven`, not repaired, Handyman           | Zepsuty piec / Broken oven               | Drzwiczki odpadły. / Akcja je naprawi.                                                                            | The oven door has come off. / Action fixes it.                                                                            |
| `oven`, not repaired, others             | Zepsuty piec / Broken oven               | Drzwiczki odpadły. Naprawi je tylko Pomarańczowy, czyli Złota rączka.                                             | The oven door has come off. Only Orange, the Handyman, can fix it.                                                        |
| `oven`, not repaired, others, Hard       | Zepsuty piec / Broken oven               | Drzwiczki odpadły. Musi je obejrzeć ktoś, kto umie naprawiać.                                                     | The oven door has come off. Somebody who can repair things must look.                                                     |
| `oven`, repaired, all                    | Piec / Oven                              | Zróbcie lukier jak w przepisie. / Rzędy liczcie od pieca. / Akcja upiecze pierniki.                               | Do the icing as in the recipe. / Count the rows from the oven. / Action bakes the gingerbread.                            |
| `oven`, `baked`, all                     | Gorący piec / Hot oven                   | Na piecu, w parze, widać cyfrę                                                                                    | A digit shows in the steam on the oven                                                                                    |
| `door`, not `baked`                      | Drzwi kuchni / Kitchen door              | Te drzwi czekają na zapach pierników.                                                                             | This door is waiting for the smell of gingerbread.                                                                        |
| `door`, `baked`, keypad                  | Drzwi kuchni / Kitchen door              | Wpisz 4 cyfry i naciśnij OK.                                                                                      | Type 4 digits and press OK.                                                                                               |
| `door`, `baked`, keypad, Easy            | Drzwi kuchni / Kitchen door              | Wpisz 3 cyfry i naciśnij OK. / Są pod skrzynią, w szybie i na piecu.                                              | Type 3 digits and press OK. / Look under the crate, in the shaft and at the oven.                                         |
| `door`, `baked`, keypad, Hard            | Drzwi kuchni / Kitchen door              | Wpisz 5 cyfr i naciśnij OK.                                                                                       | Type 5 digits and press OK.                                                                                               |
| `door`, open                             | Drzwi otwarte / The door is open         | Naciśnij Akcję, żeby wyjść z kuchni.                                                                              | Press Action to leave the kitchen.                                                                                        |

A digit is the digit card, which the phone draws by itself with „cyfra 1 z 4”. After `baked`, the shelf and the table send others to an elf only where a digit is left there on this level.

## System impact

- **Protocol**: no new messages, so `v` stays `0`. Looks get `cookie` with the signs `star`, `heart` and `moon`; a `cookie` without a sign is refused, like `drawers` and `toy`. `PROTOCOL.md` is updated.
- **Game state (`GameState`)**: no new field. The icing is one flag of the room for every cookie.
- **Rooms**: `cookie` joins the looks that need a `sign` and those with `openWhen`. It is the first flat object, besides the door, that changes its picture. Nothing else in the engine changes.
- **Rooms / content**: the new room file with its tests, and a new floor in `content/adventure.json`. The files of other rooms do not change. A condition can only say that a flag is set, so the oven first has a rule for every cookie that must stay plain.
- **Tests**: those that play, save or list the whole adventure get the new room. The plan decides whether the E2E adventure needs a fourth file to stay below its time limit.
- **New ADR needed?** No. ADR 0004 already says that rooms are data. There is no new dependency.

## Edge cases

- **2 players**: seven or eight cookies on the way between the clues. There is no time limit, and all missing skills belong to both.
- **6 players**: three read, one repairs the oven, two find the first digits; then all walk on the tray. Elves block each other, but the free tiles between the cookies leave a way around.
- **Two elves want the same cookie**: only one can stand on it. The other one sees on the TV that it is done.
- **A child changes the icing again and again**: this costs nothing, and the next press puts it right.
- **A quick double tap** on a cookie takes the icing off again. The TV and the phone show it at once.
- **A double tap at the oven** by the Handyman repairs it and tries to bake at once. A wrong pattern costs nothing.
- **An elf stands on a cookie**: it covers a part of the picture. The close-up says whether there is icing, and one step aside helps, too.
- **The pattern is guessed**: 4096 patterns are too many to try. On Easy the oven helps shape by shape; accepted.
- **A player disappears**: the icing and the repair stay, and their skill belongs to everybody until they return.
- **A second game**: the code is new, the pattern is the same (question 3).
- **The server restarts**: the game resumes before this room or the next one (S-41).

## Open questions

Answered by Claude in night mode on 2026-12-21, to be confirmed by Bartosz (details in `docs/night-log/2026-12-20.md`):

- [x] **1. What is the main idea of the room?** Everybody works on one big thing in the middle of the floor and sees it grow on the TV, with the information split between three players. It needs one new drawing and nothing new in the rules of the engine.
- [x] **2. Does a mistake cost anything?** No. The room before this one has a small penalty, so this one is relaxed again.
- [x] **3. Is the solution drawn at random?** No, only the code, as in rooms 2–6. More would need a new kind of randomness in the engine.
- [x] **4. Does the oven get its own drawing?** No. It uses the look of the boiler, which has a fire and a hot state. A drawing of its own can come later without a change of the room.
- [x] **5. Are there pressure plates or things to carry?** No. Other rooms have them, and here everybody already has something to do on the floor.
