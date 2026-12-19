# Plan 014. Adventure: from room to room

- Spec: `docs/specs/014-adventure.md` (story S-31)
- Status: Done <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Branch: `night/2026-12-19` (night mode, rule 1; otherwise `feat/014-adventure`)

## Approach

The list is a small JSON file of room ids. The server reads it with all its rooms at the start and gives the hub an `Adventure` instead of one room. `GameState.roomId` already says which room is played, and the ids in the
list are unique, so no index is needed: the only new state is the times of the finished rooms. The next room is a **new game for the same lobby**, made by the function that Start uses, so nothing has to be cleared one by one.
The views get one boolean and one number, and the texts on both screens follow from them.

_Measured_ below means: run on 2026-12-19 in throwaway files outside the repo, with today's code (desktop, Chromium). The feature itself was not prototyped; everything else is read from the code, calculated or expected, and says so.

### The list

```jsonc
// content/adventure.json
{ "rooms": ["packing-room-v1"] }
```

```ts
// src/shared/rooms/adventure.ts (new, pure; `rooms` must not import `game`, so it takes ids and not a GameState)
export interface Adventure {
  /** In the order of play; at least one, and every id once. */
  readonly rooms: readonly [Room, ...Room[]];
}
export function readRoomList(data: unknown): [string, ...string[]]; // throws, names the place
export function canBeCompleted(room: Room): boolean; // some rule has the effect `completeRoom`
export function roomOf(adventure: Adventure, id: string | null): Room; // null = no game = the first room; unknown id = throws
export function roomAfter(adventure: Adventure, id: string): Room | null; // null = it is the last one

// src/server/adventureFile.ts (new)
export const CONTENT_DIR: string;
export function loadAdventure(dir = CONTENT_DIR): Adventure; // <dir>/adventure.json and <dir>/rooms/<id>.json
```

An id must match `/^[a-z0-9]+(-[a-z0-9]+)*$/`: it becomes a file name, so it cannot leave the folder, and `Packing-Room-v1` is refused although Windows would open the file. The mistakes of the spec and their errors:

| Mistake                                       | The error names                                                                                                  |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| file missing, not JSON                        | `Cannot load the adventure from …adventure.json: ENOENT…` or the JSON error                                      |
| unknown field, no list, empty list            | the same start, then `floors is not a known field`, `rooms must be a list that is not empty`                     |
| not the id of a room                          | `rooms[1] must be the id of a room (lowercase letters, digits and hyphens): "Room 2"`                            |
| the same room twice                           | `rooms[0] and rooms[2] are the same room "…"`                                                                    |
| a room without a file, or with an invalid one | the error of `loadRoom` as it is: it already names that file and the place                                       |
| a room that can never be completed            | `Cannot play the room from …<id>.json: no rule completes the room`. Only for listed rooms, so not in `parseRoom` |

`tests/tooling/translationCheck.ts` reads every JSON file in `content/`, finds no `pl` or `en` in the list and has nothing to say. `rooms.test.ts` reads only `content/rooms/`. Neither changes.

### The test adventure

`ADVENTURE_DIR` in `config.ts`: a folder with the same layout; a relative one counts from the folder where the server is started. `ServerConfig.adventureDir: string | null`, `null` = `content/`, an empty value is an error. When it is
set, `main.ts` prints one more line (`Test adventure: <folder>`), because a variable forgotten in a terminal would give the family the wrong rooms.

`tests/adventures/three-rooms/`: every room has a `safe` (keypad), a `door` and a `crate`, and the flag `open`, so ids and flags are the same in all three (criterion 5); titles, texts and codes are all different (criterion 23).
Strongman starts on the door tile next to the safe and Tiny next to the crate, which anybody can push, so `startedPair` finishes a room without one step. Order in the file: safe (`lastWhen: "open"`), door, crate.

| Room          | Size, tile  | Code | Strongman | Tiny   | Safe, door                | Crate  |
| ------------- | ----------- | ---- | --------- | ------ | ------------------------- | ------ |
| `test-cellar` | 8×6, 96 px  | 38   | (6, 0)    | (3, 4) | (7, 0), (5, 0) and (6, 0) | (3, 3) |
| `test-hall`   | 5×5, 96 px  | 57   | (3, 0)    | (1, 3) | (4, 0), (2, 0) and (3, 0) | (2, 3) |
| `test-attic`  | 10×7, 72 px | 92   | (8, 0)    | (5, 5) | (9, 0), (7, 0) and (8, 0) | (5, 4) |

