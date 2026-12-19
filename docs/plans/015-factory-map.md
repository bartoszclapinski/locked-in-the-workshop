# Plan 015. Factory map between rooms

- Spec: `docs/specs/015-factory-map.md` (story S-32)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Branch: `night/2026-12-19` (night mode, rule 1; otherwise `feat/015-factory-map`)

## Approach

During the walk the game is still the **completed old room**, with one new value: since when everybody has been walking. So everything that is true after a room stays true without new code: no request changes anything, and a lost or returning player is handled as before.
The `tick` that the hub already has every 250 ms asks a pure function whether the walk is over, and that function opens the next room. There is **no new timer**, so there is nothing to cancel.
The TV gets the floors, the names and the number of the next room, and calculates the picture and the way itself. All elves and the arrow are one group, and only its position changes in a frame.

_Measured_ below means: run on 2026-12-19 in a throwaway copy outside the repo (desktop, Windows). Everything else is read from the code, calculated or expected, and says so.

### The list

```jsonc
// content/adventure.json: floors from the lowest one, rooms in the order of play
{
  "floors": [
    {
      "name": { "pl": "Parter", "en": "Ground floor" },
      "rooms": [{ "id": "packing-room-v1", "name": { "pl": "Pakowalnia", "en": "Packing Room" } }],
    },
  ],
}
```

```ts
// src/shared/rooms/adventure.ts
export const MAX_FLOORS = 4;
export const MAX_ROOMS_ON_FLOOR = 3;
export interface AdventureFloor {
  readonly name: LocalizedText;
  readonly rooms: readonly { readonly id: string; readonly name: LocalizedText }[];
}
export interface Adventure {
  readonly rooms: readonly [Room, ...Room[]]; // as today: all rooms in the order of play
  /** From the lowest one. Their rooms, one after another, are `rooms`. */
  readonly floors: readonly AdventureFloor[];
}
/** Replaces `readRoomList`. Throws an `Error` that names the place and the problem. */
export function readFloors(data: unknown): readonly AdventureFloor[];
```

`roomOf` and `roomAfter` do not change. `loadAdventure` takes the ids from the floors, so both lists always agree. The checks use `readFields`, `readItems` and `readLocalized` from `fields.ts`:

| Mistake                                | The error, after `Cannot load the adventure from …adventure.json: `                                                               |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| unknown field, also the old `rooms`    | `rooms is not a known field`, `floors[0].level is not a known field`                                                              |
| no floors, a floor without rooms       | `floors must be a list that is not empty`, `floors[1].rooms must be a list that is not empty`                                     |
| no name, a name without a language     | `floors[0].name: must be an object with the texts "pl" and "en"`, `floors[0].rooms[1].name: "en" is missing`                      |
| not an id, the same room twice         | `floors[0].rooms[1].id must be the id of a room (…): "Room 2"`, `floors[0].rooms[0] and floors[1].rooms[0] are the same room "…"` |
| more than 4 floors, 3 rooms on a floor | `floors has 5 items, and the map has place for 4`, `floors[0].rooms has 4 items, and the map has place for 3`                     |

`translationCheck.ts` reads every JSON file in `content/`, so it checks the new names without a change. The test adventure: floors „Na dole” / „Downstairs” (cellar, hall) and „Na górze” / „Upstairs” (attic);
rooms „Testowa piwnica” / „Test cellar”, „Testowy korytarz” / „Test hall”, „Testowy strych” / „Test attic”. None of them is in a room file, so the search for secrets can tell them apart.

### State and rules

```ts
// src/shared/game/gameState.ts
export interface Completed {
  readonly durationMs: number;
  readonly title: LocalizedText;
  /** When everybody set off for the next room, on the clock of the server; `null` = the result is still on the TV. */
  readonly walkingSince: number | null;
}
export function isWalking(game: GameState): boolean;

// src/shared/game/nextRoom.ts
/** How long the map is on the TV. */
export const WALK_MS = 6000;
/** The host sets off with everybody; the refusals of today's `nextRoom`, and also during the walk. */
export function startWalk(
  game: GameState | null,
  lobby: LobbyState,
  id: PlayerId | undefined,
  adventure: Adventure,
  now: number,
): NextRoomResult;
/** The game in the next room once the walk is over; otherwise the same object. */
export function openAfterWalk(
  game: GameState | null,
  lobby: LobbyState,
  adventure: Adventure,
  now: number,
  walkMs: number,
): GameState | null;
```

