# 020. Room 2: Parcel Warehouse

- Story: S-37
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Date: 2026-12-20

> **Spoilers.** Bartosz plays this room, too. Everything below "The room (spoilers)" gives the solution away. The sections before it, "Open questions" and the night log do not.

## Goal (from the player's perspective)

As a **child** I want to carry a parcel about which only I know something, and find out from the others where it belongs, so that they need me and I need them.

As a **parent** I want a bigger room in which everybody has something to do at the same time, so that nobody watches the others play.

As the **host** I want the adventure to go on after the Packing Room, so that the evening does not end after three minutes.

## Scope

- **The Parcel Warehouse** („Magazyn paczek”): a new room file `content/rooms/parcel-warehouse.json`, 14×10 tiles, on Easy, Normal and Hard.
- **The second place in the adventure**, on the ground floor after the Packing Room. The family now sees the map between rooms and the total time.
- **One new look of an object: a shelf**, for a warehouse that looks like one.
- Playthroughs of the room on every level with 2 to 6 players, and an E2E scenario.
- The existing tests that expect the adventure to end after the Packing Room are changed to the new list, without losing what they check.
- `GDD.md` (a short entry about room 2 without its solution), `content/rooms/README.md` and the README files of changed modules updated.

## Out of scope

- New blocks, conditions or effects of the room engine. The room uses what S-07 to S-10 and S-33 to S-36 built.
- Parcels that are seen lying on the shelf, parcels with labels drawn at random, parcels of other sizes.
- The rest of the HUD, final graphics and sounds (S-11, S-26), the Elf Helper (S-19).
- A change of the Packing Room, of the map or of the story texts of the adventure.
- The final Packing Room (S-13 to S-17), which has its own tasks with plates, a scale and labels.

## The room (spoilers)

**Main idea:** who carries a parcel knows what is written on it, and somebody else knows where such a parcel goes.

### The map

`x` grows to the right and down on the TV, `y` to the left and down. `.` is free floor, `s` a starting tile, `1`–`3` plates, `*` a parcel of Normal, `+` one that is only on Hard.

```
      x 0 1 2 3 4 5 6 7 8 9 10 11 12 13
y 0     T . . S S S . . . . D  D  .  .
y 1     . . . . . . . . . . .  .  .  .
y 2     . . * . . * . . 3 . .  .  C  .
y 3     . . . . . . . . . . +  .  .  .
y 4     R . + . . . t t . * .  .  .  +
y 5     R . . * . . . . . . .  .  2  .
y 6     . . . . . . . . . . .  .  .  .
y 7     . . 1 . s s s . B B B  B  .  .
y 8     . * . . s s s . . . .  .  *  .
y 9     . . . . . . . + . . .  .  .  .
```

| Object           | Look        | Tiles                                        | Used from            |
| ---------------- | ----------- | -------------------------------------------- | -------------------- |
| `tree`           | `tree`      | T (0, 0)                                     | nothing to do        |
| `door`           | `door`      | D (10, 0), (11, 0), does not block           | its own tiles        |
| `runes`          | `runeBoard` | R (0, 4), (0, 5), does not block             | its own tiles        |
| `shelf`, a place | `shelf`     | S (3, 0) to (5, 0)                           | the tiles next to it |
| `table`, a place | `table`     | t (6, 4), (7, 4)                             | the tiles next to it |
| `belt`, a place  | `conveyor`  | B (8, 7) to (11, 7)                          | the tiles next to it |
| `crate`          | `crate`     | C (12, 2)                                    | the tiles next to it |
| `power`          | plates      | in this order: 1 (2, 7), 2 (12, 5), 3 (8, 2) | –                    |

- Starting tiles: Strongman (4, 7), Handyman (5, 7), Tiny (6, 7), UV Torch (4, 8), Rune Reader (5, 8), Keen Ear (6, 8).
- `tileWidth` is 72. The floor is then 432 px high and its walls end 8 px below the top of the screen. With 16×12 tiles they would end 64 px above it.
- Nothing in the room can be pushed, so the crate cannot close any way. It is too heavy to move; only its lid opens.

### The way to the exit

Three strands that can be done at the same time and in any order, and then the door:

