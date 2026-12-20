# 023. Dark room and room 4: Boiler Room

- Story: S-40
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Date: 2026-12-20

> **Spoilers.** Bartosz plays this room, too. "The room (spoilers)", "Acceptance criteria", "Texts (spoilers)" and "Edge cases" give the solution away. The other sections, "Open questions" and the night log do not.

## Goal (from the player's perspective)

As a **child** I want to walk through a dark boiler room behind the elf with the lantern, so that it is a little scary and we stay together.

As a **parent** I want the one with the lantern to depend on the others, and the others on the lantern, so that we have to agree where to go.

As the **host** I want a room that works differently from the three before it, so that the first floor feels like a new part of the factory.

## Scope

- **The block "dark room"**: a room can be dark until a flag is set. The TV shows only what the lantern lights, and elves in the dark cannot use or look at anything.
- **A lantern**, an item that is carried like a parcel and lights the tiles around it, in the hands and on the floor.
- **Valves** that can be opened and closed again. For this the room engine gets one new effect, `clearFlag`.
- **The Boiler Room** („Kotłownia”): a new room file `content/rooms/boiler-room.json`, 14×10 tiles, on Easy, Normal and Hard.
- **The fourth place in the adventure**, on a new floor, the first floor („Pierwsze piętro”), after the Reindeer Stable and before Santa's Bedroom.
- **New drawings**: a boiler, a valve with a sign, a lantern, the darkness, and an elf in the dark.
- Playthroughs on every level with 2 to 6 players, and an E2E scenario.
- The tests that play or list the whole adventure get the new room, without losing what they check.
- `GDD.md` (glossary, section 4, a short entry about the room without its solution), `PROTOCOL.md`, `ARCHITECTURE.md`, `content/rooms/README.md` and the README files of changed modules updated.

## Out of scope

- The boiler room of the large level (S-22) and the darkness over its locked wings (S-20).
- More than one lantern, light that goes out or needs fuel, light stopped by furniture, other sources of light.
- Pressure plates in a dark room. Such a file is refused until a room needs it.
- A special phone screen for the elf with the lantern and a button „Świeć”, as in design file 03.
- Pipes across the floor, moving steam, sounds (S-26), final graphics, other colors of the floor and the HUD (S-11).
- Other random things than the code, and another setting of the valves on each level or in each game.

## Rules of a dark room

1. A room with `darkUntil` is dark until this flag is set. Then it is an ordinary room for the rest of the game, and the lantern is an ordinary item.
2. The lantern has a radius in tiles. A tile is **lit** when its distance from the lantern in a straight line is not greater: `dx² + dy² ≤ radius²`. Furniture does not stop the light. The carrier always stands in the light.
3. **An elf in the dark** can walk, and cannot do anything else. Action and the Magnifier only show „Za ciemno! Trzymaj się blisko lampy.”, and the phone names neither an object nor an item.
4. **An elf in the light** plays as in every other room, also the one with the lantern.
5. An open close-up or keypad stays open when the lantern goes away. It closes when its elf takes a step, as always.
6. The lantern of a player who disappears falls on the floor and goes on shining, so the light is never lost.

## The room (spoilers)

**Main idea:** first everybody has to move together in the dark, then the lamps come on and everybody can spread out. Five valves have to be set, and four players know a piece of how.

It differs from the rooms before: nothing is sorted or fed, the only thing to carry is the light, and a wrong setting has to be taken back.

### The map

`x` grows to the right and down on the TV, `y` to the left and down. `.` is free floor, `s` a starting tile, `l` the lantern.

```
      x 0 1 2 3 4 5 6 7 8 9 10 11 12 13
y 0     . . . . . B B . . . D  D  .  .
y 1     . . . . . . . . . . .  .  .  .
y 2     . . G . . . . . . . .  .  .  .
y 3     . . . . . . . . . . .  .  M  .
y 4     R . . . . . . H . . .  .  .  .
y 5     R . . . . . . . . . .  .  .  .
y 6     . . . S . l . . . . .  .  .  .
y 7     . . . . s s s . . W .  .  .  .
y 8     . C . . s s s . . . .  .  V  .
y 9     . . . . . . . . . . .  .  .  .
```

