# Plan 017. Random codes

- Spec: `docs/specs/017-random-codes.md` (story S-34)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Branch: `night/2026-12-19` (night mode, rule 1; otherwise `feat/017-random-codes`)

## Approach

The room file says only that a code is drawn, how long it is and where its digits are. `GameState` gets one number, the **seed** of the game. `roomNow`, which already makes "the room at this moment" for every rule and view, also puts in the digits: a pure function of the seed, the room and the name of the code.
So `reduceGame`, the views, the protocol and the clients do not change, and the hub only has to give a seed at Start.

_Measured_ below means: run on 2026-12-19 in a throwaway copy outside the repo with the shared code, the server, the room file and the test edits of this plan (desktop, Windows). There, all unit and integration tests, ESLint and `tsc` were green, and all 102 E2E tests passed. Everything else is read from the code, calculated or expected, and says so.

### The room file

```jsonc
{
  "drawnCodes": { "safe": { "length": 4 } }, // Normal; the name is free
  "objects": [
    // in a close-up: the digit, instead of { "value": 4, "place": 1, "of": 4 }
    { "digit": { "drawnCode": "safe", "place": 1 } },
    // in a close-up: the keypad, instead of "code": "4719"
    { "keypad": { "drawnCode": "safe", "flag": "safeOpen", "message": {} } },
  ],
  "levels": {
    "easy": { "drawnCodes": { "safe": { "length": 3 } }, "table": {} },
    "hard": { "drawnCodes": { "safe": { "length": 5, "without": [2, 8] } } },
  },
}
```

- `drawnCodes` is optional. `without` is optional: the digits that are never drawn. There is no `of` in a drawn digit, because it is the length of the code.
- **In a level** `drawnCodes` stands next to the ids of objects and follows the rule of spec 016: it **replaces the whole field** of Normal. So a level may also have a code more or less. An object cannot have the id `drawnCodes`.
- Fixed `value`/`of` and `code` work as today, also in the same room.

```ts
// src/shared/rooms/drawnCodes.ts (new)
export interface DrawnCode {
  readonly name: string;
  readonly length: number;
  readonly without: readonly number[];
}
export const MAX_SEED = 2 ** 32 - 1;
export function drawCodes(
  roomId: string,
  codes: readonly DrawnCode[],
  seed: number,
): ReadonlyMap<string, string>;
export function readDrawnCodes(value: unknown): DrawnCode[]; // `undefined` = []
export function refuseWrongUses(codes: readonly DrawnCode[], objects: readonly RoomObject[]): void;

// src/shared/rooms/closeUps.ts, keypad.ts: what the file has, next to the finished `CloseUp` and `Keypad` of today
export interface DrawnDigit {
  readonly drawnCode: string;
  readonly place: number;
}
export interface DrawnKeypad extends Omit<Keypad, 'code'> {
  readonly drawnCode: string;
}
export interface CloseUpInFile extends Omit<CloseUp, 'digit' | 'keypad'> {
  readonly digit: CodeDigit | DrawnDigit | null;
  readonly keypad: Keypad | DrawnKeypad | null;
}
export function withDigits(closeUp: CloseUpInFile, codes: ReadonlyMap<string, string>): CloseUp;

// room.ts: Room.drawnCodes: readonly DrawnCode[]           objects.ts: RoomObject.closeUps: readonly CloseUpInFile[]
// placedRoom.ts: RoomChanges.seed: number                  PlacedObject.closeUps: readonly CloseUp[]; PlacedRoom has no `drawnCodes`
// levels.ts: ChangesOfLevel = { objects: ReadonlyMap<string, Fields>; drawnCodes: unknown }
export function withChanges(room: Fields, changes: ChangesOfLevel): Fields; // now the whole raw room
```

`openCloseUp` takes `PlacedObject`s, so code that forgets `roomNow` does not compile: a `CloseUpInFile` is not a `CloseUp`.

**Errors.** All start with `Cannot load the room from …packing-room-v1.json: `. _Measured_: these are the texts of the prototype.