_Measured:_ a draft of these rooms passes `parseRoom`, fits on the TV, and was played one room at a time in the real pages: the push works, and one room is finished in 2.0 s from the first tap.

### State and rules

```ts
// src/shared/game/gameState.ts
/** When the room opened, in milliseconds of the clock of the server. */
readonly startedAt: number; // only the comment changes
/** Whole seconds of every room finished before this one, in the order of play; empty in the first one. */
readonly earlierSeconds: readonly number[];
/** The time of a finished room, rounded down. */
export function secondsOf(completed: Completed): number;

// src/shared/game/nextRoom.ts (new)
export type NextRoomResult = { ok: true; state: GameState } | { ok: false; code: 'notAllowed' };
export function nextRoom(game: GameState | null, lobby: LobbyState, id: PlayerId | undefined, adventure: Adventure, now: number): NextRoomResult;

// src/shared/game/playAgain.ts
export function playAgain(game, lobby, id, adventure: Adventure, now): PlayAgainResult; // refused unless the room is the last one
```

- `nextRoom`: joined, host, completed, there is a next room; each failure is `notAllowed`. Then `gameAfterLobbyChange(null, lobby, next, now)` with `earlierSeconds: [...game.earlierSeconds, secondsOf(game.completed)]`.
  That function already puts absent elves into `absentTiles` with their starting tiles of the **new** room, so criterion 13 needs no code.
- The time between rooms counts nowhere, because `startedAt` is the moment of `nextRoom`.
- A list and not a sum: after a first room of 0 s a sum could not say whether there was a room before.
- `playAgain` is unchanged otherwise: the lobby opens, `gameAfterLobbyChange` gives `null`, and the next Start makes a game with `earlierSeconds: []` in the first room.

### Protocol (`v` stays 0)

```ts
// phone → server
{ v: 0, t: 'nextRoom' }
// phoneView, always there
hasNextRoom: boolean           // true only with `done`, when the host can go on; false = the host can play again
// tvView, only with scene 'roomDone'
hasNextRoom: boolean
totalSeconds: number | null    // this room and all before it; null in the first room

export function viewForTv(game, lobby, room, hasNextRoom = false): TvView;
export function viewForPhone(game, lobby, id, room, hasNextRoom = false): PhoneView;
```

- The default means "this room is the whole adventure", so the tests that look at one room keep their calls. Forgetting the argument in the hub fails the integration tests of criteria 4 and 19.
- During a room both views say nothing about later rooms: the phone has `false`, the TV has no such field. Their number is never sent.
- The TV shows „Koniec przygody” exactly when `!hasNextRoom && totalSeconds !== null`. With one room both are "empty" and the card is the one of today.

**Hub.** `adventure` instead of `gameRoom`. A private getter `room` returns `roomOf(this.adventure, this.game?.roomId ?? null)`, used everywhere, also in `updateLobby`: a returning player needs the tiles of the current room.
The second half of `play()` (compare every view before and after, send the changed ones) becomes `changeGame(next: GameState)`, used by `play` and `nextRoom`.

### The phone

`nextRoom(model)` next to `playAgain(model)`: only on `done`, for the host, with `hasNextRoom`; `playAgain` only without it. Each has its own button and its own sentence in the same section, and one of the four is visible.

- **Criterion 7 works already** (read in the code): `toastAfter` compares with the last **view**, and between two rooms there is always one with `toast: null`: the `done` view, or the first view after a return. It gets a test, no code.
- **Criterion 12**: both taps may be sent before the answer. The second `nextRoom` finds a room that is not completed and gets `notAllowed`, which `applyMessage` ignores when the phone is not joining. A tap after the answer falls on a pad that is `inert` for 400 ms.

### The TV

- **A bug that this story would show.** `RoomScene.show` forgets `objectSlides` in another room, but not `elfSlides`. _Measured_ with `slidesAfter`: an elf from (6, 0) is drawn in the first frame of the next room on its old tile, which
  a room of 5×5 does not even have, and slides for 130 ms. Both maps go into one pure function that the scene calls:

  ```ts
  // src/client/tv/roomSlides.ts (new)
  export interface RoomSlides {
    readonly roomId: string | null;
    readonly elves: Slides<ElfId>;
    readonly objects: Slides<string>;
  }
  export const NO_SLIDES: RoomSlides;
  /** In another room everything stands on its tile at once: the same elf or id is somewhere else there. */
  export function roomSlidesAfter(
    slides: RoomSlides,
    view: Pick<RoomView, 'room' | 'players' | 'objects'>,
    now: number,
  ): RoomSlides;
  ```

