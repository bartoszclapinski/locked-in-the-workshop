# Plan 016. Difficulty: Easy, Normal, Hard

- Spec: `docs/specs/016-difficulty.md` (story S-33)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Branch: `night/2026-12-19` (night mode, rule 1; otherwise `feat/016-difficulty`)

## Approach

The room file gets an optional part `levels` with whole fields of objects that are different on Easy and on Hard. They are put into the **raw data**, and the parser that exists reads the result like any other room, so every check of today holds on every level without new code.
The server builds the whole adventure three times at the start. The chosen level is only in `LobbyState`, and the hub takes the adventure of that level. `GameState`, `reduceGame` and the views of the game get a normal `Room` and **do not know that levels exist**, so no text or code of another level is near them.

_Measured_ below means: run on 2026-12-19 in a throwaway copy outside the repo that had the rules, the data of the Packing Room, the phone and the TV of this plan (desktop, Windows, Chromium). Everything else is read from the code, calculated or expected, and says so.

### The room file

```jsonc
{
  "cols": 8, // … and everything else of today: this is Normal
  "objects": [],
  "levels": {
    "easy": { "table": { "closeUps": [] } },
    "hard": { "conveyor": { "useFrom": [], "name": {}, "closeUps": [] } },
  },
}
```

- The key is the id of an object. A field in a level **replaces the whole field** of the object; a field or an object that is not there is as on Normal. A field cannot be taken away, only replaced.
- Allowed: `useFrom`, `rules`, `name`, `closeUps`, `openWhen`, `lastWhen`. Refused: `id`, `look`, `tiles`, `blocks`, so the floor and the picture cannot differ. The size, `tileWidth`, the starting tiles, and the number and order of objects have no place in this format at all.

```ts
// src/shared/lobby/level.ts (new; in lobby, because rooms may import lobby and not the other way round)
export const LEVELS = ['easy', 'normal', 'hard'] as const;
export type Level = (typeof LEVELS)[number];
export function isLevel(value: unknown): value is Level;

// src/shared/rooms/levels.ts (new)
export type OtherLevel = Exclude<Level, 'normal'>;
export type LevelChanges = Readonly<Record<OtherLevel, ReadonlyMap<string, Fields>>>;
/** Only where the changes are; what is in them is checked together with the room. `undefined` = no changes. */
export function readLevels(value: unknown, ids: readonly string[]): LevelChanges;
/** The raw objects with the changes of one level. */
export function withChanges(objects: readonly Fields[], changes: ReadonlyMap<string, Fields>): Fields[];

// src/shared/rooms/room.ts
export function parseRoom(id: string, data: unknown, level: Level = 'normal'): Room;

// src/shared/rooms/adventure.ts
export type Adventures = Readonly<Record<Level, Adventure>>;

// src/server/roomFile.ts, adventureFile.ts
export function loadRoom(id: string, dir = ROOMS_DIR, level: Level = 'normal'): Room;
export function loadAdventure(dir = CONTENT_DIR, level: Level = 'normal'): Adventure;
/** Normal goes first, because a mistake in the room itself is on every level. */
export function loadAdventures(dir = CONTENT_DIR): Adventures;

// src/shared/rooms/testAdventure.ts, only for tests
export function onEveryLevel(adventure: Adventure): Adventures;
```

`parseRoom` always reads Normal first, then the places in `levels`, and only then the merged room of the asked level. So a mistake of Normal is never blamed on a level. The default `normal` keeps all calls of today.

**Errors.** All start as today with `Cannot load the room from …packing-room-v1.json: `. _Measured_: these are the texts of the prototype.

