# Plan 018. Pressure plates

- Spec: `docs/specs/018-pressure-plates.md` (story S-35)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Branch: `night/2026-12-19` (night mode, rule 1; otherwise `feat/018-pressure-plates`)

## Approach

Groups of plates are an optional part of the room file. One pure function, `settlePlates(game, lobby, room, now)`, brings the plates of the game up to date: it notices who steps on and off, what has gone out and how many seconds are left, and it finishes a group.
It is called after everything that can matter: an accepted request, a change of the lobby, and every `tick`. What depends on time (gone out, whole seconds left) is **stored** in `GameState`, so the views stay functions of the state without a clock, and the hub finds out what to send exactly as today, by comparing views.
The TV draws the plates on their own layer between the floor and the furniture; the phone gets one more kind of card.

_Measured_ below means: run on 2026-12-19 in a throwaway copy outside the repo (desktop, Windows) with a prototype of the shared code, the protocol, the hub, the phone card and the two test rooms. The drawing on the TV was **not** prototyped: its geometry is calculated and its colors are converted from the design. Everything else is read from the code or reasoned.

### The room file

```jsonc
{
  "plates": [
    {
      "id": "power", // unique among the groups; used only by `levels` and the server
      "tiles": [
        { "x": 1, "y": 2 },
        { "x": 6, "y": 2 },
        { "x": 6, "y": 5 },
      ], // the order of shining
      "needed": { "2": 2, "3": 2, "4": 3, "5": 3, "6": 3 }, // by the number of elves on the floor
      "way": { "holdSeconds": 3 }, // or { "sameTime": true }
      "flag": "lightOn",
      "message": { "pl": "Jest prąd!", "en": "The power is on!" },
    },
  ],
  "levels": {
    "easy": {
      "plates": {
        "power": { "needed": { "2": 2, "3": 2, "4": 2, "5": 2, "6": 2 }, "way": { "holdSeconds": 2 } },
      },
    },
    "hard": { "plates": { "power": { "way": { "sameTime": true } } } },
  },
}
```

- `plates` is optional; an empty list is allowed and means none. (Tests put a parsed `Room` back into `parseRoom`, as they do with `drawnCodes: {}`.)
- **In a level** `plates` stands next to the ids of objects, like `drawnCodes`, so no object may have the id `plates`. Unlike `drawnCodes`, it is not replaced as a whole: its keys are ids of groups, and the fields inside **replace whole fields** of the group, the rule of objects. So the tiles are written once and cannot differ.
  `needed`, `way` and `message` may change; `id`, `tiles` and `flag` may not. A level cannot add or remove a group.
- `way` is one field, so that a level can go from holding to "same time": with two separate fields the merged group would have both, because a field cannot be taken away.

```ts
// src/shared/rooms/plates.ts (new)
export const MAX_PLATES = 6;
export const MAX_HOLD_SECONDS = 10;
export type PlateWay = { readonly holdSeconds: number } | { readonly sameTime: true };
export interface PlateGroup {
  readonly id: string;
  readonly tiles: readonly Tile[];
  readonly needed: Readonly<Record<2 | 3 | 4 | 5 | 6, number>>;
  readonly way: PlateWay;
  readonly flag: string;
  readonly message: LocalizedText;
}
/** With one elf, or none, it is 1. */
export function neededPlates(group: PlateGroup, elves: number): number;
export function readPlates(value: unknown, size: GridSize): PlateGroup[]; // `undefined` = []
export function refuseCoveredPlates(groups, objects, startTiles): void;

// room.ts: Room.plates: readonly PlateGroup[] (PlacedRoom has it, too, through `Omit<Room, …>`)
// objects.ts: readObjects(value, size, flagsOfPlates: readonly string[] = []), for the check of flags nobody sets
// levels.ts: ChangesOfLevel.plates: ReadonlyMap<string, Fields>; readLevels(value, ids, plateIds)
```

Order in `readRoom`: plates, then objects (which need the flags), then `refuseBlockedStart`, then `refuseCoveredPlates`.

**Errors.** All start with `Cannot load the room from …: `. _Measured_: these are the texts of the prototype. A mistake that is only on a level has `levels.hard: ` in front.