| Object   | Look          | Tiles                              | Used from                         |
| -------- | ------------- | ---------------------------------- | --------------------------------- |
| `boiler` | `boiler`, new | B (5, 0), (6, 0)                   | the tiles next to it              |
| `door`   | `door`        | D (10, 0), (11, 0), does not block | its own tiles                     |
| `runes`  | `runeBoard`   | R (0, 4), (0, 5), does not block   | its own tiles                     |
| `star`   | `valve`, new  | G (2, 2)                           | the tiles next to it              |
| `moon`   | `valve`       | M (12, 3)                          | the tiles next to it              |
| `heart`  | `valve`       | H (7, 4)                           | the tiles next to it              |
| `sun`    | `valve`       | S (3, 6)                           | the tiles next to it              |
| `drop`   | `valve`       | W (9, 7)                           | the tiles next to it              |
| `crate`  | `crate`       | C (1, 8)                           | the tiles next to it              |
| `vent`   | `shaft`       | V (12, 8), does not block          | its tile and the tiles next to it |

- Starting tiles: Strongman (4, 7), Handyman (5, 7), Tiny (6, 7), UV Torch (4, 8), Rune Reader (5, 8), Keen Ear (6, 8).
- The lantern lies at (5, 6), so on Easy and Normal all elves start in the light.
- `tileWidth` is 72, with the same size as rooms 2 and 3, so the room fits the screen. Nothing can be pushed.

### The way to the exit

1. **In the dark.** The group finds the valves and the clues about them, each readable by one elf. Two digits can already be found, too.
2. **The valves.** Action opens a closed valve and closes an open one. All are closed at the start. Right: **sun, drop and moon open, star and heart closed**.
3. **The lever** of the boiler, for the Strongman. With the right setting the steam starts (flag `steamOn`), the lamps come on and the room is no longer dark. With any other setting nothing changes, and it costs nothing.
4. **In the light.** The other digits have appeared. After the steam the valves cannot be turned any more.
5. **The door** runs on steam. With steam it has a keypad; the right code opens it (flag `doorOpen`), and one elf goes out.

| Who, where                         | Easy                           | Normal                                           | Hard                                 |
| ---------------------------------- | ------------------------------ | ------------------------------------------------ | ------------------------------------ |
| Rune Reader, at the runes          | the sun and the drop are open  | the drop is as the sun, the heart is closed      | of the sun and the heart one is open |
| Keen Ear, at the cold boiler       | the moon is open               | the sun is open                                  | the drop is as the sun               |
| UV Torch, at the valve of the moon | the star and the heart: closed | of the moon and the star one is open, never both | exactly three valves are open        |
| Handyman, at the valve of the star | the star leaks, keep it closed | the same                                         | the same                             |

On Normal and Hard exactly one of the 32 settings fits all four clues, and without any one of them at least two do. On Easy the clues of the Rune Reader and the Keen Ear are enough; the others confirm them.

| Digit | Where, who                              | When     | Easy | Normal | Hard |
| ----- | --------------------------------------- | -------- | ---- | ------ | ---- |
| 1     | the vent, Tiny                          | any time | yes  | yes    | yes  |
| 2     | the crate with coal, Strongman          | any time | yes  | yes    | yes  |
| 3     | the whistle of the hot boiler, Keen Ear | steam    | yes  | yes    | yes  |
| 4     | the warm runes, Rune Reader             | steam    | –    | yes    | yes  |
| 5     | the valve of the star, Handyman         | steam    | –    | –      | yes  |

The usual rule holds: the skill of an elf who is not on the floor belongs to everybody.

### The levels

|                          | Easy                                     | Normal              | Hard                                      |
| ------------------------ | ---------------------------------------- | ------------------- | ----------------------------------------- |
| Radius of the lantern    | 3 tiles                                  | 2.5 tiles           | 2 tiles                                   |
| Clues about the valves   | say what to do                           | have to be combined | have to be thought through                |
| Code, drawn at the start | 3 digits                                 | 4 digits            | 5 digits, never a 3                       |
| Hints                    | the lever and the lock say where to look | –                   | "not for you" and the lever without names |
| Decoy number             | –                                        | –                   | the three in the clue about the valves    |

## Acceptance criteria

**The adventure**

1. **Given** the adventure of the family, **When** it is read, **Then** the ground floor has its three rooms, the first floor the Boiler Room, and the attic Santa's Bedroom. _(unit test)_
2. **Given** the completed stable, **When** the host presses „Następny pokój”, **Then** the TV shows the map with three floors and five names, and after the walk the Boiler Room opens with the same elves and level. After it the bedroom opens in the same way. _(integration test; E2E)_