| Mistake                                        | The rest of the error                                                                                           |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| another level, also Normal                     | `levels.medium is not a known field`, `levels.normal is not a known field`                                      |
| not an object                                  | `levels must be an object`, `levels.hard must be an object`, `levels.hard.safe must be an object`               |
| an object that is not in the room              | `levels.hard.sofa is not an object of the room`                                                                 |
| the size or the starting tiles                 | the same error: `levels.hard.cols is not an object of the room`, also for `startTiles`                          |
| `id`, `look`, `tiles` or `blocks`              | `levels.hard.safe.look must be the same on every level`                                                         |
| an unknown field                               | `levels.easy.safe.nmae is not a known field`                                                                    |
| every mistake of today, but only on this level | `levels.easy: objects[6].closeUps[1].keypad.code must be a text of 1 to 6 digits`                               |
| a flag nobody sets on this level               | `levels.easy: objects[6].closeUps[0].conditions[0]: no effect in the room sets the flag "safeOpen"`             |
| no end on this level; `Cannot play the room …` | `levels.hard: no rule completes the room`                                                                       |
| a mistake of the room itself                   | no level in the error, as today: `objects[2].closeUps[0].title: must be an object with the texts "pl" and "en"` |

In `levels.easy: objects[6]…` the number is the place of the object in `objects`, where the author finds its id. The README says so.

### The Packing Room

- All texts and digits are in the spec. Easy changes `closeUps` of `table`, `runeBoard`, `present`, `shaft` and `safe`. Hard changes the same five, the crate (`closeUps`, `rules`) and the conveyor (`useFrom`, `name`, `closeUps`). `objects` is not touched at all.
- **The conveyor and the door.** The conveyor is the 2nd object and the door the 8th, so with the usual tiles around it the conveyor would win at (5, 0). On Hard it has its own `useFrom`: (1, 1), (2, 1), (3, 1), (4, 1). (5, 0) and (0, 0) are not there, so the order of the list does not matter. _Measured_: at (5, 0) both Action and the Magnifier take the door.
- It has no `rules`, so Action there says „Tu nic nie da się zrobić. Spróbuj Lupy.”, as at the table. A crate pushed next to it can still be pushed, but there the Magnifier shows the conveyor (read from the code).
- The Rune Reader starts on (1, 1), so on Hard that phone begins with „Obok ciebie: Taśma”.
- _Measured_: with the new file **all 182 existing tests of `content/rooms` pass unedited** (criterion 14). All three levels also pass the checks of `rooms.test.ts`, with all 57 choices and all 108 pushes of the crate, and 6 and 2 players can complete them.
- The file grows by about 660 lines, because every tile and text is on its own lines (_measured_).

### The lobby and the protocol (`v` stays 0)

```ts
// LobbyState: the only place of the choice
readonly level: Level;
// LobbyAction, and so PhoneMessage
| { t: 'chooseLevel'; level: Level }
// TvLobby and LobbyPhoneView, and so `lobbyInfo` and `phoneView`
readonly level: Level;
```

- `phoneView` has `level` on every screen, because it is built on `LobbyPhoneView`. Only the lobby shows it. `tvView` does not have it. Both parsers refuse a missing or unknown `level`.
- **Order of the refusals** (the first problem is the answer): `chooseLevel` without one of the three levels → `badMessage`, in the parser; not joined → `notAllowed`, also after Start; started → `gameStarted`; not the host → `notAllowed`. `reduceLobby` already checks "joined" and "started" first for every action.
- The chosen level again gives **the same state object**, and `updateLobby` sends nothing for it (criterion 3).
- The host does not have to be ready for the server to accept it. The phone has the buttons only on the screen after „Gotowe”.

| Moment                                      | The level                                                                                                   |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `createLobby`, so also a restarted server   | Normal                                                                                                      |
| Start, the walk, the next room              | stays; nobody can change it, because `started` is true                                                      |
| `playAgain` → `reopenLobby`                 | stays                                                                                                       |
| the host or another player is lost, returns | stays                                                                                                       |
| `leaveLobby` of the **last** seat           | Normal. `started` goes back in the same place, too; `dropExpiredSeats` calls it both before and after Start |

**The hub** gets `adventures: Adventures` (also `GameServerOptions.adventures` instead of `adventure`) and has a getter `adventure` = `this.adventures[this.lobby.level]`. All other code of the hub stays. When the last seat ends, the getter changes to Normal in the same call that closes the game.
This is safe: the three adventures have the same ids of rooms, so `roomOf` finds the old room, and `gameAfterLobbyChange` gives `null` (_measured_ over WebSockets with a game on Hard).
`chooseLevel` and `start` sent at once are handled in their order (criterion 9, _measured_).

### The phone of the host