| Mistake (the order of the spec)     | The rest of the error                                                                         |
| ----------------------------------- | --------------------------------------------------------------------------------------------- |
| no plates                           | `plates[0].tiles must be a list that is not empty`                                            |
| more than 6                         | `plates[0].tiles has 7 plates, and the most is 6`                                             |
| outside the room                    | `plates[0].tiles[1] (8, 2) is outside the room`                                               |
| on a blocking object                | `objects[1] blocks plates[0].tiles[0] (1, 2)`                                                 |
| on a starting tile                  | `plates[0].tiles[0] (2, 5) is also startTiles.strongman`                                      |
| on another plate, also of a group   | `plates[0].tiles[0] and plates[1].tiles[0] are both (1, 2)`                                   |
| a number is missing                 | `plates[0].needed.4 is missing`                                                               |
| not whole, below 2, more than elves | `plates[0].needed.4 must be a whole number from 2 to 4`                                       |
| more than the plates of the group   | `plates[0].needed.6 is 4, but the group has only 3 plates`                                    |
| smaller with more elves             | `plates[0].needed.6 is 2, less than for 5 elves`                                              |
| no way, or both                     | `plates[0].way must have either holdSeconds or sameTime`; missing: `… way must be an object`  |
| wrong seconds                       | `plates[0].way.holdSeconds must be a whole number from 1 to 10`                               |
| no flag                             | `plates[0].flag must be a text that is not empty`                                             |
| no message, or one language         | `plates[0].message: must be an object with the texts "pl" and "en"`, `… "en" is missing`      |
| _not in the spec:_ ids              | `plates[0] and plates[1] have the same id "power"`, `objects[0].id must not be "plates"`      |
| _not in the spec:_ other shapes     | `plates must be a list`, `plates[0].tile is not a known field`, `….way.sameTime must be true` |
| _not in the spec:_ levels           | `levels.hard.plates.power.tiles must be the same on every level` (also `id`, `flag`)          |
| _not in the spec:_ levels           | `levels.hard.plates.powr is not a group of plates of the room`                                |

### What the game keeps

```ts
// gameState.ts: GameState
/** Groups that are not done and have an elf on a shining plate, by the id of the group. */
readonly plates: Readonly<Record<string, PlatesInUse>>;

// src/shared/game/plates.ts (new)
export const SAME_TIME_MS = 1000;
export interface PlatesInUse {
  /** For every shining plate: since when it counts, on the clock of the server; `null` = nobody is on it. */
  readonly steps: readonly (number | 'out' | null)[];
  /** Whole seconds, rounded up, while all plates of a held group are occupied. */
  readonly secondsLeft: number | null;
}
/** The same object when nothing changed. */
export function settlePlates(game: GameState, lobby: LobbyState, room: Room, now: number): GameState;
export function platesForTv(game: GameState, room: Room): TvPlateGroup[];
export function plateUnder(game: GameState, room: Room, tile: Tile): PlateView | null;
```

- **Done** = the flag of the group is set. There is no second list, so a save (S-41) needs nothing new. A flag that a keypad or a rule also sets finishes the group, too, without its message; two groups with the same flag are "one or the other". Both are written in the README for authors.
- **Which plates shine** is not kept: the first `neededPlates(group, number of game.tiles)`. `steps.length` is that number at the last look, so a change of it is noticed.

`settlePlates` does this for every group; a completed room gives the same object back:

1. The flag is set, or nobody is on a shining plate → no entry.
2. For every shining plate: no elf → `null`; an elf and a known step → the old one; otherwise → `now`. So a plate that starts to shine under an elf, and one to which an elf returns, count from now.
3. **Hold:** when `steps.length` has changed, all old steps are forgotten, so the time starts again. Held since = the latest step.
4. **Same time:** a step older than 1000 ms becomes `'out'` and stays it until the elf leaves the plate. A change of the number keeps the steps. Exactly 1000 ms still counts.
5. All steps are numbers, and for a hold also `now - latest >= holdSeconds * 1000` → the flag is set, the entry goes, and every player whose elf is on a shining plate gets the message.
6. Otherwise `secondsLeft = ceil((holdSeconds * 1000 - (now - latest)) / 1000)` while a hold is complete, or `null`.

**The order of the subtraction matters.** `performance.now()` has fractions, and `latest + 3000 - latest` is sometimes a little more than 3000, which would show "4 s" (_measured_: 79 of 100,000 random times). `now - latest` is exactly 0 at the start.

`withFlag` and `withToast` move from `reduceGame.ts` to `src/shared/game/changes.ts` (new), because `gameState.ts` will import `plates.ts`, and `plates.ts` must not import `reduceGame.ts` in a circle.

### Every way to change tiles or the number of elves

| Path                                          | What happens                                                                                                                                                                                                                |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A step                                        | `reduceGame` runs `settlePlates` on the result of every accepted action, with its `now`. Between stepping off and on there is always one such call, so the break is seen                                                    |
| Close-up, code, Action                        | the same call; the tiles have not changed, so the steps stay (14)                                                                                                                                                           |
| A player is lost or returns                   | the last line of `gameAfterLobbyChange`: `isSame ? game : settlePlates({ …changed }, lobby, room, now)`, after all returning elves have tiles. The early returns stay: no Start = `null`, nothing changed = the same object |
| A return whose loss the server did not notice | `withoutPrivate` only: the elf has never left its plate, so the hold goes on. The new page gets the plate in its first `phoneView`                                                                                          |
| A room opens (Start, after the walk)          | `plates: {}` in the new `GameState`. Nobody can be on a plate, because starting tiles are not plates (17)                                                                                                                   |
| Playing again, or the last seat ends          | the game is `null`                                                                                                                                                                                                          |
| A push                                        | moves no elf. `pushObject` also refuses a tile of any plate, shining or not (15)                                                                                                                                            |
| The room is completed                         | `settlePlates` does nothing; the TV gets no lines, the phone no plate                                                                                                                                                       |
| Time                                          | `tick`                                                                                                                                                                                                                      |

