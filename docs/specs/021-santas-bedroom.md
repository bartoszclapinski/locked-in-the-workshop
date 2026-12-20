# 021. Room 10: Santa's Bedroom and the ending of the story

- Story: S-38
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Date: 2026-12-20

> **Spoilers.** Bartosz plays this room, too. "The room (spoilers)", "Acceptance criteria", "Texts (spoilers)" and "Edge cases" give the solution away. The other sections, "Open questions" and the night log do not.

## Goal (from the player's perspective)

As a **child** I want to wake Santa together with everybody else, so that I was needed at the most important moment.

As a **parent** I want the adventure to end with a picture and a few warm words, so that the evening has a real ending and not only a time.

As the **host** I want the story to be complete already now, so that every room added later only makes the way to Santa longer.

## Scope

- **Santa's Bedroom** („Sypialnia Mikołaja”): a new room file `content/rooms/santas-bedroom.json`, 12×10 tiles, on Easy, Normal and Hard.
- **The last place in the adventure**, on a new floor, the attic („Strych”). Floors without rooms are left out, as GDD section 10 says.
- **The finale**: at the end of the room every elf on the floor is needed at the same time, from 2 to 6.
- **Pressure plates that wait**: a group of plates can stay dark until a flag is set. Without it the finale could be done first.
- **Two new looks of objects**: a bed with Santa, asleep or awake, and a big alarm clock.
- **The ending of the story** on the TV after this room: a picture of the sleigh flying off, a few sentences, the times, and who can start again.
- Playthroughs on every level with 2 to 6 players, and an E2E scenario.
- The tests that expect the adventure to end after the Parcel Warehouse are changed to the new list, without losing what they check.
- `GDD.md` (sections 1, 2, 3, 4, 8 and a short entry about the room without its solution), `PROTOCOL.md`, `content/rooms/README.md` and the README files of changed modules updated.

## Out of scope

- The finale with levers and the huge lever button of design file 03. They belong to the large level (S-24).
- Sounds: the alarm clock and the bells are only seen (S-26). The HUD and the final graphics (S-11).
- New looks of items, items with other contents drawn at random, other random things than the code.
- A change of the Packing Room, the Parcel Warehouse, the map or the phone screens.
- Saving a finished adventure and a list of best times.

## The room (spoilers)

**Main idea:** the elves have wrapped everything, also Santa's own things. The color of a present is seen by everybody, but what is inside is known to somebody else. When all is prepared, everybody wakes him at once.

It differs from the Parcel Warehouse: there the carrier knows the label and others know a rule. Here nothing is written on the presents, and the players have to join "what belongs here" with "what is in which color".

### The map

`x` grows to the right and down on the TV, `y` to the left and down. `.` is free floor, `s` a starting tile, `1`–`6` plates in the order of shining.

```
      x 0 1 2 3 4 5 6 7 8 9 10 11
y 0     T . . N . . W W . . .  C
y 1     . . . . . . . . . . .  .
y 2     . . . . 5 . 6 . . . .  .
y 3     . . . . . . . . . . .  .
y 4     R . 4 . B B B . 3 . g  .
y 5     R . . . . . . . . . .  .
y 6     . . . . 1 . 2 . p . r  .
y 7     . . b . s s s . . . .  .
y 8     . K . . s s s . . V .  .
y 9     . . . . . . . . . . .  o
```

| Object                | Look         | Tiles                            | Used from                         |
| --------------------- | ------------ | -------------------------------- | --------------------------------- |
| `bed`                 | `bed`, new   | B (4, 4) to (6, 4)               | the tiles next to it              |
| `clock`               | `clock`, new | C (11, 0)                        | the tiles next to it              |
| `nightstand`, a place | `table`      | N (3, 0)                         | the tiles next to it              |
| `wardrobe`, a place   | `shelf`      | W (6, 0), (7, 0)                 | the tiles next to it              |
| `tree`, a place       | `tree`       | T (0, 0)                         | the tiles next to it              |
| `runes`               | `runeBoard`  | R (0, 4), (0, 5), does not block | its own tiles                     |
| `chest`               | `crate`      | K (1, 8)                         | the tiles next to it              |
| `vent`                | `shaft`      | V (9, 8), does not block         | its tile and the tiles next to it |