In the section `waiting`, at the top of `.bottom`: a group with the title and three buttons (`role="group"`, `aria-pressed`), then „Czekamy na…”, then Start. The others get the line `level` above `host-hint`. Test ids: `levels`, `level-easy`, `level-normal`, `level-hard`, `level`.

- **The look:** the design marks the chosen column with a lighter background and golden text. Here the chosen button has both, a golden frame, bold text and **a ✓ above the name** (`::before`). The others have the frame `--tile-border` and cream text. So it differs in the sign and the weight, too. The buttons are 98×56 px with 18 px text.
- A tap is always sent, also for the marked level: a first tap may still be on its way, and a quick second one must win.
- **The place.** The picture of the elf may shrink (`flex: 0 1 125px; min-height: 0`) in a screen that is exactly as high as the phone (`height: 100dvh`, as on the elf choice). On phones up to 700 px high the greeting has 26 px, the texts of `.bottom` 16 px, and the gaps in `.bottom` and under the header are 8 px.
- _Measured_ for the host at 360×640, in both languages, with all six elves: the page is 360×640, and nothing overlaps or sticks out. The smallest text has 16 px, the level buttons 56 px, Start 64 px.

| „Czekamy na…”, and the host is „WWWWWWWWWWWW 6” | Height of the elf |
| ----------------------------------------------- | ----------------- |
| five names of 12 W with a number                | 27 px             |
| five names of a family, e.g. Maksymiliana       | 87 px             |
| one name                                        | 107 px            |
| nobody                                          | 125 px, as today  |

Without the smaller texts Start stuck out by 31 px in the worst case, and the page scrolled (_measured_), so they are needed.

### The cards

- **The conveyor**: background `#2c3947`, the side of the conveyor on the TV, and a golden digit. Contrast: cream text 10.5, golden digit 6.7; the usual red digit would have 1.8 (calculated).
- **Found by the prototype:** with 5 places the row of dots on the turned paper of the shaft touches „cyfra 4 z 5”, and the existing test of the cards fails. `margin-bottom` of the dots there goes from 4 to 8 px; then every close-up of every level fits (_measured_).

### The TV

„Poziom: Normalny” at x = 696 (the left edge of the right column), y = 654, 24 px, `palette.soft`, like the description and the hint. This is **under** the hint: the hint always ends at y = 648, with one line or two, so the text never moves. Above the hint there is no place: between the tiles and a hint of two lines there are 14 px.

_Measured_ with 0, 2 and 6 players (with the longest names and a two-line hint), all levels, both languages: the letters are in y 661–685 and x 698–890 of a column that ends at 1208. The texts are 150–194 px wide. There is nothing else below y = 648. The text ends 35 px above the bottom edge, inside the bottom padding of the design; the strip of the room goes down to 696 already.

## Files

| File                                                                                                     | Change                                                                                                      |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `src/shared/lobby/level.ts`, `src/shared/rooms/levels.ts`                                                | new, with tests                                                                                             |
| `src/shared/rooms/room.ts`, `adventure.ts`, `testAdventure.ts`; `src/shared/index.ts`                    | change                                                                                                      |
| `src/shared/lobby/lobby.ts`, `reduceLobby.ts`, `views.ts`; `src/shared/protocol.ts`                      | change                                                                                                      |
| `content/rooms/packing-room-v1.json`                                                                     | change – `levels`                                                                                           |
| `content/rooms/testPackingRoom.ts`                                                                       | new – `play`, `codeOf`, `CLOSE_UPS`, `expectCloseUp` moved here from the test, with the room as an argument |
| `content/rooms/packing-room-v1.levels.test.ts`                                                           | new – Easy and Hard                                                                                         |
| `tests/adventures/three-rooms/rooms/test-hall.json`                                                      | change – Hard data with the code 846                                                                        |
| `src/server/roomFile.ts`, `adventureFile.ts`, `main.ts`, `gameServer.ts`, `hub.ts`, `testServer.ts`      | change                                                                                                      |
| `src/server/levels.test.ts`                                                                              | new                                                                                                         |
| `src/client/common/strings.ts`                                                                           | change – `easy`, `normal`, `hard`, `levelIs(level)`, because the TV and the phone both need them            |
| `src/client/phone/index.html`, `main.ts`, `phoneModel.ts`, `phoneSession.ts`, `strings.ts`, `styles.css` | change                                                                                                      |
| `src/client/tv/lobbyView.ts`, `LobbyScene.ts`, `mirror.ts`                                               | change                                                                                                      |
| `tests/e2e/difficulty.spec.ts`                                                                           | new                                                                                                         |
| `tests/e2e/pages.ts`, `card-layout.spec.ts`, `close-up.spec.ts`, `lobby.spec.ts`, `adventure.spec.ts`    | change                                                                                                      |
| Documents                                                                                                | step 8                                                                                                      |