**The dark**

3. **Given** a dark room, **When** the lantern is carried or lies on the floor, **Then** exactly the tiles of rule 2 are lit, for the radii 2, 2.5 and 3. _(unit test)_
4. **Given** an elf in the dark next to an object or on an item, **When** the player presses Action or the Magnifier, **Then** only „Za ciemno!…” comes, and the phone names neither the object nor the item. **When** the lantern comes close enough, **Then** the same press works, and the name appears without a step of this elf. _(unit test)_
5. **Given** an open close-up, **When** the lantern goes away, **Then** it stays open, a right code typed in it counts, and after a step it is closed. _(unit test)_
6. **Given** the player with the lantern, **When** the phone is lost, **Then** the lantern lies on the floor, shines, and another elf can pick it up. _(unit test; integration test)_
7. **Given** the flag of `darkUntil` is set, **When** the elves stand anywhere, **Then** the room works and is sent as a room that was never dark. _(unit test)_
8. **Given** a room without `darkUntil`, **When** it is played, **Then** nothing is different. _(the existing tests pass unchanged)_
9. **Given** a file with `darkUntil` and a flag that nothing sets, or no lantern, or two, or a lantern that is missing on a level, or a place that waits for the lantern, or plates; or a lantern without a radius or in a room that is not dark, **When** it is read, **Then** it is refused with the place and the problem. Only the radius may differ on a level. _(unit test)_

**The valves**

10. **Given** a rule with `clearFlag`, **When** it is used, **Then** the flag is not set any more, and what depends on it changes on the TV and the phones. _(unit test)_
11. **Given** a file in which `clearFlag` names a flag that no rule sets, or one that a keypad, a group of plates or a place sets, or one that `darkUntil`, `shinesWhen` or `takesWhen` waits for, **When** it is read, **Then** it is refused. What is done once therefore stays done. _(unit test)_

**The room**

12. **Given** each level and 2, 3, 4, 5 and 6 players with several seeds, **When** they play by real steps, each using only the skills they have, and read clues and digits from their own phones, **Then** they complete the room, and the lantern has to be moved for it. _(playthrough)_
13. **Given** each level and any of the 57 choices of 2–6 elves, **When** the checks of all rooms are run, **Then** they pass. _(the existing tests of `content/rooms`)_
14. **Given** each level and each of the 32 settings of the valves, **When** the Strongman pulls the lever, **Then** only the right one starts the steam, all others give the same message, and from each of them the right one can still be reached. _(unit test)_
15. **Given** Normal and Hard, **When** the four clues are compared with all 32 settings, **Then** exactly one fits, and without any one clue at least two do. On Easy the Rune Reader and the Keen Ear name all open valves. _(unit test of the table of clues, with the texts read by the reviewer)_
16. **Given** each object, state and level, **When** every elf looks at it in the light, **Then** only the elf of the tables above sees the clue or the digit, or everybody if this elf is not on the floor. _(unit test)_
17. **Given** no steam, **When** an elf uses the door, **Then** there is no keypad and a message comes. **Given** steam, **Then** the keypad opens, and after the right code Action completes the room. _(unit test)_
18. **Given** steam, **When** an elf turns a valve or pulls the lever, **Then** only a message comes. _(unit test)_
19. **Given** Hard, **When** we read all "not for you" texts, **Then** none names an elf or a color of an elf, and none has a picture of one. No code has a 3. _(unit test)_

**The screens**

20. **Given** the dark room, **When** the TV shows it, **Then** outside the light the floor, the walls, the furniture and the items cannot be seen. The light moves smoothly with the elf that carries the lantern. _(unit test of the shapes; playtest for the look)_
21. **Given** elves in the dark, **When** the TV shows them, **Then** each can be seen as a cap in its own color with two eyes, so nobody loses their elf. _(unit test; playtest)_
22. **Given** the light moving through the room, **When** elves walk, **Then** the darkness is moved and not drawn again, and there is no shader, filter or mask over the whole screen. _(code review; smoothness on the laptop in the playtest)_
23. **Given** a valve, **When** it is open and when it is closed, **Then** the TV draws it differently. Each of the five signs has its own shape, not only its own color. _(unit test)_
24. **Given** a phone 360×640, **When** any close-up, the keypad or the card about the dark is shown in either language, **Then** it fits without scrolling, and every digit can be read on its card. _(E2E)_
25. **Given** everything sent during a game in this room, **When** we search it, **Then** the TV gets no clue, digit, code or id of an item, and a phone gets a clue only while its elf looks at it. _(integration test)_
26. **Given** 1 TV and 2 phones, **When** the players go through the whole room on Easy, **Then** the room is completed, and the game goes on to the bedroom. _(E2E)_