- The rest of the picture is drawn again by code that is there: `sameFurniture` compares the room id, and `sameTexts` sees that the card is gone.
- `DoneView` gets `total` (empty = no line), and so do `sameDone` and the mirror (`tv-done-total`). `again` keeps its name and test id and holds either sentence. `doneLayout` puts `total` (24 px, color of the result) under the result, only when it is not empty.
  _Calculated:_ the card grows from 343 to 387 px of 720. The new sentence with the host is shorter than „Jeszcze raz? …”, which fits with the longest name.

### E2E with its own server

`tests/e2e/adventure.spec.ts` starts `createGameServer` **in the test process** in `beforeAll`, on port 3101, with the `dist/` that `webServer` has just built, the test adventure and seats of 4 s, and closes it in `afterAll`. `test.use({ baseURL })` points the pages there.
A second `npm run start` would empty `dist/` under the first server. A child process would work, too, but must be found and killed; `ADVENTURE_DIR` itself is tested in `main.test.ts`.

_Measured:_ this works with today's `pages.ts` unchanged: `browser.newContext` takes `baseURL` from `test.use`, the server opens in about 10 ms, and `openTv`, `startedPair`, the keypad and the end ran in all three rooms without page errors.
Three reloads of the TV in each room gave **0** changed pixels against the picture before, so a picture of the second room can be compared with one after a reload.

## Files

| File                                                                                                                         | Change                                                              |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `content/adventure.json`, `content/adventure.test.ts`; `tests/adventures/three-rooms/` (list and 3 rooms)                    | new                                                                 |
| `src/shared/rooms/adventure.ts`, `src/shared/game/nextRoom.ts`, `src/server/adventureFile.ts`, `src/client/tv/roomSlides.ts` | new, each with a `*.test.ts`                                        |
| `src/shared/game/gameState.ts`, `playAgain.ts`, `phoneView.ts`, `tvView.ts`; `src/shared/protocol.ts`, `index.ts`            | change – times, refusal, two fields, `nextRoom`                     |
| `src/server/config.ts`, `main.ts`, `gameServer.ts`, `hub.ts`, `roomFile.ts`, `testServer.ts`                                 | change – `adventure` instead of `gameRoom`; `FIRST_ROOM` disappears |
| `src/client/phone/phoneModel.ts`, `phoneSession.ts`, `main.ts`, `index.html`, `strings.ts`                                   | change – the button and the sentence                                |
| `src/client/tv/RoomScene.ts`, `doneView.ts`, `doneLayout.ts`, `mirror.ts`, `strings.ts`                                      | change – slides, total, the end                                     |
| `src/server/adventure.test.ts`, `tests/e2e/adventure.spec.ts`                                                                | new – integration and E2E                                           |
| `tests/e2e/card-layout.spec.ts`, `tests/e2e/pages.ts`                                                                        | change – the new end screen; `finish(ola, code = CODE)`             |
| `PROTOCOL.md`, `ARCHITECTURE.md`, `GDD.md`, `content/rooms/README.md`, READMEs, `BACKLOG.md`                                 | see step 9                                                          |

### Existing tests that change (criterion 21)

No S-10 test changes what it expects from the game; `tests/e2e/safe.spec.ts` and `src/server/safe.test.ts` are not edited at all.

| Step | Tests                                                                                                                                                                                        | Why                                                                                |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| 2    | `inspect.test.ts`, `reconnect.test.ts`, `rejoin.test.ts`, `skills.test.ts`, `roomFile.test.ts`, `config.test.ts`                                                                             | the option `adventure`, no `FIRST_ROOM`, `adventureDir: null` in the exact default |
| 3    | `gameState.test.ts`, `reduceGame.test.ts`, `phoneView.test.ts`, `tvView.test.ts`, `rooms.test.ts`                                                                                            | `earlierSeconds: []` in whole `GameState` values                                   |
| 4    | `phoneView.test.ts`, `tvView.test.ts`, `protocol.test.ts`, `phoneModel.test.ts`, `phoneSession.test.ts`, `doneView.test.ts`, `doneLayout.test.ts`, `roomView.test.ts`, `card-layout.spec.ts` | the new fields in whole views                                                      |
| 5    | `playAgain.test.ts`                                                                                                                                                                          | the new argument: an adventure of this one room                                    |
| 7    | `doneView.test.ts`, `roomView.test.ts`                                                                                                                                                       | `total: ''` in whole cards                                                         |