`GameState`, `reduceGame`, `nextRoom`, `playAgain`, `phoneView.ts`, `tvView.ts` and `translationCheck.ts` do not change. The last one already reads every text at any depth, also in `levels`.

### Existing tests that change

No expected text, digit, code, tile or rule of Normal changes. _Measured_ with the unedited tests: all failures had one of the reasons below (and one time limit of ESLint on the busy machine, gone in the next run). After these edits all unit and integration tests were green.

| Step | Test                                                                                                                                                    | Why                                                                                                  |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 2    | `content/rooms/rooms.test.ts`                                                                                                                           | the checks run for every level; the expected digits of "no dead end" come from the code of the level |
| 2    | `content/rooms/packing-room-v1.test.ts`                                                                                                                 | only the helpers move out                                                                            |
| 2    | `adventureFile.test.ts`: a room with `objects: []`                                                                                                      | also without `levels`, because their objects are gone                                                |
| 3    | `lobby.test.ts` (shared and server), `views.test.ts`, `protocol.test.ts`                                                                                | `level: 'normal'` in whole states and messages                                                       |
| 3    | `phoneModel.test.ts`, `phoneScreens.test.ts`, `phoneSession.test.ts`, `lobbyView.test.ts`, `roomView.test.ts`, `tvModel.test.ts`, `card-layout.spec.ts` | the same in their fake messages, otherwise they do not compile                                       |
| 4    | `adventure.test.ts` (server), `inspect.test.ts`, `reconnect.test.ts`, `rejoin.test.ts`, `adventure.spec.ts`                                             | the option `adventures`, with `onEveryLevel(…)` or `loadAdventures(…)`                               |
| 5    | `card-layout.spec.ts`, `close-up.spec.ts`                                                                                                               | objects of every level                                                                               |
| 6    | `lobbyView.test.ts`                                                                                                                                     | the text of the level in whole views                                                                 |

_Measured_: all existing E2E files pass with the prototype, with the changes of `adventure.spec.ts` and `card-layout.spec.ts` from this table.

## Steps

Each step: tests first and see them fail, then code, `npm run check`, tick, commit. The family's game is playable on Normal after every step; another level can be chosen from step 5 on. The minutes are the size of a step in the scale of the workflow, not a forecast.

- [x] 1. **Levels in the room file** (60 min). Commit `feat(016): easy and hard in the room file`.
  - `src/shared/lobby/level.test.ts`: the three levels; everything else is refused, e.g. `Hard`, `''`, `null`.
  - `src/shared/rooms/levels.test.ts`, with a small room with other objects (a gate, a lamp) made in the test: Easy and Hard replace whole fields, other objects and Normal stay, and the changed `useFrom`, rules and close-ups work in `objectToInspect` and `firstMet` (24). Without `levels`, and for a level that is missing, the room is equal to Normal (22).
    Every row of the table of errors with its exact text (23); a mistake of Normal has no level in its error, also when Hard is read.
  - `src/server/roomFile.test.ts`, `adventureFile.test.ts`: the name of the file in front of one mistake in a place and one of a merged room; a room that has no end only on Hard; `loadAdventures` gives three adventures with the same floors and ids.
    Of the three test rooms only the second one is different on Hard (11). `main.test.ts` already checks that the server stops with the error of the loader.
  - Code: `level.ts`, `levels.ts`, `room.ts`, `adventure.ts`, `testAdventure.ts`, `index.ts`, `roomFile.ts`, `adventureFile.ts`, `test-hall.json`.
