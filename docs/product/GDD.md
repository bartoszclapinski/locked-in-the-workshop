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
| Easy / Normal / Hard           | Łatwy / Normalny / Trudny |

## 1. Game loop

Lobby (QR + code) → elf choice → room (solving puzzles) → completion screen → route to the sleigh →
next room / wing → finale: everyone holds a lever and the sleigh takes off.

## 2. Controls (phone)

- **D-pad rotated by 45°** – each arrow is one direction on the isometric grid. One press = one step = one tile;
  holding an arrow does not walk on. Elves block each other: two of them never stand on one tile.
- **Action** – contextual: push, feed, pick up, put down, shine, start.
- **Magnifier** – close-up of the object next to the elf, visible only on that phone.
- Special screens: safe/lock keypad (opened with the Magnifier or Action; digits, C = clear, OK; everybody types on their own phone), a huge lever button (finale), "Next to you" with the name of the one object that the Magnifier would show.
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
disappear, the next one takes over, and they get the role back when they return before Start. The host starts the game once at least 2 players have
joined and everybody is ready. After Start nobody new can join until the game ends.

A player whose phone loses the connection is **napping** („Drzemie…”): dimmed on the TV, and after Start their elf is not on the floor, so it neither stands in
the way nor holds anything. The phone returns by itself to the same elf, on the same tile or the nearest free one. Before Start the place waits 60
seconds. After Start it waits as long as anybody is connected; 10 minutes after the last phone is gone the game ends and the lobby opens again.

A game also ends when the room is complete: one elf goes out through the open door, and the TV shows the time. Nobody loses, the time only counts up. Then the host can play again: everybody goes back to the elf choice, with the same names and elves.

A skill whose elf is not on the floor belongs to **everybody**: nobody has chosen this elf, or its player is napping. When the player returns, the skill is only theirs again. So any 2–6 elves can finish a room,
and "not for you" always names an elf who is really there. (Decided in night mode in spec 010, to be confirmed by Bartosz; S-18 may replace it with something finer.)

## 4. Puzzle building blocks (for assembling rooms)

- a code made of digits scattered across objects, each player sees one digit on their phone
- pressure plates – several people must stand on them at once
- a crate pushed by the Strongman (or by two people at once)
- a dark room, one person has the torch (the TV shows only the lit area)
- rotating mirrors to guide a beam
- a color/sound sequence split between players
- symbols on the wall readable only by the Rune Reader
- items carried between places (parcel, letter, conveyor segment)

## 5. Room 1 – prototype (file 01)

Packing Room, 4 rooms in a series. Solution: the Strongman moves the crate → Tiny crawls into the shaft →
the Rune Reader reads the runes → the UV Torch shines on the present → a note on the table → safe (4 digits: 4, 7, 1, 9 in the prototype) → door.
"Not for you" messages say who can help (in-game: „Runy przeczyta tylko Niebieski” – "Only Blue can read the runes").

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

Lobby (QR, address and code, e.g. "MRÓZ", list of elves, start from the host's phone), room with HUD (room name,
timer, safe state/progress), "Room complete" screen, route to the sleigh (room thumbnails), finale.

## 9. Open questions

- How is the difficulty changed?
- Sound: background music only on the TV? Phone vibration for "only you can see this"?
