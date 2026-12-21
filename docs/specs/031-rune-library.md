# 031. Room 8: Rune Library

- Story: S-45
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-21) – to be confirmed by Bartosz
- Date: 2026-12-21

> **Changed later.** [Spec 034](034-three-weak-points.md) changed one message, and made a quick second Action of the same player do nothing, so what "Edge cases" says about double taps is no longer true. The texts here stay as they were.

> **Spoilers.** Bartosz plays this room, too. "The room (spoilers)", "Acceptance criteria", "What the TV shows", "Texts (spoilers)", "System impact" and "Edge cases" give the solution or the mechanism away. The other sections and the night log do not.

## Goal (from the player's perspective)

As a **child** I want to open big magic books and see on the TV what they show, so that I feel like a little wizard.

As a **parent** I want everybody to know a different piece of the old elf language, so that we have to put it together aloud.

As the **host** I want a quiet, clever room after the cheerful kitchen, with something to do for everybody.

## Scope

- **The Rune Library** („Biblioteka run”): a new room file `content/rooms/rune-library.json`, 14×10 tiles, on Easy, Normal and Hard.
- **The eighth place in the adventure**, on the second floor („Drugie piętro”), after the Gingerbread Kitchen and before Santa's Bedroom.
- **A new look `book`**: a big book on a stand, one tile. It is closed or shows one of the signs `star`, `moon`, `heart` and `drop`.
- **A sign that changes during the game**: a new optional field `signWhen` of an object, only for a `book`.
- Playthroughs on every level with 2 to 6 players, and an E2E scenario.
- The tests that play, save or list the whole adventure get the new room, without losing what they check.
- `GDD.md` (glossary, a short entry about the room without its solution), `PROTOCOL.md`, `content/rooms/README.md` and the README files of changed modules updated.

## Out of scope

- New effects, conditions or messages, and a sign that changes for other looks than `book`.
- A solution drawn at random, a time limit, a penalty, new drawings of signs, pictures in a close-up.
- Carried items, pressure plates and pushed objects in this room.

## The room (spoilers)

**Main idea:** the translation. A spell of four words is written on the wall, but the books speak in runes. One player can read the words, two others each know a part of the dictionary. The group translates the spell and turns the pages of four big books until they show it.

It differs from the rooms before: the information is in two layers, the sentence and the dictionary, and neither says anything about the books by itself. The books are dials with four positions, not things that are on or off (rooms 4 and 7). Nothing is carried (rooms 2, 3 and 10), searched for (room 5) or played in an order (rooms 3 and 6): the books can be set at the same time, in any order.

### The map

`x` grows to the right and down on the TV, `y` to the left and down. `.` is free floor, `s` a starting tile, `1` to `4` are the books.

```
      x 0 1 2 3 4 5 6 7 8 9 10 11 12 13
y 0     . . . S S S . . . . E  E  .  .
y 1     . . . . . . . . . . .  .  .  .
y 2     R . . . . . . . . . .  .  .  .
y 3     R . . . . . . . . . .  .  .  .
y 4     . . 1 . . 2 . . 3 . .  4  .  .
y 5     . . . . . . . . . . .  .  .  .
y 6     . . . . . . . . . . .  .  .  V
y 7     . s s s . . . . . . .  .  .  .
y 8     . s s s . . X . . . N  N  .  .
y 9     . . . . . . . . . . .  .  .  .
```

| Object             | Look        | Tiles                              | Used from                         |
| ------------------ | ----------- | ---------------------------------- | --------------------------------- |
| `door`             | `door`      | E (10, 0), (11, 0), does not block | its own tiles                     |
| `runes`            | `runeBoard` | R (0, 2), (0, 3), does not block   | its own tiles                     |
| `book1` to `book4` | `book`, new | (2, 4), (5, 4), (8, 4), (11, 4)    | the tiles next to it              |
| `shelf`            | `shelf`     | S (3, 0), (4, 0), (5, 0)           | the tiles next to it              |
| `table`            | `table`     | N (10, 8), (11, 8)                 | the tiles next to it              |
| `crate`            | `crate`     | X (6, 8)                           | the tiles next to it              |
| `shaft`            | `shaft`     | V (13, 6), does not block          | its tile and the tiles next to it |