- Starting tiles: Strongman (4, 7), Handyman (5, 7), Tiny (6, 7), UV Torch (4, 8), Rune Reader (5, 8), Keen Ear (6, 8).
- `tileWidth` is 72. The room is smaller than the Parcel Warehouse in both directions, so it fits the screen.
- Presents: `r` red (10, 6), `b` blue (2, 7), `g` green (10, 4), `p` purple (8, 6), `o` gold (11, 9).
- Nothing can be pushed. The plates are two steps from the bed, so the card about the plate is seen and not „Obok ciebie”.
- There is no door to open: the room ends at the bed.
- Corrected by the plan on 2026-12-20: the clock was at (10, 0) and the starting tiles were one row lower. Reasons: open questions 1 and 2 of the [plan](../plans/021-santas-bedroom.md).

### The way to the end

1. **Presents**, in any order. Three places wait for Santa's things: the nightstand, the wardrobe and the tree.
2. **Digits**, at the same time. They are spread over the room.
3. **The alarm clock.** When all three places are full, it asks for the code. The right code winds it up (flag `clockOn`).
4. **Everybody together.** Now the plates around the bed shine, one for every elf on the floor. When they are done, Santa sits up in bed (flag `awake`).
5. **Good morning.** One elf presses Action at the bed. The room is completed, and the ending comes.

| Thing              | Present | Place      | Easy | Normal and Hard | Who knows the color                |
| ------------------ | ------- | ---------- | ---- | --------------- | ---------------------------------- |
| cocoa              | red     | nightstand | yes  | yes             | Keen Ear, at the bed               |
| glasses            | blue    | nightstand | yes  | yes             | Rune Reader, at the runes          |
| hat                | green   | wardrobe   | yes  | yes             | UV Torch, at the wardrobe          |
| belt               | purple  | wardrobe   | –    | yes             | UV Torch, at the wardrobe          |
| the gift for Santa | gold    | tree       | yes  | yes             | nobody: it is the one that is left |

What belongs on the nightstand, in the wardrobe and under the tree can be read there by everybody, except the colors.

| Digit | Where, who                                       | Easy | Normal | Hard |
| ----- | ------------------------------------------------ | ---- | ------ | ---- |
| 1     | the chest, Strongman                             | yes  | yes    | yes  |
| 2     | the vent, Tiny                                   | yes  | yes    | yes  |
| 3     | the lamp on the full nightstand, Handyman        | yes  | yes    | yes  |
| 4     | the star on the tree with its present, everybody | –    | yes    | yes  |
| 5     | the bed, once the nightstand is full, Keen Ear   | –    | –      | yes  |

Every elf has an own piece of knowledge, and the usual rule holds: the skill of an elf who is not on the floor belongs to everybody.

### The levels

|                          | Easy                         | Normal         | Hard                                               |
| ------------------------ | ---------------------------- | -------------- | -------------------------------------------------- |
| Presents                 | 4                            | 5              | 5                                                  |
| Code, drawn at the start | 3 digits                     | 4 digits       | 5 digits, never a 7                                |
| Plates                   | one for every elf            | the same       | the same                                           |
| Way                      | hold 2 seconds               | hold 3 seconds | same time                                          |
| Hints                    | the clock says where to look | –              | "not for you" without names; wrong places say less |
| Decoy                    | –                            | –              | a 7 in a sentence that Santa mumbles               |

## Acceptance criteria

**The adventure**

1. **Given** the adventure of the family, **When** it is read, **Then** it has the ground floor with the Packing Room and the Parcel Warehouse, and above it the attic with Santa's Bedroom as the last room. _(unit test)_
2. **Given** the completed warehouse, **When** the host presses „Następny pokój”, **Then** the TV shows the map with both floors, the elves walk up to the attic, and the bedroom opens with the same elves and level. _(integration test; E2E)_
3. **Given** the map with two floors, **When** it is shown in either language, **Then** the names of all rooms and floors fit. _(unit test of the layout)_

