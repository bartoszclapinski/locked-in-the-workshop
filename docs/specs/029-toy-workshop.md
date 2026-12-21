# 029. Room 6: Toy Workshop

- Story: S-43
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-21) – to be confirmed by Bartosz
- Date: 2026-12-21

> **Changed later.** [Spec 034](034-three-weak-points.md) made a quick second Action of the same player do nothing, so what "Edge cases" says about double taps is no longer true. The texts here stay as they were.

> **Spoilers.** Bartosz plays this room, too. "The room (spoilers)", "Acceptance criteria", "Texts (spoilers)" and "Edge cases" give the solution away. The other sections, "Open questions" and the night log do not.

## Goal (from the player's perspective)

As a **child** I want to make big toys play a concert, so that I am the one who presses at the right moment.

As a **parent** I want everybody to know a different piece of the melody, so that we have to call out to each other.

As the **host** I want a room that is played together in rhythm, so that the first floor ends with something new.

## Scope

- **The Toy Workshop** („Warsztat zabawek”): a new room file `content/rooms/toy-workshop.json`, 14×10 tiles, on Easy, Normal and Hard.
- **The sixth place in the adventure**, on the first floor after the Letter Sorting Room and before Santa's Bedroom. The first floor then has three rooms, the most that the map allows.
- **A new look `toy`**: a big toy on a round stand, one tile. Its sign says which toy it is: `drum`, `duck`, `train` or `bear`. It has an open shape (`openWhen`): the toy is playing.
- A color of the digit on the card of `toy`, and on the card of `clock` if it has none that can be read.
- Playthroughs on every level with 2 to 6 players, and an E2E scenario.
- The tests that play, save or list the whole adventure get the new room, without losing what they check.
- `GDD.md` (glossary, a short entry about the room without its solution), `PROTOCOL.md`, `content/rooms/README.md` and the README files of changed modules updated.

## Out of scope

- Sounds and phone vibration (S-26). The melody is seen, not heard, so the room must work without sound.
- New effects or conditions of the room engine. The room uses only rules, flags that are set and taken back, close-ups and a drawn code.
- A melody drawn at random, a time limit, moving or dancing toys, a counter of notes on the TV.
- Carried items, pressure plates and pushed objects in this room.

## The room (spoilers)

**Main idea:** the concert. Four big toys play a melody together, one note after another, and a toy may come more than once. Three players each know some of the notes, and somebody has to press each toy when its turn comes.

It is the block "a color/sound sequence split between players" of GDD section 4, which no room has used. It differs from the rooms before: nothing is carried (rooms 2, 3 and 10), set up (room 4) or searched for (room 5), and there are no plates. Room 3 also has an order, but there the clues are a riddle about who is next, and everybody is fed once. Here the notes are simply split, they come back, and the whole melody has to be played live.

### The map

`x` grows to the right and down on the TV, `y` to the left and down. `.` is free floor, `s` a starting tile.

```
      x 0 1 2 3 4 5 6 7 8 9 10 11 12 13
y 0     . . . S S S . . . . E  E  .  .
y 1     . . . . . . . . . . .  .  .  .
y 2     R . . . . . . B . . .  .  .  C
y 3     R . . T . . . . . . .  .  .  .
y 4     . . . . . . . . . . .  .  .  .
y 5     . . . . . D . . . . K  .  .  .
y 6     V . . . . . . . . . .  .  .  .
y 7     . . s s s . . . . . .  .  .  .
y 8     . . s s s . . . . . .  N  N  .
y 9     . . . . . . . X . . .  .  .  .
```

| Object  | Look        | Tiles                              | Used from                         |
| ------- | ----------- | ---------------------------------- | --------------------------------- |
| `door`  | `door`      | E (10, 0), (11, 0), does not block | its own tiles                     |
| `runes` | `runeBoard` | R (0, 2), (0, 3), does not block   | its own tiles                     |
| `drum`  | `toy`, new  | D (5, 5)                           | the tiles next to it              |
| `duck`  | `toy`       | K (10, 5)                          | the tiles next to it              |
| `train` | `toy`       | T (3, 3)                           | the tiles next to it              |
| `bear`  | `toy`       | B (7, 2)                           | the tiles next to it              |
| `clock` | `clock`     | C (13, 2)                          | the tiles next to it              |
| `table` | `table`     | N (11, 8), (12, 8)                 | the tiles next to it              |
| `shaft` | `shaft`     | V (0, 6), does not block           | its tile and the tiles next to it |
| `crate` | `crate`     | X (7, 9)                           | the tiles next to it              |
| `shelf` | `shelf`     | S (3, 0), (4, 0), (5, 0)           | the tiles next to it              |

