# 022. Room 3: Reindeer Stable

- Story: S-39
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Date: 2026-12-20

> **Spoilers.** Bartosz plays this room, too. "The room (spoilers)", "Acceptance criteria", "Texts (spoilers)" and "Edge cases" give the solution away. The other sections, "Open questions" and the night log do not.

> **Changed later.** [Spec 024](024-clearer-reindeer-stable.md) changed the two texts of the hungry `star` on Easy and Normal, and the look of the trough, which now shows what was really eaten. The tables here stay as they were.

## Goal (from the player's perspective)

As a **child** I want to feed Santa's reindeer and see that they are happy, so that I have helped animals and not only opened a lock.

As a **parent** I want every player to know a different piece of the answer, so that we have to talk before anybody does something.

As the **host** I want one more room between the warehouse and the bedroom, so that the evening is longer and the rooms do not feel alike.

## Scope

- **The Reindeer Stable** („Stajnia reniferów”): a new room file `content/rooms/reindeer-stable.json`, 14×10 tiles, on Easy, Normal and Hard.
- **The third place in the adventure**, on the ground floor after the Parcel Warehouse and before Santa's Bedroom.
- **Places that wait**: a place for items can refuse everything until a flag is set, with a message of its own. Without it the reindeer could be fed in any order.
- **One new look of an object: a reindeer in its stall**, hungry or fed, with a sign above it.
- **New looks of items: buckets of feed**, seven kinds.
- Playthroughs on every level with 2 to 6 players, and an E2E scenario.
- The tests that play or list the whole adventure get the new room, without losing what they check.
- `GDD.md` (glossary, section 4, a short entry about the room without its solution), `PROTOCOL.md`, `content/rooms/README.md` and the README files of changed modules updated.

## Out of scope

- The stable of the large level (S-21), with the torch, the harness and the letter from the sorting room.
- A button called „Nakarm”. The big button says „Połóż”, as at every place for items.
- Names of reindeer on the TV, moving or walking reindeer, sounds (S-26), final graphics and the HUD (S-11).
- Other random things than the code, and a different order of feeding on each level or in each game.
- A change of the other rooms, the map or the phone screens.

## The room (spoilers)

**Main idea:** the order. Four reindeer are hungry, and each eats only when its turn comes. Who is next and what it likes is spread over all players.

It differs from the rooms before: in the warehouse parcels go in any order by a rule, in the bedroom by a color. Here everybody sees what is in a bucket, but not whose turn it is. There are no pressure plates.

### The map

`x` grows to the right and down on the TV, `y` to the left and down. `.` is free floor, `s` a starting tile, lowercase letters are buckets.

```
      x 0 1 2 3 4 5 6 7 8 9 10 11 12 13
y 0     S S M M B B N N . . D  D  .  .
y 1     . . . . . . . . . . .  .  .  .
y 2     . . . . . . . . . . .  .  .  .
y 3     . . u . . . . . a . .  C  .  .
y 4     R . . . . . . . . . .  .  .  .
y 5     R . . . g . . . . . .  .  .  m
y 6     . . . . . . . . F F .  .  .  .
y 7     . . . . s s s . . . .  .  .  .
y 8     . h . . s s s . . . .  .  c  .
y 9     . . . . . . . . . p .  .  .  .
```

| Object            | Look            | Tiles                              | Used from            |
| ----------------- | --------------- | ---------------------------------- | -------------------- |
| `star`, a place   | `reindeer`, new | S (0, 0), (1, 0)                   | the tiles next to it |
| `moon`, a place   | `reindeer`      | M (2, 0), (3, 0)                   | the tiles next to it |
| `bell`, a place   | `reindeer`      | B (4, 0), (5, 0)                   | the tiles next to it |
| `rudolf`, a place | `reindeer`      | N (6, 0), (7, 0)                   | the tiles next to it |
| `door`            | `door`          | D (10, 0), (11, 0), does not block | its own tiles        |
| `runes`           | `runeBoard`     | R (0, 4), (0, 5), does not block   | its own tiles        |
| `chest`           | `crate`         | C (11, 3)                          | the tiles next to it |
| `feeder`          | `conveyor`      | F (8, 6), (9, 6)                   | the tiles next to it |

