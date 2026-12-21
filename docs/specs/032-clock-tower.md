# 032. Room 9: Clock Tower

- Story: S-46
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-21) – to be confirmed by Bartosz
- Date: 2026-12-21

> **Changed later.** [Spec 034](034-three-weak-points.md) made a quick second Action of the same player do nothing, so what "Edge cases" says about double taps is no longer true. The texts here stay as they were.

> **Spoilers.** Bartosz plays this room, too. "The room (spoilers)", "Acceptance criteria", "What the TV shows", "What the phone shows", "Texts (spoilers)", "System impact" and "Edge cases" give the solution or the mechanism away. The other sections and the night log do not.

## Goal (from the player's perspective)

As a **child** I want to start a big stopped clock at the top of the tower, so that I help Santa to wake up on time.

As a **parent** I want a room where we have to work at the same moment in different places, so that we call to each other across the table.

As the **host** I want the last room before the finale to lead to it: the tower runs again, and only Santa is still asleep.

## Scope

- **The Clock Tower** („Wieża zegarowa”): a new room file `content/rooms/clock-tower.json`, 14×10 tiles, on Easy, Normal and Hard.
- **The ninth place in the adventure**, on the second floor („Drugie piętro”), after the Rune Library and before Santa's Bedroom. With it the list of ten rooms from GDD section 10 is complete.
- **Two new looks**, one tile each: `bigClock` and `smallClock`. Both show one of the signs `bell`, `sun`, `star` and `moon`, or none.
- **`signWhen`**, today only for a `book`, also for these two looks, each look with its own signs.
- Playthroughs on every level with 2 to 6 players, and an E2E scenario.
- The tests that play, save or list the whole adventure get the new room, without losing what they check.
- `GDD.md` (glossary, a short entry about the room without its solution), `PROTOCOL.md`, `content/rooms/README.md` and the README files of changed modules updated.

## Out of scope

- New effects, conditions, messages or fields of the room file.
- Time that runs by itself, a time limit, a penalty, a solution drawn at random.
- Changing the light or the colors of the whole room with the time of day, moving gears and other animations (Christmas laptop, GDD section 10 "Hardware").
- Carried items, pressure plates and pushed objects in this room. Changes in Santa's Bedroom.

## The room (spoilers)

**Main idea:** the time. One big clock decides what time of day it is in the whole tower, and different things can be seen at different times. While one elf turns the clock, the others stand elsewhere and say what they see. Then they set three small clocks, which take their time from the big one.

It differs from the rooms before: what one player does changes what another one sees on their phone, at the other end of the room. In the library (room 8) every book was turned by itself; here the three small clocks have only one common source, so the group has to agree on the time. Nothing is carried (rooms 2, 3 and 10) or searched for (room 5), and there is no order (rooms 3 and 6).

### The times

There are four, always in this order, and after the night comes the morning. The clocks show pictures and no hours, so no number can be taken for a digit of the code.

| Time    | Polish  | Picture | What can be seen only then                     |
| ------- | ------- | ------- | ---------------------------------------------- |
| morning | ranek   | bell    | the cuckoo on the shelf talks (Keen Ear)       |
| day     | dzień   | sun     | the sun shines into the shaft (Tiny)           |
| evening | wieczór | star    | the ink on the table glows (UV Torch)          |
| night   | noc     | moon    | the runes shine in the moonlight (Rune Reader) |

### The map

`x` grows to the right and down on the TV, `y` to the left and down. `.` is free floor, `s` a starting tile, `B` the big clock, `1` to `3` the small ones.

```
      x 0 1 2 3 4 5 6 7 8 9 10 11 12 13
y 0     . . . S S S . . X . E  E  .  .
y 1     . . . . . . . . . . .  .  .  .
y 2     R . . . . . . . . . .  .  .  .
y 3     R . . . . . . . . C .  .  2  .
y 4     . . . . . . B . . . .  .  .  .
y 5     . . 1 . . . . . . . .  .  .  V
y 6     . . . . . . . . . . .  .  .  .
y 7     . s s s . . . . . . .  3  .  .
y 8     . s s s . . N N . . .  .  .  .
y 9     . . . . . . . . . . .  .  .  .
```