| Mistake (the order of the spec)    | The rest of the error                                                                                              |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| length 0, 7, 1.5, a text, missing  | `drawnCodes.safe.length must be a whole number from 1 to 6`                                                        |
| more digits than are left          | `drawnCodes.safe.length is 6, but only 5 digits are left to draw`                                                  |
| a forbidden digit 10, 1.5 or `"2"` | `drawnCodes.safe.without[1] must be a whole number from 0 to 9`                                                    |
| a forbidden digit twice            | `drawnCodes.safe.without has 2 twice`                                                                              |
| a digit of an unknown code         | `objects[2].closeUps[0].digit.drawnCode is not a code of the room: "saef"`                                         |
| a keypad of an unknown code        | `objects[6].closeUps[1].keypad.drawnCode is not a code of the room: "saef"`                                        |
| a place beyond the length          | `objects[2].closeUps[0].digit.place is 5, but the code "safe" has length 4`                                        |
| … only because a level is shorter  | `levels.easy: objects[5].closeUps[0].digit.place is 4, but the code "safe" has length 3`                           |
| a digit, drawn and fixed           | `objects[2].closeUps[0].digit cannot have both drawnCode and value` (or `and of`)                                  |
| a keypad, drawn and fixed          | `objects[6].closeUps[1].keypad cannot have both drawnCode and code`                                                |
| no keypad uses the code            | `drawnCodes.other: no keypad in the room uses this code`                                                           |
| no close-up shows a place          | `drawnCodes.safe: no close-up in the room shows the digit at place 1`                                              |
| every one of them on a level       | the same with `levels.hard: ` in front, e.g. `levels.hard: drawnCodes.safe.length must be …`                       |
| _not in the spec:_ other shapes    | `drawnCodes must be an object`, `drawnCodes.safe must be an object`, `drawnCodes.safe.without must be a list`      |
| _not in the spec:_ typos           | `drawnCodes.safe.lenght is not a known field`, `the name of a code in drawnCodes must be a text that is not empty` |
| _not in the spec:_ other fields    | `….digit.place must be a positive whole number`, `….digit.drawnCode must be a text that is not empty`              |
| _not in the spec:_ the reserved id | `objects[0].id must not be "drawnCodes"`                                                                           |

### Drawing

`drawCodes` makes the text `seed/roomId/codeName`, hashes it to 32 bits (FNV-1a), and uses that as the start of a small generator (mulberry32). Both are a few lines, with no dependency. From the allowed digits it takes one at random, `length` times, without putting it back.
So the digits are different, 0 can be first, and rooms and codes in one room are independent of each other. The level is not mixed in: with the same seed, Easy is the beginning of Normal. Nobody sees this, because every game has its own seed, and a level cannot change during a game.

_Measured_ with the seeds 0–9999: no repeated and no forbidden digit; every digit at every place 951–1053 times where 1000 are expected (Hard: 1175–1310 for 1250); every digit has been at every place after 61 seeds. Two rooms with the same code name got the same code once in 10 000.

**The test is not flaky**, because it draws nothing: it always takes the seeds 0–9999, so the result is always the same. It checks the length, different digits, the forbidden ones, and that every count is within 15% of the expected one. One more test fixes a few known results (`packing-room-v1`, 4 digits, seed 2026 → `1896`), so nobody changes the algorithm without noticing. From S-41 on that would change the code of a saved game.

### What the game keeps

```ts
// gameState.ts: GameState
/** The codes of all rooms come from it. The same until the end of the adventure; never sent and never printed. */
readonly seed: number;
export function gameAfterLobbyChange(game, lobby, room, now: number, seed = 0): GameState | null; // `seed` only when a room opens
```

| Option                                                                   | Verdict                                                                                                                                                                                                   |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **The seed in `GameState`, digits put in by `roomNow`**                  | chosen                                                                                                                                                                                                    |
| The drawn codes of all rooms in `GameState`                              | the function that makes a game knows one room, not the adventure; more to save, and codes of later rooms lie in the state                                                                                 |
| A function "room + seed → ordinary `Room`", called by the hub at Start   | it works (identity of rooms matters only inside one `Adventure`), but the hub would hold a second, drawn adventure next to the state; it must be cleared in the right order, and S-41 must build it again |
| The same function in the getter `adventure` of the hub, with `game.seed` | also works, but needs a second type of `Adventure`, and before Start a room without digits                                                                                                                |