The value is inside `Completed` and not next to it, because nobody can walk out of a room that is not completed; also 15 whole `GameState` values in the tests stay as they are.
`openAfterWalk` does what `nextRoom` does today: `gameAfterLobbyChange(null, lobby, next, now)` and the time of the finished room. `startedAt` is the moment of opening, so the walk is in no time (criterion 8).

What happens during the walk:

| What                                                | Result                                                                                                                  |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `move`, `action`, `inspect`, `closePanel`, `keypad` | `reduceGame` returns the same state for a completed room: no answer, no error. No change in code                        |
| `nextRoom`                                          | `startWalk` refuses: `notAllowed`                                                                                       |
| `playAgain`                                         | refused as today: the room is not the last one                                                                          |
| a player is lost or returns                         | `gameAfterLobbyChange` in the old room, as today; `walkingSince` stays. The TV gets the map with another `connected`    |
| a player is absent when the walk ends               | the elf waits in `absentTiles` with its starting tile of the **new** room                                               |
| all seats end                                       | the lobby opens, so `gameAfterLobbyChange` gives `null`, and `openAfterWalk(null, …)` is `null`: no room can come later |
| a new player                                        | `gameStarted`, as today                                                                                                 |
| the host is gone                                    | nothing: `openAfterWalk` asks nobody                                                                                    |
| `viewForPhone`                                      | `screen: 'onTheWay'`, everything private `null`, `hasNextRoom: false`                                                   |
| the TV                                              | `viewForMap` instead of `viewForTv`                                                                                     |

### The hub and the clock

```ts
tick(): void {
  const now = performance.now();
  // First the seats: without players there is no next room.
  this.updateLobby(dropExpiredSeats(this.lobby, now, this.seatLimits));
  const game = openAfterWalk(this.game, this.lobby, this.adventure, now, this.walkMs);
  if (game !== null) this.changeGame(game); // sends nothing for the same object
}
```

- **Who holds the timer:** nobody new. `ticking` in `gameServer.ts` is cleared in `close()`, as today. The end of the seats and the end of the walk are checked in one call in a fixed order, so they cannot race. A new game is another object without `walkingSince`.
- **Exactness.** _Measured_ with a prototype over real WebSockets, from the request to the pad: 6223 and 6238 ms for 6000, 767–781 ms for 600 (4 times), 235 ms for 100. It is late by at most one tick, inside ±0.5 s. The map came in 0–1 ms.
- **Setting.** `WALK_MS` in the environment → `ServerConfig.walkMs` → `GameServerOptions.walkMs?` → the hub. Read by `parseMs`: missing = 6000; `''`, `0`, `-1`, `1.5`, `abc` stop the server with the name and the value. No line in the console, like the seat times.
  The TV does not know it: with a shorter walk the room opens while the elves are still on their way.
- **A TV or a phone that comes in the middle** gets the same map or `onTheWay` as the others. The map says nothing about the time that has passed, so this TV starts the walk from the beginning, and the room cuts it short at the same moment as elsewhere (criterion 17 allows it).
  A field with that time would also make two equal views look different in `changeGame`.

### Protocol (`v` stays 0)

```ts
// src/shared/game/tvMap.ts (new)
export interface TvMapView {
  readonly scene: 'map';
  /** From the lowest one; rooms in the order of play. */
  readonly floors: readonly { readonly name: LocalizedText; readonly rooms: readonly LocalizedText[] }[];
  /** The next room, counted from 0 through all floors. All before it are finished; the elves come from the last of them. */
  readonly next: number;
  /** In joining order. */
  readonly players: readonly { readonly elf: ElfId; readonly connected: boolean }[];
}
export function viewForMap(game: GameState, lobby: LobbyState, adventure: Adventure): TvMapView;

// src/shared/game/tvView.ts: today's union becomes `TvRoomView`, and `viewForTv` returns it
export type TvView = TvRoomView | TvMapView;

// src/shared/game/phoneView.ts: `screen` can also be 'onTheWay'
```