| Object     | Look              | Tiles                              | Used from                         |
| ---------- | ----------------- | ---------------------------------- | --------------------------------- |
| `door`     | `door`            | E (10, 0), (11, 0), does not block | its own tiles                     |
| `runes`    | `runeBoard`       | R (0, 2), (0, 3), does not block   | its own tiles                     |
| `bigClock` | `bigClock`, new   | B (6, 4)                           | the tiles next to it              |
| `kitchen`  | `smallClock`, new | 1 (2, 5)                           | the tiles next to it              |
| `stable`   | `smallClock`      | 2 (12, 3)                          | the tiles next to it              |
| `workshop` | `smallClock`      | 3 (11, 7)                          | the tiles next to it              |
| `crank`    | `valve`           | C (9, 3), without a sign           | the tiles next to it              |
| `shelf`    | `shelf`           | S (3, 0), (4, 0), (5, 0)           | the tiles next to it              |
| `table`    | `table`           | N (6, 8), (7, 8)                   | the tiles next to it              |
| `crate`    | `crate`           | X (8, 0)                           | the tiles next to it              |
| `shaft`    | `shaft`           | V (13, 5), does not block          | its tile and the tiles next to it |

- The big clock stands in the middle, the small ones far from it and from each other.
- Starting tiles: Strongman (1, 7), Handyman (2, 7), Tiny (3, 7), UV Torch (1, 8), Rune Reader (2, 8), Keen Ear (3, 8).
- `tileWidth` is 72, as in rooms 2–8. No tile is in reach of two objects, and no single elf standing still cuts the floor in two (checked by a script).
- The plan may move furniture when a check of `content/rooms` or a covered picture asks for it, but the small clocks stay far from the big one.

### The way to the exit

1. **The big clock** has stopped and shows nothing. The first Action starts it at the morning, and every next one moves it on: morning → day → evening → night → morning. Everybody can do it, at any time until the end.
2. **The clues.** Three players each know a part of when the kitchen, the stable and the workshop have to be woken. Each clue can be seen only at its time.
3. **The small clocks.** Action at a small clock gives it the time that the big one shows now. It keeps this time until somebody sets it again. The TV shows it.
4. **The crank.** With the right three times it starts the tower (flag `towerOn`), turns golden, and the small clocks cannot be set any more. With other times nothing changes, and it costs nothing.
5. **The digits.** Two can be found before that, the others only when the tower runs. Some still need their time of day.
6. **The door** then has a keypad, and the right code opens it (flag `doorOpen`). One elf goes out.

### The right times

| Level  | Kitchen | Stable  | Workshop |
| ------ | ------- | ------- | -------- |
| Easy   | night   | morning | day      |
| Normal | evening | night   | morning  |
| Hard   | day     | night   | night    |

| Who, where, when              | Easy                      | Normal                                                  | Hard                                                       |
| ----------------------------- | ------------------------- | ------------------------------------------------------- | ---------------------------------------------------------- |
| Rune Reader, the runes, night | the kitchen at night      | the stable is 1 move of the big clock after the kitchen | the workshop is 2 moves of the big clock after the kitchen |
| Keen Ear, the shelf, morning  | the stable in the morning | nobody by day, and every clock at another time          | exactly two of the clocks ring at the same time            |
| UV Torch, the table, evening  | the workshop by day       | the workshop not in the evening                         | the stable at night, the kitchen not                       |

On every level exactly one of the 64 settings fits all three clues (checked by a script). Without the runes there are 4, 4 and 6 (Easy, Normal, Hard), without the shelf 4, 12 and 3, without the table 4, 2 and 8.

**What the crank says to wrong times.** On Easy it names the first clock that is not right yet, in the order kitchen, stable, workshop. On Normal and Hard it only says that some clock is wrong. A small clock that was never set is a wrong one.

**The digits**

| Digit | Where, who                 | When               | Easy | Normal | Hard |
| ----- | -------------------------- | ------------------ | ---- | ------ | ---- |
| 1     | under the crate, Strongman | any time           | yes  | yes    | yes  |
| 2     | in the shaft, Tiny         | day                | yes  | yes    | yes  |
| 3     | the crank, Handyman        | `towerOn`          | yes  | yes    | yes  |
| 4     | the runes, Rune Reader     | `towerOn`, night   | –    | yes    | yes  |
| 5     | the shelf, Keen Ear        | `towerOn`, morning | –    | –      | yes  |