- **Criterion 5:** `playAgain` gives a lobby that has not started, so `gameAfterLobbyChange` gives `null` and the seed is gone. The next Start asks for a new one.
- **Criterion 10:** nothing but Start and the end of the last seat touches the seed. A returning player gets views made of the same state.
- **Criterion 11:** `openAfterWalk` makes a new game and passes `game.seed` on; the id of the room gives other digits.
- **S-41** can save `GameState` as it is (and the level, see plan 016). The digits are then drawn again from the saved seed.
- **Cost:** `roomNow` of the Packing Room takes 0.007 ms with drawing (_measured_), so nothing is cached and there is no second copy.

In the hub, `updateLobby` is the only place that makes a game:

```ts
const seed = this.game === null && next.started ? this.newSeed() : undefined;
this.game = gameAfterLobbyChange(this.game, next, this.room, performance.now(), seed);
```

`this.room` is still read while `this.game` is `null`, which is safe: before Start `viewForPhone` returns without looking at the room. When the last seat ends, `next.started` is `false`, so no seed is taken.

### The server

- **Source:** `GameServerOptions.newSeed?: () => number`, asked once at every Start. Default: `randomSeed` in `src/server/seed.ts` (new), `randomInt(MAX_SEED + 1)` of `node:crypto`. Tests pass their own.
- **Setting:** `GAME_SEED`, a whole number from 0 to 4294967295, written only with digits. `ServerConfig.seed: number | null`; `main.ts` then passes `newSeed: () => seed`.
- **Wrong value** (`''`, `' 5'`, `abc`, `-1`, `1.5`, `1e3`, `4294967296`): exit code 1 and `GAME_SEED must be a whole number from 0 to 4294967295.` Other settings repeat the value in the error; this one does not.
- **Start message:** `Test codes: GAME_SEED is set, so every game has the same codes.`, under the line of `Test adventure`. Without the variable there is no such line.
- **Not printed, not sent:** the hub prints nothing, as today; `viewForTv`, `viewForMap` and `viewForPhone` pick fields one by one, and nobody picks `seed`. Criteria 12 and 13 check it.

### Which code do the tests type

`src/shared/rooms/testCodes.ts` (new, only for tests, next to `testAdventure.ts`):

```ts
export const TEST_SEED = 2026;
/** What opens the keypad of the room in a game with this seed; also works for a fixed code. */
export function codeIn(room: Room, seed = TEST_SEED): string;
```

With this seed the Packing Room has 189, 1896 and 19754 (_measured_), so 719, 4719, 47196 and the wrong codes that tests type stay wrong. `startTestServer` passes `newSeed: () => TEST_SEED` by default, and `playwright.config.ts` sets `GAME_SEED` to it. The helper asks the same function as the server, so it proves nothing about drawing: the playthroughs (criterion 6) and the E2E test of criterion 20 read the digits instead.

## Files

| File                                                                                                           | Change                                              |
| -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `src/shared/rooms/drawnCodes.ts`, `drawnCodes.test.ts`, `testCodes.ts`; `src/server/seed.ts`                   | new                                                 |
| `src/shared/rooms/closeUps.ts`, `keypad.ts`, `objects.ts`, `levels.ts`, `room.ts`, `placedRoom.ts`; `index.ts` | change – format, checks, digits in `roomNow`        |
| `src/shared/game/gameState.ts`, `nextRoom.ts`                                                                  | change – `seed`                                     |
| `src/server/hub.ts`, `gameServer.ts`, `config.ts`, `main.ts`, `testServer.ts`                                  | change – the source of the seed                     |
| `src/server/drawnCodes.test.ts`                                                                                | new – over WebSockets                               |
| `content/rooms/packing-room-v1.json`                                                                           | change – about 50 lines, also the text of the runes |
| `playwright.config.ts`, `tests/e2e/pages.ts`                                                                   | change – the seed, `codeOn(level)`                  |
| Existing tests                                                                                                 | the two tables below                                |
| Documents                                                                                                      | step 8                                              |

`reduceGame`, `playAgain`, `phoneView`, `tvView`, `tvMap`, `adventure.ts`, `adventureFile.ts`, `roomFile.ts`, `testAdventure.ts`, `protocol.ts`, the clients and the three test rooms do not change.

### Existing tests that type or expect the old digits