## Steps

Each step: tests first and see them fail, then code, `npm run check`, tick, commit. The family's game (one room) is playable after every step. The **test** adventure can be started from step 2 and can be played to its end from step 6.

- [x] 1. **The list in shared.** `src/shared/rooms/adventure.test.ts`: one and three ids in their order; every mistake of the list with its place (not an object, unknown field, no list, empty list, number, `''`, `Room-2`, `../x`, `a.json`, the same id twice);
      `canBeCompleted` with and without the effect; `roomOf` for `null`, every id and an unknown one; `roomAfter` in the middle and at the end. Code: `adventure.ts`, export in `index.ts`.
      Commit `feat(014): the list of rooms of an adventure`.
- [x] 2. **The server plays an adventure.** Still only its first room.
  - `src/server/adventureFile.test.ts` (temporary folder, like `roomFile.test.ts`): `content/` is the Packing Room (1); a valid second room added only to the list is the second one (3); every row of the table of mistakes, with the name of the file and the problem (2); an unlisted broken room file does no harm;
    the test adventure loads, has three different sizes, and the same object ids and flags.
  - `content/adventure.test.ts`: the list is exactly `['packing-room-v1']`. `config.test.ts`: `ADVENTURE_DIR` is read, missing = `null`, `''` is refused.
  - `main.test.ts`: with the test adventure it starts and prints the line; with a folder without a list it exits with 1 and names `adventure.json`.
  - Code: the JSON files, `adventureFile.ts`, `config.ts`, `main.ts`, `gameServer.ts`, the hub with the getter `room`, `testServer.ts`.
  - Commit `feat(014): the server loads the adventure from a list`.
- [x] 3. **The rule of the next room.** `src/shared/game/nextRoom.test.ts` with three small rooms and `reduceGame`:
  - the second room is exactly what `gameAfterLobbyChange(null, …)` makes, plus the times; nothing of flags, moved objects, messages, close-ups and wrong codes is left, with the same ids in both rooms (5);
  - 2 and 6 players on their starting tiles, the lobby is the same object (8); an absent player returns to the starting tile of the second room, or next to it when somebody stands there (13);
  - refused, as in `playAgain.test.ts`: another player, unknown, not joined, no game, during a room, after the last room; the next host can when the first one is gone (9, 10); a second request changes nothing (12);
  - 161 999 and 200 999 ms give `earlierSeconds: [161]` and then 200 s, and 5 minutes before `nextRoom` are in neither (16, 17); a first room of 0 s is in the list, too.
  - Code: `gameState.ts`, `nextRoom.ts`, the value in the test fixtures. Commit `feat(014): the next room as a pure function`.
- [x] 4. **The views and their check.** Views, parser and hub together, because `phoneView` is refused without the new field.
  - `tvView.test.ts`: `hasNextRoom`; total `null` in the first room, 361 for 161 and 200 (16, 18), 0 after two rooms of 0 s; `room` has neither field. `phoneView.test.ts`: `true` only when completed and the argument says so.
  - `protocol.test.ts`: both fields are required and checked (`totalSeconds`: `null`, 0 or a positive whole number), and `room` drops them.
  - Code: `tvView.ts`, `phoneView.ts`, `protocol.ts`, the hub passes `roomAfter(…) !== null`, fixtures. Commit `feat(014): the screens know whether there is a next room`.