The usual rule holds: the skill of an elf who is not on the floor belongs to everybody. Every object needs at most one skill at a time.

### The levels

|                          | Easy                                 | Normal                 | Hard                           |
| ------------------------ | ------------------------------------ | ---------------------- | ------------------------------ |
| The clues                | said directly                        | have to be combined    | have to be thought through     |
| When something is seen   | said directly                        | said with the picture  | a hint                         |
| Wrong times              | the crank names the clock            | the crank only says no | the crank only says no         |
| Code, drawn at the start | 3 digits                             | 4 digits               | 5 digits, never a 2            |
| Hints                    | the keypad says where the digits are | –                      | "not for you" without names    |
| Decoy number             | –                                    | –                      | the 2 in the clue of the runes |

## Acceptance criteria

**The adventure**

1. **Given** the adventure of the family, **When** it is read, **Then** the second floor has the Gingerbread Kitchen, the Rune Library and the Clock Tower, in this order, and the attic Santa's Bedroom: ten rooms. _(unit test)_
2. **Given** the completed library, **When** the host presses „Następny pokój”, **Then** the map shows four floors and ten names, none of them cut, and after the walk the tower opens with the same elves and level. After it the bedroom opens in the same way. _(integration test; unit test of the names; E2E)_
3. **Given** a game saved after the library or after the tower, **When** it is resumed, **Then** the right next room opens. _(integration test)_

**The clocks**

4. **Given** a room file, **When** it is read, **Then** a `bigClock` and a `smallClock` need `signWhen` with signs from `bell`, `sun`, `star` and `moon`; a sign of another look, no sign at all, a flag that nothing sets, the same flag twice, and a `sign` or `openWhen` on them are refused with the place. What is accepted and refused for a `book` and all other looks stays as it is. _(unit test)_
5. **Given** the big clock, **When** an elf presses Action five times, **Then** it shows bell, sun, star, moon and bell, at most one of its flags is ever set, and no small clock changes, also after `towerOn`. _(unit test)_
6. **Given** each small clock and each time of the big one, **When** an elf uses the small one, **Then** it shows this time, whatever it showed before, no other clock changes, and at most one of its flags is set. While the big clock stands still, and after `towerOn`, nothing changes. _(unit test)_

**The crank**

7. **Given** each level, **When** the crank is used with any of the 125 settings (every small clock unset or at one of four times), **Then** `towerOn` is set for exactly the one in the table; every other one stays as it is and gives the message of its level. The time of the big clock does not matter. _(unit test)_
8. **Given** all 64 settings, **When** they are compared with the three clues of a level, **Then** exactly one fits, and without any one clue at least two do. _(unit test of the table of clues, with the texts read by the reviewer)_

**The room**

9. **Given** each level and 2, 3, 4, 5 and 6 players with several seeds, **When** they play by real steps, each using only the skills they have, and read clues and digits from their own phones, **Then** they complete the room. On every level one game also comes back from wrong times. _(playthrough)_
10. **Given** each level and any of the 57 choices of 2–6 elves, **When** the checks of all rooms are run, **Then** they pass. _(the existing tests of `content/rooms`)_
11. **Given** each object, state, time and level, **When** every elf looks at it, **Then** only the elf of the tables above sees the clue or the digit, and only at its time, or everybody if this elf is not on the floor. Digits 3 to 5 are seen only after `towerOn`. _(unit test)_
12. **Given** an elf with an open close-up of the runes, the shelf, the table or the shaft, **When** another elf moves the big clock, **Then** the close-up changes at once, both when its time comes and when it goes. _(integration test with two phones)_
13. **Given** no `towerOn`, **When** an elf uses the door, **Then** there is no keypad. **Given** `towerOn`, **Then** the keypad opens, and after the right code Action completes the room. _(unit test)_
14. **Given** Hard, **When** we read all "not for you" texts, **Then** none names an elf or a color of an elf, and none has a picture of one. No code has a 2. _(unit test)_
15. **Given** a text changed on Normal, **When** a copy of it on Easy or Hard is forgotten, **Then** a test of the room finds it. _(unit test)_