- [x] 2. **The Packing Room on Easy and Hard** (60 min). Commit `feat(016): the packing room on easy and hard`.
  - Before the helpers move: the old `packing-room-v1.test.ts` passes unedited with the new file (14).
  - `rooms.test.ts`: the two `describe.each(ids)` run for every room × level, "no dead end" for every level of the Packing Room (20). _Measured_ for this folder: 182 → 312 tests, 0.8 → 1.4 s.
  - `packing-room-v1.levels.test.ts`:
    - the code from the digits found opens the safe and the room ends: 3 levels × 6 elves with the own skill and 2 players (15). On Hard with six the Handyman goes `nw ne nw nw ne ne` to (3, 1), because the Strongman reads the note on (4, 2);
    - the table on Easy for every elf: the three places, no digit (16);
    - every object for every elf, as in the tables of the spec (17). What is expected is written as Normal (`CLOSE_UPS`) with the listed changes, so a later change of Normal that is forgotten in a level makes this test fail;
    - on Hard no `helper` anywhere, and no name or color of an elf in what those without the skill see, also in the message of the crate (17). „Latarka UV” as the title for Green stays, as the spec says;
    - the conveyor with and without the Handyman, for every other elf (18); (5, 0) is the door for `nearby`, Action and the Magnifier, and on Easy and Normal there is nothing at (1, 1) to (4, 1) (19);
    - the numbers in the lines for the others at the present and the conveyor are 8 and 2, they have no `digit`, and they are not in 47196 (21).
- [x] 3. **The choice in the lobby** (60 min). Together, because the new field does not compile without the views and the parser. Commit `feat(016): the host chooses the level`.
  - `lobby.test.ts`: Normal at the beginning; `reopenLobby` keeps Hard (7); `markAbsent` and one ended seat keep it (5); after the last seat it is Normal, before and after Start (8).
  - `reduceLobby.test.ts`: every level; nobody stops being ready, and `canStart` stays (2); the same level gives the same object (3); not joined, also after Start → `notAllowed`; started → `gameStarted`, also for a player who is not the host; not the host → `notAllowed` (4); the new host can change it (5).
  - `views.test.ts`: `level` for the TV, the host and the others. `protocol.test.ts`: `chooseLevel` is accepted with the three levels and refused with anything else (4); `lobbyInfo` and `phoneView` without a valid `level` are refused.
  - Code: `lobby.ts`, `reduceLobby.ts`, `views.ts`, `protocol.ts`.
- [x] 4. **The server** (60 min). Commit `feat(016): the server plays the chosen level`.
  - `src/server/levels.test.ts` over real WebSockets:
    - Hard reaches the TV and both phones within 1 s, nobody stops being ready (2); the same level again: silence for everybody (3); all refusals, then silence on the TV (4); a new TV and a returning phone in the lobby have Hard (6);
    - `chooseLevel` and `start` sent at once, for each level: the safe asks for 3, 4 and 5 digits (9, 10); after a return in the game the phone and the TV have the same room as before (12);
    - the three test rooms on Hard: the codes 38, 846 and 92 open them (11);
    - „Zagraj jeszcze raz” keeps Hard, and it can be changed (7); with seats of 300 ms everybody leaves the lobby, and in another test the game: the next `lobbyInfo` says `normal` (8).
    - **Secrets** (13), for each level: six players look at everything, open the safe and play again. In all frames but `welcome`, which has a random token, we search for the codes 719, 4719 and 47196, and for every name, title, line, message and digit (`{"value":…,"place":…,"of":…}`) that only the other levels have.
      Texts are searched **as whole JSON values, with their quotes**: „Ani drgnie.” of Hard is also the beginning of a text of Normal. Ids of elves are not secrets. `lanAddress: null`, because an address could have the digits. _Measured_: 45–50 values, about 120 frames, 0.5 s per level.
  - Code: `hub.ts`, `gameServer.ts`, `main.ts`, `testServer.ts`.
