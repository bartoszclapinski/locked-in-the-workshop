# Game Design Document – Locked in the Workshop

Source: the design in `docs/design/` (files 01–03 and notes in `uploads/`). If this document and the design
differ, **the design wins** – fix this document.

The game is bilingual: every player-facing text exists in Polish and English. This document uses the
English names; the glossary below gives the in-game names in both languages. Puzzles must work the same
in both languages (no wordplay, letter counting or rhymes that only work in one of them).

Every phone and the TV has its own language, chosen on that screen: it starts in Polish and the choice is remembered in
that browser. Two languages may therefore be used at one table, so a puzzle must not require comparing a word on a phone with
a word on the TV; use a symbol, a digit or a color instead.

## 0. Glossary (in-game names)

| English                        | Polish                    |
| ------------------------------ | ------------------------- |
| Locked in the Workshop         | Zamknięci w Warsztacie    |
| Action (button)                | Akcja                     |
| Magnifier (button)             | Lupa                      |
| "Next to you" (one object)     | Obok ciebie               |
| "not for you" (message)        | nie dla ciebie            |
| Strongman                      | Siłacz                    |
| Handyman                       | Złota rączka              |
| Tiny                           | Mały                      |
| UV Torch                       | Latarka UV                |
| Rune Reader                    | Tłumacz run               |
| Keen Ear                       | Słuch                     |
| Red                            | Czerwony                  |
| Orange                         | Pomarańczowy              |
| Yellow                         | Żółty                     |
| Green                          | Zielony                   |
| Blue                           | Niebieski                 |
| Purple                         | Fioletowy                 |
| Ready (button)                 | Gotowe                    |
| host                           | gospodarz                 |
| Packing Room                   | Pakowalnia                |
| Reindeer Stable                | Stajnia reniferów         |
| Boiler Room                    | Kotłownia                 |
| Letter Sorting Room            | Sortownia listów          |
| Main Hall                      | Hala główna               |
| The Night Before Christmas Eve | Noc przed Wigilią         |
| Elf Helper                     | Elf Pomocnik              |
| Room complete (screen)         | Pokój ukończony           |
| Next room (button)             | Następny pokój            |
| The end of the adventure       | Koniec przygody           |
| Easy / Normal / Hard           | Łatwy / Normalny / Trudny |
| Santa's Factory                | Fabryka Mikołaja          |
| Parcel Warehouse               | Magazyn paczek            |
| Toy Workshop                   | Warsztat zabawek          |
| Gingerbread Kitchen            | Piernikowa kuchnia        |
| Rune Library                   | Biblioteka run            |
| Clock Tower                    | Wieża zegarowa            |
| Santa's Bedroom                | Sypialnia Mikołaja        |
| pressure plate                 | płyta naciskowa           |
| Pick up / Put down (button)    | Podnieś / Połóż           |
| carried item                   | przenoszony przedmiot     |
| the right place (of an item)   | właściwe miejsce          |
| bucket of feed                 | wiadro karmy              |
| Rudolph                        | Rudolf                    |
| lantern                        | Lampa                     |
| valve                          | zawór                     |
| boiler                         | kocioł                    |
| cabinet of drawers             | szafka z szufladami       |
| drawer                         | szuflada                  |
| big toy                        | duża zabawka              |
| drum                           | bęben                     |
| duck                           | kaczka                    |
| train                          | pociąg                    |
| bear                           | miś                       |
| concert                        | koncert                   |
| melody                         | melodia                   |
| note                           | dźwięk                    |
| gingerbread                    | piernik                   |
| icing                          | lukier                    |
| oven                           | piec                      |
| recipe                         | przepis                   |
| row (of cookies)               | rząd                      |
| rune                           | runa                      |
| book                           | księga                    |
| spell                          | zaklęcie                  |
| dictionary                     | słownik                   |
| stand (of a book)              | pulpit                    |
| big clock                      | wielki zegar              |
| small clock                    | mały zegar                |
| tower crank                    | korba wieży               |
| cuckoo                         | kukułka                   |
| morning / day                  | ranek / dzień             |
| evening / night                | wieczór / noc             |
| letter to Santa                | list do Mikołaja          |
| sorting machine                | sortownica                |
| mitten                         | rękawiczka                |
| snowflake                      | śnieżynka                 |