- The comment of `gameAfterLobbyChange` says that `now` is only needed when a room opens. It becomes "`now` is for the opening of a room and for plates". The hub already passes `performance.now()` every time; all other times also come from it.
- **`isFree` stays as it is.** It is also used for elves and returning players, who may stand on a plate. So the check is only in `push.ts`. The promise of `nearestFreeTile` ("there always is one") stays true: a plate blocks nothing.
- **One elf on the floor:** `neededPlates` gives 1 for every number outside 2–6; the file cannot say anything else.

### The tick

```ts
// hub.ts, tick(), after the seats and the walk
const game = openAfterWalk(this.game, this.lobby, this.adventure, now, this.walkMs);
if (game !== null) this.changeGame(game);
if (this.game !== null) this.changeGame(settlePlates(this.game, this.lobby, this.room, now));
```

The second call is on its own line, so that `this.room` is already the new room. `changeGame` returns at once for the same object, so a quiet tick compares and sends nothing. A hold is only finished when the whole time has passed, so it is never shorter, and at most one tick longer.

_Measured_ over real connections with 3 phones: a hold of 3 s took 3.06 and 3.11 s; from the moment both plates were held the TV got 3 messages (2 s, 1 s, done), the phone of an elf on a plate 1 (done), and then nothing. `settlePlates` takes 0.001 ms.

### What is sent

```ts
// tvView: in `room` and `roomDone`, next to `objects`
readonly plates: readonly TvPlateGroup[]; // in the order of the file; no id
interface TvPlateGroup {
  readonly plates: readonly { readonly tile: Tile; readonly state: PlateState }[];
  /** While an elf is on a shining plate and the group is not done. */
  readonly progress: PlateProgress | null;
}
type PlateState = 'shining' | 'occupied' | 'out' | 'dark' | 'done';
interface PlateProgress { occupied: number; needed: number; sameTime: boolean; secondsLeft: number | null }

// phoneView
readonly plate: { occupied: number; needed: number; goneOut: boolean } | null;
```

- `occupied` does not count plates that have gone out; `needed` is the number of shining plates now, with those that have gone out.
- **Never sent** (27): the id and the flag of a group, the message before it is done, `needed` of the file, the way of other levels. The views pick fields one by one. The id is left out because an author may name it like the flag.
- Seconds are not in `phoneView`, so phones get no message every second.
- **Validation** in `protocol.ts`: a known state; tiles inside the room; at least one plate in a group; `needed` 1–6, `occupied` 0–`needed`; booleans; `secondsLeft` `null` or 1–10. A missing `plates` or `plate` is an invalid message. `v` stays `0`; the server and the pages are always built together.

### The TV

**Plates.** `plateShapes(groups, projection): Shape[]` in `src/client/tv/plateShapes.ts` (pure). Per plate: an ellipse on the floor with the radii 0.72 and 0.36 of the width of a tile (52×26 px at 72, as in the design), then four squares inside each other, because a `Shape` is a filled polygon: edge from 0.12 to 0.88 of the tile, fill from 0.14, inner edge from 0.28, fill from 0.30.

| State      | Fill      | Edges                                                 | Light           |
| ---------- | --------- | ----------------------------------------------------- | --------------- |
| `shining`  | `#ddb13a` | `#a57710`                                             | `#fed252`, 0.28 |
| `occupied` | `#ffd84b` | `#a57710`                                             | `#fed252`, 0.45 |
| `out`      | `#6a727d` | `#464e58`                                             | `#fed252`, 0.14 |
| `dark`     | `#6a727d` | `#464e58`                                             | –               |
| `done`     | `#6a727d` | `#464e58`; the inner one `#ebbd57`, from 0.28 to 0.34 | –               |

The golden edge of `done` is about 4 px at 72 instead of the 1.2 px of the design, or it could not be told from `dark` on the sofa. Calculated: a plate at 72 px is 55×27 px and its light 104×52 px, and the body of an elf is about 27 px wide, so both are seen on its sides. `round` in `isoBox.ts` gets an optional number of corners, because 14 would be seen on such a big ellipse; 32 are enough.

**Layers.** `RoomScene.create` adds the containers in this order: `empty`, **`plates`**, `standing`, **`lines`**, `texts`. So elves and furniture are always over the plates, and nothing has to be sorted. `plates` is one `Graphics`, drawn again only when `samePlates(a, b)` is false: another room, or another state of a plate. A second that has passed does not touch it.