- Each `toy` has the `sign` of its id. The shelf is only there to look at.
- Starting tiles: Strongman (2, 7), Handyman (3, 7), Tiny (4, 7), UV Torch (2, 8), Rune Reader (3, 8), Keen Ear (4, 8).
- `tileWidth` is 72, as in rooms 2–5. No tile is in reach of two objects, and no single elf standing still cuts the floor in two.
- The toys stand far apart, so that it is quicker when several elves each stand at one toy than when one elf runs around.
- The plan may move a tile when a check of `content/rooms` asks for it.

### The way to the exit

1. **The repairs.** The bear can play at once, the other three toys cannot. What is found goes to its toy by itself; nothing is carried.
   - The drum has no sticks. They are under the crate, and only the Strongman can lift it (flag `drumReady`).
   - The duck has no key. It fell into the shaft, and only Tiny can get it (flag `duckReady`).
   - The train has lost a wheel. Only the Handyman, at the train itself, can put it on again (flag `trainReady`).
2. **The melody.** The Rune Reader at the runes, the Keen Ear at the clock and the UV Torch at the table each know some of the notes.
3. **The concert.** Action at a toy plays it. When all notes of the melody have been played in order, the concert is a success (flag `concert`), and all four toys keep playing.
4. **The digits.** Now the toys show digits in their close-ups to whoever stands there. The digits are dictated to somebody at the door.
5. **The door.** Before the concert it only says how many notes the melody has; after it there is a keypad, and the right code opens the door (flag `doorOpen`). One elf goes out.

Repairs and clues can be done in any order and at the same time.

### The melodies

| Note       | 1     | 2    | 3    | 4     | 5    | 6     | 7    |
| ---------- | ----- | ---- | ---- | ----- | ---- | ----- | ---- |
| Easy (4)   | bear  | drum | duck | train | –    | –     | –    |
| Normal (6) | duck  | bear | drum | train | duck | bear  | –    |
| Hard (7)   | train | drum | bear | duck  | drum | train | bear |

The same toy never plays twice in a row, on any level.

| Who, where             | Easy                     | Normal                   | Hard                                                |
| ---------------------- | ------------------------ | ------------------------ | --------------------------------------------------- |
| Rune Reader, the runes | first bear, fourth train | first duck, fourth train | first train, fourth duck, seventh the same as third |
| Keen Ear, the clock    | second drum              | second bear, fifth duck  | second and fifth: the one that needs sticks         |
| UV Torch, the table    | third duck               | third drum, sixth bear   | third bear, sixth the same as first                 |

On every level exactly one melody of the right length without a repeated neighbour fits all three clues, and without any one of them at least two do (without the runes, the clock, the table: Easy 9, 2, 2; Normal 6, 4, 6; Hard 18, 4, 4).

### What a toy does

Action at a toy does the first of these that fits:

1. After the concert it shows its close-up.
2. The toy that has just played says that another one is next, and nothing changes. So a quick second tap spoils nothing.
3. A toy that is not repaired shows its close-up; at the train the Handyman repairs it instead. The melody so far stays.
4. The right note: this toy shines on the TV instead of the one before it, and the phone says which note it was.
5. A wrong note:

| Level  | A wrong first note      | A wrong note later                                                                                    |
| ------ | ----------------------- | ----------------------------------------------------------------------------------------------------- |
| Easy   | a message, nothing lost | a message, nothing lost: the melody waits for the right toy                                           |
| Normal | a message, nothing lost | a message, all toys go quiet, and the melody starts again                                             |
| Hard   | a message, nothing lost | it looks like a right one; only after the seventh note the toys go quiet, and the melody starts again |

On Hard a melody with a mistake therefore never succeeds, even if the later notes are right. This needs only flags: one for every played note, one for "this toy played last" for every toy, and on Hard one for "something was wrong".