1. **Parcels.** Each one goes to the table, the shelf or the belt. Three rules decide, and each is found somewhere else. A full place shows a digit to one skill.
2. **The crate.** The Strongman opens the lid and finds a digit (on Easy a note with rules instead).
3. **The power.** Elves stand on the shining plates together. Only then does the lock in the door work.
4. **The door.** The code is typed at the door itself, on the keypad, with the digits the players tell each other. Then one elf goes out.

Every elf has an own piece of knowledge, and the usual rule holds: the skill of an elf who is not on the floor belongs to everybody.

| Elf         | Easy                    | Normal                  | Hard                                 |
| ----------- | ----------------------- | ----------------------- | ------------------------------------ |
| Rune Reader | the rule of the shelf   | the rule of the shelf   | the rule of the shelf; later digit 5 |
| UV Torch    | the rule of the belt    | the rule of the belt    | the rule of the belt                 |
| Keen Ear    | digit 1, the full table | digit 1, the full table | digit 1, the full table              |
| Tiny        | digit 2, the full shelf | digit 2, the full shelf | digit 2, the full shelf              |
| Handyman    | digit 3, the full belt  | digit 3, the full belt  | digit 3, the full belt               |
| Strongman   | a note with both rules  | digit 4, the crate      | digit 4, the crate                   |

### The rules of the parcels

- **Glass** goes on the table, whatever it weighs. Everybody can read this on the table.
- **Not glass, 20 kg or less** goes on the shelf. This is in the runes.
- **Not glass, more than 20 kg** goes on the belt. This glows on the belt under the UV Torch.
- **A return** stays on the floor (only on Hard; it is in the runes).

| Item   | Tile    | Label         | Easy  | Normal | Hard  |
| ------ | ------- | ------------- | ----- | ------ | ----- |
| `p1`   | (2, 2)  | glass, 14 kg  | table | table  | table |
| `p2`   | (12, 8) | glass, 32 kg  | –     | table  | table |
| `p3`   | (9, 4)  | 11 kg         | shelf | shelf  | shelf |
| `p4`   | (1, 8)  | 19 kg         | –     | shelf  | shelf |
| `p5`   | (5, 2)  | 24 kg         | belt  | belt   | belt  |
| `p6`   | (3, 5)  | 41 kg         | belt  | belt   | belt  |
| `p7`   | (13, 4) | 17 kg         | –     | –      | shelf |
| `p8`   | (7, 9)  | 28 kg         | –     | –      | belt  |
| `ret1` | (2, 4)  | return, 13 kg | –     | –      | decoy |
| `ret2` | (10, 3) | return, 36 kg | –     | –      | decoy |

- All are brown parcels with the same name, so from the TV nobody can tell them apart; the „?” above a carried one says that its carrier knows more.
- The weights have two digits, so none of them can be taken for a digit of the code. `drawnCodes` needs no `without`.

### The levels

|                          | Easy                                  | Normal         | Hard                                              |
| ------------------------ | ------------------------------------- | -------------- | ------------------------------------------------- |
| Parcels                  | 4                                     | 6              | 8 and 2 decoys                                    |
| Plates with 2 or 3 elves | 2                                     | 2              | 2                                                 |
| Plates with 4 to 6 elves | 2                                     | 3              | 3                                                 |
| Way                      | hold 2 seconds                        | hold 3 seconds | same time                                         |
| Code, drawn at the start | 3 digits                              | 4 digits       | 5 digits                                          |
| Hints                    | the door says where the digits appear | –              | wrong places and "not for you" say less; no names |

## Acceptance criteria

**The adventure**

1. **Given** the adventure of the family, **When** it is read, **Then** it has the Packing Room and the Parcel Warehouse on the ground floor, in this order. _(unit test)_
2. **Given** the completed Packing Room, **When** the host presses „Następny pokój”, **Then** the TV shows the map with both names, and after the walk the warehouse opens with the same elves, on the same level. _(integration test; E2E)_
3. **Given** the completed warehouse, **When** we look at the TV and the phone of the host, **Then** the adventure is over, the TV shows the total time, and the host can play again from the Packing Room. _(integration test; E2E)_
   _Changed by criterion 2 of [spec 021](021-santas-bedroom.md): Santa's Bedroom comes after the warehouse._