_Measured_ for the unit and integration tests: with the new room file and unedited digits, these fail, and of the others only `adventureFile.test.ts` (next table). The E2E files were found by searching for the codes, the digits and `CODE`; after these edits all pass. `tests/integration` has none, and `tests/e2e/adventure.spec.ts` plays the test rooms with their fixed codes.

| File                                              | What has the old digits                                                        | How it gets them (step 4)                                                                                                                           |
| ------------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `content/rooms/testPackingRoom.ts`                | `value` of 4 digits, `code: '4719'`                                            | the table keeps `place` and `of`; `expectCloseUp` takes the value from `codeIn` and the close-up from `roomNow`. `code` becomes `asksForCode: true` |
| `content/rooms/packing-room-v1.test.ts`           | `'9 at 4'` etc. (2 playthroughs), typed 4719, `"value":9` of the covered shaft | `codeIn(room)` and `at(place)`                                                                                                                      |
| `content/rooms/packing-room-v1.levels.test.ts`    | `CODES`, 9 values, the codes in `safeWith`, 6 in the conveyor                  | `CODES` from `codeIn`; `safeWith` loses the code                                                                                                    |
| `content/rooms/rooms.test.ts`                     | the three codes of "no dead end"; digits read from `room.objects`              | `codeIn(room, seed)`; digits from `roomNow`                                                                                                         |
| `src/server/safe.test.ts`                         | `CODE`                                                                         | `codeIn(loadRoom('packing-room-v1'))`                                                                                                               |
| `src/server/levels.test.ts`                       | `CODES`; `valuesOf` reads `room.objects`                                       | `codeIn` for every level; `valuesOf` reads `roomNow`                                                                                                |
| `src/server/skills.test.ts`                       | 9 in the shaft, 9/7/1/4 of the Handyman, `"value":9`                           | `at(place)` from `codeIn`                                                                                                                           |
| `src/server/inspect.test.ts`                      | 4 in `NOTE`                                                                    | the same                                                                                                                                            |
| `tests/e2e/pages.ts`                              | `CODE` (used by `safe`, `sharp-picture` and `finish`)                          | `codeOn(level)` = `codeIn(loadRoom(…, level))`; `CODE = codeOn('normal')`                                                                           |
| `tests/e2e/difficulty.spec.ts`                    | 719, 47196, the digit 6                                                        | `codeOn('easy')`, `codeOn('hard')`                                                                                                                  |
| `tests/e2e/skills.spec.ts`, `close-up.spec.ts`    | 9, 7, 1; 4                                                                     | the place in `CODE`                                                                                                                                 |
| `tests/e2e/close-up.spec.ts`, pages for everybody | the codes of all room files; at least one                                      | only fixed codes, and "at least one" goes in step 5, because no room file has a code then. The texts are checked as before                          |
| `tests/e2e/card-layout.spec.ts`                   | reads the digits and `code.length` from the rooms                              | from `roomNow` (criterion 21: step 7)                                                                                                               |

The numbers 4719, 4791 etc. in `keypad.test.ts` (phone and shared), `phoneModel.test.ts`, `protocol.test.ts`, `tvView.test.ts` and `roomFile.test.ts` are only examples and stay.

### Existing tests that only get the new field

| Step | Files                                                                                                                 | Change                                                                                                                                                 |
| ---- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2    | `gameState`, `nextRoom`, `phoneView`, `reduceGame`, `tvView` tests; `rooms.test.ts`                                   | `seed: 0` in whole `GameState`s                                                                                                                        |
| 2    | `config.test.ts`                                                                                                      | `seed: null` in the defaults                                                                                                                           |
| 3    | `floor`, `reduceGame`, `levels` (shared, server, content), `placedRoom`, `objectShapes`, `rooms` tests                | `seed: 0` in calls of `roomNow`, about 30 places                                                                                                       |
| 3    | `finder`, `floor`, `gameState`, `playAgain`, `reduceGame`, `tvView`, `adventure` (shared), `placedRoom`, `room` tests | `drawnCodes: []` in whole `Room`s. Where a `Room` is spread into `parseRoom` (`phoneView`, `reduceGame`, `tvView`) the raw data needs `drawnCodes: {}` |
| 5    | `adventureFile.test.ts`: the room with `objects: []`                                                                  | also without `drawnCodes`, because their objects are gone                                                                                              |

## Steps