**The digits**, all after `concert`, for everybody who looks:

| Digit | Where     | Easy | Normal | Hard |
| ----- | --------- | ---- | ------ | ---- |
| 1     | the duck  | yes  | yes    | yes  |
| 2     | the bear  | yes  | yes    | yes  |
| 3     | the drum  | yes  | yes    | yes  |
| 4     | the train | –    | yes    | yes  |
| 5     | the clock | –    | –      | yes  |

The usual rule holds: the skill of an elf who is not on the floor belongs to everybody. Every object needs at most one skill.

### The levels

|                          | Easy                                 | Normal                   | Hard                                    |
| ------------------------ | ------------------------------------ | ------------------------ | --------------------------------------- |
| Melody                   | 4 notes, every toy once              | 6 notes, two toys repeat | 7 notes, three toys repeat              |
| Clues                    | name the toys                        | name the toys            | point to each other                     |
| A wrong note             | costs nothing                        | the melody starts again  | is noticed only at the end              |
| Code, drawn at the start | 3 digits                             | 4 digits                 | 5 digits, never a 9                     |
| Hints                    | the keypad says where the digits are | –                        | "not for you" without names             |
| Decoy number             | –                                    | –                        | the 9 on the sheet music („Próba o 9.”) |

## Acceptance criteria

**The adventure**

1. **Given** the adventure of the family, **When** it is read, **Then** the first floor has the Boiler Room, the Letter Sorting Room and the Toy Workshop, in this order, and the attic Santa's Bedroom. _(unit test)_
2. **Given** the completed Letter Sorting Room, **When** the host presses „Następny pokój”, **Then** the map shows seven names, none of them cut, and after the walk the Toy Workshop opens with the same elves and level. After it the bedroom opens in the same way. _(integration test; unit test of the names; E2E)_
3. **Given** a game saved after the Letter Sorting Room or after the Toy Workshop, **When** it is resumed, **Then** the right next room opens. _(integration test)_

**The toys**

4. **Given** a room file with a `toy`, **When** it is read, **Then** it needs one of the four signs, may have `openWhen`, and a wrong or missing sign is refused with the place. _(unit test)_
5. **Given** each level and a toy that is not repaired, **When** an elf presses Action at it at any point of the melody, **Then** nothing is played and no note is lost. Only the skill named above repairs it, and it stays repaired. _(unit test)_
6. **Given** each level, **When** the notes are played in the order of the table, **Then** after the last one, and not earlier, `concert` is set and all four toys are open. _(unit test)_
7. **Given** Easy, **When** a wrong toy is pressed at any point, **Then** a message comes and nothing else changes. **Given** Normal and at least one played note, **Then** no note is left and no toy is open. _(unit test for every point of the melody and every toy)_
8. **Given** Hard, **When** a note from the second to the seventh is wrong, **Then** before the end the phone says the same as for a right one, and after the seventh note no note is left, no toy is open, and the right melody then succeeds. A wrong first note is refused at once. _(unit test for every point and every toy)_
9. **Given** any level and the toy that has just played, **When** Action is pressed there again, **Then** a message comes and nothing else changes. _(unit test)_
10. **Given** all melodies of the right length without a repeated neighbour, **When** they are compared with the three clues, **Then** exactly one fits, and without any one clue at least two do. _(unit test of the table of clues, with the texts read by the reviewer)_

**The room**

11. **Given** each level and 2, 3, 4, 5 and 6 players with several seeds, **When** they play by real steps, each using only the skills they have, and read notes and digits from their own phones, **Then** they complete the room. On every level one game also comes back from a wrong note. _(playthrough)_
12. **Given** each level and any of the 57 choices of 2–6 elves, **When** the checks of all rooms are run, **Then** they pass. _(the existing tests of `content/rooms`)_
13. **Given** each object, state and level, **When** every elf looks at it, **Then** only the elf of the tables above sees the clue, or everybody if this elf is not on the floor. Before the concert nobody sees a digit; after it everybody does. _(unit test)_
14. **Given** no `concert`, **When** an elf uses the door, **Then** there is no keypad, and it says how many notes the melody has. **Given** `concert`, **Then** the keypad opens, and after the right code Action completes the room. _(unit test)_
15. **Given** Hard, **When** we read all "not for you" texts, **Then** none names an elf or a color of an elf, and none has a picture of one. No code has a 9. _(unit test)_
16. **Given** a text changed on Normal, **When** a copy of it on Easy or Hard is forgotten, **Then** a test of the room finds it. _(unit test)_