- The books stand in **one straight line**, from left to right on the TV: the first one is on the left, beside the wall with the runes. The phone says which one it is („Druga księga”), so nobody has to work it out from the picture.
- Starting tiles: Strongman (1, 7), Handyman (2, 7), Tiny (3, 7), UV Torch (1, 8), Rune Reader (2, 8), Keen Ear (3, 8).
- `tileWidth` is 72, as in rooms 2–7. No tile is in reach of two objects, and no single elf standing still cuts the floor in two (checked by a script).
- The plan may move furniture when a check of `content/rooms` asks for it, but the books stay in one line with equal gaps.

### The way to the exit

1. **The spell.** The Rune Reader reads the four words on the board.
2. **The dictionary.** The Keen Ear at the shelf (an old book talks in its sleep) and the UV Torch at the table (invisible ink) each know a part of which rune means which word.
3. **The third book.** Its stand is broken, and only the Handyman repairs it (flag `thirdReady`). The other three work at once.
4. **The books.** All are closed at the start. Action opens a book at the star, and every next Action turns a page: star → moon → heart → drop → star. The TV and the phone show the rune.
5. **The spell is said at the door.** Action at the door compares the books with the spell. With the right four runes it wakes (flag `spellDone`), and the books cannot be turned any more. A wrong spell costs nothing.
6. **The digits.** Two can be found at any time, the others appear after `spellDone`.
7. **The door** then has a keypad, and the right code opens it (flag `doorOpen`). One elf goes out.

The repair, the clues, the books and the first two digits can be done in any order and at the same time.

### The spells

| Level  | The spell               | Star | Moon  | Heart | Drop  | Books 1–4               |
| ------ | ----------------------- | ---- | ----- | ----- | ----- | ----------------------- |
| Easy   | sleep, snow, song, fire | snow | sleep | fire  | song  | moon, star, drop, heart |
| Normal | snow, fire, snow, song  | fire | snow  | sleep | song  | moon, star, moon, drop  |
| Hard   | song, sleep, fire, song | song | fire  | snow  | sleep | star, drop, moon, star  |

Every rune means exactly one of the four words, and every word has one rune. The close-up of the runes lists the four words on Normal and Hard.

| Who, where             | Easy                        | Normal                           | Hard                                                                              |
| ---------------------- | --------------------------- | -------------------------------- | --------------------------------------------------------------------------------- |
| Rune Reader, the runes | the four words              | the four words                   | song is at the beginning and at the end, sleep is second, and after it comes fire |
| Keen Ear, the shelf    | star is snow, moon is sleep | heart is sleep, drop is not fire | star is neither snow nor fire                                                     |
| UV Torch, the table    | heart is fire, drop is song | snow is the moon or the heart    | sleep is the drop or the heart, snow is the star or the heart                     |

On every level exactly one of the 256 settings of open books fits all three clues (checked by a script). Without the shelf there are 2, 12 and 6 (Easy, Normal, Hard), without the table 2, 4 and 12, and without the runes nobody knows the spell.

**What the door says to a wrong spell.** On Easy it names the first book that is not right yet, from the first to the fourth. On Normal and Hard it only says that the books show another spell. A closed book is a wrong one.

**The digits**

| Digit | Where, who                 | When        | Easy | Normal | Hard |
| ----- | -------------------------- | ----------- | ---- | ------ | ---- |
| 1     | under the crate, Strongman | any time    | yes  | yes    | yes  |
| 2     | in the shaft, Tiny         | any time    | yes  | yes    | yes  |
| 3     | the third book, everybody  | `spellDone` | yes  | yes    | yes  |
| 4     | the runes, Rune Reader     | `spellDone` | –    | yes    | yes  |
| 5     | the shelf, Keen Ear        | `spellDone` | –    | –      | yes  |

The usual rule holds: the skill of an elf who is not on the floor belongs to everybody. Every object needs at most one skill at a time.

### The levels