**Plates that wait**

4. **Given** a group with `shinesWhen` and the flag not set, **When** elves stand on its plates, **Then** all its plates are dark, the phones show no card about them, nothing is counted and the group is not done. _(unit test)_
5. **Given** elves already standing on the plates, **When** the flag is set, **Then** the plates they need shine at once and the hold starts from this moment. With "same time" those who already stand there also count from this moment. _(unit test)_
6. **Given** a group without `shinesWhen`, **When** it is played, **Then** it works as before. _(the existing tests of S-35 pass unchanged)_
7. **Given** a `shinesWhen` with a flag that nothing in the room sets, or only the group itself, **When** the file is read, **Then** it is refused with the place and the problem. _(unit test)_

**The room**

8. **Given** each level and 2, 3, 4, 5 and 6 players with several seeds, **When** they play by real steps, each using only the skills they have, and read things and digits from their own phones, **Then** they complete the room. _(playthrough)_
9. **Given** each level and any of the 57 choices of 2–6 elves, **When** the checks of all rooms are run, **Then** they pass. _(the existing tests of `content/rooms`)_
10. **Given** each level, **When** every present is compared with the table above, **Then** exactly its place takes it. A wrong place refuses it, and the present stays in the hands. _(unit test)_
11. **Given** any order of filling the three places, **When** all are full, **Then** the clock asks for the code; one present before that nobody gets the keypad. _(unit test for all 6 orders)_
12. **Given** each object, state and level, **When** every elf looks at it, **Then** only the elf of the tables above sees the color or the digit, or everybody if this elf is not on the floor. _(unit test)_
13. **Given** 2, 3, 4, 5 and 6 elves on the floor and the clock wound up, **When** all but one stand on the shining plates, **Then** Santa sleeps on. **When** the last one comes, too, **Then** he wakes. _(unit test on every level)_
14. **Given** the finale, **When** a player disappears, **Then** one plate less is needed, and the others can finish. **When** the player returns before the end, **Then** the plate is needed again. _(unit test)_
15. **Given** the finale and any order in which the elves take the plates, **When** some already stand on theirs, **Then** every other elf can still walk to every free shining plate, and after it to the bed. _(unit test)_
16. **Given** Santa asleep, **When** an elf presses Action at the bed, **Then** the room is not completed and a message comes. **Given** him awake, **Then** Action completes the room, with empty or full hands. _(unit test)_
17. **Given** Hard, **When** we read all "not for you" texts, **Then** none names an elf or a color of an elf, and none has a picture of one. No code has a 7. _(unit test)_

**The ending**

18. **Given** the bedroom as the last room, **When** it is completed, **Then** within 1 second the TV shows the ending: „Koniec przygody”, the title, the sentences of the room, the time, the total, a dot for every elf, and who can play again. _(unit test; integration test; E2E)_
19. **Given** the ending, **When** the sleigh has flown for 8 seconds, **Then** it stays still, and nothing on the screen moves any more. The texts can be read from the first moment. _(unit test of the movement; playtest for the look)_
20. **Given** the ending in either language, with 2 and 6 elves, the longest name of a host and a total over an hour, **When** it is laid out, **Then** all texts fit, are at least 24 px at 1280×720, and the sleigh never covers them. _(unit test of the layout)_
21. **Given** a TV that is reloaded during the ending, **When** it is back, **Then** it shows the ending again. _(integration test)_
22. **Given** a last room without an ending in its file, or a room with one that is not the last, **When** it is completed, **Then** the TV shows the card as today. _(unit test; the existing tests)_
23. **Given** the ending, **When** the host presses „Zagraj jeszcze raz”, **Then** everybody goes back to the elf choice as today. _(integration test; E2E)_
24. **Given** an `ending` that is empty, has more than 3 sentences, or one longer than 60 characters, **When** the file is read or the tests of `content/rooms` run, **Then** it is refused with the place and the problem. _(unit test)_

**The screens**