- Starting tiles: Strongman (4, 7), Handyman (5, 7), Tiny (6, 7), UV Torch (4, 8), Rune Reader (5, 8), Keen Ear (6, 8).
- `tileWidth` is 72, with the same size as the Parcel Warehouse, so the room fits the screen.
- The stalls fill the back right wall up to the door. Nothing can be pushed.

### The way to the exit

1. **The order.** Bell, then star, then moon. A reindeer whose turn has not come refuses every bucket and does not say whether it is the right one.
2. **The feed.** Every reindeer takes only what it likes. One that waits for two buckets takes them in any order.
3. **The digits.** Each of these three reindeer shows a digit once it is fed. On Normal one more is in the chest, on Hard another one in the feeder.
4. **Rudolf's gate** has a lock with a keypad. The right code opens it (flag `gateOpen`), and Rudolf can be fed, as the last one.
5. **The light.** Rudolf's nose shines, the dark door opens (flag `rudolfFed`), and one elf goes out.

| Reindeer | Turn | `takesWhen` | Easy    | Normal and Hard                | Who knows the feed      |
| -------- | ---- | ----------- | ------- | ------------------------------ | ----------------------- |
| `bell`   | 1    | –           | hay     | hay and apples                 | UV Torch, at its stall  |
| `star`   | 2    | `bellFed`   | carrots | carrots                        | Tiny, at its stall      |
| `moon`   | 3    | `starFed`   | acorns  | acorns and sugar               | Handyman, at the feeder |
| `rudolf` | 4    | `gateOpen`  | moss    | moss                           | Strongman, in the chest |
| –        | –    | –           | –       | Hard: a decoy, the gingerbread | Strongman, in the chest |

The order is known by two elves, and on Normal and Hard only both clues together are enough:

| Who, where                   | Easy                    | Normal                        | Hard                                        |
| ---------------------------- | ----------------------- | ----------------------------- | ------------------------------------------- |
| Rune Reader, at the runes    | the whole order         | the star right after the bell | the star is neither the first nor the third |
| Keen Ear, at the hungry moon | the moon after the star | the moon after the star       | the moon after the bell                     |

| Digit | Where, who                                 | Easy | Normal | Hard |
| ----- | ------------------------------------------ | ---- | ------ | ---- |
| 1     | the fed bell, Keen Ear                     | yes  | yes    | yes  |
| 2     | the fed star, UV Torch                     | yes  | yes    | yes  |
| 3     | the fed moon, Tiny                         | yes  | yes    | yes  |
| 4     | the chest, Strongman                       | –    | yes    | yes  |
| 5     | the feeder, once the moon is fed, Handyman | –    | –      | yes  |

The usual rule holds: the skill of an elf who is not on the floor belongs to everybody.

| Item          | Tile    | Kind             | Easy | Normal | Hard  |
| ------------- | ------- | ---------------- | ---- | ------ | ----- |
| `hay`         | (1, 8)  | hay, `h`         | yes  | yes    | yes   |
| `apples`      | (9, 9)  | apples, `p`      | –    | yes    | yes   |
| `carrots`     | (12, 8) | carrots, `c`     | yes  | yes    | yes   |
| `acorns`      | (8, 3)  | acorns, `a`      | yes  | yes    | yes   |
| `sugar`       | (2, 3)  | sugar cubes, `u` | –    | yes    | yes   |
| `moss`        | (13, 5) | moss, `m`        | yes  | yes    | yes   |
| `gingerbread` | (4, 5)  | gingerbread, `g` | –    | –      | decoy |

### The levels

|                          | Easy                               | Normal   | Hard                                                                |
| ------------------------ | ---------------------------------- | -------- | ------------------------------------------------------------------- |
| Buckets                  | 4                                  | 6        | 6 and 1 decoy                                                       |
| Code, drawn at the start | 3 digits                           | 4 digits | 5 digits, never a 6                                                 |
| The order                | one clue says everything           | 2 clues  | 2 clues that have to be thought through                             |
| Hints                    | the lock says where the digits are | –        | "not for you" without names; "too early" and "wrong" sound the same |
| Decoy number             | –                                  | –        | a 6 in a sentence of the letter                                     |

## Acceptance criteria

**The adventure**

1. **Given** the adventure of the family, **When** it is read, **Then** the ground floor has the Packing Room, the Parcel Warehouse and the Reindeer Stable in this order, and the attic Santa's Bedroom. _(unit test)_
2. **Given** the completed warehouse, **When** the host presses „Następny pokój”, **Then** the TV shows the map with all four names, and after the walk the stable opens with the same elves and level. After the stable the bedroom opens in the same way. _(integration test; E2E)_