- [x] 5. **The phone** (60 min). Commit `feat(016): the buttons of the levels on the phone of the host`.
  - `phoneModel.test.ts`: `chooseLevel` sends the message, also for the marked level; without a connection nothing is sent, also not later. `strings.test.ts`: the three names and „Poziom: Trudny” in both languages.
  - `card-layout.spec.ts`: a new test of the lobby at 360×640 with a fake server, with the names from the table above: host and other player, both languages, all levels. Page size, overlaps, 56 px, 16 px (25); the chosen button has `aria-pressed` and a `::before` with ✓, the others do not (26); the others have no buttons (1).
  - `card-layout.spec.ts`: the cards and the keypads of every level (27). Equal views are measured once: 80 instead of 176 views per language, so 19 s instead of 86 s of the 120 s limit (_measured_). `close-up.spec.ts`: no text or code of any level is in the pages. Run both files.
  - Code: the phone, `common/strings.ts`, the card of the conveyor and the dots of the shaft. Look at the pictures.
- [x] 6. **The TV** (30 min). Commit `feat(016): the level in the lobby on the tv`.
  - `lobbyView.test.ts`: the text for each level and language, empty before the first `lobbyInfo`.
  - `lobby.spec.ts`, with a fake server: 0 to 6 players with the longest names in both languages, and each level with 6 players. `edgesOf` finds the letters below y = 648 and above 690, between x = 696 and 1208, so they cover nothing (28). Run this file.
  - Code: `lobbyView.ts`, `LobbyScene.ts`, `mirror.ts` (`tv-level`). Look at the pictures with 0 and 6 players.
- [x] 7. **E2E** (60 min). Commit `test(016): easy and hard with a tv and two phones`. Run the file, then the whole suite.
  - `pages.ts`: `chooseLevel(phone, level)` taps the button and waits for `aria-pressed`; `beforeStart` of `startedPlayers` gets the phones, so a test chooses the level there. The server is shared, but `openTv` waits until all seats have ended, and then it is Normal again.
  - Ola (Keen Ear, host) and Kuba (Handyman): Normal is marked, and Kuba has no buttons (1). Hard: within 1 s it is marked, the TV and Kuba's phone show „Poziom: Trudny”, and Start still works (2).
  - Ola's page is closed: Kuba has the buttons with Hard marked, and changes it (5). Ola's phone without a connection: the buttons are disabled, and after the return nothing has been sent.
  - Easy: the table has the three places, and 3 slots and the code 719 open the safe (10, 16).
  - Hard: Kuba finds „cyfra 5 z 5” at the conveyor, 5 slots, 47196, the end. Play again: Hard is still marked (7, 10).
  - **Proof, not committed:** `leaveLobby` keeps the level → steps 3 and 4 must fail; the hub always takes `adventures.normal` → step 4 and this file must fail; `viewForPhone` sends the code → the search for secrets must fail. Write the results in the night log.
- [ ] 8. **Documents** (45 min). Test: `npm run check`. Commit `docs(016): …`.
  - `PROTOCOL.md`: `chooseLevel` in the tables and in the order of checks, `level` in `lobbyInfo` and `phoneView`, the moments from the table above; `start` of the later messages loses `difficulty`. `ARCHITECTURE.md`: signatures, "Levels" in "Rooms as data", the hub; in the table of modules the difficulty moves from `game` to `lobby` and `rooms`.
  - `GDD.md`: section 3 (on Hard "not for you" does not name the elf), 5 (the three codes and the conveyor), 8 (the level in the lobby), 10 (who chooses, and when it goes back to Normal).
  - `content/rooms/README.md`: the format, the new errors, and a guide for authors: Normal first, then the table "What the levels change", fair decoys, `useFrom` for an object next to a door, and that copied parts of a field must be changed on every level.
  - READMEs of changed modules, `BACKLOG.md`: status of S-33 and the link to this plan.

### Criteria