## 1. Game loop

Lobby (QR + code) → elf choice → room (solving puzzles) → completion screen → map of the factory →
next room → finale: everybody wakes Santa together, and the sleigh takes off.

## 2. Controls (phone)

- **Four big diagonal arrows** – square fields in a 2×2 block, ↖ ↗ above ↙ ↘; each arrow is one direction on the
  isometric grid. One press = one step = one tile; an arrow held longer walks on after 400 ms, one step every 250 ms,
  until it is released. Elves block each other: two of them never stand on one tile.
- **Action and the Magnifier** are one above the other on the right, under the thumb: the Magnifier above, Action below.
- **Action** – contextual: push, feed, pick up, put down, shine, start. The button is called what it will do: „Podnieś” on an item, „Połóż” with an item in the hands, otherwise „Akcja”. At a door or a safe it is „Akcja” also with full hands.
- **Magnifier** – close-up of the object next to the elf, visible only on that phone.
- Special screens: safe/lock keypad (opened with the Magnifier or Action; digits, C = clear, OK; everybody types on their own phone), a huge lever button (finale of the large level, section 7), "Next to you" with the name of the one object that the Magnifier would show.
- Dev: keyboard (arrows, space = Action, Enter = Magnifier, Escape = close; at the safe digits, Backspace = C, Enter = OK).

## 3. Elves and skills

| Color  | Skill       | What it can do                     | Hue (oklch h) |
| ------ | ----------- | ---------------------------------- | ------------- |
| Red    | Strongman   | Moves heavy crates                 | 25            |
| Orange | Handyman    | Repairs broken mechanisms          | 60            |
| Yellow | Tiny        | Crawls into ventilation shafts     | 95            |
| Green  | UV Torch    | Sees marks hidden in ultraviolet   | 150           |
| Blue   | Rune Reader | Reads old elf runes                | 245           |
| Purple | Keen Ear    | Hears what ticks inside mechanisms | 305           |

Every elf belongs to at most one player, and all six can always be chosen. The **host** is the connected player who joined first; when they
disappear, the next one takes over, and they get the role back when they return, also during the adventure. The host starts the game once at least 2 players have
joined and everybody is ready. After Start nobody new can join until the game ends.

A player whose phone loses the connection is **napping** („Drzemie…”): dimmed on the TV, and after Start their elf is not on the floor, so it neither stands in
the way nor holds anything. The phone returns by itself to the same elf, on the same tile or the nearest free one. Before Start the place waits 60
seconds. After Start it waits as long as anybody is connected; 10 minutes after the last phone is gone the game ends and the lobby opens again.

**Breaks.** The game saves itself after every room that is not the last one, and the card on the TV says so: „Zapisano. To dobry moment na przerwę.” Later, also after a restart of the laptop, the lobby offers the saved game, and the host chooses on their phone: „Gramy dalej”, which is marked at first, opens the next room with the same level, codes and times; „Od początku” starts a new game.
Other people with other elves may play on. Nothing inside a room is saved, so an unfinished room starts again and its time does not count. A new game replaces the saved one after its first finished room, and after the last room of the adventure nothing is saved any more.

A room is complete when one elf goes out through the open door, the last one when an elf comes to Santa, who is awake then; the TV shows the time. Nobody loses, the time only counts up. Then the host presses „Następny pokój” when everybody is ready. The TV shows the map of the factory, all elves walk on it to the next room, also the napping ones, and after 6 seconds the room opens by itself; the players and their elves stay the same.
From the second room on the TV also shows the total of all room times. The time between rooms, with the walk, does not count, so a break does not spoil the result. The game ends after the last room of the adventure (section 10) with the ending of the story (section 8). Then the host can play again, from the first room: everybody goes back to the elf choice, with the same names and elves.