- [x] 5. **`nextRoom` on the server.** `protocol.test.ts`: the message without fields. `playAgain.test.ts`: refused before the last room, allowed after it (11). `src/server/adventure.test.ts`, real WebSockets and the test adventure:
  - the whole way: three rooms, titles and sizes on the TV, starting tiles, pads without message and close-up, new furniture although a flag, a push and wrong codes were there (4, 5); after the last one `hasNextRoom: false` and a total that is the sum of the times sent before (19);
    then `playAgain`, ready, Start: the first room, and its end has `totalSeconds: null` (20);
  - refusals with `notAllowed` and silence for the others: not the host, not joined, before Start, during a room, after the last one (10); `playAgain` after the first room (11); two `nextRoom` in one go: one room opens, one `notAllowed` (12);
  - a player absent while the next room opens returns to it (13), in an adventure of the first and the third room: the starting tile of the Strongman in the attic is outside the cellar (changed during the implementation, see the night log); a new TV and a returning phone on the screen between rooms and in the second room get the same as the others (14); a new player gets `gameStarted` on that screen (15);
  - with `gameMs` of 200 ms and all phones gone between rooms, and in the second room: the lobby opens, and a new game starts in the first room (22);
  - secrets: every frame of the TV and the phones from joining to the end of the first room, without `welcome`. The test takes all ids, flags, codes, titles and texts of later rooms that the first one does not have, checks that this list is not empty, and finds none of them (23).
  - Code: `protocol.ts`, `playAgain.ts`, `hub.ts` (`nextRoom`, `changeGame`). Commit `feat(014): the host opens the next room`.
- [x] 6. **The phone.** `phoneModel.test.ts`: `nextRoom` is sent only by the host on `done` with a next room, `playAgain` only without one, neither while disconnected or joining; a late `notAllowed` changes nothing (12); pad with message 1 → `done` → pad of the next room with message 1 shows it (7).
      `phoneSession.test.ts`: that message is shown for its whole 4 s. Code: the model, the session, two elements (`next-room-button`, `next-room-hint`), the texts `nextRoom` and `hostCanOpenNextRoom`.
      `card-layout.spec.ts`: the end screen also with `hasNextRoom`: the same limits for both buttons, one of them visible (25); run this file.
      Commit `feat(014): the next room button on the phone`.
- [x] 7. **The TV.** Commit `feat(014): the tv shows the total time and the end of the adventure`.
  - `roomSlides.test.ts`: the same room slides; another room with the same elves and object ids stands at once (6); a first view; an absent elf has no slide.
  - `doneView.test.ts`: between rooms, in the first and the second room, at the end of three and of one room, in both languages; `03:20` and `06:01` (16); no total in the first room (18, 21); no sentence when nobody is connected. `sameDone` notices another total.
  - `doneLayout.test.ts`: 2 and 6 elves, both languages, the longest name, „Razem 100:00”, both headings and both sentences (24). `mirror.ts` gets `tv-done-total`.
  - Code: `roomSlides.ts`, `RoomScene.ts`, `doneView.ts`, `doneLayout.ts`, `mirror.ts`, and the three new texts in `strings.ts`.
- [x] 8. **E2E.** `tests/e2e/adventure.spec.ts`, a TV and two phones; `finish` in `pages.ts` takes the code. Run the new file, then the whole suite.
  - From the first room to the second: the card without a total, the host's button and the sentence on the other phone (9); both taps in one task of the page (`button.click()` twice), two `nextRoom` sent, the **second** room within 1 s (4, 12); both pads take taps, no page errors.
  - The picture: in the first room Kuba pushes the crate. After the second room has opened, `drawn`, then `picture(CANVAS)`, reload of the TV, `changedPixels` is 0; the tiles in the mirror are the starting ones (6).
  - The end: Ola closes her phone between the second and third room and Kuba gets the button (9). He opens the third room, Ola returns with the same elf, finishes it and is the host again; the card after the last room has „Koniec przygody” and „Razem …” (19); „Zagraj jeszcze raz”, then the first room again (20).
  - **Proof, not committed:** keep the old `elfSlides` over a change of room → the unit test of step 7 must fail; leave `gameRoom` as the first room in `updateLobby` → the return in step 5 must fail. Write the results in the night log.
  - Commit `test(014): from room to room with a tv and two phones`.
- [x] 9. **Documents.** Test: `npm run check`. Commit `docs(014): …`.
  - `PROTOCOL.md`: `nextRoom` in both tables and in the order of checks, the two fields, "The end", `playAgain` only after the last room, `seconds` counts from the opening of the room.
  - `ARCHITECTURE.md`: signatures, the adventure in "Rooms as data", "the way back to the lobby" and to the next room, `ADVENTURE_DIR` in "Running".
  - `GDD.md` section 3: the adventure ends after its last room; between rooms the host goes on; the total.
  - `content/rooms/README.md`: the list, how to add a room, its checks; `completeRoom` ends the room. READMEs of `src/server` (with the PowerShell command for the playtest), `src/client/tv`, `src/client/phone`, `tests/e2e`; the table in the main `README.md`.
  - `BACKLOG.md`: status of S-31 and the link to this plan.

### Criteria