**The screens**

17. **Given** the room, **When** the TV shows it, **Then** the four toys have different shapes, not only different colors, and a playing toy is drawn differently from a quiet one. _(unit test of the shapes; playtest for the look)_
18. **Given** a phone 360×640, **When** any close-up of the room or the keypad is shown in either language, **Then** it fits without scrolling, and a digit can be read on the cards of the toys and the clock. _(E2E)_
19. **Given** everything sent during a game in this room, **When** we search it, **Then** the TV gets no clue, digit or code, nor on Hard whether a note was wrong before the end, and a phone gets a clue only while its elf looks at it. _(integration test)_
20. **Given** 1 TV and 2 phones, **When** the players go through the whole room on Easy, **Then** the room is completed, and the game goes on to the bedroom. _(E2E)_

**Playtest**

21. **Playtest:** **Given** the family on Normal with 3–4 players, **When** nobody explains the room, **Then** it takes 5–10 minutes, and the players take places at the toys and call out the notes rather than trying every toy.
22. **Playtest:** from the sofa everybody can tell the four toys apart and sees which one has just played. Starting the melody again makes the children laugh rather than cry.

## What the TV shows

- **The room** as the rooms before, 14×10 tiles of 72 px, with the HUD of S-11 (no safe pill, because there is no safe).
- **A toy** (`toy`) is new: a low round stand with a big toy, together about as tall as an elf. There is no drawing of it in `docs/design/`; the style, the colors and the simple blocks follow the furniture of file 01.
  - `drum`: a red drum with a cream skin and a golden zigzag,
  - `duck`: a yellow duck with an orange beak and a wind-up key,
  - `train`: a green engine with a chimney and big wheels,
  - `bear`: a brown sitting bear with round ears and a bow.
- **A playing toy** (open) stands in a circle of golden light and has two musical notes above it, drawn as shapes. Nothing moves, so it is light for the Christmas laptop.
- During the melody only the toy that played last shines. When the melody starts again all are dark; after the concert all four shine.
- The TV does not show which toy is next, how many notes have been played, or that a toy has to be repaired.
- The clock, the table, the crate, the shaft and the shelf look as in the rooms before.

## What the phone shows

- Close-ups, the keypad and messages as before. What each elf sees is in "The room (spoilers)"; the words are in "Texts".
- The names of the toys are words on the phone and shapes on the TV, so two languages can be used at one table.
- Which note has just been played is a word („trzeci”), never a digit, so that nobody takes it for a digit of the code.

## Texts (spoilers)

Written by Claude. A line break in a close-up is „/”. The plan may shorten a text that does not fit, without changing what it says. All texts are in the room file.

**Names and messages**

| What                            | Polish                                      | English                                           |
| ------------------------------- | ------------------------------------------- | ------------------------------------------------- |
| Room                            | Warsztat zabawek                            | Toy Workshop                                      |
| `door`                          | Drzwi warsztatu                             | Workshop door                                     |
| `runes`                         | Tablica z runami                            | Board with runes                                  |
| `drum`, `duck`, `train`, `bear` | Bęben, Kaczka, Pociąg, Miś                  | Drum, Duck, Train, Bear                           |
| `clock`                         | Grający zegar                               | Musical clock                                     |
| `table`                         | Stół z nutami                               | Table with sheet music                            |
| `shaft`                         | Szyb                                        | Shaft                                             |
| `crate`                         | Skrzynia z klockami                         | Crate of building blocks                          |
| `shelf`                         | Półka z zabawkami                           | Shelf of toys                                     |
| Sticks found                    | Są pałeczki! Bęben może już grać.           | The drumsticks! The drum can play now.            |
| Key found                       | Jest kluczyk! Kaczka może już grać.         | The key! The duck can play now.                   |
| Wheel repaired                  | Kółko naprawione! Pociąg może już grać.     | The wheel is fixed! The train can play now.       |
| A note (first … sixth)          | Gra! To był pierwszy dźwięk.                | It plays! That was the first note.                |
| The toy that has just played    | Ta zabawka właśnie grała. Teraz inna!       | This toy has just played. Now another one!        |
| Wrong first note                | Melodia zaczyna się inaczej.                | The melody starts differently.                    |
| Wrong later note, Easy          | Jeszcze nie teraz. Kto zna następny dźwięk? | Not yet. Who knows the next note?                 |
| Wrong later note, Normal        | To nie ten dźwięk. Gramy od początku!       | Not this note. We play from the start!            |
| Wrong melody at its end, Hard   | Coś się nie zgadzało. Gramy od początku!    | Something was not right. We play from the start!  |
| Concert                         | Koncert! Teraz zabawki pokazują cyfry!      | A concert! Now the toys show digits!              |
| Concert, Hard                   | Koncert! Cyfry pokazują zabawki i zegar!    | A concert! The toys and the clock show digits!    |
| Right code                      | Klik! Drzwi otwarte!                        | Click! The door is open!                          |
| Room completed                  | Co za koncert! Zabawki są gotowe na święta! | What a concert! The toys are ready for Christmas! |