- The parser requires at least one floor, at least one room on each, both languages of every name, and `0 < next < number of rooms`. It drops unknown fields.
- **Secrets.** Names and floors are only in `Adventure`, and only `viewForMap` reads them, field by field, without ids. `viewForTv` and `viewForPhone` do not get an `Adventure` at all.

### The phone

A section `on-the-way` with a title and a sentence, with the class of the end screen and no button. The 400 ms pause after a change of the screen and the silent `notAllowed` after the second tap are there already. The first view of the next room has `toast: null`, so nothing old appears.

### The picture on the TV

All positions are in pixels of the 1280×720 layout and **do not depend on the language**, so a switch cannot move the elves.

| Part                | Place                                                                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| title               | 44 px bold at (72, 62): under the status pill (y 10–58) and left of the language label                                                                     |
| names of the floors | from x = 40, at most 176 px wide, 24 px                                                                                                                    |
| house               | x 224–1240, y 160–640, the roof above it. 112 px for the stairs on both sides, 792 px for the rooms. A floor is min(160, 480 / floors) high, so 120–160 px |
| a room              | an equal part of its floor. From the top: the name (38 px), the arrow (22), the elves (47), the floor itself (8), so 115 of at least 120 px                |
| ✓                   | a golden circle in the bottom right corner of a finished room; the elves pass in front of it                                                               |
| the group           | elves at scale 0.6, one every 18 px: six take 108 px, less than the stairs. The arrow is in the middle above them                                          |
| sentence            | 28 px bold in the middle, y = 678                                                                                                                          |

- **Serpentine.** Floors are counted from 0. On floors 0 and 2 the rooms go from left to right, on 1 and 3 from right to left. The stairs from floor `f` to the next one are on the right for an even `f` and on the left for an odd one. The ceiling is open only there.
- **The way** is a list of points: on one floor the middle of both rooms; to another floor also the middle of the stairs below and above. The group goes as one block, also up the stairs, so the arrow is always above all of them.
- **The time**: 1000 ms standing, then `min(4000, length / 0.16)` ms, so 160 px per second or faster, then standing.
- _Measured_ in a prototype of the geometry: all 120 maps with 1–4 floors and 1–3 rooms, 732 walks. The block with six elves is always in the free strip of a floor or inside the stairs, with 5 px left on 4 floors. The ways have 264–1064 px, so a walk takes 1.7–4 s.
- _Measured_ in Chromium: the TV draws with `system-ui`, not with Fredoka. At 24 px bold the widest of the 20 names is „Gingerbread Kitchen” with 233 px, then „Letter Sorting Room” with 230; a room with its margins has 252.
  Floors: „Pierwsze piętro” takes 161 of 176 px (not bold). The longest sentence has 479 px, the title 355. A name that does not fit gets „…” from `fitName`, never a size under 24.

```ts
// src/client/tv/factoryView.ts: texts, without positions
export type RoomState = 'finished' | 'next' | 'later';
export interface FactoryView {
  readonly scene: 'map';
  readonly language: Language;
  readonly status: string;
  readonly title: string;
  readonly sentence: string;
  readonly floors: readonly {
    readonly name: string;
    readonly rooms: readonly { readonly name: string; readonly state: RoomState }[];
  }[];
  readonly next: number;
  readonly elves: TvMapView['players'];
}
export function factoryView(map: TvMapView, language: Language, status: string): FactoryView;
/** Everything but the elves. */
export function sameFactory(a: FactoryView, b: FactoryView): boolean;

// src/client/tv/factoryLayout.ts: boxes, stairs, roof, texts with sizes, places of the elves in the group
export function factoryLayout(
  view: FactoryView,
  measure: (text: string, size: number, bold: boolean) => number,
): FactoryLayout;

// src/client/tv/factoryWalk.ts
export function wayTo(layout: FactoryLayout, next: number): readonly Point[];
/** Where the feet in the middle of the group are. */
export function placeAt(way: readonly Point[], elapsedMs: number): Point;
export interface Walk {
  readonly next: number;
  readonly startedAt: number;
}
/** The same object for the same room: a new view, language or connection does not start the walk again. */
export function walkAfter(walk: Walk | null, next: number, now: number): Walk;
```