A skill whose elf is not on the floor belongs to **everybody**: nobody has chosen this elf, or its player is napping. When the player returns, the skill is only theirs again. So any 2–6 elves can finish a room,
and on Easy and Normal "not for you" always names an elf who is really there. On Hard it says only what kind of skill is needed, without the elf, the color or a picture. (Decided in night mode in spec 010, to be confirmed by Bartosz; S-18 may replace it with something finer.)

## 4. Puzzle building blocks (for assembling rooms)

- a code made of digits scattered across objects, each player sees one digit on their phone
- pressure plates – several people must stand on them at once. As many plates shine as the elves on the floor need, so a dark one can be ignored. They are either held together for some seconds, or stepped on within one second;
  who is too early sees the plate go out, and steps off and on again. Once done, they stay done. A group can also wait, with all its plates dark, until something else in the room is done. Nothing can be pushed onto a plate. Recommended numbers: `content/rooms/README.md`
- items carried to the place where they belong. A place can also wait: until something else in the room is done it refuses everything, and does not say whether the item is the right one
- a crate pushed by the Strongman (or by two people at once)
- a dark room, one person has the lantern. The TV shows only what it lights, and of the elves in the dark only the caps and the eyes. In the dark an elf can only walk: Action and the Magnifier say „Za ciemno!”, and the phone names nothing.
  The lantern is carried like any other item and shines on the floor, too. It is called „Lampa”, because „Latarka UV” is the skill of the green elf. Something in the room turns the light on, and from then on the room is an ordinary one. No pressure plates in a dark room yet
- things that can be taken back, such as a valve that Action opens and closes again. What a code, plates or a full place have done always stays done
- rotating mirrors to guide a beam
- a color/sound sequence split between players
- symbols on the wall readable only by the Rune Reader
- items carried between places (parcel, letter, conveyor segment). An elf stands on an item to pick it up, carries one at a time, and can put it down on any free tile. Everybody sees on the TV who carries what, but only the carrier reads its label, on the phone; a „?” on the item tells the others to ask.
  A wrong place refuses the item and costs nothing, the right one keeps it. The item of a player who disappears falls on the floor. Today: parcels and presents; room 2 uses the parcels

## 5. Room 1 – prototype (file 01)

Packing Room, 4 rooms in a series. Solution: the Strongman moves the crate → Tiny crawls into the shaft →
the Rune Reader reads the runes → the UV Torch shines on the present → a note on the table → safe (4 digits on Normal, drawn at every start) → door.
"Not for you" messages say who can help (in-game: „Runy przeczyta tylko Niebieski” – "Only Blue can read the runes"), but not on Hard.

| Level  | Digits | Never drawn | What is different                                                                                                              |
| ------ | ------ | ----------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Easy   | 3      | –           | the note on the table has no digit; it tells everybody the three places to look at                                             |
| Normal | 4      | –           | –                                                                                                                              |
| Hard   | 5      | 2 and 8     | the fifth digit is in the conveyor, for the Handyman; two decoys (numbers in a sentence, never a digit with a place); no names |

## 6. Room 1 – final version (file 02)

16×12 tiles, 15–25 min. Goal: ship the presents from the letter and open the door to the stable.
Stages: 1 Power (plates) → 2 Letter (note pages) → 3 Conveyor (diagram at the console) → 4 Scale (only the carrier sees the weight)
→ 5 Shipping (labels with digits) → 6 Door (dictated code).

Difficulty levels (one parameter scales the whole room):

|          | Easy                    | Normal                         | Hard                                        |
| -------- | ----------------------- | ------------------------------ | ------------------------------------------- |
| Power    | 2 plates, 2 s           | plates per player count, 3 s   | stepping on in the same second              |
| Letter   | 3 toys, no decoys       | 4 toys, 4 decoys               | 5 toys, torn pages                          |
| Conveyor | 2 gaps, diagram on TV   | 3 gaps, diagram at the console | 4 gaps and decoy segments                   |
| Scale    | 4 parcels               | 6 parcels                      | 8 parcels, one redundant                    |
| Shipping | a mistake costs nothing | a mistake sends presents back  | only the person at the board sees the order |
| Code     | 3 digits                | 4 digits                       | 5 digits                                    |