**Close-ups.** "Others" is what players without the skill see. On Easy and Normal it has a picture of the elf. Action at an object that has nothing else to do opens its close-up.

| Object, state, who                  | Title PL / EN                                  | Lines PL                                                                     | Lines EN                                                                               |
| ----------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `runes`, Rune Reader, Easy          | Runy elfów / Elf runes                         | „Pierwszy gra miś. / Czwarty gra pociąg.”                                    | “The bear plays first. / The train plays fourth.”                                      |
| `runes`, Rune Reader                | Runy elfów / Elf runes                         | „Pierwsza gra kaczka. / Czwarty gra pociąg.”                                 | “The duck plays first. / The train plays fourth.”                                      |
| `runes`, Rune Reader, Hard          | Runy elfów / Elf runes                         | „Pierwszy gra pociąg, czwarta kaczka. / Siódmy dźwięk jest taki jak trzeci.” | “The train plays first, the duck fourth. / The seventh note is the same as the third.” |
| `runes`, others                     | Dziwne znaki / Strange signs                   | Runy przeczyta tylko Niebieski, czyli Tłumacz run.                           | Only Blue, the Rune Reader, can read the runes.                                        |
| `runes`, others, Hard               | Dziwne znaki / Strange signs                   | Ktoś musi znać stare pismo elfów.                                            | Somebody has to know the old elf writing.                                              |
| `clock`, Keen Ear, Easy             | Cicha melodia / A quiet melody                 | Zegar nuci: / „Drugi gra bęben.”                                             | The clock hums: / “The drum plays second.”                                             |
| `clock`, Keen Ear                   | Cicha melodia / A quiet melody                 | Zegar nuci: / „Drugi gra miś, piąta kaczka.”                                 | The clock hums: / “The bear plays second, the duck fifth.”                             |
| `clock`, Keen Ear, Hard             | Cicha melodia / A quiet melody                 | Zegar nuci: / „Drugi i piąty dźwięk gra zabawka, która potrzebuje pałeczek.” | The clock hums: / “The second and the fifth note come from the toy that needs sticks.” |
| `clock`, others                     | Grający zegar / Musical clock                  | Zegar nuci bardzo cicho. Usłyszy go tylko Fioletowy, czyli Słuch.            | The clock hums very quietly. Only Purple, the Keen Ear, can hear it.                   |
| `clock`, others, Hard               | Grający zegar / Musical clock                  | Zegar nuci bardzo cicho. Trzeba bardzo dobrego ucha.                         | The clock hums very quietly. It takes a very good ear.                                 |
| `clock`, concert, all, Hard         | Grający zegar / Musical clock                  | Wskazówka stanęła na cyfrze                                                  | The hand has stopped at a digit                                                        |
| `table`, UV Torch, Easy             | Latarka UV / UV Torch                          | Świecą nuty: / „Trzecia gra kaczka.”                                         | The notes glow: / “The duck plays third.”                                              |
| `table`, UV Torch                   | Latarka UV / UV Torch                          | Świecą nuty: / „Trzeci gra bęben, szósty miś.”                               | The notes glow: / “The drum plays third, the bear sixth.”                              |
| `table`, UV Torch, Hard             | Latarka UV / UV Torch                          | „Próba o 9. / Trzeci gra miś. / Szósty dźwięk jest taki jak pierwszy.”       | “Rehearsal at 9. / The bear plays third. / The sixth note is the same as the first.”   |
| `table`, others                     | Puste nuty / Empty sheet music                 | Kartki wyglądają na puste. Przeczyta je tylko Zielony, czyli Latarka UV.     | The sheets look empty. Only Green, the UV Torch, can read them.                        |
| `table`, others, Hard               | Puste nuty / Empty sheet music                 | Kartki wyglądają na puste, ale tylko w zwykłym świetle.                      | The sheets look empty, but only in ordinary light.                                     |
| `crate`, Strongman                  | Ciężka skrzynia / Heavy crate                  | Coś pod nią leży. / Akcja ją podniesie.                                      | Something is under it. / Action lifts it.                                              |
| `crate`, others                     | Ciężka skrzynia / Heavy crate                  | Coś pod nią leży. Podniesie ją tylko Czerwony, czyli Siłacz.                 | Something is under it. Only Red, the Strongman, can lift it.                           |
| `crate`, others, Hard               | Ciężka skrzynia / Heavy crate                  | Coś pod nią leży. Trzeba kogoś naprawdę silnego.                             | Something is under it. It takes somebody really strong.                                |
| `crate`, sticks found, all          | Skrzynia z klockami / Crate of building blocks | Pod skrzynią nic już nie ma.                                                 | There is nothing under the crate any more.                                             |
| `shaft`, Tiny                       | W szybie / In the shaft                        | Coś tu błyszczy. / Akcja to wyciągnie.                                       | Something is shining here. / Action gets it out.                                       |
| `shaft`, others                     | Za wąsko / Too narrow                          | W środku coś błyszczy. Wciśnie się tam tylko Żółty, czyli Mały.              | Something is shining inside. Only Yellow, Tiny, can squeeze in.                        |
| `shaft`, others, Hard               | Za wąsko / Too narrow                          | W środku coś błyszczy. Trzeba się tam wcisnąć.                               | Something is shining inside. Somebody has to squeeze in.                               |
| `shaft`, key found, all             | Szyb / Shaft                                   | Szyb jest już pusty.                                                         | The shaft is empty now.                                                                |
| `drum`, not repaired, all           | Bęben / Drum                                   | Bęben nie ma pałeczek. / Leżą pod czymś ciężkim.                             | The drum has no sticks. / They are under something heavy.                              |
| `duck`, not repaired, all           | Kaczka / Duck                                  | Kaczka nie ma kluczyka. / Wpadł do szybu.                                    | The duck has no key. / It fell into the shaft.                                         |
| `train`, not repaired, Handyman     | Pociąg / Train                                 | Kółko odpadło. / Akcja je naprawi.                                           | A wheel has come off. / Action fixes it.                                               |
| `train`, not repaired, others       | Pociąg / Train                                 | Kółko odpadło. Naprawi je tylko Pomarańczowy, czyli Złota rączka.            | A wheel has come off. Only Orange, the Handyman, can fix it.                           |
| `train`, not repaired, others, Hard | Pociąg / Train                                 | Kółko odpadło. Musi je obejrzeć ktoś, kto umie naprawiać.                    | A wheel has come off. Somebody who can repair things must look.                        |
| a toy that can play, all            | its name                                       | Gotowe do koncertu! / Akcja zagra jeden dźwięk.                              | Ready for the concert! / Action plays one note.                                        |
| a toy with a digit, concert, all    | its name                                       | Zabawka pokazuje cyfrę                                                       | The toy shows a digit                                                                  |
| `train`, concert, all, Easy         | Pociąg / Train                                 | Tu-tuu! Brawo! / Cyfry mają inne zabawki.                                    | Choo-choo! Bravo! / The other toys have the digits.                                    |
| `shelf`, all                        | Półka z zabawkami / Shelf of toys              | Te zabawki czekają na święta. / Dziś słuchają koncertu.                      | These toys are waiting for Christmas. / Today they listen to the concert.              |
| `door`, no concert                  | Drzwi warsztatu / Workshop door                | Drzwi czekają na koncert. / Melodia ma sześć dźwięków.                       | The door is waiting for a concert. / The melody has six notes.                         |
| `door`, concert, keypad             | Drzwi warsztatu / Workshop door                | Wpisz 4 cyfry i naciśnij OK.                                                 | Type 4 digits and press OK.                                                            |
| `door`, concert, keypad, Easy       | Drzwi warsztatu / Workshop door                | Wpisz 3 cyfry i naciśnij OK. / Mają je kaczka, miś i bęben.                  | Type 3 digits and press OK. / The duck, the bear and the drum have them.               |
| `door`, concert, keypad, Hard       | Drzwi warsztatu / Workshop door                | Wpisz 5 cyfr i naciśnij OK.                                                  | Type 5 digits and press OK.                                                            |
| `door`, open                        | Drzwi otwarte / The door is open               | Naciśnij Akcję, żeby wyjść z warsztatu.                                      | Press Action to leave the workshop.                                                    |