**Playtest**

27. **Playtest:** **Given** the family on Normal with 3–4 players, **When** nobody explains the room, **Then** it takes 5–10 minutes, the lantern changes hands at least once, and nobody is bored in the dark.
28. **Playtest:** from the sofa everybody finds their own elf in the dark, and the signs of the valves can be told apart.

## What the TV shows

- **The room** as the rooms before, 14×10 tiles of 72 px. The darkness follows `docs/design/03-noc-przed-wigilia-duzy-poziom.dc.html`, stage „12. minuta”: a dark blue layer over the whole room, with an oval of light whose edge fades in a few steps.
- **The darkness** lies over the room and under the strip with the players, the language label and the status. It is one drawing that moves with the lantern, so it stays light for the Christmas laptop.
- **An elf in the dark**: only the cap in its own color and two eyes. In the light it looks as always.
- **When the steam starts**, the darkness fades away within about a second.
- **The lantern** is new: a small lamp with a handle and a yellow flame, seen on the floor and in the hands. No „?” is above it, although it has a label: there is nothing to ask about.
- **The boiler** is new: two tiles long, of copper, with a small fire door and a lever. Cold it is gray inside; with steam the fire is orange and small white clouds stand above it.
- **A valve** is new: a short pipe with a wheel and a plate with its sign: star, moon, heart, sun or drop. Open, its wheel is turned and golden.
- The TV does not say how many valves are right.

## What the phone shows

- **In the dark**: in the place of „Obok ciebie” a card „Ciemno tu!” with the line „Trzymaj się blisko lampy.” The pad works as always.
- **With the lantern in the hands**: the card of a carried item, with the name „Lampa” and the label „Idź przodem, inni widzą dzięki tobie.”
- Everything else as before: close-ups, keypad, messages. What each elf sees is in "The room (spoilers)"; the words are in "Texts".

## Texts (spoilers)

Written by Claude. A line break in a close-up is „/”. The plan may shorten a text that does not fit, without changing what it says. The texts of the dark are in `strings.ts`, the others in the room file.

**Names and messages**

| What                       | Polish                                           | English                                               |
| -------------------------- | ------------------------------------------------ | ----------------------------------------------------- |
| Room                       | Kotłownia                                        | Boiler Room                                           |
| Floor                      | Pierwsze piętro                                  | First floor                                           |
| In the dark, message       | Za ciemno! Trzymaj się blisko lampy.             | Too dark! Stay close to the lantern.                  |
| In the dark, card          | Ciemno tu! / Trzymaj się blisko lampy.           | It is dark here! / Stay close to the lantern.         |
| Lantern                    | Lampa                                            | Lantern                                               |
| Lantern, label             | Idź przodem, inni widzą dzięki tobie.            | Go first, the others need your light.                 |
| `boiler`                   | Stary kocioł                                     | Old boiler                                            |
| `door`                     | Drzwi na parę                                    | Steam door                                            |
| `runes`                    | Ściana z runami                                  | Wall with runes                                       |
| `star`                     | Zawór z gwiazdą                                  | Valve with the star                                   |
| `moon`                     | Zawór z księżycem                                | Valve with the moon                                   |
| `heart`                    | Zawór z sercem                                   | Valve with the heart                                  |
| `sun`                      | Zawór ze słońcem                                 | Valve with the sun                                    |
| `drop`                     | Zawór z kroplą                                   | Valve with the drop                                   |
| `crate`                    | Skrzynia z węglem                                | Crate with coal                                       |
| `vent`                     | Kratka w podłodze                                | Grate in the floor                                    |
| Valve opened               | Zawór otwarty.                                   | The valve is open.                                    |
| Valve closed               | Zawór zamknięty.                                 | The valve is closed.                                  |
| Valve or lever, with steam | Para już płynie. Lepiej tego nie ruszać!         | The steam is flowing. Better leave it alone!          |
| Lever, others              | Dźwignia ani drgnie. Pociągnie ją tylko Siłacz.  | The lever won't move. Only the Strongman can pull it. |
| Lever, others, Hard        | Dźwignia ani drgnie. Trzeba kogoś silnego.       | The lever won't move. It takes somebody strong.       |
| Lever, wrong setting       | Pfff… Para nie dochodzi. Coś jest źle ustawione. | Pfff… The steam gets lost. Something is set wrong.    |
| Lever, wrong setting, Easy | Pfff… Źle ustawione. Pomogą runy i szum w kotle. | Pfff… Set wrong. The runes and the boiler can help.   |
| Lever, right setting       | Jest para! Zapalają się lampy!                   | Steam! The lamps are coming on!                       |
| Door, no steam             | Te drzwi działają na parę. Kocioł jest zimny.    | This door runs on steam. The boiler is cold.          |
| Right code                 | Klik! Drzwi otwarte!                             | Click! The door is open!                              |
| Room completed             | Para bucha, kotłownia działa!                    | Full steam, the boiler is running!                    |