Each step: tests first and see them fail, then code, `npm run check`, tick, commit. The family's game can be played after every step; until step 5 it has the old codes. The minutes are the size of a step in the scale of the workflow, not a forecast.

- [x] 1. **Drawing** (30 min). Commit `feat(017): draw codes from a seed`.
  - `src/shared/rooms/drawnCodes.test.ts`: the same seed, room and name → the same code; known results; the seeds 0–9999 as above for 3 of 10, 4 of 10 and 5 of 8 digits; two rooms that draw in the same way, and two codes in one room, are different in at least 99% of the seeds (3); the seeds 0 and `MAX_SEED` work.
  - Code: `DrawnCode`, `MAX_SEED`, `drawCodes`.
- [ ] 2. **The seed of a game** (60 min). Commit `feat(017): every game has a seed`.
  - `gameState.test.ts`: the seed of a new game; it stays when players leave and return. `nextRoom.test.ts`: the next room has it, too.
  - `src/server/drawnCodes.test.ts`: `newSeed` is asked once at Start, not for a join, a return, a TV or the next room, and again at the next Start (4, the part that can be seen without drawn codes).
  - `config.test.ts`: `GAME_SEED` 0 and 4294967295; every wrong value from above gives an error with the name and without the value (24). `main.test.ts`: the exit with a wrong value; the start message without the value, and no message without the variable (23).
  - Code: `gameState.ts`, `nextRoom.ts`, `seed.ts`, `hub.ts`, `gameServer.ts`, `config.ts`, `main.ts`.
- [ ] 3. **Drawn codes in the room file** (60 min). Commit `feat(017): drawn codes in the room file`.
  - `drawnCodes.test.ts`, with a room made in the test (a gate, a lamp and a crate; two drawn codes and a fixed one): `roomNow` gives digits and keypads that agree; played with `reduceGame`, each keypad refuses the other two codes and opens with its own (14). A code that starts with 0 (the first such seed, found by a loop) opens; without the 0 it is a wrong code (8). Every row of the table of errors with its exact text, also on a level (16).
  - `src/client/phone/keypad.test.ts`: three digits in four slots, OK sends nothing (8). The case for this already exists; add the one with the missing 0.
  - `levels.test.ts` (shared): a level replaces the whole `drawnCodes`; without it Normal counts. `roomFile.test.ts`: the name of the file in front of one of the new errors.
  - `placedRoom.test.ts`: the three test rooms are the same with two seeds (15). `nextRoom.test.ts`: two rooms that draw; after the walk only the code of the second one opens (11).
  - Code: the rest of `src/shared/rooms`.
- [ ] 4. **Tests ask the game for the code** (60 min). No change of the game: still 4719. Commit `test(017): tests take the code from the room`.
  - `testCodes.ts`, `startTestServer`, `playwright.config.ts` and the first table above. What the tests check stays.
  - Run `safe`, `skills`, `close-up`, `difficulty`, `sharp-picture` and `card-layout` of the E2E tests.
- [ ] 5. **The Packing Room** (60 min). Commit `feat(017): the packing room draws its code`.
  - `packing-room-v1.levels.test.ts`: for each level and the seeds 0–9999 the length, different digits, every allowed digit at every place, no 2 and 8 on Hard (2); the playthroughs with 6 and 2 players for 20 seeds, the code made of the digits found (6); the places 1 to 3, 4 or 5, each once, and the length on the keypad (7); 719, 4719 and 47196 are wrong codes (9); the runes from "Texts", and no „tydzień” or “week” in the file (18); the numbers of the decoys are in `without` of Hard (19).
  - The raw file has no `"code"` and no `"value"`.
  - `rooms.test.ts`: the checks that depend on digits run for the seeds 1, 2 and 3 (17). _Measured_: 568 tests in 3.8 s; the floor does not depend on the seed and is checked once.
  - Data: `packing-room-v1.json`. In the same step the old text of the runes in `testPackingRoom.ts` and in the test of Easy, `adventureFile.test.ts` and the line of `close-up.spec.ts`. Run that E2E file.