**The screens**

16. **Given** a big or a small clock, **When** its time changes, **Then** its picture on the TV changes. The state without a time and each of the four times differ by shape, not only by color, and a big clock cannot be taken for a small one. _(unit test of the shapes; E2E)_
17. **Given** all furniture of the room and an elf on any tile next to a clock, **When** the TV shows it, **Then** the picture of its time is fully visible and at least 24 px high. _(unit test)_
18. **Given** a phone 360×640, **When** any close-up of the room or the keypad is shown in either language, **Then** it fits without scrolling, and every digit can be read on its card. _(E2E)_
19. **Given** everything sent during a game in this room, **When** we search it, **Then** the TV gets no clue, digit, code, flag or right setting, and a phone gets a clue only while its elf looks at it at the right time. _(integration test)_
20. **Given** 1 TV and 2 phones, **When** the players go through the whole room on Easy, **Then** the room is completed, and the game goes on to the bedroom. _(E2E)_

**Playtest**

21. **Playtest:** **Given** the family on Normal with 3–4 players, **When** nobody explains the room, **Then** it takes 5–10 minutes, and the players find out by themselves that the big clock changes what the others see.
22. **Playtest:** from the sofa everybody can read the time on all four clocks, also with six elves on the floor.

## What the TV shows

- **The room** as the rooms before, 14×10 tiles of 72 px, with the HUD of S-11 (no safe pill, because there is no safe).
- **The big clock** (`bigClock`) is new; there is no drawing of it in `docs/design/`. It is a high, dark wooden clock with a wide round cream face and a golden rim, flat to the screen and above the cap of an elf in front of it.
  - It has the picture of the time now, big, in the middle of the face, and a golden pointer at one of four places on the rim: up in the morning, then right, down and left.
  - Stopped: no picture and no pointer, only two dark hands that hang down.
- **A small clock** (`smallClock`) is new, too: a thin post with a round face, clearly smaller than the big one, with the picture of its time. Not set: an empty face with a dash. All three look the same; the phone says which one it is.
- The pictures are signs that the game already has (bell, sun, star, moon).
- **The crank** is the wheel of the Boiler Room without a sign. It turns golden when the tower runs, so everybody sees that it has worked.
- Nothing moves by itself, and the light of the room does not change, so it is light for the Christmas laptop.
- The TV does not show which small clock is right, whose it is, or that something can be seen now.
- The door, the board, the shelf, the table, the crate and the shaft look as in the rooms before.

## What the phone shows

- Close-ups, the keypad and messages as before. What each elf sees is in "The room (spoilers)"; the words are in "Texts".
- Where the phone tells what a clock shows, the time has the name of its picture beside it („wieczór (gwiazda)”), so two languages can be used at one table.
- An open close-up changes by itself when somebody moves the big clock. The game can already do this.

## Texts (spoilers)

Written by Claude. A line break in a close-up is „/”. The plan may shorten a text that does not fit, without changing what it says. All texts are in the room file.

**The words for the times**

| Where                              | Polish                                                            | English                                                 |
| ---------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------- |
| the big clock, and small close-ups | ranek (dzwonek), dzień (słońce), wieczór (gwiazda), noc (księżyc) | morning (bell), day (sun), evening (star), night (moon) |
| the message of a small clock       | rano, w dzień, wieczorem, w nocy                                  | in the morning, by day, in the evening, at night        |

**Names and messages** (at most 70 characters in a message)