**Close-ups.** "Others" is what players without the skill see. On Easy and Normal it has a picture of the elf.

| Object, state, who                  | Title PL / EN                           | Lines PL                                                                    | Lines EN                                                                                |
| ----------------------------------- | --------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `runes`, cold, Rune Reader, Easy    | Runy elfów / Elf runes                  | „Otwórz Słońce i Kroplę.”                                                   | “Open the Sun and the Drop.”                                                            |
| `runes`, cold, Rune Reader          | Runy elfów / Elf runes                  | „Kropla zawsze tak samo jak Słońce. / Serce ma być zamknięte.”              | “The Drop always the same as the Sun. / The Heart must be closed.”                      |
| `runes`, cold, Rune Reader, Hard    | Runy elfów / Elf runes                  | „Słońce albo Serce: / jedno otwarte, drugie zamknięte.”                     | “The Sun or the Heart: / one open, the other closed.”                                   |
| `runes`, steam, Rune Reader         | Ciepłe runy / Warm runes                | Od ciepła pojawiła się cyfra                                                | The warmth has brought out a digit                                                      |
| `runes`, steam, all, Easy           | Ciepłe runy / Warm runes                | „Brawo, elfy! Para płynie.”                                                 | “Well done, elves! The steam is flowing.”                                               |
| `runes`, others                     | Dziwne znaki / Strange signs            | Runy przeczyta tylko Niebieski, czyli Tłumacz run.                          | Only Blue, the Rune Reader, can read the runes.                                         |
| `runes`, others, Hard               | Dziwne znaki / Strange signs            | Ktoś musi znać stare pismo elfów.                                           | Somebody has to know the old elf writing.                                               |
| `boiler`, cold, Keen Ear, Easy      | Szum w kotle / A murmur in the boiler   | Kocioł szepcze: / „Otwórz Księżyc…”                                         | The boiler whispers: / “Open the Moon…”                                                 |
| `boiler`, cold, Keen Ear            | Szum w kotle / A murmur in the boiler   | Kocioł szepcze: / „Otwórz Słońce…”                                          | The boiler whispers: / “Open the Sun…”                                                  |
| `boiler`, cold, Keen Ear, Hard      | Szum w kotle / A murmur in the boiler   | Kocioł szepcze: / „Kropla tak samo jak Słońce…”                             | The boiler whispers: / “The Drop the same as the Sun…”                                  |
| `boiler`, cold, others              | Zimny kocioł / Cold boiler              | Coś w nim szumi. Zrozumie to tylko Fioletowy, czyli Słuch.                  | Something murmurs inside. Only Purple, the Keen Ear, can make it out.                   |
| `boiler`, cold, others, Hard        | Zimny kocioł / Cold boiler              | Coś w nim szumi. Trzeba bardzo dobrego ucha.                                | Something murmurs inside. It takes a very good ear.                                     |
| `boiler`, steam, Keen Ear           | Gwizdek / The whistle                   | Gwizdek wygwizduje cyfrę                                                    | The whistle whistles a digit                                                            |
| `boiler`, steam, others             | Gorący kocioł / Hot boiler              | Gwizdek coś wygwizduje. Policzy to tylko Fioletowy, czyli Słuch.            | The whistle is whistling something. Only Purple, the Keen Ear, can count it.            |
| `boiler`, steam, others, Hard       | Gorący kocioł / Hot boiler              | Gwizdek coś wygwizduje. Trzeba bardzo dobrego ucha.                         | The whistle is whistling something. It takes a very good ear.                           |
| `moon`, cold, UV Torch, Easy        | Latarka UV / UV Torch                   | Świeci napis: / „Gwiazda i Serce mają być zamknięte.”                       | A sign glows: / “The Star and the Heart must be closed.”                                |
| `moon`, cold, UV Torch              | Latarka UV / UV Torch                   | Świeci napis: / „Księżyc albo Gwiazda: jedno otwarte, nigdy oba.”           | A sign glows: / “The Moon or the Star: one is open, never both.”                        |
| `moon`, cold, UV Torch, Hard        | Latarka UV / UV Torch                   | Świeci napis: / „Otwarte są dokładnie 3 zawory.”                            | A sign glows: / “Exactly 3 valves are open.”                                            |
| `moon`, cold, others                | Zawór z księżycem / Valve with the moon | Jest tu niewidzialny napis. Przeczyta go tylko Zielony, czyli Latarka UV.   | There is an invisible sign here. Only Green, the UV Torch, can read it.                 |
| `moon`, cold, others, Hard          | Zawór z księżycem / Valve with the moon | Coś tu napisano, ale w zwykłym świetle tego nie widać.                      | Something is written here, but ordinary light does not show it.                         |
| `star`, cold, Handyman              | Cieknący zawór / A leaking valve        | Uszczelka jest dziurawa. / Ten zawór musi być zamknięty.                    | The seal has a hole. / This valve must be closed.                                       |
| `star`, cold, others                | Zawór z gwiazdą / Valve with the star   | Coś z nim nie tak. Pozna się na tym tylko Pomarańczowy, czyli Złota rączka. | Something is wrong with it. Only Orange, the Handyman, can tell what.                   |
| `star`, cold, others, Hard          | Zawór z gwiazdą / Valve with the star   | Coś z nim nie tak. Musi go obejrzeć ktoś, kto umie naprawiać.               | Something is wrong with it. Somebody who can repair things must look.                   |
| `star`, steam, Handyman, Hard       | Naprawiony zegar / The repaired gauge   | Wskazówka pokazuje cyfrę                                                    | The hand points to a digit                                                              |
| `star`, steam, others, Hard         | Zepsuty zegar / A broken gauge          | Wskazówka się zacięła. Ktoś musi to naprawić.                               | The hand is stuck. Somebody has to repair it.                                           |
| `heart`, `sun`, `drop`, closed, all | the name of the valve                   | Zawór jest zamknięty. / Akcja go otworzy.                                   | The valve is closed. / Action opens it.                                                 |
| `heart`, `sun`, `drop`, open, all   | the name of the valve                   | Zawór jest otwarty. / Akcja go zamknie.                                     | The valve is open. / Action closes it.                                                  |
| every other valve, steam, all       | the name of the valve                   | W rurach szumi para.                                                        | Steam is rushing through the pipes.                                                     |
| `crate`, Strongman                  | Pod węglem / Under the coal             | Na dnie skrzyni jest cyfra                                                  | There is a digit at the bottom of the crate                                             |
| `crate`, others                     | Ciężki węgiel / Heavy coal              | Odsunie go tylko Czerwony, czyli Siłacz.                                    | Only Red, the Strongman, can move it.                                                   |
| `crate`, others, Hard               | Ciężki węgiel / Heavy coal              | Trzeba kogoś naprawdę silnego.                                              | It takes somebody really strong.                                                        |
| `vent`, Tiny                        | Pod kratką / Under the grate            | Ktoś napisał tu kredą cyfrę                                                 | Somebody has chalked a digit here                                                       |
| `vent`, others                      | Za wąsko / Too narrow                   | Wciśnie się tam tylko Żółty, czyli Mały.                                    | Only Yellow, Tiny, can squeeze in.                                                      |
| `vent`, others, Hard                | Za wąsko / Too narrow                   | Trzeba się tam wcisnąć.                                                     | Somebody has to squeeze in.                                                             |
| `door`, no steam                    | Drzwi na parę / Steam door              | Zamek jest zimny. / Najpierw musi ruszyć kocioł.                            | The lock is cold. / The boiler has to start first.                                      |
| `door`, steam, keypad               | Drzwi na parę / Steam door              | Wpisz 4 cyfry i naciśnij OK.                                                | Type 4 digits and press OK.                                                             |
| `door`, steam, keypad, Easy         | Drzwi na parę / Steam door              | Wpisz 3 cyfry i naciśnij OK. / Są pod kratką, w węglu i w gwizdku.          | Type 3 digits and press OK. / They are under the grate, in the coal and in the whistle. |
| `door`, steam, keypad, Hard         | Drzwi na parę / Steam door              | Wpisz 5 cyfr i naciśnij OK.                                                 | Type 5 digits and press OK.                                                             |
| `door`, open                        | Drzwi otwarte / The door is open        | Naciśnij Akcję, żeby wyjść z kotłowni.                                      | Press Action to leave the boiler room.                                                  |