- [ ] 6. **A whole game over WebSockets** (60 min). Commit `test(017): a game with drawn codes over real connections`.
  - `src/server/drawnCodes.test.ts`, with a list of seeds as `newSeed`, so that drawing again would be noticed: after „Zagraj jeszcze raz” the old code is wrong and the new one opens (5); with one fixed seed both games have the same code (23). Ola returns, Kuba reloads, a TV comes: the same digit on the table, and the same code opens (10). Two rooms made of the data of the Packing Room with different ids: the second one refuses the code of the first (11).
  - `levels.test.ts`, "what is sent": with the seed 4294967295, which is in no message either (12). That a digit goes only to the phone with the open close-up is already in `skills.test.ts` and `inspect.test.ts`.
  - `main.test.ts`: the real server with `GAME_SEED=4294967295`; two phones open the safe, finish and start again. Neither the seed nor the code (7548) is in stdout or stderr; the port is cut out first, because it is random (13). The phones take the room code from the TV, because `joinRoom` always sends `MROZ`.
  - _Measured_ with a shorter version: 5 and 11 pass, and the whole output of the start has neither value. Not tried: the game through `main.ts`.
- [ ] 7. **E2E** (45 min). Commit `test(017): players find the drawn code on their phones`. Run the two files, then the whole suite (_measured_: 12 minutes).
  - `safe.spec.ts`, "two players find the code…": it already reads the digits from the phones of Ola and Kuba (`close-up-digit` next to „cyfra N z 4”) and types them, so it needs no seed (20). New: the second game is also played to the open safe with the digits found again. It is a fixed seed, so the code is the same there; that it changes is checked in step 6.
  - `card-layout.spec.ts`: the cards of Hard with each of the ten digits, because there every kind of card has a digit; other levels with one (21). _Measured_ with ten digits on all levels: all fit, but 188 views per language take 90 s of the limit of 120 s. Only on Hard there are about 125, so about 60 s (calculated).
  - **Proof, not committed:** the hub always passes the seed 0 → steps 2 and 6 fail; `openAfterWalk` forgets the seed → steps 2, 3 and 6; `roomId` is not in the text of the hash → steps 1, 3 and 6; `viewForPhone` sends the seed → the search of step 6. Write the results in the night log.
- [ ] 8. **Documents** (45 min). Test: `npm run check`. Commit `docs(017): …`.
  - `ARCHITECTURE.md`: "Drawn codes" in "Rooms as data" (seed in `GameState`, digits in `roomNow`), the signature of `gameAfterLobbyChange` where it is mentioned, `GAME_SEED` in "Running", the seed in "Saving state".
  - `GDD.md` section 5: the length of the code and the forbidden digits instead of 4, 7, 1, 9 and the three codes; section 10: drawn at Start, for the whole adventure, not printed anywhere.
  - `content/rooms/README.md`: `drawnCodes`, the drawn digit and keypad, the errors, and for authors: no text may describe the value of a digit, decoys belong to `without`, write `drawnCodes` again on a level with another length.
  - `src/server/README.md`, `tests/e2e/README.md`, `BACKLOG.md` (status and link of S-34). `PROTOCOL.md` does not change.

### Criteria