**Places that wait**

3. **Given** a place with `takesWhen` and the flag not set, **When** an elf with any item presses Action, **Then** the item stays in the hands and `tooEarlyMessage` comes, the same for a right and a wrong item. _(unit test)_
4. **Given** the flag is set, **When** the elf presses Action again, **Then** the place works as every other one. _(unit test)_
5. **Given** a place without `takesWhen`, **When** it is used, **Then** it works as before. _(the existing tests of S-36 pass unchanged)_
6. **Given** a file with only one of `takesWhen` and `tooEarlyMessage`, with them on an object that is no place, with a flag that nothing sets or only the place itself, or with another `takesWhen` on a level, **When** it is read, **Then** it is refused with the place and the problem. `tooEarlyMessage` may differ on a level. _(unit test)_

**The room**

7. **Given** each level and 2, 3, 4, 5 and 6 players with several seeds, **When** they play by real steps, each using only the skills they have, and read clues and digits from their own phones, **Then** they complete the room. _(playthrough)_
8. **Given** each level and any of the 57 choices of 2–6 elves, **When** the checks of all rooms are run, **Then** they pass. _(the existing tests of `content/rooms`)_
9. **Given** each level, **When** every bucket is tried at every reindeer whose turn it is, **Then** only those of the table above are taken; the gingerbread is taken by nobody. _(unit test)_
10. **Given** each level, **When** the reindeer are tried in each of the 24 orders with the right feed, **Then** only bell, star, moon, Rudolf works, and no attempt makes the room impossible. _(unit test)_
11. **Given** Normal and Hard, **When** the two clues about the order are compared with all 6 orders of the three reindeer, **Then** exactly one fits both, and each clue alone leaves at least two. _(unit test of the table of clues, with the texts read by the reviewer)_
12. **Given** each object, state and level, **When** every elf looks at it, **Then** only the elf of the tables above sees the clue or the digit, or everybody if this elf is not on the floor. _(unit test)_
13. **Given** Rudolf's closed gate, **When** an elf with empty hands presses Action, or with any hands the Magnifier, **Then** the keypad opens. **When** an elf with a bucket presses Action, **Then** the message about the gate comes. _(unit test)_
14. **Given** Rudolf not fed, **When** an elf presses Action at the door, **Then** the room is not completed and a message comes. **Given** him fed, **Then** Action completes it, with empty or full hands. _(unit test)_
15. **Given** Hard, **When** we read all "not for you" texts, **Then** none names an elf or a color of an elf, and none has a picture of one; "too early" and "wrong feed" are the same sentence for the first three reindeer. No code has a 6. _(unit test)_
16. **Given** a player who disappears while carrying a bucket or typing, **When** the others go on, **Then** they can complete the room. _(unit test)_

**The screens**

17. **Given** the stable on a 1280×720 picture, **When** the TV shows it, **Then** walls, stalls and signs are inside the picture, no reindeer covers the door or the sign of another one, and the floor ends above the strip with the players. _(unit test of the layout)_
18. **Given** a reindeer, **When** it is hungry and when it is fed, **Then** the TV draws it differently, and Rudolf's nose shines only when he is fed. Each of the four signs has its own shape, not only its own color. _(unit test of the shapes; playtest for the look)_
19. **Given** a bucket of every kind, **When** it lies anywhere on the floor or is carried, **Then** it can be seen, and the content of each kind has its own color and shape. _(the existing test of items in sight; unit test of the shapes)_
20. **Given** a phone 360×640, **When** any close-up, keypad or item of this room is shown in either language, **Then** it fits without scrolling, and every digit can be read on its card. _(E2E)_
21. **Given** everything sent during a game in this room, **When** we search it, **Then** the TV gets no clue, digit, code or id of an item, and a phone gets a clue only while its elf looks at it. _(integration test)_
22. **Given** 1 TV and 2 phones, **When** the players go through the whole room on Easy, **Then** the room is completed, and the game goes on to the bedroom. _(E2E)_

**Playtest**

23. **Playtest:** **Given** the family on Normal with 3–4 players, **When** nobody explains the room, **Then** it takes 5–10 minutes, and everybody says aloud at least one thing that only they know.
24. **Playtest:** from the sofa the four signs and the kinds of feed can be told apart, and everybody sees which reindeer are fed.