| What                                | Polish                                                   | English                                                    |
| ----------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------- |
| Room                                | Wieża zegarowa                                           | Clock Tower                                                |
| `door`                              | Drzwi wieży                                              | Tower door                                                 |
| `runes`                             | Tablica z runami                                         | Board with runes                                           |
| `bigClock`                          | Wielki zegar                                             | Big clock                                                  |
| `kitchen`                           | Zegar kuchni                                             | Kitchen clock                                              |
| `stable`                            | Zegar stajni                                             | Stable clock                                               |
| `workshop`                          | Zegar warsztatu                                          | Workshop clock                                             |
| `crank`                             | Korba wieży                                              | Tower crank                                                |
| `shelf`                             | Półka z kukułką                                          | Shelf with a cuckoo                                        |
| `table`                             | Stół zegarmistrza                                        | Clockmaker's table                                         |
| `crate`                             | Skrzynia z trybami                                       | Crate of gears                                             |
| `shaft`                             | Szyb                                                     | Shaft                                                      |
| Big clock moved (each time)         | Tik-tak! W całej wieży jest teraz wieczór (gwiazda).     | Tick-tock! In the whole tower it is now evening (star).    |
| Small clock set (each, each time)   | Zegar warsztatu zadzwoni wieczorem.                      | The workshop clock will ring in the evening.               |
| Small clock, the big one is stopped | Wielki zegar stoi. Najpierw trzeba go uruchomić.         | The big clock has stopped. Start it first.                 |
| Small clock after `towerOn`         | Wieża działa! Tego zegara już nie przestawiamy.          | The tower is running! We leave this clock alone now.       |
| Wrong times, Easy (each clock)      | Zgrzyt! Zegar warsztatu dzwoni o złej porze.             | Crunch! The workshop clock rings at the wrong time.        |
| Wrong times                         | Zgrzyt! Któryś mały zegar dzwoni o złej porze.           | Crunch! One of the small clocks rings at the wrong time.   |
| Right times                         | Bim-bam! Wieża działa! Obejrzyjcie wszystko jeszcze raz. | Ding-dong! The tower is running! Look at everything again. |
| Right code                          | Klik! Drzwi otwarte!                                     | Click! The door is open!                                   |
| Room completed                      | Wieża bije! Tylko Mikołaj jeszcze śpi.                   | The tower strikes! Only Santa is still asleep.             |

**Close-ups.** "Others" is what players without the skill see. On Easy and Normal it has a picture of the elf. "Another time" also means a stopped big clock, and is what everybody sees then, also the elf with the skill. Action at an object that has nothing else to do opens its close-up. A row without a level is for Normal and for every level without a row of its own.