**The room**

4. **Given** each level and 2, 3, 4, 5 and 6 players with several seeds, **When** they play by real steps, each using only the skills they have, and read labels, rules and digits from their own phones, **Then** they complete the room. _(playthrough)_
5. **Given** each level, **When** every parcel is compared with the rules in the texts, **Then** exactly one place takes it, and it is the one in the table above; a return has none. _(unit test)_
6. **Given** a parcel at a wrong place, **When** the player presses Action, **Then** it stays in the hands, the message comes, and nothing is lost. _(unit test)_
7. **Given** a place that is not full, **When** any elf looks at it, **Then** there is no digit. **When** it is full, **Then** only the elf of the table above sees the digit, or everybody if this elf is not on the floor. _(unit test for every place and level)_
8. **Given** no power, **When** an elf presses Action or the Magnifier at the door, **Then** there is no keypad, and the text says what is missing. **Given** power, **Then** both open the keypad. _(unit test)_
9. **Given** power and the right code, also typed before all parcels are in place, **When** it is sent, **Then** the door opens, and an elf with empty or full hands can leave. _(unit test)_
10. **Given** the three strands, **When** they are done in any of the 6 orders, **Then** the room can be completed. _(unit test)_
11. **Given** Hard and the three full places, **When** the Rune Reader looks at the runes, **Then** they show digit 5; one parcel before that they show the rules. _(unit test)_
12. **Given** Easy, **When** the Strongman opens the crate, **Then** there is a note with both rules of weight and no digit. _(unit test)_
13. **Given** Hard, **When** we read all "not for you" texts, **Then** none names an elf or a color, and none has a picture of one. _(unit test)_
14. **Given** each level and any of the 57 choices of 2–6 elves, **When** the checks of all rooms are run, **Then** they pass: everything can be reached, one elf never cuts the floor in two, nobody is sent to an elf who does not play, the digits make the code, and the texts are short enough. _(the existing tests of `content/rooms`)_
15. **Given** a player who disappears while carrying, standing on a plate or typing, **When** the others go on, **Then** they can complete the room. _(unit test)_

**The screens**

16. **Given** the warehouse on a 1280×720 picture, **When** the TV shows it, **Then** the walls, the door and all furniture are inside the picture, the floor ends above the strip with the players, and the two lines about the plates cover neither. _(unit test of the layout, both languages)_
17. **Given** the shelf, **When** the TV draws it, **Then** it stays above its tiles, an elf in front of it is drawn over it, and it does not cover the door. _(unit test of the shapes; playtest for the look)_
18. **Given** a phone 360×640, **When** any close-up, keypad or item of this room is shown in either language, **Then** it fits without scrolling and is not cut. _(E2E)_
19. **Given** everything sent during a game in this room, **When** we search it, **Then** the TV gets no label, rule, digit or code, and a phone gets a label only while its elf carries the parcel. _(integration test)_
20. **Given** 1 TV and 2 phones, **When** the players carry the parcels, stand on the plates, type the code and leave, **Then** the room is completed. _(E2E on Easy)_

**Playtest**

21. **Playtest:** **Given** the family on Normal with 3–4 players, **When** nobody explains the room, **Then** it takes 5–10 minutes, everybody carries at least one parcel and says aloud at least one thing that only they know.
22. **Playtest:** on the Christmas laptop with the TV the picture stays smooth, and from the sofa the table, the shelf and the belt can be told apart.

## What the TV shows

- The room as the Packing Room, with 14×10 tiles of 72 px. The look is from `docs/design/02-pakowalnia-wersja-docelowa.dc.html` (shelf, table, belt, plates, carried parcels).
- **The shelf** is new: a wooden rack with boards and some toys and boxes on it, in the colors of `regał` in file 02. In the design it stands at the left wall; here it is three tiles along the back right wall. It belongs to the things that stand, is drawn once and never changes. Parcels put there go inside, as in every object that is neither a table nor a conveyor.
- Parcels on the table and on the belt are seen. The TV does not say how many are missing or where a parcel belongs.