Scaling: 2–3 people – two plates, middle tasks one after another (~25 min); 4 people – three plates;
5–6 people – three plates, three middle tasks at once. Weights are randomized at every start.

## 6a. Room 2 – Parcel Warehouse

14×10 tiles, 5–10 min on Normal. The first bigger room: parcels to carry, pressure plates and a code come together, and the elves
work in different places at the same time, so everybody has something to do. Easy has fewer parcels and a shorter code, Hard more of both.
No solution here, because Bartosz plays it: it is in spec 020, which has spoilers.

## 6b. Room 3 – Reindeer Stable

14×10 tiles, 5–10 min on Normal. Four hungry reindeer and buckets of feed: everybody sees what is in a bucket, but everybody knows a different piece of what to do with it.
There are no pressure plates. On the TV the reindeer have signs above their stalls and not names, because two languages may be used at one table. Easy has fewer buckets, a shorter code and one clearer clue; Hard has a longer code, a decoy and no names of elves.
No solution here, because Bartosz plays it: it is in spec 022, which has spoilers.

## 6c. Room 4 – Boiler Room

14×10 tiles, 5–10 min on Normal. The first room of the first floor, and it is dark: the group has to stay close to the elf with the lantern and agree where to go. There are valves that can be opened and closed again, and everybody knows a different piece of how they should be set.
On the TV the valves have signs and not names. Easy has a bigger light, a shorter code and clearer clues; Hard has a smaller light, a longer code, a decoy and no names of elves.
No solution here, because Bartosz plays it: it is in spec 023, which has spoilers.

## 6d. Room 5 – Letter Sorting Room

14×10 tiles, 5–10 min on Normal. The second room of the first floor: a letter to Santa is lost in one of eight cabinets of drawers
along two walls, and everybody knows a different piece of where it is. It is a search, not carrying: nothing is carried and nothing
has an order. Pedals start the sorting machine, so the players who do not read clues have something to do at the same time.
On the TV the cabinets have signs and not names, two of them new: the mitten and the snowflake. Easy has a shorter code and clearer
clues; Hard has a longer code, a decoy and no names of elves.
No solution here, because Bartosz plays it: it is in spec 028, which has spoilers.

## 6e. Room 6 – Toy Workshop

14×10 tiles, 5–10 min on Normal. The third room of the first floor: four big toys have to play a concert together, and everybody knows a different piece of the melody. Everybody can play, so there is something to do for each elf at the same time.
A mistake costs a little here, except on Easy: a few seconds, never the game. The room works with a quiet TV, because a toy that plays is seen, not heard. There are no pressure plates.
On the TV the toys have no names, only shapes: a drum, a duck, a train and a bear. Easy has a shorter melody and code and clearer clues; Hard has a longer melody and code, a decoy and no names of elves.
No solution here, because Bartosz plays it: it is in spec 029, which has spoilers.

## 6f. Room 7 – Gingerbread Kitchen

14×10 tiles, 5–10 min on Normal. The first room of the second floor: twelve big gingerbread cookies lie on the floor, the elves stand on them and put icing on with Action, and everybody knows a different piece of the recipe. The picture grows on the TV, and everybody can work on it at the same time.
A mistake costs nothing here. There are no pressure plates and nothing is carried.
On the TV the cookies have no names, only shapes: a star, a heart and a moon. Easy has a shorter code, clearer clues and an oven that helps a little; Hard has a longer code, a decoy and no names of elves.
No solution here, because Bartosz plays it: it is in spec 030, which has spoilers.

## 6g. Room 8 – Rune Library

14×10 tiles, 5–10 min on Normal. The second room of the second floor, quiet after the cheerful kitchen: four big magic books on stands show old elf runes, and everybody knows a different piece of the forgotten elf language. The pages turn on the TV, and everybody can turn them.
A mistake costs nothing here. There are no pressure plates and nothing is carried.
On the TV the runes have no names, only shapes: a star, a moon, a heart and a drop; the phones name them. Easy has a shorter code, clearer clues and a door that helps a little; Hard has a longer code, a decoy and no names of elves.
No solution here, because Bartosz plays it: it is in spec 031, which has spoilers.