|                          | Easy                                 | Normal                | Hard                                  |
| ------------------------ | ------------------------------------ | --------------------- | ------------------------------------- |
| The dictionary           | said directly                        | has to be combined    | has to be thought through             |
| The spell                | four different words                 | one word twice        | described, one word twice             |
| A wrong spell            | the door names the book              | the door only says no | the door only says no                 |
| Code, drawn at the start | 3 digits                             | 4 digits              | 5 digits, never a 6                   |
| Hints                    | the keypad says where the digits are | –                     | "not for you" without names           |
| Decoy number             | –                                    | –                     | the 6 in the dictionary („Strona 6.”) |

## Acceptance criteria

**The adventure**

1. **Given** the adventure of the family, **When** it is read, **Then** the second floor has the Gingerbread Kitchen and the Rune Library, in this order, and the attic Santa's Bedroom. _(unit test)_
2. **Given** the completed kitchen, **When** the host presses „Następny pokój”, **Then** the map shows four floors and nine names, none of them cut, and after the walk the library opens with the same elves and level. After it the bedroom opens in the same way. _(integration test; unit test of the names; E2E)_
3. **Given** a game saved after the kitchen or after the library, **When** it is resumed, **Then** the right next room opens. _(integration test)_

**A book**

4. **Given** a room file, **When** it is read, **Then** `signWhen` is accepted only on a `book`, a `book` needs it, and an unknown sign, no sign at all, a flag that nothing sets, the same flag twice, and a `sign` or `openWhen` on a `book` are refused with the place. `signWhen` cannot differ between levels. _(unit test)_
5. **Given** a `book`, **When** none of its flags is set, **Then** the TV gets it without a sign; with a flag set, it gets the sign of this flag. What the TV gets about all other objects stays as it is. _(unit test)_
6. **Given** each level and each book that works, **When** an elf presses Action five times, **Then** it shows star, moon, heart, drop and star, no other book changes, and at most one flag of a book is ever set. **Given** `spellDone`, **Then** nothing changes. _(unit test)_
7. **Given** the third book before the repair, **When** any elf uses it, **Then** it stays closed. Only the Handyman repairs it, and it stays repaired. _(unit test)_

**The spell**

8. **Given** each level, **When** any of the 625 settings (every book closed or at one of four runes) is said at the door, **Then** `spellDone` is set for exactly the one in the table; every other one stays as it is and gives the message of its level. _(unit test)_
9. **Given** all 24 dictionaries and 256 settings, **When** they are compared with the three clues of a level, **Then** exactly one setting fits, and without any one clue at least two do. _(unit test of the table of clues, with the texts read by the reviewer)_

**The room**

10. **Given** each level and 2, 3, 4, 5 and 6 players with several seeds, **When** they play by real steps, each using only the skills they have, and read clues and digits from their own phones, **Then** they complete the room. On every level one game also comes back from a wrong spell. _(playthrough)_
11. **Given** each level and any of the 57 choices of 2–6 elves, **When** the checks of all rooms are run, **Then** they pass. _(the existing tests of `content/rooms`)_
12. **Given** each object, state and level, **When** every elf looks at it, **Then** only the elf of the tables above sees the clue or the digit, or everybody if this elf is not on the floor. Digits 3 to 5 are seen only after `spellDone`. _(unit test)_
13. **Given** no `spellDone`, **When** an elf uses the door, **Then** there is no keypad. **Given** `spellDone`, **Then** the keypad opens, and after the right code Action completes the room. _(unit test)_
14. **Given** Hard, **When** we read all "not for you" texts, **Then** none names an elf or a color of an elf, and none has a picture of one. No code has a 6. _(unit test)_
15. **Given** a text changed on Normal, **When** a copy of it on Easy or Hard is forgotten, **Then** a test of the room finds it. _(unit test)_

**The screens**