| Object, state, who                          | Title PL / EN                              | Lines PL                                                                                        | Lines EN                                                                                                          |
| ------------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `bigClock`, stopped, all                    | Wielki zegar stoi / The big clock is still | Akcja go uruchomi.                                                                              | Action starts it.                                                                                                 |
| `bigClock`, a time, all                     | Wielki zegar / Big clock                   | Teraz: ranek (dzwonek). / Kolejność: ranek, dzień, wieczór, noc. / Akcja przesuwa wskazówkę.    | Now: morning (bell). / Order: morning, day, evening, night. / Action moves the hand.                              |
| a small clock, not set, all                 | its name                                   | Jeszcze nie wie, kiedy ma dzwonić. / Akcja da mu porę z wielkiego zegara.                       | It does not know yet when to ring. / Action gives it the time of the big clock.                                   |
| a small clock, set, all                     | its name                                   | Zadzwoni: ranek (dzwonek). / Akcja da mu porę z wielkiego zegara.                               | It will ring: morning (bell). / Action gives it the time of the big clock.                                        |
| a small clock, `towerOn`, all               | its name                                   | Tyka równo z całą wieżą.                                                                        | It ticks together with the whole tower.                                                                           |
| `crank`, before `towerOn`, all              | Korba wieży / Tower crank                  | Trzy małe zegary budzą kuchnię, stajnię i warsztat. / Gdy każdy ma dobrą porę, zakręćcie korbą. | Three small clocks wake the kitchen, the stable and the workshop. / When each has the right time, turn the crank. |
| `crank`, `towerOn`, Handyman                | Między trybami / Between the gears         | Na najmniejszym trybie jest cyfra                                                               | There is a digit on the smallest gear                                                                             |
| `crank`, `towerOn`, others                  | Tryby się kręcą / The gears are turning    | Coś na nich widać. Sprawdzi to tylko Pomarańczowy, czyli Złota rączka.                          | Something is on them. Only Orange, the Handyman, can check it.                                                    |
| `crank`, `towerOn`, others, Hard            | Tryby się kręcą / The gears are turning    | Coś na nich widać. Trzeba kogoś, kto zna się na maszynach.                                      | Something is on them. It takes somebody who knows machines.                                                       |
| `runes`, another time, Easy                 | Ciemna tablica / Dark board                | Te runy świecą tylko w nocy.                                                                    | These runes shine only at night.                                                                                  |
| `runes`, another time                       | Ciemna tablica / Dark board                | Te runy świecą tylko przy księżycu.                                                             | These runes shine only by the moon.                                                                               |
| `runes`, another time, Hard                 | Ciemna tablica / Dark board                | Te runy lubią srebrne światło.                                                                  | These runes like silver light.                                                                                    |
| `runes`, night, Rune Reader, Easy           | Świecące runy / Shining runes              | „Kuchnia wstaje w nocy, / bo piecze pierniki.”                                                  | “The kitchen gets up at night / to bake gingerbread.”                                                             |
| `runes`, night, Rune Reader                 | Świecące runy / Shining runes              | „Kuchnia wstaje. / Wielki zegar rusza się raz / i wstaje stajnia.”                              | “The kitchen gets up. / The big clock moves once, / and the stable gets up.”                                      |
| `runes`, night, Rune Reader, Hard           | Świecące runy / Shining runes              | „Kuchnia wstaje. / Wielki zegar rusza się 2 razy / i wstaje warsztat.”                          | “The kitchen gets up. / The big clock moves 2 times, / and the workshop gets up.”                                 |
| `runes`, night, others                      | Świecące runy / Shining runes              | Runy przeczyta tylko Niebieski, czyli Tłumacz run.                                              | Only Blue, the Rune Reader, can read the runes.                                                                   |
| `runes`, night, others, Hard                | Świecące runy / Shining runes              | Ktoś musi znać stare pismo elfów.                                                               | Somebody has to know the old elf writing.                                                                         |
| `runes`, `towerOn`, night, Rune Reader      | Nowe runy / New runes                      | Napis się zmienił. Teraz to cyfra                                                               | The writing has changed. Now it is a digit                                                                        |
| `runes`, `towerOn`, all, Easy               | Tablica z runami / Board with runes        | Runy zgasły. Wieża działa!                                                                      | The runes have gone out. The tower is running!                                                                    |
| `shelf`, another time, Easy                 | Kukułka śpi / The cuckoo is asleep         | Kukułka mówi tylko rano.                                                                        | The cuckoo talks only in the morning.                                                                             |
| `shelf`, another time                       | Kukułka śpi / The cuckoo is asleep         | Obudzi ją dopiero dzwonek.                                                                      | Only the bell will wake it.                                                                                       |
| `shelf`, another time, Hard                 | Kukułka śpi / The cuckoo is asleep         | Chrapie. Wstanie dopiero o świcie.                                                              | It is snoring. It will not get up before dawn.                                                                    |
| `shelf`, morning, Keen Ear, Easy            | Kukułka szepcze / The cuckoo whispers      | „Kuku! Stajnia wstaje rano.”                                                                    | “Cuckoo! The stable gets up in the morning.”                                                                      |
| `shelf`, morning, Keen Ear                  | Kukułka szepcze / The cuckoo whispers      | „Kuku! W dzień nie wstaje nikt, / a każdy o innej porze.”                                       | “Cuckoo! Nobody gets up by day, / and each at a different time.”                                                  |
| `shelf`, morning, Keen Ear, Hard            | Kukułka szepcze / The cuckoo whispers      | „Kuku! Dwa zegary dzwonią razem, / a trzeci o innej porze.”                                     | “Cuckoo! Two clocks ring together, / and the third at another time.”                                              |
| `shelf`, morning, others                    | Kukułka szepcze / The cuckoo whispers      | Szepcze bardzo cicho. Usłyszy ją tylko Fioletowy, czyli Słuch.                                  | It whispers very quietly. Only Purple, the Keen Ear, can hear it.                                                 |
| `shelf`, morning, others, Hard              | Kukułka szepcze / The cuckoo whispers      | Szepcze bardzo cicho. Trzeba bardzo dobrego ucha.                                               | It whispers very quietly. It takes a very good ear.                                                               |
| `shelf`, `towerOn`, morning, Keen Ear, Hard | Kukułka szepcze / The cuckoo whispers      | „Kuku! Zapamiętaj cyfrę…”                                                                       | “Cuckoo! Remember the digit…”                                                                                     |
| `shelf`, `towerOn`, all, Easy and Normal    | Półka z kukułką / Shelf with a cuckoo      | Kukułka słucha, jak bije wieża.                                                                 | The cuckoo listens to the tower.                                                                                  |
| `table`, another time, Easy                 | Pusta kartka / Empty sheet                 | Ten atrament świeci tylko wieczorem.                                                            | This ink glows only in the evening.                                                                               |
| `table`, another time                       | Pusta kartka / Empty sheet                 | Ten atrament czeka na gwiazdę.                                                                  | This ink is waiting for the star.                                                                                 |
| `table`, another time, Hard                 | Pusta kartka / Empty sheet                 | Ten atrament czeka na pierwsze światełko na niebie.                                             | This ink is waiting for the first little light in the sky.                                                        |
| `table`, evening, UV Torch, Easy            | Świecąca kartka / Glowing sheet            | „Warsztat wstaje w dzień.”                                                                      | “The workshop gets up by day.”                                                                                    |
| `table`, evening, UV Torch                  | Świecąca kartka / Glowing sheet            | „Warsztat nie wstaje wieczorem.”                                                                | “The workshop does not get up in the evening.”                                                                    |
| `table`, evening, UV Torch, Hard            | Świecąca kartka / Glowing sheet            | „Stajnia wstaje w nocy, / a kuchnia o innej porze.”                                             | “The stable gets up at night, / and the kitchen at another time.”                                                 |
| `table`, evening, others                    | Blada kartka / Pale sheet                  | Coś na niej świeci. Przeczyta to tylko Zielony, czyli Latarka UV.                               | Something glows on it. Only Green, the UV Torch, can read it.                                                     |
| `table`, evening, others, Hard              | Blada kartka / Pale sheet                  | Coś na niej świeci, ale za słabo na zwykłe oczy.                                                | Something glows on it, but too faintly for ordinary eyes.                                                         |
| `crate`, Strongman                          | Pod skrzynią / Under the crate             | Na podłodze jest cyfra                                                                          | There is a digit on the floor                                                                                     |
| `crate`, others                             | Ciężka skrzynia / Heavy crate              | Coś pod nią jest. Podniesie ją tylko Czerwony, czyli Siłacz.                                    | Something is under it. Only Red, the Strongman, can lift it.                                                      |
| `crate`, others, Hard                       | Ciężka skrzynia / Heavy crate              | Coś pod nią jest. Trzeba kogoś naprawdę silnego.                                                | Something is under it. It takes somebody really strong.                                                           |
| `shaft`, another time, Easy                 | Ciemny szyb / Dark shaft                   | Widać tu coś tylko w dzień.                                                                     | Something can be seen here only by day.                                                                           |
| `shaft`, another time                       | Ciemny szyb / Dark shaft                   | Zagląda tu tylko słońce.                                                                        | Only the sun looks in here.                                                                                       |
| `shaft`, another time, Hard                 | Ciemny szyb / Dark shaft                   | Teraz jest tu za ciemno.                                                                        | It is too dark in here now.                                                                                       |
| `shaft`, day, Tiny                          | W szybie / In the shaft                    | Słońce świeci na małą cyfrę                                                                     | The sun shines on a little digit                                                                                  |
| `shaft`, day, others                        | Za wąsko / Too narrow                      | Słońce coś tam oświetla. Wciśnie się tam tylko Żółty, czyli Mały.                               | The sun shines on something. Only Yellow, Tiny, can squeeze in.                                                   |
| `shaft`, day, others, Hard                  | Za wąsko / Too narrow                      | Słońce coś tam oświetla. Trzeba się tam wcisnąć.                                                | The sun shines on something. Somebody has to squeeze in.                                                          |
| `door`, before `towerOn`                    | Drzwi wieży / Tower door                   | Zamek ruszy dopiero razem z wieżą.                                                              | The lock will work only when the tower does.                                                                      |
| `door`, `towerOn`, keypad                   | Drzwi wieży / Tower door                   | Wpisz 4 cyfry i naciśnij OK.                                                                    | Type 4 digits and press OK.                                                                                       |
| `door`, `towerOn`, keypad, Easy             | Drzwi wieży / Tower door                   | Wpisz 3 cyfry i naciśnij OK. / Są pod skrzynią, w szybie i przy korbie.                         | Type 3 digits and press OK. / Look under the crate, in the shaft and at the crank.                                |
| `door`, `towerOn`, keypad, Hard             | Drzwi wieży / Tower door                   | Wpisz 5 cyfr i naciśnij OK.                                                                     | Type 5 digits and press OK.                                                                                       |
| `door`, open                                | Drzwi otwarte / The door is open           | Naciśnij Akcję, żeby wyjść z wieży.                                                             | Press Action to leave the tower.                                                                                  |