## 6h. Room 9 – Clock Tower

14×10 tiles, 5–10 min on Normal. The last room of the second floor, high under the roof: a big old clock has stopped, and with it the whole tower. The elves have to start it again, so that everybody in the factory wakes up on time. What one player does can be seen by the others, so they have to call to each other across the room.
A mistake costs nothing here. There are no pressure plates and nothing is carried.
On the TV the clocks have no numbers, only pictures: a bell for the morning, a sun for the day, a star for the evening and a moon for the night; the phones name them. Easy has a shorter code, clearer clues and more help after a mistake; Hard has a longer code, a decoy and no names of elves.
No solution here, because Bartosz plays it: it is in spec 032, which has spoilers.

## 6i. Room 10 – Santa's Bedroom

12×10 tiles, 5–10 min on Normal. The last room of the adventure: the elves prepare everything for Santa and then wake him together. For
this all elves on the floor are needed at the same moment, whether 2 or 6. Easy has fewer things to prepare and a shorter code; Hard has a longer code, a decoy and no names.
After it comes the ending of the story (section 8). No solution here, because Bartosz plays it: it is in spec 021, which has spoilers.

## 7. Large level "The Night Before Christmas Eve" (file 03)

A 30×20 tile map on one screen (44 px tiles), the hall with the sleigh in the middle, four wings.
Two are open at the start, the rest emerge from the darkness.

| Wing                | Start  | Needs                                         | Gives                                          |
| ------------------- | ------ | --------------------------------------------- | ---------------------------------------------- |
| Packing Room        | open   | –                                             | a runner and a parcel with the boiler room key |
| Reindeer Stable     | open   | the letter from the sorting room (at the end) | the torch right away, the harness at the end   |
| Boiler Room         | locked | the key and the torch                         | bells and steam for the lift                   |
| Letter Sorting Room | locked | steam (lift and door)                         | the route map and the letter for the stable    |
| Main Hall           | always | 4 sleigh parts                                | finale: 6 levers held at the same time         |

Extras: the Elf Helper drops a hint after a few minutes without progress; state saving (an earned part stays,
you can take a break for pierogi); a "time to midnight" counter.

## 8. TV screens

Lobby (QR, address and code, e.g. "ZIMA", list of elves, the chosen level or, with a saved game, the next room and its level, start from the host's phone), room with HUD (top left „Pokój 2” and the room name; top right the timer `mm:ss` on a cream pill and, in a room with a safe, „Sejf zamknięty” or „Sejf otwarty” with a red or green dot; the status of a lost connection hides all but the timer; the walls have a garland of bulbs, and the left one a winter window beside the rune board; trees have baubles, the conveyor presents and the table a note and a candle), "Room complete" screen (it also says that the game is saved), map of the factory between rooms (a cross-section with floors and names of all rooms:
finished ones lit with a ✓, the next one in a golden frame, later ones dark; a golden arrow above the walking elves), the ending film, the ending with the results.
The film comes after the last room and takes 26 seconds: the factory at night, where Santa comes out with a full sack and the elves of the players wave in their colors; the presents go onto the sleigh; the sleigh takes off with a trail of stars and crosses the moon; presents fall into the chimneys and the windows light up; the sleigh gets small, and „Wesołych Świąt!” is there. Nobody can skip it, and a TV that is reloaded shows the results at once. Meanwhile the phones only say „Brawo, elfy!” and „Spójrz na telewizor.”; the button to play again comes after the film.
Then the results: a small sleigh stands still over the snowy roofs. Under it are „Koniec przygody”, a few sentences of the story, the time of the room, the total, a dot for every elf, and who can play again.

## 8a. Sound and vibration