16. **Given** a book, **When** a page is turned, **Then** the picture on the TV changes. A closed book and each of the four runes differ by shape, not only by color. _(unit test of the shapes; E2E)_
17. **Given** all furniture of the room and an elf on any tile next to a book, **When** the TV shows it, **Then** the rune of every book is fully visible. _(unit test)_
18. **Given** a phone 360×640, **When** any close-up of the room or the keypad is shown in either language, **Then** it fits without scrolling, and every digit can be read on its card. _(E2E)_
19. **Given** everything sent during a game in this room, **When** we search it, **Then** the TV gets no clue, digit, code, flag or right setting, and a phone gets a clue only while its elf looks at it. _(integration test)_
20. **Given** 1 TV and 2 phones, **When** the players go through the whole room on Easy, **Then** the room is completed, and the game goes on to the bedroom. _(E2E)_

**Playtest**

21. **Playtest:** **Given** the family on Normal with 3–4 players, **When** nobody explains the room, **Then** it takes 5–10 minutes, and the players find out by themselves that the words have to be translated into runes and said at the door.
22. **Playtest:** from the sofa everybody can read the runes in all four books, also with six elves on the floor.

## What the TV shows

- **The room** as the rooms before, 14×10 tiles of 72 px, with the HUD of S-11 (no safe pill, because there is no safe).
- **A book** (`book`) is new; there is no drawing of it in `docs/design/`. It is a dark wooden stand with a big book held up towards the players, high enough for its rune to be above the cap of an elf in front of it, as the signs of the valves are.
  - Closed: a thick dark red cover with a golden clasp, without a rune.
  - Open: two cream pages with one big rune across them. The runes are signs that the game already has (star, moon, heart, drop), in dark ink.
- Nothing on a book moves, so it is light for the Christmas laptop. The stand of the third book does not look broken; its close-up says it.
- The TV does not show which books are right, the words, or which book glows.
- The door, the board, the shelf, the table, the crate and the shaft look as in the rooms before.

## What the phone shows

- Close-ups, the keypad and messages as before. What each elf sees is in "The room (spoilers)"; the words are in "Texts".
- A rune is a word on the phone and a shape on the TV, so two languages can be used at one table.
- The numbers of the books are words („pierwsza”), never digits, so that nobody takes them for digits of the code.

## Texts (spoilers)

Written by Claude. A line break in a close-up is „/”. The plan may shorten a text that does not fit, without changing what it says. All texts are in the room file.

**Names and messages** (at most 70 characters in a message)

| What                     | Polish                                                                         | English                                                                |
| ------------------------ | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Room                     | Biblioteka run                                                                 | Rune Library                                                           |
| `door`                   | Drzwi biblioteki                                                               | Library door                                                           |
| `runes`                  | Tablica z runami                                                               | Board with runes                                                       |
| `book1` to `book4`       | Pierwsza / Druga / Trzecia / Czwarta księga                                    | First / Second / Third / Fourth book                                   |
| `shelf`                  | Regał ze starymi księgami                                                      | Shelf of old books                                                     |
| `table`                  | Stół do czytania                                                               | Reading table                                                          |
| `crate`                  | Skrzynia z książkami                                                           | Crate of books                                                         |
| `shaft`                  | Szyb                                                                           | Shaft                                                                  |
| A page turned            | Szeleści kartka… To runa: gwiazda. (księżyc, serce, kropla)                    | The page rustles… This is the rune: star. (moon, heart, drop)          |
| A book after `spellDone` | Zaklęcie działa! Tych ksiąg już nie ruszamy.                                   | The spell works! We leave these books alone now.                       |
| Third book repaired      | Pulpit naprawiony! Trzecia księga znowu się otwiera.                           | The stand is fixed! The third book opens again.                        |
| Wrong spell, Easy        | Jeszcze nie to zaklęcie. Sprawdźcie pierwszą księgę! (drugą, trzecią, czwartą) | Not the right spell yet. Check the first book! (second, third, fourth) |
| Wrong spell              | Drzwi milczą. W księgach stoi inne zaklęcie niż na tablicy.                    | Silence. The books show a different spell than the board.              |
| Right spell              | Hu! Drzwi się obudziły, a jedna z ksiąg zaczęła świecić!                       | The door is awake, and one of the books has begun to glow!             |
| Right code               | Klik! Drzwi otwarte!                                                           | Click! The door is open!                                               |
| Room completed           | Cicho sza! Biblioteka otwarta. Coraz bliżej Mikołaja!                          | Shhh! The library is open. Santa is getting closer!                    |