25. **Given** the bedroom on a 1280×720 picture, **When** the TV shows it, **Then** walls and furniture are inside the picture, the floor ends above the strip with the players, and the lines about the plates cover neither. _(unit test of the layout, both languages)_
26. **Given** the bed, **When** Santa sleeps and when he is awake, **Then** the TV draws it differently, and elves in front of it and behind it are drawn in the right order. _(unit test of the shapes; playtest for the look)_
27. **Given** a phone 360×640, **When** any close-up, keypad or item of this room is shown in either language, **Then** it fits without scrolling. _(E2E)_
28. **Given** everything sent during a game in this room, **When** we search it, **Then** the TV gets no thing, color clue, digit or code, and no sentence of the ending before the end. _(integration test)_
29. **Given** 1 TV and 2 phones, **When** the players go through the whole room on Easy, **Then** the TV shows the ending. _(E2E)_

**Playtest**

30. **Playtest:** **Given** the family on Normal with 3–4 players, **When** nobody explains the room, **Then** it takes 5–10 minutes, everybody stands at the bed at the end, and everybody understands that Santa is awake.
31. **Playtest:** on the Christmas laptop with the TV the ending moves smoothly and can be read from the sofa.

## What the TV shows

- **The room** as the rooms before, 12×10 tiles of 72 px, with the colors of the design.
- **The bed** is new: three tiles long, low enough to see an elf behind it, with a headboard, a red quilt and Santa with his white beard. Asleep he lies with closed eyes; awake he sits up with open eyes. Nothing moves in it, so it stays light.
- **The alarm clock** is new: a big round clock with two bells on one tile, as tall as an elf. It never changes.
- **Plates that wait** look like plates that are not needed now: dark. When they begin to shine, the TV shows the usual lines about plates.
- **The ending** covers the whole screen: a night sky with a moon and stars, snowy roofs below, and the sleigh with Santa and reindeer, which flies in an arc from the left and stops beside the moon. Under it are the texts. The design has no such picture, so it uses the palette of the project (night background, cream, gold). The background is drawn once and only the sleigh moves: no particles, no snow, no filters (GDD section 10, "Hardware").

## What the phone shows

Nothing new in the screens: close-ups, the keypad, the card of a carried item, the card about the plate, and at the end the golden screen „Brawo, elfy! Spójrz na telewizor.” with „Zagraj jeszcze raz” for the host. The presents have no label, so there is no „?” above them.

What each elf sees is in "The room (spoilers)"; the words are in "Texts".

## Texts (spoilers)

Written by Claude. A line break in a close-up is „/”. The plan may shorten a text that does not fit, without changing what it says.

**Names, messages, the ending**

| What                              | Polish                                                     | English                                                |
| --------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------ |
| Room                              | Sypialnia Mikołaja                                         | Santa's Bedroom                                        |
| Floor                             | Strych                                                     | Attic                                                  |
| Presents                          | Czerwony / Niebieski / Zielony / Fioletowy / Złoty prezent | Red / Blue / Green / Purple / Gold present             |
| `bed`                             | Łóżko Mikołaja                                             | Santa's bed                                            |
| `clock`                           | Wielki budzik                                              | Big alarm clock                                        |
| `nightstand`                      | Szafka nocna                                               | Nightstand                                             |
| `wardrobe`                        | Półka na ubrania                                           | Shelf for clothes                                      |
| `tree`                            | Choinka Mikołaja                                           | Santa's Christmas tree                                 |
| `runes`                           | Ściana z runami                                            | Wall with runes                                        |
| `chest`                           | Ciężki kufer                                               | Heavy chest                                            |
| `vent`                            | Wąski szyb                                                 | Narrow shaft                                           |
| Nightstand full                   | Okulary i kakao czekają. Ale lampka nie świeci…            | Glasses and cocoa are ready. But the lamp is off…      |
| Shelf full                        | Ubranie Mikołaja czeka.                                    | Santa's clothes are ready.                             |
| Tree full                         | Niespodzianka dla Mikołaja czeka. Spójrz na gwiazdę!       | The surprise for Santa is ready. Look at the star!     |
| Tree full, Easy                   | Niespodzianka dla Mikołaja czeka.                          | The surprise for Santa is ready.                       |
| Wrong place                       | To nie tutaj. Kto wie, co jest w środku?                   | Not here. Who knows what is inside?                    |
| Wrong place, Hard                 | To nie tutaj.                                              | Not here.                                              |
| Right code                        | Drrryń! Budzik dzwoni, a Mikołaj śpi dalej.                | Rrring! The clock rings, but Santa sleeps on.          |
| Action at the bed, before         | Chrrr… Mikołaj przewrócił się na drugi bok.                | Zzz… Santa has turned over.                            |
| Action at the bed, clock wound up | Jeden elf nie wystarczy. Stańcie wszyscy na płytach!       | One elf is not enough. All of you, onto the plates!    |
| Plates done                       | Mikołaj otwiera oczy! Podejdź do łóżka.                    | Santa opens his eyes! Go to his bed.                   |
| Title at the end                  | Mikołaj wstał!                                             | Santa is up!                                           |
| Ending, sentence 1                | Sanie już lecą, a worek jest pełen prezentów.              | The sleigh is on its way with a sack full of presents. |
| Ending, sentence 2                | „Dziękuję, elfy! Bez was przespałbym święta!”              | “Thank you, elves! I would have slept through it all!” |
| Ending, sentence 3                | Wesołych Świąt!                                            | Merry Christmas!                                       |