**Lines.** `plateLines(groups, language)` makes `{ label, value, isNumber }` from `progress`: first „Płyty” with „2 / 3” (golden value, as in the design), then „Trzymajcie” with „3 s” when there are `secondsLeft`, or „Wejdźcie razem” without a value in a group "same time". They are `RoomView.plateLines`. They have their own container, drawn again when `sameLines` is false or the scale of the picture changes, so the strip is not made again every second.

`plateLinesLayout.ts` (pure, gets `measure`) places them, like `stripLayout.ts`:

- text 24 px (the smallest of the TV), a dark pill of 36 px per line, the value in a lighter or golden pill inside; inside a pill 14 px, the label, 10 px, the value with 12 px on both sides, 6 px; 4 px between lines of a group, 8 px between groups; right edge at 1240, bottom at 624, 8 px above the strip (632).
- A 16×12 room at 72 px: the front edge of the floor goes from (712, 614) to (1144, 398), so at the height `y` the floor ends at `x = 712 + 2 · (614 − y)`.

| Line (two groups, 6 players) | Top | The floor ends at | Widest texts (_measured_ in Chromium, 24 px) | Left edge of the pill | Free |
| ---------------------------- | --- | ----------------- | -------------------------------------------- | --------------------- | ---- |
| Plates 6 / 6                 | 464 | 1012              | 62 + 52                                      | 1072                  | 60   |
| Trzymajcie 10 s              | 504 | 932               | 109 + 45                                     | 1032                  | 100  |
| Plates 6 / 6                 | 548 | 844               | 62 + 52                                      | 1072                  | 228  |
| Step on together             | 588 | 764               | 179                                          | 1033                  | 269  |

**Three groups in progress** in a 16×12 room would cover the right corner of the floor by about 110 px. The spec asks for two; the README tells authors to let at most two groups be played at the same time in a big room. Smaller rooms have more place.

**The hidden text** (`mirror.ts`): one `tv-plate` for every plate with `data-group` (number), `data-tile` and `data-state`, and one `tv-plates-line` per line with its whole text, e.g. „Płyty 2 / 3”.

### The phone

`CardKind` gets `'plate'`: `closeUp`, then `nearby`, then `plate`, then `empty`. `card.ts` gets a third content: the title, the sentence, and `needed` squares of 22 px, the first `occupied` full (`#f4c947`), the others dashed. No heading and no picture of the elf. The card has a size that does not depend on its content, so no button can move.

_Measured_ at 360×640 in both languages with 1 to 6 squares and the longest message: the content is 107 px high, the card has 236 px; no overlap, nothing outside, all 6 buttons in the same places (`card-layout.spec.ts` with 24 more cards: 52 s of its limit of 120 s).

## The test adventure

`tests/adventures/pressure-plates` with two rooms, so that the family first learns to hold and then to step on together, and the second room shows that nothing is left of the first (17).

|                 | `test-hold`, 8×7, 96 px             | `test-together`, 10×8, 88 px                                                                           |
| --------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Starting tiles  | (2,5) (3,5) (4,5) (5,5) (3,6) (4,6) | (3,6) (4,6) (5,6) (6,6) (4,7) (5,7), both in the order of `ELF_IDS`                                    |
| Door            | (3,0) (4,0), opens with `lightOn`   | (4,0) (5,0), opens with `bellRang`                                                                     |
| Other objects   | –                                   | a table with a note at (2,2) (3,2); a crate at (7,3) that everybody can push                           |
| Plates in order | (1,2) (6,2) (6,5)                   | (8,3) (2,5) (1,2) (5,4) (7,6) (6,1)                                                                    |
| Easy            | 2 2 2 2 2, hold 2 s                 | 2 2 2 2 2, same time                                                                                   |
| Normal          | 2 2 3 3 3, hold 3 s                 | 2 2 3 3 3, same time                                                                                   |
| Hard            | 2 2 3 3 3, same time                | 2 3 4 5 6, same time: everybody is needed                                                              |
| To try          | the table of the spec for authors   | the plate (1,2) is next to the table („Obok ciebie” goes first); the crate cannot be pushed onto (8,3) |

_Measured_: both rooms load on every level and are completed on every level with 2, 3, 4, 5 and 6 players; no elf standing still cuts the floor; the crate can get to 72 tiles, none of them a plate, and from every plate and from the door the open floor can be reached each time.

**The playtest**, in PowerShell in the folder of the repo:

```powershell
$env:ADVENTURE_DIR="tests/adventures/pressure-plates"; npm run start
Remove-Item Env:ADVENTURE_DIR   # afterwards, or the family gets the test rooms
```