| Criterion                         | Step    | Test                                                                                        |
| --------------------------------- | ------- | ------------------------------------------------------------------------------------------- |
| 1. `content/` = the Packing Room  | 2       | `content/adventure.test.ts`, `adventureFile.test.ts`, existing `safe.test.ts` over a server |
| 2. Mistakes                       | 1, 2    | `adventure.test.ts` (shared), `adventureFile.test.ts`, `main.test.ts`                       |
| 3. A second room only by the list | 2, 5    | `adventureFile.test.ts`, `src/server/adventure.test.ts`                                     |
| 4. The second room opens          | 3, 5, 8 | `nextRoom.test.ts`, `src/server/adventure.test.ts`, E2E                                     |
| 5. Nothing is left                | 3, 5    | the same two                                                                                |
| 6. Nothing is left in the picture | 7, 8    | `roomSlides.test.ts`, E2E                                                                   |
| 7. The first message              | 6       | `phoneModel.test.ts`                                                                        |
| 8. Players stay                   | 3       | `nextRoom.test.ts`                                                                          |
| 9. Who has the button             | 3, 6, 8 | `nextRoom.test.ts`, `phoneModel.test.ts`, E2E                                               |
| 10, 11. Refusals                  | 3, 5    | `nextRoom.test.ts`, `playAgain.test.ts`, `src/server/adventure.test.ts`                     |
| 12. Two taps                      | 5, 6, 8 | `src/server/adventure.test.ts`, `phoneModel.test.ts`, E2E                                   |
| 13. Return to the second room     | 3, 5    | `nextRoom.test.ts`, `src/server/adventure.test.ts`                                          |
| 14, 15. Reload, a new player      | 5       | `src/server/adventure.test.ts`                                                              |
| 16. `03:20` and `06:01`           | 3, 4, 7 | `nextRoom.test.ts`, `tvView.test.ts`, `doneView.test.ts`                                    |
| 17. The break does not count      | 3       | `nextRoom.test.ts`                                                                          |
| 18. No total in the first room    | 4, 7    | `tvView.test.ts`, `doneView.test.ts`                                                        |
| 19, 20. The end, and again        | 5, 7, 8 | `src/server/adventure.test.ts`, `doneView.test.ts`, E2E                                     |
| 21. One room as today             | 7, 8    | `doneView.test.ts`; `safe.spec.ts` and `safe.test.ts`, not edited                           |
| 22. Everybody gone                | 5       | `src/server/adventure.test.ts`                                                              |
| 23. Secrets of later rooms        | 5       | `src/server/adventure.test.ts`                                                              |
| 24. The card fits                 | 7, –    | `doneLayout.test.ts`; **Bartosz**, playtest: easy to read from the sofa                     |
| 25. The phone fits                | 6       | `card-layout.spec.ts`                                                                       |
| 26. Understood without help       | –       | **Bartosz**, playtest with the test adventure                                               |

## Risks and questions

- **The check "can be completed" is simple**: it looks for the effect, not for a way to reach it. Whether a real room can be solved is the job of its playthrough test.
- **Criterion 6 in E2E proves the final picture, not the first 130 ms**; those are covered only by the unit test of `roomSlidesAfter`.
- **Port 3101** must be free. If it is not, `beforeAll` fails with `EADDRINUSE`; nothing else uses it.
- **Time of the E2E suite**: expected about half a minute more than its 10 minutes; not measured.
- **Not measured**: the new card, the new phone sentences (about as long as today's, which fit), and anything on the laptop or the TV. The test rooms were drafted with Polish texts without diacritics; the real ones get proper texts in both languages.

Small questions, answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz:

1. One button with two meanings, or two buttons? **Two elements**, one visible: each sends exactly one message, and a test can say that the other is not there.
2. Where do the test rooms live? **`tests/adventures/`**, so the checks for real rooms (digits that make a code, 2–6 elves) do not apply, and nobody takes them for content.
3. A line in the console with `ADVENTURE_DIR`? **Yes**, only when it is set. The spec does not ask for it; without it a forgotten variable is hard to notice.
4. Shorter seat times for the playtest? **No**, only `ADVENTURE_DIR`: the normal times are a part of what is tried.

## ADR

Needed? No. ADR 0003 (rules in pure functions on the server) and ADR 0004 (content as JSON) cover it. `nextRoom` is a new message like `playAgain`, no rule of the protocol changes, and there is no new dependency.