## What the TV shows

- **The room** as the rooms before, 14×10 tiles of 72 px, with the colors of `docs/design/03-noc-przed-wigilia-duzy-poziom.dc.html` (stalls, reindeer, troughs, feed).
- **A reindeer in its stall** is new: two tiles long, with wooden posts, a brown reindeer with antlers and a trough in front. Hungry it looks at the room over an empty trough; fed it has closed, happy eyes and a full trough. Nothing moves in it, so it stays light for the Christmas laptop.
- **The sign** hangs on a plate above the stall, where the design has the name: a star, a moon, a bell, and a red nose for Rudolf, who also has one on his face. Signs and not names, because two languages may be used at one table (GDD, introduction).
- **A bucket** is new: gray, with its content above the rim. Carrots are orange sticks, hay a yellow tuft, moss a green cushion, acorns brown balls, apples red balls, sugar white cubes, gingerbread a brown star with icing. No „?” is above it, because it has no label.
- The TV does not say whose turn it is or how many buckets are missing.

## What the phone shows

Nothing new in the screens: close-ups, the keypad, and the card of a carried item. Its name says what is in the bucket, so nobody depends on the picture on the TV. The plan may give the card of a reindeer its own colors.

What each elf sees is in "The room (spoilers)"; the words are in "Texts".

## Texts (spoilers)

Written by Claude. A line break in a close-up is „/”. The plan may shorten a text that does not fit, without changing what it says.

**Names and messages**

| What                            | Polish                                           | English                                             |
| ------------------------------- | ------------------------------------------------ | --------------------------------------------------- |
| Room                            | Stajnia reniferów                                | Reindeer Stable                                     |
| `hay`                           | Wiadro siana                                     | Bucket of hay                                       |
| `apples`                        | Wiadro jabłek                                    | Bucket of apples                                    |
| `carrots`                       | Wiadro marchewek                                 | Bucket of carrots                                   |
| `acorns`                        | Wiadro żołędzi                                   | Bucket of acorns                                    |
| `sugar`                         | Wiadro kostek cukru                              | Bucket of sugar cubes                               |
| `moss`                          | Wiadro mchu                                      | Bucket of moss                                      |
| `gingerbread`                   | Wiadro pierników                                 | Bucket of gingerbread                               |
| `star`                          | Renifer z gwiazdą                                | Reindeer with the star                              |
| `moon`                          | Renifer z księżycem                              | Reindeer with the moon                              |
| `bell`                          | Renifer z dzwonkiem                              | Reindeer with the bell                              |
| `rudolf`                        | Rudolf                                           | Rudolph                                             |
| `runes`                         | Ściana z runami                                  | Wall with runes                                     |
| `chest`                         | Ciężka skrzynia                                  | Heavy chest                                         |
| `feeder`                        | Podajnik karmy                                   | Feed conveyor                                       |
| `door`                          | Ciemne przejście                                 | Dark passage                                        |
| Bell fed                        | Najedzony! Dzwonek na jego szyi cicho dzwoni…    | It is full! The bell on its neck rings softly…      |
| Star fed                        | Najedzony! Coś mignęło na jego derce…            | It is full! Something flashed on its blanket…       |
| Moon fed                        | Najedzony! Odsunął się od żłobu…                 | It is full! It has stepped back from the trough…    |
| Rudolf fed                      | Nos Rudolfa świeci! Teraz widać drogę.           | Rudolph's nose is shining! Now you can see the way. |
| Too early                       | Patrzy na sąsiadów. Teraz kolej na kogoś innego! | It looks at the others. It is somebody else's turn! |
| Wrong feed                      | Kręci nosem. Tego nie zje!                       | It turns up its nose. It will not eat this!         |
| Too early and wrong feed, Hard  | Odwraca głowę.                                   | It turns its head away.                             |
| Rudolf, gate closed             | Bramka Rudolfa jest zamknięta na kod.            | Rudolph's gate is locked with a code.               |
| Rudolf, wrong feed, every level | Rudolf wypluwa to na podłogę!                    | Rudolph spits it out on the floor!                  |
| Right code                      | Klik! Bramka otwarta. Rudolf jest głodny!        | Click! The gate is open. Rudolph is hungry!         |
| Door, before                    | Za ciemno, żeby iść dalej. Kto nam poświeci?     | It is too dark to go on. Who will light the way?    |
| Room completed                  | Renifery najedzone!                              | The reindeer are full!                              |