## What the phone shows

Nothing new in the screens: the card of a carried item with its label, close-ups, the card about the plate and the keypad. What each elf sees is in "The room (spoilers)", the words are in "Texts".

While an elf carries a parcel, the card also has the line „Obok ciebie: …”, so the carrier can look at a place without putting the parcel down.

## Texts (spoilers)

Written by Claude. A line break in a close-up is „/”.

**Names, labels, messages**

| What                       | Polish                                         | English                                            |
| -------------------------- | ---------------------------------------------- | -------------------------------------------------- |
| Room                       | Magazyn paczek                                 | Parcel Warehouse                                   |
| Parcel, name               | Brązowa paczka                                 | Brown parcel                                       |
| Label, glass               | Nalepka: szkło, 14 kg                          | Label: glass, 14 kg                                |
| Label, not glass           | Nalepka: 11 kg                                 | Label says 11 kg                                   |
| Label, return              | Nalepka: zwrot, 13 kg                          | Label: return, 13 kg                               |
| `table`                    | Stół z kocem                                   | Table with a blanket                               |
| `shelf`                    | Wysoki regał                                   | Tall shelf                                         |
| `belt`                     | Taśma do sań                                   | Conveyor to the sleigh                             |
| `runes`                    | Ściana z runami                                | Wall with runes                                    |
| `crate`                    | Ciężka skrzynia                                | Heavy crate                                        |
| `door`                     | Drzwi z zamkiem                                | Door with a lock                                   |
| Table full                 | Stół jest pełny. Coś na nim cicho tyka…        | The table is full. Something on it is ticking…     |
| Shelf full                 | Regał jest pełny. Coś spadło za deski.         | The shelf is full. Something fell behind it.       |
| Belt full                  | Taśma pełna. Drukarka zgrzytnęła i stanęła.    | The belt is full. Its printer has jammed.          |
| Table, wrong               | Ta paczka nie jest ze szkła. Nie na stół.      | This parcel is not glass. Not on the table.        |
| Shelf, wrong               | Regał tego nie przyjmie. Co mówią runy?        | The shelf will not take it. What do the runes say? |
| Belt, wrong                | Taśma się cofa. Coś jest napisane na jej boku. | The belt rolls back. Something is on its side.     |
| Any place, wrong, Hard     | Ta paczka tu nie pasuje.                       | This parcel does not belong here.                  |
| Plates done                | Jest prąd! Zamek w drzwiach działa.            | The power is on! The lock in the door works.       |
| Door, Action without power | Zamek nie ma prądu.                            | The lock has no power.                             |
| Right code                 | Klik! Drzwi otwarte.                           | Click! The door is open.                           |
| Room completed             | Magazyn otwarty!                               | The warehouse is open!                             |

**Close-ups.** "Others" is what players without the skill see. On Easy and Normal it has a picture of the elf.