**`FactoryScene.ts`** (key `map`) has a container for the factory with its texts, drawn again only when `sameFactory` is false or the size of the picture changes, and a container for the elves and the arrow, drawn again only when the elves change. `update` only sets the position of the second one.
`create()` forgets the walk, because the next one starts after a room. While the connection is lost `TvModel` keeps the last view, so the scene stays, the walk ends, and the elves stand in the next room. After the return either the same map comes (the walk goes on) or the room (the scene changes).

## Files

| File                                                                                                                              | Change                                                          |
| --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `content/adventure.json`, `tests/adventures/three-rooms/adventure.json`                                                           | change – floors and names                                       |
| `src/shared/rooms/adventure.ts`, `src/server/adventureFile.ts`                                                                    | change – `readFloors`, `floors`                                 |
| `src/shared/rooms/testAdventure.ts`                                                                                               | new – `onOneFloor(first, ...others): Adventure`, only for tests |
| `src/shared/game/gameState.ts`, `reduceGame.ts`, `nextRoom.ts`, `phoneView.ts`, `tvView.ts`; `src/shared/protocol.ts`, `index.ts` | change                                                          |
| `src/shared/game/tvMap.ts`                                                                                                        | new, with a test                                                |
| `src/server/config.ts`, `main.ts`, `gameServer.ts`, `hub.ts`, `testPlayers.ts`                                                    | change – `walkMs`, the tick, the map                            |
| `src/client/phone/index.html`, `main.ts`, `strings.ts`                                                                            | change – the screen of the walk                                 |
| `src/client/tv/factoryView.ts`, `factoryLayout.ts`, `factoryWalk.ts`, `FactoryScene.ts`                                           | new, the first three with a test                                |
| `src/client/tv/tvModel.ts`, `roomView.ts`, `doneView.ts`, `mirror.ts`, `main.ts`, `strings.ts`                                    | change                                                          |
| `tests/e2e/adventure.spec.ts`, `card-layout.spec.ts`                                                                              | change                                                          |
| Documents                                                                                                                         | step 8                                                          |

### Existing tests that change (criterion 9)

Nobody who plays `content/` sees a difference, and `safe.test.ts`, `safe.spec.ts`, `doneView.test.ts` and `doneLayout.test.ts` keep every expectation. But **criterion 9 is not true for all existing tests**: the spec replaces criterion 4 of spec 014, so the tests of that criterion must follow.
_Measured_ with the prototype: with a walk of 100 ms exactly 4 of the 10 tests in `src/server/adventure.test.ts` fail, the ones in the first row.

| Step | Test                                                                                                                                                                  | Change                                                                                                                                                                      |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4    | `adventure.test.ts` (server): "opens every room as new…", "is the second of two quick ones…", "to the second room puts the elf…", "shows the same as the others see…" | **contradict the new criterion 4**: they expect the room as the very next message. Now they read the map first; what they expect of the room stays                          |
| 7    | `adventure.spec.ts`: the second room within 1 s after two taps; `goOn` waits 5 s for the pad                                                                          | **contradict it, too**: within 1 s it is the map, and the pad gets 10 s                                                                                                     |
| 4    | `nextRoom.test.ts`                                                                                                                                                    | `nextRoom` is gone. The helper `opened` calls `startWalk` and then `openAfterWalk` with `walkMs` 0, and the refusals call `startWalk`; no expected value changes            |
| 1    | `adventure.test.ts` (shared), `adventureFile.test.ts`, `content/adventure.test.ts`                                                                                    | the format of the file                                                                                                                                                      |
| 1    | literals `{ rooms: […] }` in both `adventure.test.ts`, `nextRoom.test.ts`, `playAgain.test.ts`, `inspect.test.ts`                                                     | `onOneFloor(…)`                                                                                                                                                             |
| 2    | `gameState.test.ts`, `phoneView.test.ts`, `playAgain.test.ts`, `tvView.test.ts`, `reduceGame.test.ts`                                                                 | `walkingSince: null` in 6 whole `completed` values                                                                                                                          |
| 3    | `testPlayers.ts`, `seats.test.ts`, `doneView.test.ts`                                                                                                                 | only types: `receive(…, 'tvView')` skips the map and returns a room; the new `receiveMap` reads the map. Without it 30 places in 8 server tests do not compile (_measured_) |
| 4    | `config.test.ts`                                                                                                                                                      | `walkMs: 6000` in the exact default                                                                                                                                         |