The door says „cztery dźwięki” / "four notes" on Easy and „siedem dźwięków” / "seven notes" on Hard. A digit is the digit card, which the phone draws by itself with „cyfra 1 z 4”.

## System impact

- **Protocol**: no new messages, so `v` stays `0`. Looks get `toy`, and signs get `drum`, `duck`, `train` and `bear`; a `toy` without a sign is refused, like `drawers`. `PROTOCOL.md` is updated.
- **Game state (`GameState`)**: no new field. The played notes are flags of the room.
- **Rooms**: `toy` joins the looks that need a `sign` and those with `openWhen`, and its card gets a digit color. Nothing else in the engine changes.
- **Rooms / content**: the new room file with its tests, and its entry on the first floor of `content/adventure.json`. The files of other rooms do not change. The rules of the toys are long but regular, so a test compares them with the table of melodies.
- **Tests**: those that play, save or list the whole adventure get the new room. `adventure-end.spec.ts` already takes 2.6 of its 4 minutes; the plan decides whether it is split.
- **New ADR needed?** No. ADR 0004 already says that rooms are data. There is no new dependency.

## Edge cases

- **2 players**: they run between four toys. There is no time limit, so it works; all missing skills belong to both.
- **6 players**: three repair while three read; then four stand at the toys and two conduct.
- **Two elves press at the same moment**: the server takes one after the other. If the second one is too early, it is a wrong note, as on a real stage.
- **An impatient child presses again and again**: the toy that has just played ignores it. A toy whose turn has not come is a wrong note; on Easy this costs nothing.
- **The melody is guessed**: possible on Easy and Normal by trying, which is a memory game of its own; accepted, as in the other rooms. On Hard trying hardly helps, because a mistake is noticed only at the end.
- **On Hard a melody is left in the middle**: the next note tells its number, so the group knows where it is. Playing on to the seventh note starts it again.
- **A player disappears**: played notes and repairs stay. Their skill belongs to everybody until they return.
- **The train is repaired with a quick double tap**: the second tap plays it. When others are already playing, this can be a wrong note.
- **A second game**: the code is new, the melody is the same (question 3).
- **The server restarts**: the game resumes before this room or the next one (S-41).

## Open questions

Answered by Claude in night mode on 2026-12-21, to be confirmed by Bartosz (details in `docs/night-log/2026-12-20.md`):

- [x] **1. What is the main idea of the room?** Something that is played together live, with the information split between three players. It uses a block of GDD section 4 that no room has used yet, and it needs nothing new in the engine.
- [x] **2. May a mistake cost something here?** Yes, a little, on Normal and Hard: some seconds of repeating. On Easy nothing. In the other rooms a mistake is free, but here the repeating is a part of the fun.
- [x] **3. Is the solution drawn at random?** No, only the code, as in rooms 2–5. More would need a new kind of randomness in the engine.
- [x] **4. Does the room need sound?** No. Sounds are S-26, and players may have the TV quiet. Everything is seen on the TV or read on a phone.
- [x] **5. Does the TV count the progress?** No. The phone of the player who acts says it, so that this player has something to tell the others. If the playtest shows that the family gets lost, a counter can be added.