**Close-ups.** "Others" is what players without the skill see. On Easy and Normal it has a picture of the elf.

| Object, state, who                     | Title PL / EN                              | Lines PL                                                                                 | Lines EN                                                                                    |
| -------------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `bed`, Keen Ear                        | Mikołaj mamrocze / Santa is mumbling       | „Moje kakao… w czerwonym prezencie…”                                                     | “My cocoa… in the red present…”                                                             |
| `bed`, Keen Ear, Hard                  | Mikołaj mamrocze / Santa is mumbling       | „Moje kakao… w czerwonym prezencie… Jeszcze 7 minut…”                                    | “My cocoa… in the red present… 7 more minutes…”                                             |
| `bed`, nightstand full, Keen Ear, Hard | Mikołaj chrapie / Santa is snoring         | Chrapie tyle razy, ile wynosi cyfra                                                      | He snores a digit, over and over                                                            |
| `bed`, others                          | Mikołaj śpi / Santa is asleep              | Coś mamrocze przez sen. Zrozumie to tylko Fioletowy, czyli Słuch.                        | He mumbles in his sleep. Only Purple, the Keen Ear, can make it out.                        |
| `bed`, others, Hard                    | Mikołaj śpi / Santa is asleep              | Coś mamrocze przez sen. Trzeba bardzo dobrego ucha.                                      | He mumbles in his sleep. It takes a very good ear.                                          |
| `bed`, clock wound up, all             | Mikołaj śpi dalej / Santa sleeps on        | Obudzicie go tylko wszyscy razem. / Stańcie na świecących płytach wokół łóżka.           | Only all of you together can wake him. / Stand on the shining plates around the bed.        |
| `bed`, awake, all                      | Mikołaj nie śpi! / Santa is awake!         | Naciśnij Akcję, żeby powiedzieć mu „dzień dobry”.                                        | Press Action to say good morning.                                                           |
| `nightstand`, not full, all            | Karteczka od Mikołaja / A note from Santa  | „Tu mają leżeć okulary i kakao.” / Ktoś zapakował je w prezenty!                         | “My glasses and cocoa belong here.” / Somebody has wrapped them as presents!                |
| `nightstand`, full, Handyman           | Naprawiona lampka / Lamp repaired          | Na abażurze świeci cyfra                                                                 | A digit shines on the lampshade                                                             |
| `nightstand`, full, others             | Zepsuta lampka / Broken lamp               | Naprawi ją tylko Pomarańczowy, czyli Złota rączka.                                       | Only Orange, the Handyman, can repair it.                                                   |
| `nightstand`, full, others, Hard       | Zepsuta lampka / Broken lamp               | Ktoś musi ją naprawić.                                                                   | Somebody has to repair it.                                                                  |
| `wardrobe`, not full, UV Torch         | Latarka UV / UV Torch                      | Na desce świeci napis: / „Czapka: zielony prezent. Pas: fioletowy.”                      | A sign glows on the board: / “Hat: green present. Belt: purple.”                            |
| `wardrobe`, not full, UV Torch, Easy   | Latarka UV / UV Torch                      | Na desce świeci napis: / „Czapka: zielony prezent.”                                      | A sign glows on the board: / “Hat: green present.”                                          |
| `wardrobe`, not full, others           | Półka na ubrania / Shelf for clothes       | Brakuje ubrania Mikołaja. Niewidzialny napis przeczyta tylko Zielony, czyli Latarka UV.  | Santa's clothes are missing. Only Green, the UV Torch, can read the invisible sign.         |
| `wardrobe`, not full, others, Hard     | Półka na ubrania / Shelf for clothes       | Brakuje ubrania Mikołaja. W zwykłym świetle napisu nie widać.                            | Santa's clothes are missing. Ordinary light does not show the sign.                         |
| `wardrobe`, full, all                  | Półka na ubrania / Shelf for clothes       | Wszystko wisi na miejscu.                                                                | Everything is in its place.                                                                 |
| `tree`, not full, all                  | Pusto pod choinką / Nothing under the tree | Tu ma leżeć niespodzianka od was dla Mikołaja. / Nikt nie pamięta, jaki ma kolor.        | Your surprise for Santa belongs here. / Nobody remembers its color.                         |
| `tree`, full, all                      | Gwiazda się zapaliła / The star has lit up | W środku gwiazdy widać cyfrę                                                             | There is a digit inside the star                                                            |
| `tree`, full, all, Easy                | Gwiazda się zapaliła / The star has lit up | Mikołaj się ucieszy!                                                                     | Santa will be happy!                                                                        |
| `runes`, Rune Reader                   | Runy elfów / Elf runes                     | „Okulary śpią w niebieskim prezencie.”                                                   | “The glasses sleep in the blue present.”                                                    |
| `runes`, others                        | Dziwne znaki / Strange signs               | Runy przeczyta tylko Niebieski, czyli Tłumacz run.                                       | Only Blue, the Rune Reader, can read the runes.                                             |
| `runes`, others, Hard                  | Dziwne znaki / Strange signs               | Ktoś musi znać stare pismo elfów.                                                        | Somebody has to know the old elf writing.                                                   |
| `chest`, Strongman                     | Pod wiekiem / Under the lid                | Na wieku ktoś wyrzeźbił cyfrę                                                            | Somebody carved a digit into the lid                                                        |
| `chest`, others                        | Ani drgnie / It won't budge                | Wieko podniesie tylko Czerwony, czyli Siłacz.                                            | Only Red, the Strongman, can lift the lid.                                                  |
| `chest`, others, Hard                  | Ani drgnie / It won't budge                | Trzeba kogoś naprawdę silnego.                                                           | It takes somebody really strong.                                                            |
| `vent`, Tiny                           | W szybie / In the shaft                    | Ktoś narysował cyfrę w kurzu                                                             | Somebody drew a digit in the dust                                                           |
| `vent`, others                         | Za wąsko / Too narrow                      | Wejdzie tam tylko Żółty, czyli Mały.                                                     | Only Yellow, Tiny, can get in there.                                                        |
| `vent`, others, Hard                   | Za wąsko / Too narrow                      | Trzeba się tam wcisnąć.                                                                  | Somebody has to squeeze in.                                                                 |
| `clock`, a place is not full           | Budzik stoi / The clock has stopped        | Najpierw przygotujcie wszystko dla Mikołaja: / szafkę nocną, półkę na ubrania i choinkę. | First get everything ready for Santa: / the nightstand, the shelf for clothes and the tree. |
| `clock`, all full, keypad              | Wielki budzik / Big alarm clock            | Wpisz 4 cyfry i naciśnij OK.                                                             | Type 4 digits and press OK.                                                                 |
| `clock`, all full, keypad, Easy        | Wielki budzik / Big alarm clock            | Wpisz 3 cyfry i naciśnij OK. / Szukajcie ich w kufrze, w szybie i na szafce nocnej.      | Type 3 digits and press OK. / Look in the chest, in the shaft and on the nightstand.        |
| `clock`, all full, keypad, Hard        | Wielki budzik / Big alarm clock            | Wpisz 5 cyfr i naciśnij OK.                                                              | Type 5 digits and press OK.                                                                 |
| `clock`, wound up                      | Budzik dzwoni / The clock is ringing       | Mikołaj go nie słyszy. Stańcie wszyscy wokół łóżka.                                      | Santa does not hear it. All of you, stand around the bed.                                   |