The server prints `Test adventure: tests/adventures/pressure-plates`. The host chooses the level on the phone before Start; for another level play to the end, then „Zagraj jeszcze raz”. At least 2 players are needed. To try it alone, use one normal and one private window of a browser, because two tabs share the seat.
Every level with 2 and with 6 players is covered by the playthrough of step 8; the family plays with as many as there are.

**The generic tests of rooms do not cover `tests/adventures`**: `rooms.test.ts` and `card-layout.spec.ts` read only `content/rooms`, and the check of translations only `content/`. Today no room of `content/` has plates, so a new check there alone would test nothing. So "every elf can walk to every plate" becomes a helper (`src/shared/game/testFloor.ts`), used by `rooms.test.ts` and by the test of the new adventure, which also proves with a walled-in plate that it can fail. The parser checks both languages in any folder.

## Files

| File                                                                                                                                     | Change                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `src/shared/rooms/plates.ts`, `plates.test.ts`                                                                                           | new – the format and its checks                               |
| `src/shared/rooms/room.ts`, `objects.ts`, `levels.ts`                                                                                    | change – read plates, also on levels                          |
| `src/shared/game/plates.ts`, `plates.test.ts`, `changes.ts`, `testFloor.ts`                                                              | new – the rules, views of plates, two moved functions, helper |
| `src/shared/game/gameState.ts`, `reduceGame.ts`, `push.ts`, `tvView.ts`, `phoneView.ts`; `src/shared/protocol.ts`, `src/shared/index.ts` | change                                                        |
| `src/server/hub.ts`                                                                                                                      | change – one line in `tick`                                   |
| `src/server/plates.test.ts`, `plateRooms.test.ts`                                                                                        | new – over WebSockets; the playthroughs                       |
| `src/client/tv/plateShapes.ts`, `plateLines.ts`, `plateLinesLayout.ts` with tests                                                        | new                                                           |
| `src/client/tv/RoomScene.ts`, `roomView.ts`, `isoBox.ts`, `mirror.ts`, `strings.ts`                                                      | change                                                        |
| `src/client/phone/card.ts`, `phoneScreens.ts`, `strings.ts`, `styles.css`                                                                | change                                                        |
| `tests/adventures/pressure-plates/`, `tests/e2e/plates.spec.ts`                                                                          | new                                                           |
| `content/rooms/rooms.test.ts`, `tests/e2e/card-layout.spec.ts`, `src/server/testServer.ts`                                               | change                                                        |
| Documents                                                                                                                                | step 10                                                       |

`finder.ts`, `floor.ts`, `nextRoom.ts`, `playAgain.ts`, `tvMap.ts`, `placedRoom.ts`, `gameServer.ts`, `adventureFile.ts`, `phoneModel.ts`, `index.html` and everything in `content/` except `rooms.test.ts` and the README do not change.

### Existing tests that only get the new field

_Measured_ with `tsc` and a run of all unit and integration tests. The playthroughs of the Packing Room and of the three test rooms, and all other tests of the server, pass without an edit (18).

| Step | Files                                                                                                                 | Change                                  |
| ---- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| 1    | `finder`, `floor`, `gameState`, `playAgain`, `reduceGame`, `tvView`, `adventure` (shared), `placedRoom`, `room` tests | `plates: []` in whole `Room`s           |
| 2    | `gameState`, `nextRoom`, `phoneView`, `playAgain`, `reduceGame`, `tvView` tests; `rooms.test.ts` (2 places)           | `plates: {}` in whole `GameState`s      |
| 3    | `tvView`, `protocol`, `roomView`, `doneView`, `doneLayout`, `tvModel` tests; `src/server/elfChoice.test.ts`           | `plates: []` in whole `tvView`s         |
| 3    | `phoneView`, `protocol`, `phoneModel`, `phoneSession` tests; `card-layout.spec.ts`                                    | `plate: null` in whole `phoneView`s     |
| 5, 6 | `roomView.test.ts`                                                                                                    | `plates: []`, `plateLines: []` in views |

## Steps

Each step: tests first and see them fail, then code, `npm run check`, tick, commit. The family's game can be played after every step. The minutes are the size of a step in the scale of the workflow, not a forecast.

- [x] 1. **Plates in the room file** (60 min). Commit `feat(018): pressure plates in the room file`.
  - `src/shared/rooms/plates.test.ts`: a valid group; `neededPlates` for 0 to 6 elves; every row of the table of errors with its exact text, also on a level (19, the part without the file). A level changes `needed`, `way` (from a hold to "same time" and back) and `message`, on the same tiles; the other level is as Normal (20). A door with `openWhen` and a rule may use the flag of a group; without the group the error of today stays.
  - `roomFile.test.ts`: the name of the file in front of one of the new errors, and of one on a level (19).
  - Code: `plates.ts`, `room.ts`, `objects.ts`, `levels.ts`.