## System impact

- **Protocol**: no new messages, so `v` stays `0`. `tvView` says whether the room is dark, and the lantern has its radius. `phoneView` says whether the elf stands in the dark; there is one more built-in message. Looks get `boiler` and `valve`, items get `lantern`, and an object with a sign may be a valve with one of five signs. `PROTOCOL.md` is updated.
- **What the TV knows**: the positions of all objects are sent also in the dark, as in every room, and the TV covers them. They are no secret: clues and digits are never sent there.
- **Game state (`GameState`)**: no new field. Whether it is dark comes from the flags, and where the light is from `items`.
- **Rooms**: the room gets the optional `darkUntil`, the same on every level; an item of the look `lantern` gets its radius, which may differ; rules get the effect `clearFlag`; `valve` and `boiler` may have `openWhen` (valve open, boiler hot).
- **Where the rule is**: whether an elf is in the light is decided in one place in `src/shared/game`, and Action, the Magnifier and the view of the phone ask there.
- **Rooms / content**: the new room file with its tests, and a new floor in `content/adventure.json`. The files of other rooms do not change.
- **Tests**: those that play or list the whole adventure get the new room. The E2E test of the whole adventure already takes more than half of its time limit, so the plan should split it.
- **New ADR needed?** No. ADR 0004 already says that rooms are data. There is no new dependency.