**Close-ups.** "Others" is what players without the skill see. On Easy and Normal it has a picture of the elf. Action at an object that has nothing else to do opens its close-up. A row without a level is for Normal and for every level without a row of its own.

| Object, state, who                          | Title PL / EN                                     | Lines PL                                                                                                       | Lines EN                                                                                                                     |
| ------------------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `runes`, Rune Reader, Easy                  | Zaklęcie / The spell                              | „Sen, śnieg, pieśń, ogień.” / Każda księga pokaże jedno słowo.                                                 | “Sleep, snow, song, fire.” / Each book shows one word.                                                                       |
| `runes`, Rune Reader                        | Zaklęcie / The spell                              | „Śnieg, ogień, śnieg, pieśń.” / Są cztery runy: śnieg, ogień, pieśń i sen.                                     | “Snow, fire, snow, song.” / There are four runes: snow, fire, song and sleep.                                                |
| `runes`, Rune Reader, Hard                  | Zaklęcie / The spell                              | „Pieśń zaczyna i pieśń kończy. / Drugi jest sen, a po nim ogień.” / Są cztery runy: śnieg, ogień, pieśń i sen. | “Song begins and song ends. / Sleep is second, and after it comes fire.” / There are four runes: snow, fire, song and sleep. |
| `runes`, others                             | Dziwne znaki / Strange signs                      | Runy przeczyta tylko Niebieski, czyli Tłumacz run.                                                             | Only Blue, the Rune Reader, can read the runes.                                                                              |
| `runes`, others, Hard                       | Dziwne znaki / Strange signs                      | Ktoś musi znać stare pismo elfów.                                                                              | Somebody has to know the old elf writing.                                                                                    |
| `runes`, `spellDone`, Rune Reader           | Nowe runy / New runes                             | Napis się zmienił. Teraz to cyfra                                                                              | The writing has changed. Now it is a digit                                                                                   |
| `runes`, `spellDone`, all, Easy             | Tablica z runami / Board with runes               | Runy zgasły. Zaklęcie działa!                                                                                  | The runes have gone out. The spell works!                                                                                    |
| `shelf`, Keen Ear, Easy                     | Księga mówi przez sen / A book talks in its sleep | „Gwiazda to śnieg… / Księżyc to sen…”                                                                          | “The star is snow… / The moon is sleep…”                                                                                     |
| `shelf`, Keen Ear                           | Księga mówi przez sen / A book talks in its sleep | „Serce to sen… / Kropla to nie ogień…”                                                                         | “The heart is sleep… / The drop is not fire…”                                                                                |
| `shelf`, Keen Ear, Hard                     | Księga mówi przez sen / A book talks in its sleep | „Gwiazda to ani śnieg, / ani ogień…”                                                                           | “The star is neither snow / nor fire…”                                                                                       |
| `shelf`, others                             | Regał ze starymi księgami / Shelf of old books    | Któraś księga mamrocze przez sen. Usłyszy ją tylko Fioletowy, czyli Słuch.                                     | One of the books mumbles in its sleep. Only Purple, the Keen Ear, can hear it.                                               |
| `shelf`, others, Hard                       | Regał ze starymi księgami / Shelf of old books    | Któraś księga mamrocze przez sen. Trzeba bardzo dobrego ucha.                                                  | One of the books mumbles in its sleep. It takes a very good ear.                                                             |
| `shelf`, `spellDone`, Keen Ear, Hard        | Księga mówi przez sen / A book talks in its sleep | „Zapamiętaj cyfrę…”                                                                                            | “Remember the digit…”                                                                                                        |
| `shelf`, `spellDone`, all, Easy and Normal  | Regał ze starymi księgami / Shelf of old books    | Wszystkie księgi śpią cichutko.                                                                                | All the books are fast asleep.                                                                                               |
| `table`, UV Torch, Easy                     | Słownik run / Rune dictionary                     | Świeci napis: / „Serce to ogień. Kropla to pieśń.”                                                             | Glowing letters: / “The heart is fire. The drop is song.”                                                                    |
| `table`, UV Torch                           | Słownik run / Rune dictionary                     | Świeci napis: / „Śnieg to księżyc albo serce.”                                                                 | Glowing letters: / “Snow is the moon or the heart.”                                                                          |
| `table`, UV Torch, Hard                     | Słownik run / Rune dictionary                     | „Strona 6. / Sen to kropla albo serce. / Śnieg to gwiazda albo serce.”                                         | “Page 6. / Sleep is the drop or the heart. / Snow is the star or the heart.”                                                 |
| `table`, others                             | Pusty zeszyt / Empty notebook                     | Zeszyt wygląda na pusty. Przeczyta go tylko Zielony, czyli Latarka UV.                                         | The notebook looks empty. Only Green, the UV Torch, can read it.                                                             |
| `table`, others, Hard                       | Pusty zeszyt / Empty notebook                     | Zeszyt wygląda na pusty, ale tylko w zwykłym świetle.                                                          | The notebook looks empty, but only in ordinary light.                                                                        |
| `crate`, Strongman                          | Pod skrzynią / Under the crate                    | Na podłodze jest cyfra                                                                                         | There is a digit on the floor                                                                                                |
| `crate`, others                             | Ciężka skrzynia / Heavy crate                     | Coś pod nią jest. Podniesie ją tylko Czerwony, czyli Siłacz.                                                   | Something is under it. Only Red, the Strongman, can lift it.                                                                 |
| `crate`, others, Hard                       | Ciężka skrzynia / Heavy crate                     | Coś pod nią jest. Trzeba kogoś naprawdę silnego.                                                               | Something is under it. It takes somebody really strong.                                                                      |
| `shaft`, Tiny                               | W szybie / In the shaft                           | Leży tu zakładka do książki, a na niej cyfra                                                                   | A bookmark lies here, and on it a digit                                                                                      |
| `shaft`, others                             | Za wąsko / Too narrow                             | W środku coś leży. Wciśnie się tam tylko Żółty, czyli Mały.                                                    | Something lies inside. Only Yellow, Tiny, can squeeze in.                                                                    |
| `shaft`, others, Hard                       | Za wąsko / Too narrow                             | W środku coś leży. Trzeba się tam wcisnąć.                                                                     | Something lies inside. Somebody has to squeeze in.                                                                           |
| a book, closed, all                         | its name                                          | Zamknięta. Akcja ją otworzy.                                                                                   | Closed. Action opens it.                                                                                                     |
| a book, open, all                           | its name                                          | Otwarta na runie: gwiazda. (księżyc, serce, kropla) / Akcja przewróci kartkę.                                  | Open at the rune: star. (moon, heart, drop) / Action turns the page.                                                         |
| `book3`, not repaired, Handyman             | Zepsuty pulpit / Broken stand                     | Pulpit się zaciął i trzyma księgę. / Akcja go naprawi.                                                         | The stand is jammed and holds the book shut. / Action fixes it.                                                              |
| `book3`, not repaired, others               | Zepsuty pulpit / Broken stand                     | Pulpit się zaciął i trzyma księgę. Naprawi go tylko Pomarańczowy, czyli Złota rączka.                          | The stand is jammed and holds the book shut. Only Orange, the Handyman, can fix it.                                          |
| `book3`, not repaired, others, Hard         | Zepsuty pulpit / Broken stand                     | Pulpit się zaciął i trzyma księgę. Musi go obejrzeć ktoś, kto umie naprawiać.                                  | The stand is jammed and holds the book shut. Somebody who can repair things must look.                                       |
| `book1`, `book2`, `book4`, `spellDone`, all | its name                                          | Zaklęcie działa. / Ta księga już odpoczywa.                                                                    | The spell works. / This book is resting now.                                                                                 |
| `book3`, `spellDone`, all                   | Świecąca księga / Glowing book                    | Obok runy świeci cyfra                                                                                         | A digit glows beside the rune                                                                                                |
| `door`, not `spellDone`                     | Drzwi biblioteki / Library door                   | Te drzwi czekają na zaklęcie. / Ustawcie je w księgach, od pierwszej do czwartej. / Akcja je wypowie.          | This door is waiting for the spell. / Set it in the books, from the first to the fourth. / Action says it.                   |
| `door`, `spellDone`, keypad                 | Drzwi biblioteki / Library door                   | Wpisz 4 cyfry i naciśnij OK.                                                                                   | Type 4 digits and press OK.                                                                                                  |
| `door`, `spellDone`, keypad, Easy           | Drzwi biblioteki / Library door                   | Wpisz 3 cyfry i naciśnij OK. / Są pod skrzynią, w szybie i w trzeciej księdze.                                 | Type 3 digits and press OK. / Look under the crate, in the shaft and in the third book.                                      |
| `door`, `spellDone`, keypad, Hard           | Drzwi biblioteki / Library door                   | Wpisz 5 cyfr i naciśnij OK.                                                                                    | Type 5 digits and press OK.                                                                                                  |
| `door`, open                                | Drzwi otwarte / The door is open                  | Naciśnij Akcję, żeby wyjść z biblioteki.                                                                       | Press Action to leave the library.                                                                                           |