- [x] 2. **Holding** (60 min). Commit `feat(018): elves hold pressure plates`.
  - `src/shared/game/plates.test.ts`, with a room made in the test (a door, a table with a close-up, a keypad, a crate; a held group of 4 plates and one "same time"): 2.9 s and 3 s (1); off and on again (2); one of two (3); done stays done with an open door (4); 1000 ms and 1001 ms (5, 6); then off and on again (6); who gets the message, once, also after later ticks (7); 2, 2, 3, 3, 3 with 2–6 elves (9); the fourth elf is lost (10), returns (11); a lost player frees the plate (12); one elf (13); close-up and code while holding (14); the push (15); two groups (16); a completed room.
  - Also: times with fractions of a millisecond never show more seconds than the file; the same object comes back when nothing changed; a number of elves that changes without changing the number of plates does not stop the hold; a returning elf that gets a shining plate; a plate that starts to shine under an elf.
  - `gameState.test.ts`: nothing changed = the same object, also with plates in use; a new game has `plates: {}`. `nextRoom.test.ts`: nothing is left in the next room (17).
  - Code: `changes.ts`, `plates.ts` (without the views), `gameState.ts`, `reduceGame.ts`, `push.ts`.
- [x] 3. **Views and the protocol** (45 min). Both in one step, because the messages are made of the types of the views. Commit `feat(018): the tv and the phones are told about plates`.
  - `plates.test.ts`: the five states; plates that were not needed are `done`, too; `progress` with a hold, "same time", gone out, done and a completed room; `plateUnder` on a shining, gone out, dark and done plate, and next to it. `phoneView.test.ts`: `plate` next to `nearby`; `null` on `done` and `onTheWay`.
  - `protocol.test.ts`: both messages go through unchanged; every wrong value from "What is sent" is refused.
  - Code: the views in `plates.ts`, `tvView.ts`, `phoneView.ts`, `protocol.ts`.
- [x] 4. **The tick** (45 min). Commit `feat(018): the server finishes a hold by itself`.
  - `src/server/plates.test.ts` with a small room made in the test: two players hold and send nothing more; the TV gets fewer seconds and then `done`, the phones the message, not before the time has passed (8); no message in the second after that. The fourth player closes the connection, and the group is done after the full time (10). A TV reloads during a hold and shows the same plates and the same or the next second; a phone reloads: its plate is free, then held again, and the time starts anew; a phone whose loss was not noticed does not stop the hold (28).
  - "What is sent": a whole game with plates on every level, all frames: no flag, no id, no message before the group is done, no `holdSeconds`, no `"2":2` of the file; the same search finds the message afterwards (27).
  - Code: `hub.ts`.
- [x] 5. **The TV draws plates** (60 min). Commit `feat(018): the tv shows pressure plates`.
  - `plateShapes.test.ts`: the five states differ in fill, light or inner square (21); every square is inside its tile, for tiles of 44, 72 and 96 px; the light is under the squares. `roomView.test.ts`: `samePlates` is true for a moved elf and another second, false for another state and another room.
  - Code: `plateShapes.ts`, `isoBox.ts`, `roomView.ts`, `RoomScene.ts`, `tv-plate` in `mirror.ts`.
  - Look at it once in the browser with a temporary adventure outside the repo (`ADVENTURE_DIR`), and compare with file 02.
- [ ] 6. **The lines** (45 min). Commit `feat(018): the tv says how holding goes`.
  - `plateLines.test.ts`: the texts of the spec in both languages, in the order of the file; nothing when nobody is on a shining plate (22). `plateLinesLayout.test.ts` with the measured widths: two groups in both languages are right of the floor of 16×12 (from `roomProjection`), above `PILL.top` and inside the screen (23). `roomView.test.ts`: `sameLines`.
  - Code: `plateLines.ts`, `plateLinesLayout.ts`, `strings.ts`, `RoomScene.ts`, `tv-plates-line` in `mirror.ts`.
- [ ] 7. **The card on the phone** (45 min). Commit `feat(018): the phone says to stay on the plate`.
  - `phoneScreens.test.ts`: the order of the four kinds (24, 25). `strings.test.ts`: the four texts in both languages.
  - `card-layout.spec.ts`: cards with 1 to 6 plates, gone out or not; `.plate-square` joins the measured parts (26). Run this file.
  - Code: `card.ts`, `phoneScreens.ts`, `strings.ts`, `styles.css`.
- [ ] 8. **The test adventure** (60 min). Commit `test(018): a test adventure with pressure plates`.
  - `src/server/plateRooms.test.ts`: both rooms on every level are completed with 2, 3, 4, 5 and 6 players by real steps of `reduceGame` (30, 9); numbers and ways per level (20); every elf can walk to every plate and to the door, also after any pushes of the crate; no elf standing still cuts the floor; messages of at most 70 characters.
  - `testFloor.ts` with `reachable` from `rooms.test.ts` and the check of plates; a room with a walled-in plate is found. `rooms.test.ts` uses it for every room and level, and the 70 characters also count for the message of a group.
  - `content/adventure.test.ts` (existing, unchanged): only the Packing Room is on the list (31).
  - `PLATES_ADVENTURE_DIR` in `testServer.ts`. Run the server once with the command of the playtest.