## Steps

Each step: tests first and see them fail, then code, `npm run check`, tick, commit. The family's game is playable after every step, and so is the test adventure: until step 4 the next room opens at once, and in steps 4 and 5 the TV keeps the card "Room complete" during the walk.
`tests/e2e/adventure.spec.ts` is not a part of `npm run check`; it fails from step 4 until step 7.

- [x] 1. **The list with floors** (60 min). Commit `feat(015): floors and names in the list of the adventure`.
  - `src/shared/rooms/adventure.test.ts`: one and three floors in their order; 4 floors with 3 rooms are fine; every row of the table of mistakes with its exact text, and the ids refused today (2).
  - `src/server/adventureFile.test.ts`: at least one mistake of every row with the name of the file (2); a second room only by its id, name and floor is in `rooms` and `floors`, also on a new floor (3); the test adventure has floors of 2 and 1 rooms.
    `content/adventure.test.ts`: the Packing Room on the ground floor with the names in both languages (1).
  - Code: `adventure.ts`, `adventureFile.ts`, `testAdventure.ts`, both JSON files.
- [x] 2. **The rule of the walk** (45 min). Commit `feat(015): the walk to the next room as pure functions`.
  - `nextRoom.test.ts`, a new `describe`: `startWalk` changes only `walkingSince`; it is refused as `nextRoom` is, and during the walk (6); `openAfterWalk` gives the same object without a game, during a room, on the card and after 5999 ms, and the next room after 6000 (4);
    the walk is in no time, also with 5 minutes of a break before it (8); a player absent at the end of the walk returns to the starting tile of the new room or next to it (18); with nobody connected the room opens (19).
  - `reduceGame.test.ts`: all five requests during the walk return the same object (5). `playAgain.test.ts`: refused during the walk (6). `gameState.test.ts`: a lost and a returning player keep `walkingSince` (14); when the lobby has ended there is no game.
  - Code: `walkingSince`, `isWalking`, `startWalk`, `openAfterWalk`, `WALK_MS`. Until step 4 `nextRoom` stays as these two in a row with `walkMs` 0, so its tests pass **unedited** and the hub does not change.
- [x] 3. **The views, their check and the phone** (60 min). Together, because a new screen of `PhoneView` does not compile without its section on the page. Commit `feat(015): the screens of the walk`.
  - `tvMap.test.ts`: floors, names, `next` 1 and 2, players in joining order, an absent one; the exact keys, so no id, title or code (10, 20). `phoneView.test.ts`: `onTheWay` with everything private empty, for the host and the others.
  - `protocol.test.ts`: the map is accepted, unknown fields are dropped; every missing or wrong field is refused, `next` also as 0, 1.5 and the number of rooms. `phoneModel.test.ts`: on `onTheWay` nothing can be sent, and a late `notAllowed` shows no error (7).
  - `card-layout.spec.ts`: 360×640 in both languages with the limits of the end screen, no button in the section (21); run this file.
  - Code: `tvMap.ts`, `tvView.ts`, `phoneView.ts`, `protocol.ts`, the phone, `testPlayers.ts`. On the TV only `tvModel.ts` and the type in `doneView.ts`: `game` is a `TvRoomView`, and a map leaves the model as it is, until step 6.
- [x] 4. **The server** (60 min). Commit `feat(015): the server opens the next room after the walk`.
  - `config.test.ts`: `WALK_MS` is read, missing = 6000, the five wrong values are refused.
  - `src/server/adventure.test.ts`. Its servers have `walkMs: 100` by default, and 600 in the tests that do something on the map. `receive` gets an optional time limit.
    - The tests from the table above; on the way through three rooms the TV gets map, room, map, room, and the maps have `next` 1 and 2 (3, 4).
    - With 600 ms: the map and `onTheWay` at once, the pads not before 600 ms and not after 1100 (4). All five requests of the game on the map: silence (5). `nextRoom` and `playAgain`: `notAllowed`, and the **second** room opens (6).
    - A new TV and a returning phone on the map get what the others have, and later the room together with them (17). A player lost on the map returns after the opening to the starting tile (18).
    - Everybody gone with a walk shorter than the seats: the room opens, then the lobby, then silence. With seats (200 ms) shorter than the walk (600): the lobby opens, no room comes for 900 ms, and a new game starts in the first room (19).
    - Secrets: the names of all floors and later rooms join the searched texts of the first room. During the walk every frame of the TV has only the keys of `TvMapView`, no frame has an id, code or text of a later room, and the phones do not even get its name (20).
  - Code: `config.ts`, `main.ts`, `gameServer.ts`, `hub.ts`; `nextRoom` is deleted, and `nextRoom.test.ts` gets its new helper.