| Criterion                           | Step | Test                                                                                           |
| ----------------------------------- | ---- | ---------------------------------------------------------------------------------------------- |
| 1. The same seed                    | 1    | `src/shared/rooms/drawnCodes.test.ts`                                                          |
| 2. Every digit at every place       | 1, 5 | `drawnCodes.test.ts`, `packing-room-v1.levels.test.ts`                                         |
| 3. Two rooms                        | 1    | `drawnCodes.test.ts`                                                                           |
| 4. A new seed at Start              | 2, 6 | `src/server/drawnCodes.test.ts`                                                                |
| 5. Play again                       | 6    | `src/server/drawnCodes.test.ts`                                                                |
| 6. Playthroughs                     | 5    | `packing-room-v1.levels.test.ts`                                                               |
| 7. Places and length                | 5    | `packing-room-v1.levels.test.ts`                                                               |
| 8. A code with 0 at the front       | 3    | `src/shared/rooms/drawnCodes.test.ts`, `src/client/phone/keypad.test.ts`                       |
| 9. The old codes                    | 5    | `packing-room-v1.levels.test.ts`                                                               |
| 10. Return and reload               | 6    | `src/server/drawnCodes.test.ts`                                                                |
| 11. The next room                   | 3, 6 | `nextRoom.test.ts`, `src/server/drawnCodes.test.ts`                                            |
| 12. What is sent                    | 6    | `src/server/levels.test.ts`; `skills.test.ts`, `inspect.test.ts` (existing)                    |
| 13. What is printed                 | 6    | `src/server/main.test.ts`                                                                      |
| 14. Two drawn codes and a fixed one | 3    | `src/shared/rooms/drawnCodes.test.ts`                                                          |
| 15. A room without drawn codes      | 3    | `placedRoom.test.ts`; `src/server/adventure.test.ts`, `tests/e2e/adventure.spec.ts` (existing) |
| 16. Mistakes                        | 3    | `src/shared/rooms/drawnCodes.test.ts`, `roomFile.test.ts`                                      |
| 17. Checks of all rooms             | 5    | `rooms.test.ts`                                                                                |
| 18, 19. The runes, the decoys       | 5    | `packing-room-v1.levels.test.ts`; review                                                       |
| 20. The digits on the phones        | 7    | `safe.spec.ts`                                                                                 |
| 21. The cards                       | 7    | `card-layout.spec.ts`                                                                          |
| 22. Two games in a row              | –    | **Bartosz**, playtest                                                                          |
| 23. The fixed seed                  | 2, 6 | `config.test.ts`, `main.test.ts`, `src/server/drawnCodes.test.ts`                              |
| 24. A wrong seed                    | 2    | `config.test.ts`, `main.test.ts`                                                               |

## Risks and questions

- **`seed = 0` as a default** of `gameAfterLobbyChange` spares about 50 calls in tests, but a caller that forgets the seed compiles. Today there are two callers in the game, and steps 2, 3 and 6 catch both.
- **S-41.** A saved game has the right codes only while the algorithm, the id of the room and its `drawnCodes` stay the same. The test with known results protects the first.
- **A variable left in the terminal** gives the family the same code in every game. The start message says so.
- **A server already running on port 3100** without `GAME_SEED` is used again by Playwright, and the tests that type the code fail. This is the same with the other variables today.
- **Not tried:** criteria 6 and 9 with many seeds, criterion 10, and step 4 before step 5 (the prototype had both at once).

Choices of this plan, made by Claude in night mode on 2026-12-19, to be confirmed by Bartosz:

| #   | Question                                              | Options                                                          | Chosen                     | Why                                                                                   | Cost to change later              |
| --- | ----------------------------------------------------- | ---------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------- | --------------------------------- |
| 1   | What the game keeps                                   | seed / drawn codes                                               | seed                       | one number that goes from room to room; nothing about later rooms in the state        | medium                            |
| 2   | Where digits get into the room                        | `roomNow` / a drawn `Adventure` in the hub                       | `roomNow`                  | everybody already goes through it, and the compiler guards it                         | medium                            |
| 3   | Differences of the levels                             | `drawnCodes` inside `levels` / lengths per level inside the code | inside `levels`            | one rule for everything that differs; the price is one reserved id                    | small: the file and the reader    |
| 4   | A level changes `drawnCodes`                          | replaces all / merges by name                                    | replaces all               | the rule of spec 016; a level can also have no code                                   | small                             |
| 5   | Names of the fields                                   | `drawnCode` everywhere / the same `code` for a text and a name   | `drawnCode`                | a name that looks like a code could be taken for one, and "both" could not be refused | small                             |
| 6   | `of` in a drawn digit                                 | required and checked / not allowed                               | not allowed                | a copy that could be wrong                                                            | small                             |
| 7   | The level in the hash                                 | yes / no                                                         | no                         | a room does not know its level; it matters only with a fixed seed                     | one line; changes all known codes |
| 8   | Name of the setting, and the wrong value in the error | `GAME_SEED`, `SEED`…; repeat / do not repeat                     | `GAME_SEED`, do not repeat | `SEED` could belong to another program; a seed is never printed                       | one line                          |
| 9   | The seed of tests                                     | one for all / random and read every time                         | one for all, 2026          | repeatable; the important tests read the digits anyway                                | small                             |
| 10  | Ten digits on the cards                               | on every level / only on Hard                                    | only on Hard               | every kind of card is there, and the test stays far from its time limit               | one line                          |

## ADR

Needed? No. ADR 0003 already says that randomness comes through a seed, and ADR 0004 that rooms are data. There is no new dependency, and the protocol does not change.
