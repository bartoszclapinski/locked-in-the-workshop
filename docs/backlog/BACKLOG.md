# Backlog

Bartosz sets the order: stories are done top to bottom, and the S-NN number is only an ID (new stories get the next free number). Statuses: `Todo` → `Spec` → `Plan` → `In progress` → `Review` → `Playtest` → `Done`.
There are only a few days left until Christmas Eve, so the goal is **M1 + MA: the adventure "Santa's Factory" playable on Christmas Eve** (GDD section 10).
M2 and M3 are for after Christmas or for next Christmas. No new features on December 23: only the dress rehearsal and fixes.

## M0 – Foundation (the game "runs")

| No.  | Story                                                                                                         | Status   | Spec / Plan                                                                                                                                                                        |
| ---- | ------------------------------------------------------------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S-01 | Project skeleton: Vite (TV + phone), Node server with `ws`, `npm run dev` and `npm run start`, TV↔phone ping  | Done     | [001](../specs/001-project-skeleton.md) / [plan](../plans/001-project-skeleton.md) / [review](../reviews/001-project-skeleton.md) / [playtest](../playtests/001-2026-12-18.md)     |
| S-02 | Lobby: room code, QR with the laptop's IP address, list of joined players on the TV                           | Playtest | [002](../specs/002-lobby.md) / [plan](../plans/002-lobby.md) / [review](../reviews/002-lobby.md) – night run – needs Bartosz                                                       |
| S-29 | Translations PL/EN: string format in `strings.ts` and room JSON, language choice, completeness check in tests | Playtest | [003](../specs/003-translations.md) / [plan](../plans/003-translations.md) / [review](../reviews/003-translations.md) – night run – needs Bartosz                                  |
| S-03 | Elf choice on the phone (6 elves, colors, skills), the host presses Start                                     | Playtest | [004](../specs/004-elf-choice.md) / [plan](../plans/004-elf-choice.md) / [review](../reviews/004-elf-choice.md) – night run – needs Bartosz                                        |
| S-04 | Isometric room on the TV built from tiles (Phaser 4), elves on their starting tiles                           | Playtest | [005](../specs/005-isometric-room.md) / [plan](../plans/005-isometric-room.md) / [review](../reviews/005-isometric-room.md) – night run – needs Bartosz                            |
| S-05 | Phone pad: 45° D-pad, tile movement with collisions, visible on the TV                                        | Playtest | [006](../specs/006-phone-pad.md) / [plan](../plans/006-phone-pad.md) / [review](../reviews/006-phone-pad.md) – night run – needs Bartosz                                           |
| S-06 | Returning after a disconnect (sessionToken), same elf                                                         | Playtest | [007](../specs/007-return-after-disconnect.md) / [plan](../plans/007-return-after-disconnect.md) / [review](../reviews/007-return-after-disconnect.md) – night run – needs Bartosz |

## M1 – Packing Room, prototype (file 01) – goal for Christmas Eve

| No.  | Story                                                                                                                                 | Status   | Spec / Plan                                                                                                                                                                     |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S-07 | Room engine from JSON: objects, conditions, effects; `content/rooms/packing-room-v1.json`                                             | Playtest | [008](../specs/008-room-engine.md) / [plan](../plans/008-room-engine.md) / [review](../reviews/008-room-engine.md) – night run – needs Bartosz                                  |
| S-08 | Magnifier and private panels: "Next to you", close-up only on the phone, "not for you" message                                        | Playtest | [009](../specs/009-magnifier-and-panels.md) / [plan](../plans/009-magnifier-and-panels.md) / [review](../reviews/009-magnifier-and-panels.md) – night run – needs Bartosz       |
| S-09 | Skills: Strongman pushes the crate, Tiny enters the shaft, Rune Reader reads runes, UV Torch                                          | Playtest | [010](../specs/010-skills.md) / [plan](../plans/010-skills.md) / [review](../reviews/010-skills.md) – night run – needs Bartosz                                                 |
| S-10 | Safe with a keypad on the phone, key, door, "Room complete" screen with the time                                                      | Playtest | [011](../specs/011-safe-and-room-complete.md) / [plan](../plans/011-safe-and-room-complete.md) / [review](../reviews/011-safe-and-room-complete.md) – night run – needs Bartosz |
| S-11 | Graphics: tiles, objects and 6 elves according to `docs/design/`, HUD (name, timer, safe); light enough for integrated Intel graphics | Todo     |                                                                                                                                                                                 |
| S-12 | "Family" start: one command, prints the IP, instructions for the family, test on the TV                                               | Todo     |                                                                                                                                                                                 |

## MA – Adventure "Santa's Factory" (GDD section 10) – goal for Christmas Eve

Order of work, also across M1: S-10 → S-30 → S-47 → S-31 … S-40 → S-11 → S-41 … S-46 → S-12. After every story the whole game must be playable from start to end.
If time runs out, rooms from the middle (S-42 … S-46) are dropped, and the Hard level before any room.