## Edge cases

- **2 players**: one carries the lantern, the other stays close; both have the four other skills. The one with the lantern can also use objects, so neither is only a lamp.
- **6 players**: on Hard 13 tiles are lit, enough for all. Who waits in the dark can walk, but the group has to agree on the way.
- **The carrier goes away while somebody types or reads**: the close-up stays (rule 5).
- **The carrier does not want to give the lantern away**: nothing forces them. Anybody can ask for it to be put down, and only its carrier can do that.
- **Two elves want the lantern at once**: the one who stands on it gets it. It can also be put down and picked up again at once; a double tap is ignored, as always.
- **The lantern is left in a corner**: its light is always seen on the TV, and every free tile can be reached.
- **A valve is turned by two players at once**: it is opened and closed again. Both get their message and see it on the TV.
- **The setting is guessed**: possible with up to 32 tries, each with a walk. Accepted, because a mistake costs nothing in any room. The digits still need the skills.
- **A player disappears**: the lantern falls on the floor, the skill belongs to everybody. What is open stays open.
- **The steam starts while others are in the dark**: from this moment they can use everything where they stand.
- **A second game**: the code is new, the valves are the same (question 4).
- **The server restarts**: the game is lost until S-41.

## Open questions

Answered by Claude in night mode on 2026-12-20, to be confirmed by Bartosz (details in `docs/night-log/2026-12-19.md`):

- [x] **1. Are the elves in the dark completely invisible?** No, their caps and eyes can be seen. A child who cannot find the own elf stops playing.
- [x] **2. What can an elf do in the dark?** Only walk. Otherwise the phone would name the things around, and nobody would need the light.
- [x] **3. Is it called „Latarka”, as in design file 03?** No, „Lampa”. The skill of the green elf is already „Latarka UV”, and the two would be mixed up.
- [x] **4. Is more drawn at random than the code?** No, as in rooms 2 and 3.
- [x] **5. May the engine get an effect that takes a flag back?** Yes. Valves that cannot be closed again would be no puzzle. It is refused for everything that has to stay done.