A digit is the digit card, which the phone draws by itself with „cyfra 1 z 4”. After `spellDone` the runes and the shelf send others to an elf only where a digit is left there on this level.

## System impact

- **Protocol**: no new messages, so `v` stays `0`. Looks get `book` with the signs `star`, `moon`, `heart` and `drop`. Unlike the other looks with signs, its sign may change during a room, and it is left out while the book is closed. `PROTOCOL.md` is updated.
- **Game state (`GameState`)**: no new field. Every book has one flag for each of its runes.
- **Rooms**: one new optional field of an object, for example `"signWhen": { "star": "book1Star", "moon": "book1Moon" }`: while the flag is set, the object shows this sign. If a wrong file sets two of them, the first one in the list is shown. The page is turned by ordinary rules that clear one flag and set the next. This is the only change of the engine. It is needed because `sign` is fixed and `openWhen` knows only two states.
- **Rooms / content**: the new room file with its tests, and one more room on the second floor in `content/adventure.json`. The files of other rooms do not change.
- **TV and phone**: a shape for `book`, its redrawing when only the sign changes, and the color of its card with a readable digit.
- **Tests**: those that play, save or list the whole adventure get the new room. The plan decides whether the E2E adventure needs a fourth file to stay below its time limit.
- **New ADR needed?** No. It is one optional field of the room file, so rooms stay data as in ADR 0004. There is no new dependency.