| No.  | Story                                                                                                                                                                                                                                                                    | Status      | Spec / Plan                                                                  |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- | ---------------------------------------------------------------------------- |
| S-30 | Sharp picture on the TV: draw at the resolution of the screen (Full HD, 4K) and keep the 1280×720 layout; smooth on a laptop. See [playtest 011](../playtests/011-2026-12-19.md)                                                                                         | In progress | [012](../specs/012-sharp-picture.md) / [plan](../plans/012-sharp-picture.md) |
| S-47 | Light picture for the Christmas laptop (integrated Intel graphics, GDD section 10 "Hardware"): by default at most Full HD also on a 4K screen, 4K only on request with `?picture=2160`; a correction of S-30, decided by Bartosz; its 4K tests ask for 4K in the address | Todo        |                                                                              |
| S-31 | Adventure: ordered list of rooms in `content/`, going from a finished room to the next one with the same elves, total time, end after the last room                                                                                                                      | Todo        |                                                                              |
| S-32 | Factory map on the TV between rooms: floors, finished rooms lit, "you are here", the elves walk to the next room                                                                                                                                                         | Todo        |                                                                              |
| S-33 | Difficulty: the host chooses Easy/Normal/Hard before Start; variants as data in one room file; the Packing Room in all three, as the pattern for other rooms                                                                                                             | Todo        |                                                                              |
| S-34 | Random codes: digits drawn from a seed at every start, the same in close-ups and the safe; the Packing Room uses them                                                                                                                                                    | Todo        |                                                                              |
| S-35 | Block: pressure plates, held by several elves at once, depending on the number of players (the block of S-13, without its room)                                                                                                                                          | Todo        |                                                                              |
| S-36 | Block: carried items – pick up, carry, put down in the right place (the block of S-14, without its room)                                                                                                                                                                 | Todo        |                                                                              |
| S-37 | Room 2: Parcel Warehouse, the first bigger room, three difficulty levels                                                                                                                                                                                                 | Todo        |                                                                              |
| S-38 | Room 10: Santa's Bedroom, finale – everybody wakes Santa together, then the ending of the story; three difficulty levels                                                                                                                                                 | Todo        |                                                                              |
| S-39 | Room 3: Reindeer Stable, three difficulty levels                                                                                                                                                                                                                         | Todo        |                                                                              |
| S-40 | Block: dark room, where the TV shows only what the torch lights, and room 4: Boiler Room, three difficulty levels                                                                                                                                                        | Todo        |                                                                              |
| S-41 | Saving and resuming between rooms (pierogi break, restart of the laptop); the part of S-25 needed for the adventure                                                                                                                                                      | Todo        |                                                                              |
| S-42 | Room 5: Letter Sorting Room, three difficulty levels                                                                                                                                                                                                                     | Todo        |                                                                              |
| S-43 | Room 6: Toy Workshop, three difficulty levels                                                                                                                                                                                                                            | Todo        |                                                                              |
| S-44 | Room 7: Gingerbread Kitchen, three difficulty levels                                                                                                                                                                                                                     | Todo        |                                                                              |
| S-45 | Room 8: Rune Library, three difficulty levels                                                                                                                                                                                                                            | Todo        |                                                                              |
| S-46 | Room 9: Clock Tower, three difficulty levels                                                                                                                                                                                                                             | Todo        |                                                                              |

## M2 – Packing Room, final version (file 02)

| No.  | Story                                                          | Status | Spec / Plan |
| ---- | -------------------------------------------------------------- | ------ | ----------- |
| S-13 | Pressure plates (Power) depending on the number of players     | Todo   |             |
| S-14 | Letter pages and carried items (shelf, color stations)         | Todo   |             |
| S-15 | Conveyor: segments, rotation, diagram at the console           | Todo   |             |
| S-16 | Scale: random weights, only the carrier sees them              | Todo   |             |
| S-17 | Shipping: scanner, labels with digits, dictated door code      | Todo   |             |
| S-18 | Easy/Normal/Hard difficulty levels and scaling for 2–6 players | Todo   |             |
| S-19 | Elf Helper: a hint after some time without progress            | Todo   |             |

## M3 – Large level "The Night Before Christmas Eve" (file 03)

| No.  | Story                                                                    | Status | Spec / Plan |
| ---- | ------------------------------------------------------------------------ | ------ | ----------- |
| S-20 | 30×20 map with 44 px tiles, darkness over locked wings                   | Todo   |             |
| S-21 | Reindeer Stable (feeding in order, names on the TV, hints on the phones) | Todo   |             |
| S-22 | Boiler Room (the torch passes from hand to hand, valves, runes)          | Todo   |             |
| S-23 | Letter Sorting Room (drawers, letter carried to the stable, steam lift)  | Todo   |             |
| S-24 | Hall: sleigh parts, finale with levers held at the same time             | Todo   |             |
| S-25 | Saving and resuming state (pierogi break), "time to midnight" counter    | Todo   |             |

## M4 – Finishing touches

| No.  | Story                                          | Status | Spec / Plan |
| ---- | ---------------------------------------------- | ------ | ----------- |
| S-26 | Sound and music on the TV, phone vibrations    | Todo   |             |
| S-27 | Route to the sleigh between rooms (thumbnails) | Todo   |             |
| S-28 | Family playtest and readability fixes          | Todo   |             |