- [x] 5. **The picture as pure functions** (60 min). Commit `feat(015): the layout of the factory and the way through it`.
  - `factoryView.test.ts`: states and names for both walks of the test adventure, the sentence, both languages (10, 15); `sameFactory` notices the language, the status and `next`, but not an absent player.
  - `factoryLayout.test.ts`: the ten rooms of the GDD, both languages, 1–6 elves, with the **measured** widths of the names in the test (letters of one average width would be too rough here): every text at least 24 px and in its place, nothing over a name or beyond the screen (13).
    The order of the rooms on even and odd floors; the same boxes in both languages; a very long name is cut.
  - `factoryWalk.test.ts`: all 120 maps and all their walks, every 16 ms: the group stands in the finished room for the first 1000 ms and is in the next one at 5000 at the latest; the whole block with the arrow is in the free strip of a floor or in the stairs, so it is never in a ceiling or on a name (11, 12);
    there are no jumps; `WALK_MS` is longer than the longest walk. `walkAfter` keeps the same object for the same room and starts again for another one (14, 15).
  - Code: the three files, and the texts `factory` and `nextRoomIs` in `strings.ts`.
- [x] 6. **The scene** (60 min). Commit `feat(015): the map of the factory on the tv`.
  - `tvModel.test.ts`: the map replaces the room and stays while the connection is lost. `roomView.test.ts`: `tvScreen` gives the map with the status.
  - Code: `FactoryScene.ts`, `main.ts`, `roomView.ts`, `tvModel.ts`, `mirror.ts` (`tv-map-title`, `tv-map-floor`, `tv-map-room` with `data-state`, `tv-map-elf` with `data-elf` and `data-connected`, `tv-map-next`).
  - Colors from the design, converted once: finished `oklch(0.5 0.08 60)`, next `oklch(0.3 0.03 265)` with a golden frame, later `oklch(0.24 0.03 265)`. The name of a later room is in `palette.soft` and not at half opacity as in the design, because it must be readable. A napping elf has `NAPPING_ALPHA`.
  - Look at pictures of both walks in both languages and of a map with all ten rooms, and compare them with the design.
- [x] 7. **E2E** (45 min). Commit `test(015): the walk through the factory with a tv and two phones`. Run the file, then the whole suite. The server of this file keeps the real 6 seconds.
  - Two taps at once: the map within 1 s, both phones on `on-the-way` without a pad, two `nextRoom` sent, no error (4, 7). Two floors, three names, the states finished, next, later, and the sentence (10).
  - On the canvas, with `countPixels`: the color of the Strongman is in the first room at the beginning and only in the second one at the end. `L` on the map changes the texts, and the elves do not go back (15).
  - The second room 5–7.5 s after the map, measured in the test. These limits are wide for a slow test machine; the exact ones are in step 4. Then everything the test checks today.
  - The second test: the attic is on the upper floor and the first two rooms are finished; the elf of the absent host has `data-connected="false"` (14).
  - **Proof, not committed:** `walkAfter` starts again for every view → its test must fail; the hub checks the walk with another room than the one after the finished one → step 4 must fail; `viewForTv` also sends the floors → the search for secrets must fail. Write the results in the night log.
- [ ] 8. **Documents** (45 min). Test: `npm run check`. Commit `docs(015): …`.
  - `PROTOCOL.md`: the scene, the screen, `nextRoom` in the tables and in the order of checks, "The end", who gets what. `ARCHITECTURE.md`: signatures, the list with floors, "The way to the next room" with the tick, `WALK_MS` in "Running".
  - `GDD.md` sections 1, 3 and 8: the map of the factory instead of the route to the sleigh. `content/rooms/README.md`: the new format and how to add a room or a floor. READMEs of `src/server`, `src/client/tv`, `src/client/phone`, `tests/e2e`.
  - The note in spec 014 that spec 015 changes its criterion 4. `BACKLOG.md`: status of S-32 and the link to this plan.