Only the TV makes sound; it is synthesized in its browser (no files, no internet). Effects follow the picture: steps, the safe and the door, a room completed, the toys of the Toy Workshop and their tune, the clock strike and chime and the ticking of the Clock Tower, and in the ending film the carol until the take-off, then sleigh bells, and a fanfare with the wishes. A wrong code and the rules marked `mistake` (a wrong note, the crunch of the crank) get one soft sound and count as public mistakes. Nothing is heard on the first view of a room, nothing can be counted, and hidden things are silent. „Silent Night” plays quietly in the background; the M key mutes it. When the browser needs a click first, the TV says so in a small line. A phone vibrates briefly when something appears that only it can see. Without sound or vibration the game is the same. Details: [spec 036](../specs/036-sound-and-vibration.md).

## 9. Open questions

- ~~Sound: background music only on the TV? Phone vibration for "only you can see this"?~~ Answered in 8a: sound and music only on the TV, a short vibration for private news.

## 10. The adventure "Santa's Factory" (goal for Christmas Eve 2026)

Decided by Bartosz on 2026-12-19, after the first playtest: one room took 3 players about 3 minutes, and they wanted more
rooms, bigger rooms, a map between them and a choice of difficulty. The design in `docs/design/` still decides about the look.
**For the story, the order of rooms and their content, this section wins** over the design files 02 and 03, which stay for later.

Story: Santa has overslept at the top of his factory. The elves climb from the ground floor to his bedroom and wake him.

| No. | Floor        | Room                |
| --- | ------------ | ------------------- |
| 1   | Ground floor | Packing Room        |
| 2   | Ground floor | Parcel Warehouse    |
| 3   | Ground floor | Reindeer Stable     |
| 4   | First floor  | Boiler Room         |
| 5   | First floor  | Letter Sorting Room |
| 6   | First floor  | Toy Workshop        |
| 7   | Second floor | Gingerbread Kitchen |
| 8   | Second floor | Rune Library        |
| 9   | Second floor | Clock Tower         |
| 10  | Attic        | Santa's Bedroom     |

Rules:

- **Always playable.** The adventure is an ordered list of the rooms that exist. A missing room is left out of the list and of
  the map, so after every story the game can be played from the first room to the last one.
- **Size.** The Packing Room stays small, as a warm-up. Later rooms grow to about 16×12 tiles, and stay readable from the sofa.
- **Length.** 5–10 minutes per room on Normal after the warm-up, for 3–4 players. Wider, not longer: every player has something to do.
- **Factory map** on the TV between rooms: a cross-section of the factory, finished rooms lit, the elves walk to the next one.
- **Difficulty.** The host chooses Easy, Normal or Hard on their phone before Start, for the whole adventure; the TV and the other phones show it. It starts as Normal, stays for „Zagraj jeszcze raz”, and goes back to Normal when everybody has left, or to the level of the saved game when there is one. A saved game is played on only on its own level. It is one room with one map and
  one idea; only data in the room file changes. Normal is designed first. Easy: more hints, shorter codes, fewer steps. Hard: decoys,
  longer codes, fewer hints, more at the same time. A room without Hard data plays as Normal.
- **Random codes.** The codes of all rooms are drawn when the host presses Start, also after „Zagraj jeszcze raz”, so that a second game is not only a race. They stay the same until the end of the adventure, and every room has its own.
  All digits of a code are different. The numbers of the decoys are never drawn, and no text describes the value of a digit. The laptop does not show the codes anywhere, because Bartosz plays, too.
- **Finale.** In Santa's Bedroom everybody wakes him together. All players, 2 to 6, must be needed at the same time.
- Every room has its own main idea and is not a copy of another one. It uses the blocks of section 4.
- Every room has a playthrough test on every difficulty, with 2 and with 6 players.
- **Hardware (decided by Bartosz on 2026-12-19).** On Christmas Eve the game runs on a Dell XPS laptop with integrated Intel graphics, connected to a 4K TV.
  So the TV picture is at most Full HD (1920×1080) by default, also on a 4K screen, and everything on the TV has to be light for integrated graphics: no
  full-screen filters, shaders or heavy particles, and things that do not move are drawn once. The computer where the AI works is a desktop with a strong
  graphics card, so a smooth picture there proves nothing about the laptop.
- **No spoilers.** Bartosz plays too. Solutions of rooms from room 2 on stay in the spec, the plan, the room file and the tests. The night
  log, the backlog and final replies do not give them away.