- [ ] 9. **E2E** (60 min). Commit `test(018): two players hold the plates and leave`. Run the file, then the whole suite.
  - `tests/e2e/plates.spec.ts` with its own server on port 3102, like `adventure.spec.ts`: 1 TV and 2 phones. Two plates shine, the third is dark (21); Ola on the first one: „Płyty 1 / 2”, her phone „Stoisz na płycie” with one full square (22, 24); both: „Trzymajcie 3 s”, then done, message, open door, next room (29). There Ola is too early on (8,3): gray plate, „Za wcześnie!”; both step off and on, the door opens, the end.
  - On the canvas: the yellow of a shining plate is there, and the elf in front of it is whole (21).
  - Both languages of the TV, with a fake server behind the page (`prepare` of `openTvPage`), a 16×12 room, 6 players and two groups: the real widths of the texts in the browser fit the layout, and nothing changes in the strip or left of x = 1012 when the lines appear (23).
  - **Proof, not committed:** a changed number does not start the hold again; nothing goes out; `settlePlates` is missing in `gameAfterLobbyChange`; it is missing in `tick`; the flag is in the view; the check in `push.ts` is missing. Each must make a test fail; write the results in the night log.
- [ ] 10. **Documents** (45 min). Test: `npm run check`. Commit `docs(018): …`.
  - `PROTOCOL.md`: `plates` and `plate`, when they are sent; `hold` is only for the lever. `ARCHITECTURE.md`: "Plates" in "Rooms as data", `settlePlates` in the contract and in the tick; the row `src/shared/puzzles` (planned, does not exist) no longer names plates; the second test adventure in "Running".
  - `GDD.md` section 0 (pressure plate – płyta naciskowa) and section 4 (how many, how held).
  - `content/rooms/README.md`: the fields, the table of recommended numbers, the errors, levels; at most two groups at once in a big room; a plate at least one tile away from the walls, because its light is wider than the tile; what another effect with the same flag does; a plate next to an object with a close-up hides the card.
  - README files of `src/server` (with the command of the playtest), `src/client/tv`, `src/client/phone` and `tests/e2e`.

### Criteria

| Criterion                             | Step    | Test                                                                                |
| ------------------------------------- | ------- | ----------------------------------------------------------------------------------- |
| 1. 2.9 s and 3 s                      | 2       | `src/shared/game/plates.test.ts`                                                    |
| 2. Off and on again                   | 2       | `src/shared/game/plates.test.ts`                                                    |
| 3. Only one of two                    | 2       | `src/shared/game/plates.test.ts`                                                    |
| 4. Done stays done                    | 2       | `src/shared/game/plates.test.ts`                                                    |
| 5. Within 1 second                    | 2       | `src/shared/game/plates.test.ts`                                                    |
| 6. Too late, then again               | 2       | `src/shared/game/plates.test.ts`                                                    |
| 7. The message                        | 2       | `src/shared/game/plates.test.ts`                                                    |
| 8. Done by itself                     | 4       | `src/server/plates.test.ts`                                                         |
| 9. 2–6 elves                          | 2, 8    | `src/shared/game/plates.test.ts`, `plateRooms.test.ts`                              |
| 10. The fourth elf is lost            | 2, 4    | `src/shared/game/plates.test.ts`, `src/server/plates.test.ts`                       |
| 11. A fourth player returns           | 2       | `src/shared/game/plates.test.ts`                                                    |
| 12. A lost player on a plate          | 2       | `src/shared/game/plates.test.ts`                                                    |
| 13. One elf                           | 2       | `src/shared/game/plates.test.ts`                                                    |
| 14. Close-up and code                 | 2       | `src/shared/game/plates.test.ts`                                                    |
| 15. The crate                         | 2       | `src/shared/game/plates.test.ts`                                                    |
| 16. Two groups                        | 2       | `src/shared/game/plates.test.ts`                                                    |
| 17. The next room, playing again      | 2       | `nextRoom.test.ts`, `playAgain.test.ts`, `gameState.test.ts`                        |
| 18. Rooms without plates              | 1–4     | existing: `packing-room-v1*.test.ts`, `src/server/adventure.test.ts`, E2E; no edits |
| 19. Mistakes in the file              | 1       | `src/shared/rooms/plates.test.ts`, `roomFile.test.ts`                               |
| 20. Levels                            | 1, 8    | `src/shared/rooms/plates.test.ts`, `plateRooms.test.ts`                             |
| 21. Plates on the TV                  | 5, 9    | `plateShapes.test.ts`, `plates.spec.ts`; the look: **Bartosz**, playtest            |
| 22. The lines                         | 6, 9    | `plateLines.test.ts`, `plates.spec.ts`                                              |
| 23. The place of the lines            | 6, 9    | `plateLinesLayout.test.ts`, `plates.spec.ts`                                        |
| 24. The card                          | 3, 7, 9 | `src/shared/game/plates.test.ts`, `phoneScreens.test.ts`, `plates.spec.ts`          |
| 25. Next to an object                 | 3, 7    | `phoneView.test.ts`, `phoneScreens.test.ts`                                         |
| 26. 360×640                           | 7       | `card-layout.spec.ts`                                                               |
| 27. What is sent                      | 4       | `src/server/plates.test.ts`                                                         |
| 28. Reloading                         | 4       | `src/server/plates.test.ts`                                                         |
| 29. Two phones leave the room         | 9       | `plates.spec.ts`                                                                    |
| 30. Every level with 2 and 6          | 8       | `plateRooms.test.ts`                                                                |
| 31. The adventure of the family       | 8       | `content/adventure.test.ts` (existing)                                              |
| 32. Nobody explains; a smooth picture | –       | **Bartosz**, playtest, on the Christmas laptop                                      |