## Edge cases

- **2 players**: 8 to 10 presses are enough for the books, and all missing skills belong to both. There is no time limit.
- **6 players**: three read, one repairs, two find the first digits; then four turn the books at the same time.
- **Two elves at one book**: each press turns one page, so together they can go too far. Three more presses bring the rune back.
- **A quick double tap** turns two pages. It costs nothing.
- **A double tap at the door** with the right spell also opens the keypad. The message about the glowing book may then be missed, but every book can still be looked at, and on Easy the keypad names the place.
- **The spell is guessed**: 256 settings are too many to try. On Easy the door helps book by book; accepted.
- **The runes suggest other words** (the drop is not water, and the moon is not always sleep): this is meant, because the old language is a riddle. On Easy the dictionary is said directly.
- **A player disappears**: the books and the repair stay, and their skill belongs to everybody until they return.
- **A second game**: the code is new, the spell is the same (question 3).
- **The server restarts**: the game resumes before this room or the next one (S-41).

## Open questions

Answered by Claude in night mode on 2026-12-21, to be confirmed by Bartosz (details in `docs/night-log/2026-12-20.md`):

- [x] **1. What is the main idea of the room?** A secret language that the group translates together. No room has used this yet, and it fits the name of the room.
- [x] **2. May the engine get a small new part for it?** Yes, one optional field, only for the new object. Without it the room would be too close to an older one.
- [x] **3. Is the solution drawn at random?** No, only the code, as in rooms 2–7.
- [x] **4. Does a mistake cost anything?** No. The room is about thinking, and children should be free to try.
- [x] **5. Are there pressure plates or things to carry?** No. Everybody already has something to do on the floor.