| Criterion                        | Step    | Test                                                                           |
| -------------------------------- | ------- | ------------------------------------------------------------------------------ |
| 1. Buttons only for the host     | 5, 7    | `card-layout.spec.ts`, `difficulty.spec.ts`                                    |
| 2. Everybody sees the choice     | 3, 4, 7 | `reduceLobby.test.ts`, `src/server/levels.test.ts`, `difficulty.spec.ts`       |
| 3. The same level again          | 3, 4    | `reduceLobby.test.ts`, `src/server/levels.test.ts`                             |
| 4. Refusals                      | 3, 4    | `reduceLobby.test.ts`, `protocol.test.ts`, `src/server/levels.test.ts`         |
| 5. A new host                    | 3, 7    | `lobby.test.ts`, `reduceLobby.test.ts`, `difficulty.spec.ts`                   |
| 6. Reload in the lobby           | 4       | `src/server/levels.test.ts`                                                    |
| 7. Play again                    | 3, 4, 7 | `lobby.test.ts`, `src/server/levels.test.ts`, `difficulty.spec.ts`             |
| 8. Normal after the last seat    | 3, 4    | `lobby.test.ts`, `src/server/levels.test.ts`                                   |
| 9. A level and at once Start     | 4       | `src/server/levels.test.ts`                                                    |
| 10. The room on the level        | 4, 7    | `src/server/levels.test.ts`, `difficulty.spec.ts`                              |
| 11. A room without data for Hard | 1, 4    | `adventureFile.test.ts`, `src/server/levels.test.ts`                           |
| 12. Return in the game           | 4       | `src/server/levels.test.ts`                                                    |
| 13. Secrets                      | 4       | `src/server/levels.test.ts`                                                    |
| 14. Normal as before             | 2       | `packing-room-v1.test.ts`, existing                                            |
| 15. Playthroughs                 | 2       | `packing-room-v1.levels.test.ts`                                               |
| 16. The table on Easy            | 2, 7    | `packing-room-v1.levels.test.ts`, `difficulty.spec.ts`                         |
| 17, 18, 19, 21. Hard             | 2       | `packing-room-v1.levels.test.ts`                                               |
| 20. Checks of all rooms          | 2       | `rooms.test.ts`                                                                |
| 22, 24. The file, no names       | 1       | `src/shared/rooms/levels.test.ts`                                              |
| 23. Mistakes                     | 1       | `src/shared/rooms/levels.test.ts`, `roomFile.test.ts`, `adventureFile.test.ts` |
| 25, 26. The phone of the host    | 5       | `card-layout.spec.ts`                                                          |
| 27. Close-ups of every level     | 5       | `card-layout.spec.ts`                                                          |
| 28. The TV                       | 6       | `lobby.spec.ts`; readable from the sofa: playtest                              |
| 29. Easy, then Hard              | –       | **Bartosz**, playtest                                                          |

## Risks and questions

- **Copies in the file.** A whole field is replaced, so e.g. the open safe and „Klik! Sejf otwarty.” are written three times. The spec wants no repeating "where nothing differs"; this is true for objects and fields, not inside a field. The test of step 2 finds a forgotten copy.
- **The same id twice in one level**: JSON silently keeps the last one. Nothing checks this for other keys today either; the tests of the texts would notice.
- **Other fonts.** The phone was measured with the system font of Windows. In the worst case the 27 px of the elf are the reserve, so a font that needs two more lines would scroll. Real names leave much more.
- **Landscape** on the waiting screen scrolls, as today (expected, not measured).
- **The text under the hint** is 35 px from the bottom edge. A TV that cuts off the edges (overscan) could cut it, as it could the strip of the room. For the playtest.
- **Not tried:** the new file `difficulty.spec.ts`, and `test-hall.json` with Hard data.

Small questions, answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz:

1. Does `GameState` know the level? **No.** It is in the lobby, which cannot change it during a game; a second copy could only disagree.
2. Whole fields, or single close-ups and lines? **Whole fields**: no new rules of merging, and the author sees the whole puzzle of a level in one place.
3. May `blocks`, `openWhen` and `lastWhen` differ? `blocks` **no**, because it changes the floor. The other two **yes**: they only name flags, and the rules that set them may differ.
4. Where is the level on the TV? **Under the hint**, in the same place with any number of players. Smaller tiles would change the design.
5. What gives way on a small phone? **The picture of the elf**, then the size of the greeting and of „Czekamy na…”. No button and no text goes away.
6. Does the phone skip a tap on the marked level? **No**, the server ignores it. Otherwise a quick change of mind could be lost.

## ADR

Needed? No. ADR 0004 says that the difficulty is a parameter of the room and not a separate file, and ADR 0003 keeps the rules in pure functions. The new message follows the rules of the protocol, and there is no new dependency.