**Close-ups.** "Others" is what players without the skill see. On Easy and Normal it has a picture of the elf.

| Object, state, who                  | Title PL / EN                             | Lines PL                                                                               | Lines EN                                                                                                     |
| ----------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `bell`, hungry, UV Torch            | Latarka UV / UV Torch                     | Na żłobie świeci napis: / „Siano i jabłka.”                                            | A sign glows on the trough: / “Hay and apples.”                                                              |
| `bell`, hungry, UV Torch, Easy      | Latarka UV / UV Torch                     | Na żłobie świeci napis: / „Siano.”                                                     | A sign glows on the trough: / “Hay.”                                                                         |
| `bell`, hungry, others              | Głodny renifer / Hungry reindeer          | Napis na żłobie jest niewidzialny. Przeczyta go tylko Zielony, czyli Latarka UV.       | The sign on the trough is invisible. Only Green, the UV Torch, can read it.                                  |
| `bell`, hungry, others, Hard        | Głodny renifer / Hungry reindeer          | Na żłobie coś jest, ale w zwykłym świetle tego nie widać.                              | There is something on the trough, but ordinary light does not show it.                                       |
| `bell`, fed, Keen Ear               | Słyszysz dzwonek / You hear the bell      | Dzwonek wydzwania cyfrę                                                                | The bell rings out a digit                                                                                   |
| `bell`, fed, others                 | Dzwonek dzwoni / The bell is ringing      | Ledwo go słychać. Zrozumie to tylko Fioletowy, czyli Słuch.                            | You can barely hear it. Only Purple, the Keen Ear, can make it out.                                          |
| `bell`, fed, others, Hard           | Dzwonek dzwoni / The bell is ringing      | Ledwo go słychać. Trzeba bardzo dobrego ucha.                                          | You can barely hear it. It takes a very good ear.                                                            |
| `star`, hungry, Tiny                | Pod żłobem / Under the trough             | Leżą tu same ogryzione marchewki.                                                      | There are only nibbled carrots here.                                                                         |
| `star`, hungry, others              | Głodny renifer / Hungry reindeer          | Pod żłobem leżą jakieś resztki. Wejdzie tam tylko Żółty, czyli Mały.                   | There are some leftovers under the trough. Only Yellow, Tiny, can get in there.                              |
| `star`, hungry, others, Hard        | Głodny renifer / Hungry reindeer          | Pod żłobem leżą jakieś resztki. Trzeba się tam wcisnąć.                                | There are some leftovers under the trough. Somebody has to squeeze in.                                       |
| `star`, fed, UV Torch               | Latarka UV / UV Torch                     | Na derce świeci cyfra                                                                  | A digit glows on the blanket                                                                                 |
| `star`, fed, others                 | Derka renifera / The reindeer's blanket   | Coś na niej jest, ale zobaczy to tylko Zielony, czyli Latarka UV.                      | There is something on it, but only Green, the UV Torch, can see it.                                          |
| `star`, fed, others, Hard           | Derka renifera / The reindeer's blanket   | Coś na niej jest, ale w zwykłym świetle tego nie widać.                                | There is something on it, but ordinary light does not show it.                                               |
| `moon`, hungry, Keen Ear            | Renifer mruczy / The reindeer is mumbling | „Znowu muszę czekać, aż naje się ten z gwiazdą…”                                       | “Again I have to wait until the one with the star is full…”                                                  |
| `moon`, hungry, Keen Ear, Hard      | Renifer mruczy / The reindeer is mumbling | „Ten z dzwonkiem zawsze je przede mną…”                                                | “The one with the bell always eats before me…”                                                               |
| `moon`, hungry, others              | Głodny renifer / Hungry reindeer          | Mruczy coś pod nosem. Zrozumie to tylko Fioletowy, czyli Słuch.                        | It is mumbling something. Only Purple, the Keen Ear, can make it out.                                        |
| `moon`, hungry, others, Hard        | Głodny renifer / Hungry reindeer          | Mruczy coś pod nosem. Trzeba bardzo dobrego ucha.                                      | It is mumbling something. It takes a very good ear.                                                          |
| `moon`, fed, Tiny                   | Za żłobem / Behind the trough             | Ktoś wydrapał tu cyfrę                                                                 | Somebody has scratched a digit here                                                                          |
| `moon`, fed, others                 | Za wąsko / Too narrow                     | Coś jest za żłobem. Wciśnie się tam tylko Żółty, czyli Mały.                           | There is something behind the trough. Only Yellow, Tiny, can squeeze in.                                     |
| `moon`, fed, others, Hard           | Za wąsko / Too narrow                     | Coś jest za żłobem. Trzeba się tam wcisnąć.                                            | There is something behind the trough. Somebody has to squeeze in.                                            |
| `rudolf`, gate closed, keypad       | Bramka Rudolfa / Rudolph's gate           | Wpisz 4 cyfry i naciśnij OK.                                                           | Type 4 digits and press OK.                                                                                  |
| `rudolf`, gate closed, keypad, Easy | Bramka Rudolfa / Rudolph's gate           | Wpisz 3 cyfry i naciśnij OK. / Każdy najedzony renifer ma jedną.                       | Type 3 digits and press OK. / Every reindeer that is full has one.                                           |
| `rudolf`, gate closed, keypad, Hard | Bramka Rudolfa / Rudolph's gate           | Wpisz 5 cyfr i naciśnij OK.                                                            | Type 5 digits and press OK.                                                                                  |
| `rudolf`, gate open, all            | Głodny Rudolf / Hungry Rudolph            | Bramka jest otwarta. / Rudolf czeka na swój przysmak.                                  | The gate is open. / Rudolph is waiting for his favorite food.                                                |
| `rudolf`, fed, all                  | Nos świeci! / The nose is shining!        | Rudolf oświetla wam przejście.                                                         | Rudolph lights up the passage for you.                                                                       |
| `runes`, Rune Reader, Easy          | Runy elfów / Elf runes                    | „Najpierw je Dzwonek, potem Gwiazda, a po niej Księżyc.”                               | “First the Bell eats, then the Star, and after it the Moon.”                                                 |
| `runes`, Rune Reader                | Runy elfów / Elf runes                    | „Gwiazda je zaraz po Dzwonku.”                                                         | “The Star eats right after the Bell.”                                                                        |
| `runes`, Rune Reader, Hard          | Runy elfów / Elf runes                    | „Przed bramką Rudolfa jedzą trzy renifery. / Gwiazda nie jest pierwsza ani trzecia.”   | “Three reindeer eat before Rudolph. / The Star is neither the first nor the third.”                          |
| `runes`, others                     | Dziwne znaki / Strange signs              | Runy przeczyta tylko Niebieski, czyli Tłumacz run.                                     | Only Blue, the Rune Reader, can read the runes.                                                              |
| `runes`, others, Hard               | Dziwne znaki / Strange signs              | Ktoś musi znać stare pismo elfów.                                                      | Somebody has to know the old elf writing.                                                                    |
| `chest`, Strongman                  | List pod wiekiem / A letter under the lid | „Rudolf je tylko mech. Zosia” / Obok listu jest cyfra.                                 | “Rudolph eats only moss. Zosia” / There is a digit next to the letter.                                       |
| `chest`, Strongman, Easy            | List pod wiekiem / A letter under the lid | „Kochany Mikołaju! Rudolf je tylko mech. Zosia”                                        | “Dear Santa! Rudolph eats only moss. Zosia”                                                                  |
| `chest`, Strongman, Hard            | List pod wiekiem / A letter under the lid | „Rudolf je tylko mech, a pierniki są dla elfów. Zosia, 6 lat” / Obok listu jest cyfra. | “Rudolph eats only moss, and gingerbread is for elves. Zosia, aged 6” / There is a digit next to the letter. |
| `chest`, others                     | Ani drgnie / It won't budge               | Wieko podniesie tylko Czerwony, czyli Siłacz.                                          | Only Red, the Strongman, can lift the lid.                                                                   |
| `chest`, others, Hard               | Ani drgnie / It won't budge               | Trzeba kogoś naprawdę silnego.                                                         | It takes somebody really strong.                                                                             |
| `feeder`, Handyman                  | Naprawiony podajnik / Conveyor repaired   | Na wyświetlaczu widać napis: / „Księżyc: żołędzie i cukier.”                           | The display says: / “Moon: acorns and sugar.”                                                                |
| `feeder`, Handyman, Easy            | Naprawiony podajnik / Conveyor repaired   | Na wyświetlaczu widać napis: / „Księżyc: żołędzie.”                                    | The display says: / “Moon: acorns.”                                                                          |
| `feeder`, moon fed, Handyman, Hard  | Naprawiony podajnik / Conveyor repaired   | Wyświetlacz pokazuje teraz cyfrę                                                       | The display now shows a digit                                                                                |
| `feeder`, others                    | Zepsuty podajnik / Broken conveyor        | Naprawi go tylko Pomarańczowy, czyli Złota rączka.                                     | Only Orange, the Handyman, can repair it.                                                                    |
| `feeder`, others, Hard              | Zepsuty podajnik / Broken conveyor        | Ktoś musi go naprawić.                                                                 | Somebody has to repair it.                                                                                   |
| `door`, dark                        | Ciemne przejście / Dark passage           | Nic tu nie widać. / Ktoś ma nos, który świeci, gdy nie jest głodny.                    | You cannot see a thing. / Somebody has a nose that shines when he is not hungry.                             |
| `door`, open                        | Droga wolna / The way is clear            | Naciśnij Akcję, żeby wyjść ze stajni.                                                  | Press Action to leave the stable.                                                                            |