| Object, state, who                   | Title PL / EN                                | Lines PL                                                                                  | Lines EN                                                                                             |
| ------------------------------------ | -------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `table`, not full, all               | Kartka na kocu / Note on the blanket         | Tu kładziemy tylko szkło. / Waga nie ma znaczenia.                                        | Only glass goes here. / The weight does not matter.                                                  |
| `table`, full, Keen Ear              | Słyszysz tykanie / You hear ticking          | Zegarek w paczce wystukuje cyfrę                                                          | A watch in a parcel taps out a digit                                                                 |
| `table`, full, others                | Coś tyka / Something is ticking              | Ledwo to słychać. Zrozumie to tylko Fioletowy, czyli Słuch.                               | You can barely hear it. Only Purple, the Keen Ear, can make it out.                                  |
| `table`, full, others, Hard          | Coś tyka / Something is ticking              | Ledwo to słychać. Trzeba bardzo dobrego ucha.                                             | You can barely hear it. It takes a very good ear.                                                    |
| `shelf`, not full, all               | Wysoki regał / Tall shelf                    | Nie każda paczka tu pasuje. O regale opowiadają runy na ścianie.                          | Not every parcel belongs here. The runes on the wall tell about the shelf.                           |
| `shelf`, not full, all, Hard         | Wysoki regał / Tall shelf                    | Nie każda paczka tu pasuje.                                                               | Not every parcel belongs here.                                                                       |
| `shelf`, full, Tiny                  | Za regałem / Behind the shelf                | W szparze leży karteczka                                                                  | A slip of paper lies in the gap                                                                      |
| `shelf`, full, others                | Za wąsko / Too narrow                        | Coś leży za deskami. Wciśnie się tam tylko Żółty, czyli Mały.                             | Something lies behind the boards. Only Yellow, Tiny, can squeeze in.                                 |
| `shelf`, full, others, Hard          | Za wąsko / Too narrow                        | Coś leży za deskami. Trzeba się tam wcisnąć.                                              | Something lies behind the boards. Somebody has to squeeze in.                                        |
| `belt`, not full, UV Torch           | Latarka UV / UV Torch                        | Na boku taśmy świeci napis: / „Więcej niż 20 kg. Bez szkła.”                              | A sign glows on the side of the belt: / “More than 20 kg. No glass.”                                 |
| `belt`, not full, others             | Taśma do sań / Conveyor to the sleigh        | Na boku coś jest, ale gołym okiem tego nie widać. Pomoże tylko Zielony, czyli Latarka UV. | There is something on the side, but you cannot see it. Only Green, the UV Torch, can help.           |
| `belt`, not full, others, Hard       | Taśma do sań / Conveyor to the sleigh        | Na boku coś jest, ale w zwykłym świetle tego nie widać.                                   | There is something on the side, but ordinary light does not show it.                                 |
| `belt`, full, Handyman               | Naprawiona drukarka / Printer repaired       | Wyjeżdża pasek papieru                                                                    | A strip of paper comes out                                                                           |
| `belt`, full, others                 | Drukarka się zacięła / The printer is jammed | Naprawi ją tylko Pomarańczowy, czyli Złota rączka.                                        | Only Orange, the Handyman, can repair it.                                                            |
| `belt`, full, others, Hard           | Drukarka się zacięła / The printer is jammed | Ktoś musi ją naprawić.                                                                    | Somebody has to repair it.                                                                           |
| `runes`, Rune Reader                 | Runy elfów / Elf runes                       | „Na regał: do 20 kg, ale bez szkła.”                                                      | “On the shelf: 20 kg or less, but no glass.”                                                         |
| `runes`, Rune Reader, Hard           | Runy elfów / Elf runes                       | „Na regał: do 20 kg, ale bez szkła.” / „Zwroty zostają na podłodze.”                      | “On the shelf: 20 kg or less, but no glass.” / “Returns stay on the floor.”                          |
| `runes`, all full, Rune Reader, Hard | Runy się zmieniły / The runes have changed   | „Wszystko na miejscu. Oto ostatnia cyfra.”                                                | “Everything is in its place. Here is the last digit.”                                                |
| `runes`, others                      | Dziwne znaki / Strange signs                 | Runy przeczyta tylko Niebieski, czyli Tłumacz run.                                        | Only Blue, the Rune Reader, can read the runes.                                                      |
| `runes`, others, Hard                | Dziwne znaki / Strange signs                 | Ktoś musi znać stare pismo elfów.                                                         | Somebody has to know the old elf writing.                                                            |
| `crate`, Strongman                   | Pod wiekiem / Under the lid                  | Na spodzie ktoś napisał cyfrę                                                             | Somebody wrote a digit on the bottom                                                                 |
| `crate`, Strongman, Easy             | Pod wiekiem / Under the lid                  | Ściąga magazyniera: / Do 20 kg: regał. / Więcej niż 20 kg: taśma. / Szkło: zawsze stół.   | The storekeeper's notes: / 20 kg or less: shelf. / More than 20 kg: belt. / Glass: always the table. |
| `crate`, others                      | Ani drgnie / It won't budge                  | Wieko podniesie tylko Czerwony, czyli Siłacz.                                             | Only Red, the Strongman, can lift the lid.                                                           |
| `crate`, others, Hard                | Ani drgnie / It won't budge                  | Trzeba kogoś naprawdę silnego.                                                            | It takes somebody really strong.                                                                     |
| `door`, no power                     | Ciemny zamek / The lock is dark              | Zamek nie ma prądu. Stańcie razem na świecących płytach.                                  | The lock has no power. Stand on the shining plates together.                                         |
| `door`, no power, Hard               | Ciemny zamek / The lock is dark              | Zamek nie ma prądu. / Gdy wszystkie paczki są na miejscu, runy mówią coś nowego.          | The lock has no power. / When all parcels are in place, the runes say something new.                 |
| `door`, power, keypad                | Zamek / Lock                                 | Wpisz 4 cyfry i naciśnij OK.                                                              | Type 4 digits and press OK.                                                                          |
| `door`, power, keypad, Easy          | Zamek / Lock                                 | Wpisz 3 cyfry i naciśnij OK. / Szukajcie ich przy pełnym stole, regale i taśmie.          | Type 3 digits and press OK. / Look for them at the full table, shelf and belt.                       |
| `door`, power, keypad, Hard          | Zamek / Lock                                 | Wpisz 5 cyfr i naciśnij OK. / Gdy wszystkie paczki są na miejscu, runy mówią coś nowego.  | Type 5 digits and press OK. / When all parcels are in place, the runes say something new.            |
| `door`, open                         | Drzwi otwarte / The door is open             | Naciśnij Akcję, żeby wyjść z magazynu.                                                    | Press Action to leave the warehouse.                                                                 |