### Criteria

| Criterion                        | Step    | Test                                                                                           |
| -------------------------------- | ------- | ---------------------------------------------------------------------------------------------- |
| 1. `content/` = the Packing Room | 1       | `content/adventure.test.ts`, `adventureFile.test.ts`                                           |
| 2. Mistakes                      | 1       | `adventure.test.ts` (shared), `adventureFile.test.ts`; existing `main.test.ts` for the exit    |
| 3. A second room by the list     | 1, 4    | `adventureFile.test.ts`, `src/server/adventure.test.ts`                                        |
| 4. The map, then the room        | 2, 4, 7 | `nextRoom.test.ts`, `src/server/adventure.test.ts`, E2E                                        |
| 5. Requests on the map           | 2, 4    | `reduceGame.test.ts`, `src/server/adventure.test.ts`                                           |
| 6. Refusals                      | 2, 4    | `nextRoom.test.ts`, `playAgain.test.ts`, `src/server/adventure.test.ts`                        |
| 7. Two taps                      | 3, 7    | `phoneModel.test.ts`, E2E                                                                      |
| 8. The walk does not count       | 2       | `nextRoom.test.ts`                                                                             |
| 9. The end as before             | all     | `safe.test.ts`, `safe.spec.ts`, `doneView.test.ts`; exceptions in "Existing tests that change" |
| 10. What the map shows           | 3, 5, 7 | `tvMap.test.ts`, `factoryView.test.ts`, E2E                                                    |
| 11, 12. The way                  | 5       | `factoryWalk.test.ts`                                                                          |
| 13. Everything fits              | 5       | `factoryLayout.test.ts`                                                                        |
| 14. Lost and back                | 2, 5, 7 | `gameState.test.ts`, `factoryWalk.test.ts`, E2E                                                |
| 15. The language                 | 5, 7    | `factoryView.test.ts`, `factoryWalk.test.ts`, E2E                                              |
| 16. Drawn once                   | 6       | review of `FactoryScene.update`                                                                |
| 17. Reload                       | 4       | `src/server/adventure.test.ts`                                                                 |
| 18. Napping at the end           | 2, 4    | `nextRoom.test.ts`, `src/server/adventure.test.ts`                                             |
| 19. Everybody gone               | 2, 4    | `nextRoom.test.ts`, `src/server/adventure.test.ts`                                             |
| 20. Secrets                      | 3, 4    | `tvMap.test.ts`, `src/server/adventure.test.ts`                                                |
| 21. The phone fits               | 3       | `card-layout.spec.ts`                                                                          |
| 22. Understood and readable      | –       | **Bartosz**, playtest with the test adventure                                                  |

## Risks and questions

- **Space is tight on 4 floors**: 5 px of height, 19 px of width for the longest name and 15 px for the longest floor, with the system font of this desktop. Another font may cut a name with „…”. The family sees these names only when their rooms come (S-37 and later).
- **Smoothness on the laptop is not measured.** Phaser builds the shapes of every `Graphics` again in each frame, also when nothing changes (read in its renderer); the room works the same way today. The factory has few shapes, so it should not be heavier (expected). If it is, it can become one texture.
- **Tests with a real clock**: the limit is the walk + 500 ms, and the measured delay is under 250 ms. A very busy machine can make the server stand still for longer; then the test fails although the rule is right.
- **E2E** takes about 18 s longer, for three walks of 6 s (calculated).
- **The block on the stairs** goes straight up, a bit like in a lift. Whether it looks like walking is for the playtest.

Small questions, answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz:

1. A timer for every walk, or the tick that exists? **The tick**: at most 0.25 s late, and there is nothing to cancel.
2. All elves one after another, or as one block? **One block**: the arrow is always above all of them, and only one position changes in a frame.
3. The same time for every walk, or the same speed? **The same speed**, up to 4 s: a longer way looks longer.
4. Does a reloaded TV continue in the middle? **No**, from the beginning, as the spec allows.

## ADR

Needed? No. ADR 0003 (rules in pure functions, the time passed in) and ADR 0004 (content as JSON) cover it. There is no new message from the phone, no new dependency and no new kind of timer.