## System impact

- **Protocol**: no new messages, so `v` stays `0`. `tvView` with the scene `roomDone` gets one new field, `ending`: a list of sentences in both languages, or `null` when the card of today is shown. The looks `bed` and `clock` are new values. `PROTOCOL.md` is updated.
- **Game state (`GameState`)**: the result of a completed room also remembers its ending. Nothing else.
- **Format of a room file**, both fields optional, so the existing files do not change:
  - a group of plates gets `shinesWhen`, a flag. It is the same on every level, like `flag`.
  - the effect `completeRoom` gets `ending`, 1 to 3 sentences in both languages, each at most 60 characters.
  - `openWhen` is also allowed for the look `bed`; open means awake.
- **Rules**: in `src/shared/rooms/plates.ts`, `src/shared/rooms/rules.ts` and `src/shared/game/plates.ts`, as pure functions. The server only passes the views on.
- **TV**: two shapes and the picture of the ending. The plan decides whether it is a new Phaser scene.
- **Rooms / content**: the new room file with its tests, and a new floor in `content/adventure.json`.
- **New ADR needed?** No. ADR 0004 says that rooms are data and may get new kinds of fields. There is no new dependency.

## Edge cases

- **2 players**: each has the own skill, and both have the other four. Two plates shine.
- **6 players**: presents, digits and clues can be worked on at once. In the finale six plates shine.
- **A player disappears in the finale**: one plate less. With one elf left one plate is enough, so nobody is stuck.
- **A player disappears with a present**: it falls on the floor; the others can take it.
- **An elf stands on a plate when the clock is wound up**: the plate counts from then on. On Hard the others then have one second, so they will probably step off and on again; the phone says so.
- **The plates are found early**: they are dark and say nothing. This is meant: they show where the end will be.
- **Presents tried at every place** without clues: possible, because a mistake costs nothing. The digits still need the skills.
- **The clues are gone** when a place is full, e.g. the sign on the wardrobe. They are no longer needed then. On Hard the mumbling about cocoa changes only when the cocoa is already in its place.
- **Two phones at the bed** when Santa is awake: the first Action ends the room, the second changes nothing and is no error.
- **The host presses „Zagraj jeszcze raz” at once**: the ending is cut short. The button is not where Action was, and taps are ignored for 400 ms, so this does not happen by accident.
- **Later rooms** (S-39 and on) go between the warehouse and the bedroom. Nothing in this room depends on the room before it.
- **The server restarts**: the game is lost until S-41.

## Open questions

Answered by Claude in night mode on 2026-12-20, to be confirmed by Bartosz (details in `docs/night-log/2026-12-19.md`):

- [x] **1. How does everybody wake Santa: with levers, as in file 03, or with pressure plates?** With plates. GDD section 10 wins over file 03, players know plates from room 2, and the lever button would need a new phone screen and new messages four days before Christmas Eve.
- [x] **2. Does the room end by itself when everybody is in place?** No. First Santa wakes and everybody sees him, then one elf goes to him. Otherwise the ending would cover the moment the family has worked for.
- [x] **3. What is the ending of the story?** One picture on the TV with the sleigh flying off, three sentences, the times and „Zagraj jeszcze raz”. No film and no button to go on.
- [x] **4. May the engine get something new for this room?** Yes, one small thing: plates that wait for a flag. Without it the finale could be done first.
- [x] **5. On Hard, must all step on within one second, also six players?** Yes. The family can count down aloud, a mistake costs nothing, and it is one line in the room file if the playtest says it is too hard.