The plan may shorten a text that does not fit, without changing what it says.

## System impact

- **Protocol**: no new messages or fields, so `v` stays `0`. The look of an object in `tvView` gets one new value, `shelf`.
- **Game state (`GameState`)**: no change.
- **Code**: the list of looks in `src/shared/rooms/objects.ts` and the drawing in `src/client/tv/objectShapes.ts`. No rule changes. If the plan finds that a keypad at a `door` or another combination used here does not work in today's engine, it says so and takes the smallest fix.
- **Rooms / content**: the new room file with its tests, and one entry in `content/adventure.json`. The room files of other rooms do not change.
- **Tests**: integration and E2E tests that play the adventure of the family to its end now have a second room. They are adapted, not skipped.
- **New ADR needed?** No. ADR 0004 already says that rooms are data. There is no new dependency.

## Edge cases

- **2 players**: each has the own skill, and both have the other four. There is more walking; two plates are enough.
- **6 players**: at least four parcels, the crate, the plates and the rules can be worked on at once. On Easy there are fewer parcels than elves.
- **A player disappears**: the parcel falls on the floor, the skill belongs to everybody, fewer plates may be needed. What is done stays done.
- **Two phones at the door**: both tiles of the door can be used, and everybody types on their own phone.
- **An elf stands on a plate with a parcel**: the plate counts; the phone shows the parcel, the TV the plates.
- **The code is guessed** without one digit: possible with up to ten tries, as in the Packing Room. Accepted.
- **Parcels tried at every place** without reading the rules: possible, because a mistake costs nothing. It only costs steps, and the digits still need the skills.
- **Returns on Hard** stay on the floor or in the hands until the end. They block nobody.
- **A second game**: the code is new, the parcels are the same (question 3).
- **The server restarts**: the game is lost until S-41.

## Open questions

Answered by Claude in night mode on 2026-12-20, to be confirmed by Bartosz (details in `docs/night-log/2026-12-19.md`):

- [x] **1. How big is the room?** 14×10 tiles of 72 px. The GDD says "about 16×12", but then the walls leave the screen, or the tiles and elves get smaller. This is 2.5 times the floor of the Packing Room.
- [x] **2. Does the room get a new look of an object?** Yes, one: the shelf of file 02. Without it, a third piece of furniture would look like one of the others, and children could not tell them apart from the sofa.
- [x] **3. Is more drawn at random than the code?** No. The engine draws only codes. Who plays a second time knows more, and the code still has to be found.
- [x] **4. Does the room end with a safe, as the Packing Room?** No, the code is typed at the door itself, as in file 02. One thing less to walk to, and not a copy of room 1.
- [x] **5. Does a mistake cost anything, also on Hard?** No. Nobody loses in this game, and small children play, too.
