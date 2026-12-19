# Backlog

Bartosz sets the order: stories are done top to bottom, and the S-NN number is only an ID (new stories get the next free number). Statuses: `Todo` → `Spec` → `Plan` → `In progress` → `Review` → `Playtest` → `Done`.
There are only a few days left until Christmas Eve, so the minimum goal is **M1: Packing Room (prototype) playable on Christmas Eve**.
M2 and M3 are for after Christmas or for next Christmas.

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

| No.  | Story                                                                                          | Status      | Spec / Plan                                                                                                                                                               |
| ---- | ---------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S-07 | Room engine from JSON: objects, conditions, effects; `content/rooms/packing-room-v1.json`      | Playtest    | [008](../specs/008-room-engine.md) / [plan](../plans/008-room-engine.md) / [review](../reviews/008-room-engine.md) – night run – needs Bartosz                            |
| S-08 | Magnifier and private panels: "Next to you", close-up only on the phone, "not for you" message | Playtest    | [009](../specs/009-magnifier-and-panels.md) / [plan](../plans/009-magnifier-and-panels.md) / [review](../reviews/009-magnifier-and-panels.md) – night run – needs Bartosz |
| S-09 | Skills: Strongman pushes the crate, Tiny enters the shaft, Rune Reader reads runes, UV Torch   | Playtest    | [010](../specs/010-skills.md) / [plan](../plans/010-skills.md) / [review](../reviews/010-skills.md) – night run – needs Bartosz                                           |
| S-10 | Safe with a keypad on the phone, key, door, "Room complete" screen with the time               | In progress | [011](../specs/011-safe-and-room-complete.md) / [plan](../plans/011-safe-and-room-complete.md)                                                                            |
| S-11 | Graphics: tiles, objects and 6 elves according to `docs/design/`, HUD (name, timer, safe)      | Todo        |                                                                                                                                                                           |
| S-12 | "Family" start: one command, prints the IP, instructions for the family, test on the TV        | Todo        |                                                                                                                                                                           |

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