## Risks and questions

- **The look of plates is not tried**, neither on a real TV nor on the Christmas laptop. One more `Graphics` that stands still, and two to four short texts made once a second, should not be noticed; if they are, the texts can be kept and only their content changed.
- **The card is hidden next to an object with a close-up** (decided by the spec). A player too early on such a plate is told only by the TV. In the test rooms this is the third plate, so two players do not meet it.
- **The message of a group while a code is being typed.** As today, the keypad has no place for messages, and after 4 s it is gone. The TV shows the plates as done.
- **The last quarter of a second.** Who steps off after 3.1 s, before the tick has looked, has not held long enough. The TV still says "1 s" at that moment, so the picture and the rule agree.
- **E2E "within 1 second"** depends on the speed of the machine. Both elves wait one step away, and the two taps go out together; the exact limit is only in unit tests with a given clock.
- **A 16×12 room at 72 px** has the top of its walls 58 px above the screen (calculated from `roomShapes.ts`). It is not a matter of this story, but the first big room will meet it.

There are no open questions. Choices of this plan, made by Claude in night mode on 2026-12-19, to be confirmed by Bartosz:

| #   | Question                          | Options                                                                   | Chosen       | Why                                                                                         | Cost to change later            |
| --- | --------------------------------- | ------------------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------- | ------------------------------- |
| 1   | Plates on a level                 | replace the whole list, like `drawnCodes` / fields of a group by its id   | fields by id | the tiles are written once and cannot differ by mistake                                     | small: the reader and the files |
| 2   | The way of holding                | two fields / one field `way`                                              | one field    | a level can change it, because a field can only be replaced                                 | small                           |
| 3   | The numbers for 2–6 elves         | a list of five / an object with the keys 2 to 6                           | an object    | readable without counting, and the error can name the number                                | small                           |
| 4   | What makes a group done           | its flag / a list of done groups                                          | its flag     | one truth, nothing new to save; price: another effect with this flag finishes the group     | small                           |
| 5   | Time in the views                 | views get the clock / seconds and "gone out" are stored by `settlePlates` | stored       | views and the hub stay as they are; nothing is sent when nothing changed                    | medium                          |
| 6   | When plates are looked at         | only after steps / after every accepted action                            | every action | one place that cannot be forgotten; costs 0.001 ms                                          | one line                        |
| 7   | Fewer plates during "same time"   | all steps start again / they stay                                         | they stay    | the spec starts the time again only for a hold; a step older than 1 s does not count anyway | one line                        |
| 8   | The id of a group in `tvView`     | sent / left out                                                           | left out     | it can be the same word as the flag                                                         | one field                       |
| 9   | Three groups in progress          | refuse in the file / smaller lines / advice for authors                   | advice       | the spec sets no limit; only a big room is concerned                                        | small                           |
| 10  | The golden square of a done plate | 1.2 px as in the design / about 4 px                                      | about 4 px   | must be told from a dark plate on the sofa                                                  | one number                      |
| 11  | The test adventure                | one room with both groups / two rooms                                     | two rooms    | one lesson each, every door opens with its own flag, and the next room can be checked       | small                           |
| 12  | Where the playthrough is          | `tests/adventures` (Vitest does not look there) / `src/server`            | `src/server` | no new setting; the first test adventure is tested there, too                               | moving a file                   |

## ADR

Needed? No. ADR 0003 already says that the server decides, the logic is pure and time comes through a `tick`; ADR 0004 that a new block is a new type with a spec and tests. There is no new dependency. The protocol only gets new fields in two views, without a new rule.