## System impact

- **Protocol**: no new messages, so `v` stays `0`. In `tvView` the look of an object gets the value `reindeer`, an object gets a field for its sign (one of four, or none), and the look of an item gets the kinds of buckets. `PROTOCOL.md` is updated.
- **Game state (`GameState`)**: no change. The flags already there are enough.
- **Rooms**:
  - A place for items gets two optional fields, `takesWhen` (a flag, the same on every level) and `tooEarlyMessage` (may differ on a level): both or neither. They follow the pattern of `shinesWhen` of the plates (spec 021).
  - An object gets an optional `sign`, only for a `reindeer` and the same on every level. A `reindeer` may have `openWhen`; open means fed.
  - Buckets are new looks of items without `color`.
- **Rooms / content**: the new room file with its tests, and one entry in `content/adventure.json`. The files of other rooms do not change.
- **Tests**: those that play or list the whole adventure (`adventure.test.ts`, `adventureFile.test.ts`, `familyAdventure.test.ts`, `santas-bedroom.spec.ts`) get the new room.
- **New ADR needed?** No. ADR 0004 already says that rooms are data. There is no new dependency.

## Edge cases

- **2 players**: each has the own skill, and both have the other four. They walk more, and talk about the clues of the two own skills.
- **6 players**: every elf has one clue, and on Hard all but the Rune Reader have a digit, too. While one feeds, the others can already bring the next buckets and read clues.
- **Two buckets for one reindeer at once**: both are taken, the second one completes it. After the first the phone says „Pasuje!”.
- **The same bucket is tried too early and again later**: works. "Too early" never says that the feed is right.
- **A fed reindeer** takes nothing more: Action with full hands puts the bucket down on the floor, as at every full place.
- **The order is guessed**: possible, because a mistake costs nothing. The digits still need the skills.
- **The code is guessed** with one digit missing: possible with up to ten tries, as in the rooms before. If Rudolf is then fed before the others, the door opens. Accepted.
- **A player disappears**: the bucket falls on the floor, the skill belongs to everybody. What is done stays done.
- **Two phones at Rudolf's gate**: everybody types on their own phone; the first right code opens it for all.
- **A second game**: the code is new, the order and the feed are the same (question 4).
- **The server restarts**: the game is lost until S-41.

## Open questions

Answered by Claude in night mode on 2026-12-20, to be confirmed by Bartosz (details in `docs/night-log/2026-12-19.md`):

- [x] **1. Do the reindeer have their names on the TV, as in design file 03?** No, signs instead. The GDD forbids comparing a word on a phone with a word on the TV, because both may be in different languages. Only the reindeer whom every child knows keeps his name.
- [x] **2. May the engine get something new for this room?** Yes, one small thing: a place for items that waits for a flag. The feeding in order of file 03 cannot be done without it.
- [x] **3. Does the room have pressure plates?** No. The rooms before and after it have them, and every room should have its own idea.
- [x] **4. Is more drawn at random than the code?** No, as in the Parcel Warehouse. It would need a new kind of random data in the engine.
- [x] **5. Does the big button get the name „Nakarm”, as in file 03?** Not now. It would change the protocol and the phone for one word; „Połóż” is already known from the warehouse.