A digit is the digit card, which the phone draws by itself with „cyfra 1 z 4”. After `towerOn` the runes and the shelf, where a digit is left on this level, keep their texts for another time and for others; the table keeps all its texts.

## System impact

- **Protocol**: no new messages, so `v` stays `0`. Looks get `bigClock` and `smallClock` with the signs `bell`, `sun`, `star` and `moon`. As for a `book`, the sign may change during a room and is left out while there is none. `PROTOCOL.md` is updated.
- **Game state (`GameState`)**: no new field. Every clock has one flag for each time.
- **Rooms**: no new field. `signWhen` is accepted for two more looks. The clocks are ordinary rules that clear flags and set one, as the pages of a book. A small clock has one rule for each time of the big one.
- **Rooms / content**: the new room file with its tests, and one more room on the second floor in `content/adventure.json`. The files of other rooms do not change.
- **TV and phone**: two new shapes, and the colors of their cards. A `clock`, the alarm clock of rooms 6 and 10, stays as it is.
- **Tests**: those that play, save or list the whole adventure get the new room. The plan decides whether the E2E adventure needs a fourth file to stay below its time limit.
- **New ADR needed?** No. Rooms stay data as in ADR 0004, and there is no new dependency.

## Edge cases

- **2 players**: all missing skills belong to both. One can stay at the big clock while the other one walks; a player alone can also set the time and then go and look, because the time stays. Nothing has a time limit.
- **6 players**: one at the big clock, four at the places with a time, one at the crate; then three at the small clocks.
- **Two groups want different times**: the last Action counts, and the TV shows the time to everybody. They have to agree; this is the idea of the room.
- **Somebody plays with the big clock all the time**: a close-up may change while another player reads it. It costs nothing, and the others see who stands there.
- **A quick double tap** at the big clock skips a time; three more presses bring it back. At a small clock it changes nothing more. At the crank with the right times the second tap opens its close-up, so the message may be missed, but everybody sees the golden crank on the TV.
- **The times are guessed**: 64 settings are too many to try by walking. On Easy the crank helps clock by clock; accepted.
- **Digit 2 is not found before the tower runs**: the big clock still moves, so every digit can be found until the end.
- **Whether the big clock may go from the night to the morning between two clocks** does not matter for the solution: with both readings of the runes on Normal and Hard only one setting fits all three clues.
- **"The next one who gets up"** must not be a way to read the runes on Normal: then morning / evening / night would fit, too. So the text counts moves of the big clock (changed after the review, B1).
- **A player disappears**: all clocks stay as they are, and their skill belongs to everybody until they return.
- **A second game**: the code is new, the right times are the same (question 3).
- **The server restarts**: the game resumes before this room or the next one (S-41).

## Open questions

Answered by Claude in night mode on 2026-12-21, to be confirmed by Bartosz (details in `docs/night-log/2026-12-20.md`):

- [x] **1. What is the main idea of the room?** One thing that everybody shares and that changes the room for the others. No room has used this yet, it fits the name, and it makes players call to each other.
- [x] **2. May the engine get something new for it?** Only two new pictures on the TV; an existing optional field is allowed for them, too. No new kind of rule.
- [x] **3. Is the solution drawn at random?** No, only the code, as in rooms 2–8.
- [x] **4. Does a mistake cost anything?** No. Agreeing with each other is hard enough, and children should be free to try.
- [x] **5. Are there pressure plates or things to carry?** No. The finale right after this room has both.
