# Plan 026. Saving and resuming between rooms

- Spec: `docs/specs/026-saving-between-rooms.md` (story S-41)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Branch: `night/2026-12-20` (night mode, rule 1; otherwise `feat/026-saving-between-rooms`)

## Approach

A finished room already leaves exactly three things for the next one: the id of the room, the times and the seed (`openAfterWalk` in `src/shared/game/nextRoom.ts`). The save is these three, the level and the room code. Playing on opens the next room with **the same function as the walk**, so the codes and the total cannot be different from a game without a restart.
The choice of the host is a part of `LobbyState`, next to the level. The hub writes the file in the same synchronous call that completes the room, before it sends anything.

The server saves only when it is given a place for it, and only `main.ts` gives one. So no server that a test starts by itself can touch `saves/`. `main.ts` is changed **last** (step 8), when the phone and the TV already know the choice. Until then the family's game is the one of today.

_Measured_ means: run on 2026-12-20 in throwaway scripts outside the repo, on the development computer (Windows 10, Node 22.12, Chromium). For the phone this was the real `index.html`, `styles.css` and fonts with the new elements put in by hand. Nothing of this plan has been built as a whole. Everything else is read from the code, calculated or expected.

### The save

`saves/game.json`, one file, always the same name:

```json
{
  "version": 1,
  "room": "MRÓZ",
  "level": "hard",
  "seed": 2026,
  "lastRoomId": "parcel-warehouse",
  "seconds": [161, 200]
}
```

```ts
// src/shared/game/savedGame.ts (new, pure)
export const SAVE_VERSION = 1;

/** A game between two rooms. Nothing in it is personal; the seed is as secret as in `GameState`. */
export interface SavedGame {
  readonly version: typeof SAVE_VERSION;
  /** The room code with diacritics. */
  readonly room: string;
  readonly level: Level;
  readonly seed: number;
  readonly lastRoomId: string;
  /** Whole seconds of every finished room, in the order of play; the last one is of `lastRoomId`. */
  readonly seconds: readonly number[];
}

/** What to save now; `null` before the end of the room and after the last room. */
export function savedAfter(game: GameState, lobby: LobbyState, adventure: Adventure): SavedGame | null;

/** Throws an `Error` that says which field is wrong, and never what is in it. */
export function readSavedGame(data: unknown, adventure: Adventure): SavedGame;

/** What the lobby shows of it, with playing on chosen. */
export function offerOf(saved: SavedGame, adventure: Adventure): SavedGameOffer;

/** The game of the save in the room after the last finished one, for the players of this lobby. */
export function playOn(saved: SavedGame, lobby: LobbyState, adventure: Adventure, now: number): GameState;

// src/shared/game/nextRoom.ts: used by `openAfterWalk` and `playOn`
interface Finished {
  readonly lastRoomId: string;
  readonly seed: number;
  readonly seconds: readonly number[];
}
/** `null` after the last room. */
export function openRoomAfter(
  done: Finished,
  lobby: LobbyState,
  adventure: Adventure,
  now: number,
): GameState | null;

// src/shared/lobby/roomCode.ts
/** The code of the saved game while it is on the list, otherwise a drawn one. */
export function chooseRoomCode(codes: readonly string[], saved: string | null, rng: Rng): string;
```

**The checks of `readSavedGame`.** All reasons are fixed texts, so nothing of the file can get into the console. The first problem wins.

| Field        | Valid                                                                | Reason otherwise                                                                                  |
| ------------ | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| the whole    | an object, not a list                                                | `it is not an object`                                                                             |
| `version`    | exactly `1`                                                          | `it has another version of the format`                                                            |
| `room`       | a text that is not empty                                             | `room is wrong`                                                                                   |
| `level`      | `isLevel`                                                            | `level is wrong`                                                                                  |
| `seed`       | a whole number from 0 to `MAX_SEED`                                  | `seed is wrong`                                                                                   |
| `seconds`    | a list of at least one item, each a whole number from 0 (safe range) | `seconds is wrong`                                                                                |
| `lastRoomId` | in the list of now, and not the last one                             | `lastRoomId is wrong`, `the last finished room is not in the adventure`, `no room comes after it` |

- The function returns a new object made field by field, so an unknown extra field is dropped and never written again.
- The number of `seconds` is **not** compared with the place of the room: a room added or taken away in the meantime changes it legally (criterion 12).
- A room code that is not on the list of codes any more does not spoil the save: the server draws a new code and the game can be played on (criterion 23).
- `level` is taken from the save also when the room has no data for it; it is then as Normal, as today.

**A trap:** the message of `JSON.parse` can quote the file. _Measured_ in Node 22.12: `Unexpected token 'N', "{"seed":NaN}" is not valid JSON`. So the server never prints it, only `it is not JSON`.

### The file

```ts
// src/server/saves.ts (new)
export interface Saves {
  /** What could be played on when the server started. */
  readonly atStart: SavedGame | null;
  /** Never throws. `false` = not written, and the previous save is as it was. */
  write(saved: SavedGame): boolean;
  /** Never throws; a file that is not there is fine. */
  remove(): void;
}
/** For every server that is not given a folder: nothing is read and nothing is saved. */
export const NO_SAVES: Saves;
/** The folder of the family. */
export const SAVES_DIR: string;
export function openSaves(dir: string, adventure: Adventure, options?: SavesOptions): Saves;
// SavesOptions: `print` (default `console.error`) and `rename` (default `renameSync`), for tests
```

- **Reading** is done once, in `openSaves`. A missing file (`ENOENT`) gives `null` without a word; everything else one line: `The saved game in <path> cannot be played on: <reason>. The lobby opens without it.` For a file that cannot be read the reason is only the code, e.g. `EISDIR`. The file is left where it is; the next finished room replaces it.
- **Writing**: `mkdirSync(dir, { recursive: true })`, then `writeFileSync('game.json.tmp', …, { flush: true })`, then `renameSync` onto `game.json`. `flush` puts the bytes on the disk before the rename, so after a power cut there is the old save or the new one. A `.tmp` left by a power cut is never read and is overwritten next time. _Measured_: 20 ms, at most 28 ms in 200 runs.
- **A target held open.** _Measured_: while any other program has `game.json` open, also only for reading and even when it shares the file for writing and deleting, `renameSync` fails with `EPERM`, and the old file stays whole. An antivirus or a backup does this for a moment. So the rename is tried 5 times with 50 ms between them (`Atomics.wait`). _Measured_: a file held for 60 ms or 120 ms was replaced; with one held for 1.5 s it gave up after 0.26 s.
  The server stands still meanwhile, which is acceptable because it happens only at the moment a room ends and only when something is wrong.
- **Failure**: the temporary file is removed if possible, one line `The game could not be saved in <path>: <code>. It goes on without it.`, and `false`.
- **Removing** has the same 5 tries and its own line. If it fails, this server offers nothing any more, but after a restart the last room is offered again. That is harmless.

### The hub

```ts
// GameServerOptions and the last argument of `Hub`; the default keeps every server of the tests away from the disk
saves?: Saves; // default NO_SAVES

// Hub: a copy of what is on the disk, so the file is never read again while the server runs
private saved: SavedGame | null; // = saves.atStart
/** Whether the result on the TV is of a room that was really saved. */
private isRoomSaved = false;
```

**Criterion 1.** `completed` changes from `null` only in `reduceGame`, and every new game state of a running game goes through `changeGame`. There, after `next === this.game` and before `this.game = next` and all `send` calls:

```ts
if (this.game?.completed === null && next.completed !== null) this.saveRoom(next);
```

`saveRoom` is synchronous: `savedAfter` gives a save → `write`; it gives `null` (the last room) → `remove`. It sets `saved`, `isRoomSaved` and the offer in the lobby. `send` comes after it in the same call, so no frame with the result can leave earlier, and a killed process has already renamed the file.

A **failed write** leaves `isRoomSaved = false`, so `tvView` has no `saved`. `this.saved` stays what is on the disk: an older save is still offered later, never one that does not exist.

| Moment                                        | `this.saved`                                       | The offer in the lobby                                 |
| --------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------ |
| the server starts                             | read from the file                                 | „Gramy dalej”, or none                                 |
| Start with „Gramy dalej”                      | stays                                              | not sent after Start                                   |
| Start with „Od początku”                      | stays, also on the disk, until the first room ends | not sent after Start                                   |
| a room that is not the last one ends          | the new one; after a failed write the old one      | of `this.saved`, „Gramy dalej”                         |
| the last room ends                            | `null`                                             | none, so „Zagraj jeszcze raz” opens the lobby of today |
| the last seat ends, before or after Start     | stays                                              | „Gramy dalej” again                                    |
| a restart before the first room of a new game | the old one is read: the wrong choice is undone    | the old game                                           |
| a restart after the first room of a new game  | the new game, the old one is gone                  | the second room of the new game, on its level          |

`updateLobby` opens a game in one place. `newSeed` is asked only for a new one:

```ts
private gameIn(lobby: LobbyState, now: number): GameState | null {
  if (!lobby.started) return null;
  if (this.game !== null) return gameAfterLobbyChange(this.game, lobby, this.room, now, this.game.seed);
  if (lobby.savedGame?.playOn && this.saved !== null) return playOn(this.saved, lobby, this.adventure, now);
  return gameAfterLobbyChange(null, lobby, this.room, now, this.newSeed());
}
```

The **next room** is `roomAfter(adventure, lastRoomId)`, so the one after the last finished one in the list of now. The **times** go into `earlierSeconds`; `viewForTv` adds them up already. The **map** needs nothing: `viewForMap` counts `next` from the place of `roomId`, so every room before it is lit, also after a restart.

**S4 of review 017**: `seed` becomes a required parameter of `gameAfterLobbyChange`. The default `= 0` goes away, and a forgotten seed does not compile. This touches about 70 calls in 15 test files and helpers, so it is a step of its own.

### The lobby and the level

```ts
// src/shared/lobby/lobby.ts
export interface SavedGameOffer {
  /** The name of the room that opens. */
  readonly nextRoom: LocalizedText;
  readonly level: Level;
  /** Whether Start plays it on; `false` = a new game. */
  readonly playOn: boolean;
}
// LobbyState
/** `null` = there is nothing to play on. */
readonly savedGame: SavedGameOffer | null;

export function createLobby(room: string, savedGame: SavedGameOffer | null = null): LobbyState;
/** During a game, after a room has ended. The level stays. */
export function withSavedGame(state: LobbyState, savedGame: SavedGameOffer | null): LobbyState;
```

`LobbyState.level` stays the only level that counts: it is always the one that Start will play. So the hub, the views and `adventures[lobby.level]` do not change.

| Moment                               | `level`                                                                           |
| ------------------------------------ | --------------------------------------------------------------------------------- |
| the lobby opens with a saved game    | the saved one                                                                     |
| the host chooses „Od początku”       | Normal; then `chooseLevel` works as today                                         |
| the host chooses „Gramy dalej” again | the saved one; a level chosen meanwhile for a new game is forgotten               |
| the choice that is already marked    | the same state object, so nothing is sent and a level is not lost by a second tap |
| the last seat ends (`leaveLobby`)    | the saved one with „Gramy dalej”; Normal without a save, as today                 |
| „Zagraj jeszcze raz” (`reopenLobby`) | stays, as today; there is no save at this moment                                  |

`leaveLobby` and `createLobby` use one helper, so "a lobby that has just opened" is written once. While a game runs, the new offer always has the level of this game, so it is right when the seats end.
`src/shared/lobby` now needs the type `LocalizedText` from `i18n`. `i18n` imports nothing from the lobby, so there is no circle; the table of modules in `ARCHITECTURE.md` gets it.

### The protocol (`v` stays 0)

```ts
// LobbyAction, and so PhoneMessage
| { t: 'chooseGame'; playOn: boolean }
// TvLobby (`lobbyInfo`) and LobbyPhoneView (`phoneView`); left out without a saved game, and in `phoneView` after Start
readonly savedGame?: { readonly nextRoom: LocalizedText; readonly playOn: boolean };
// TvRoomView with `roomDone`; left out when the room was not saved and after the last room
readonly saved?: true;
```

- The **saved level** has no field of its own: with „Gramy dalej” it is `level`, and with „Od początku” no screen shows it. A second copy could only disagree.
- The fields are **left out**, like `dark` and `inDark`, so without a saved game every message is equal to the one of today, and the existing tests keep their expectations (criterion 18). `savedGame: null`, `saved: false`, a wrong `nextRoom` or a `playOn` that is not a boolean is refused by `parseServerMessage`.
- `viewForTv` gets a fifth parameter `saved = false` and sends it only together with `hasNextRoom`.

| Request       | Checks, the first problem is the answer                                                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `chooseGame`  | `playOn` is not a boolean → `badMessage`; not joined → `notAllowed`; after Start → `gameStarted`; not the host → `notAllowed`; no saved game → `notAllowed` |
| `chooseLevel` | as today, and then: „Gramy dalej” is chosen → `notAllowed`, also for the level that is already there                                                        |

Both come after the checks "joined" and "started" that `reduceLobby` makes for every action.

**Secrets.** `SavedGame` with the seed is only in the hub and in `saves.ts`. The lobby, from which the views are made, has only the offer, and the views pick its fields one by one.

### The room code and the open pages

Checked in the code: **the phone does not have to change.** After a loss `phoneModel.applyStatus` sends `join` by itself, with the typed name and the old token; `hub.join` ignores an unknown token, so the phone becomes a new player and gets the choice of an elf. The new token replaces the old one in the storage. `tests/integration/rejoin.test.ts` already proves this for the same code, and for another code that the page asks for it.
A page tries again every 3 s at most (`backoff.ts`). So the code is the only thing that is missing: `main.ts` takes it from `saves.atStart` with `chooseRoomCode`.

One gap stays, see question 1: a page that was **reloaded** any time before the restart has no typed name (`PhoneModel.name` is empty, `seatStorage` does not keep it on purpose). Its `join` gets `badName`, and it shows the form without an error.

### The setting

`SAVES_DIR` in the environment, read by `parseConfig` into `savesDir: string | null`:

1. `SAVES_DIR` is set → this folder; an empty one is an error, like for `ADVENTURE_DIR`. A relative one counts from where the server is started.
2. otherwise with `ADVENTURE_DIR` or `GAME_SEED` → `null`, so `NO_SAVES`;
3. otherwise → `saves/` of the repo.

| Who starts a server                                                             | Why `saves/` is safe                                                                        |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `startTestServer`, `playOnOwnServer`, `tests/integration`, `drawnCodes.test.ts` | they call `createGameServer` without `saves`, so `NO_SAVES`                                 |
| the shared E2E server (`playwright.config.ts`)                                  | it has `GAME_SEED`, rule 2                                                                  |
| `main.test.ts`                                                                  | its `runMain` gives every process an empty temporary `SAVES_DIR`, except the test of rule 2 |

### The phone of the host

In `.bottom`, from the top: a group `games` with the title „Zapisana gra” and two buttons in the look of the levels (✓, bold and a golden frame on the chosen one, so not only the color), then the levels **or** the line „Dalej: …”, „Czekamy na…”, Start. Test ids: `games`, `play-on`, `from-start`. The line is the existing element `level`, moved above `start-blocker`; the others do not notice, because everything between the two places is hidden for them. The text „Dalej: …” is `nextIs(room, level)` in `common/strings.ts`, because the TV needs it, too. A tap is always sent, also on the marked button, as with the levels.

**The place at 360×640.** Today the host with five names of 12 W, and such a name of their own, has an elf of 27 px (_measured_, the same number as in plan 016). The choice takes 79 px and a gap of 8. With nothing else changed, Start sticks out by 60 px. So when there is a saved game and the screen is at most **800 px** high:

- the line with the skill is hidden (the choice of an elf has just shown it), and the greeting has 22 px instead of 26;
- the elf shrinks, as today. No button changes.

_Measured_ with these rules at 360×640, with „Sypialnia Mikołaja · Normalny”. The page is always 640 px high, the buttons are 56 px, Start 64 px, the smallest text 16 px:

| The host and „Czekamy na…”             | Elf, „Gramy dalej” | Elf, „Od początku” |
| -------------------------------------- | ------------------ | ------------------ |
| 12 W with a number, five names of 12 W | 71 px              | 13 px              |
| 12 W with a number, a family of five   | 125 px             | 78 px              |
| Ola, five names of 12 W                | 96 px              | 38 px              |
| Ola, a family of five                  | 125 px             | 103 px             |

In the worst case the elf is only a speck, but all texts and buttons are whole. The limit is 800 and not the 700 of today's rules, because at 701 and 740 px without the new rules Start stuck out by 54 and 15 px (_measured_); with them it fits at 701, 740 and 780 px, and at 801 px it fits without them. `data-saved` on the section turns the rules on, so without a save nothing changes.

### The TV

- **Lobby**: the same text object at x = 696, y = 654, 24 px; only `LobbyView.level` has other words. _Measured_: the longest line of the real rooms, „Dalej: Sypialnia Mikołaja · Normalny”, is 391 px wide, and the column has 512.
- **Card**: `DoneView.saved`, drawn as a row of 24 px under the dots and above who can go on, so the last line is still the one that asks for something. Every row with its gap takes 44 px: the tallest card grows from 387 to 431 px of 720 (calculated from `doneLayout.ts`). _Measured_: „Zapisano. To dobry moment na przerwę.” is 445 px wide, of the allowed 1008.
- Both are drawn only when the view changes, as today.

## Files

| File                                                                                                                           | Change                      |
| ------------------------------------------------------------------------------------------------------------------------------ | --------------------------- |
| `src/shared/game/savedGame.ts`                                                                                                 | new, with a test            |
| `src/shared/game/gameState.ts`, `nextRoom.ts`, `tvView.ts`; `src/shared/index.ts`                                              | change                      |
| `src/shared/lobby/lobby.ts`, `reduceLobby.ts`, `views.ts`, `roomCode.ts`; `src/shared/protocol.ts`                             | change                      |
| `src/server/saves.ts`                                                                                                          | new, with a test            |
| `src/server/savedGame.test.ts`                                                                                                 | new – over real connections |
| `src/server/hub.ts`, `gameServer.ts`, `config.ts`, `main.ts`                                                                   | change                      |
| `src/client/common/strings.ts`, `levelLine.ts` (new, for the TV and the phone)                                                 | change – `nextIs`           |
| `src/client/phone/index.html`, `main.ts`, `phoneModel.ts`, `phoneSession.ts`, `strings.ts`, `styles.css`                       | change                      |
| `src/client/tv/lobbyView.ts`, `doneView.ts`, `doneLayout.ts`, `RoomScene.ts` (the color of the row), `mirror.ts`, `strings.ts` | change                      |
| `tests/e2e/saving.spec.ts`                                                                                                     | new, port 3111              |
| `tests/e2e/ownServer.ts`, `card-layout.spec.ts`, `lobby.spec.ts`                                                               | change                      |
| Documents                                                                                                                      | step 10                     |

`GameState`, `reduceGame`, `playAgain`, `tvMap.ts`, `phoneView.ts`, `phoneScreens.ts`, `card.ts`, `seatStorage.ts`, `LobbyScene.ts`, `roomCodesFile.ts`, `seed.ts`, `testFamily.ts` and `testReplay.ts` do not change.

### Existing tests that change

No test is removed, and none expects another text, code, tile or message.

| Step | Test                                                       | Why                                                    |
| ---- | ---------------------------------------------------------- | ------------------------------------------------------ |
| 1    | 15 files that call `gameAfterLobbyChange`                  | the seed is written down: `0` where it was the default |
| 3    | `lobby.test.ts` (four whole states)                        | `savedGame: null` in the whole state                   |
| 7    | `doneView`, `endingView`, `endingLayout`, `roomView` tests | `saved: ''` in whole views                             |
| 8    | `config.test.ts`, `main.test.ts`                           | `savesDir` in the whole config; a temporary folder     |

## Steps

Each step: tests first and see them fail, then code, `npm run check`, tick, commit. The family's game can be played from start to end after every step, and is the one of today until step 8. The minutes are the size of a step in the scale of the workflow, not a forecast.

- [x] 1. **The seed is required** (30 min). Commit `refactor(026): a game cannot open without a seed`.
  - Test: `gameState.test.ts` – a room opens with the given seed, and a running game keeps its own whatever is passed. `npm run typecheck` is the list of the calls to change.
  - Code: `gameState.ts`, the calls in tests; the hub gets `gameIn` (without the saved game yet). `drawnCodes.test.ts` (server) still proves that `newSeed` is asked once at every Start.
- [x] 2. **The saved game as data** (60 min). Commit `feat(026): a finished room as a saved game`.
  - `src/shared/game/savedGame.test.ts`, every save goes through `JSON.stringify` and `JSON.parse` first:
    - 161 999 ms and then, after playing on, 200 999 ms: `viewForTv` gives 200 and 361 seconds (7); the same tiles, seed and codes as a game that went through `openAfterWalk` (6);
    - `null` before the end of a room, after the last one, and in an adventure of one room (4); the exact list of keys, and no name, elf or player id (2);
    - 2 and 6 other players with other elves stand on the starting tiles of the next room, and complete it by its rules (11); an absent player is handled as at Start;
    - rooms A, C saved after A; with the list A, B, C the game opens B (12); after B the map has `next` = 2, so A and B are lit (14);
    - every row of the table of checks with its exact reason, for every field: missing, `null`, another type, a wrong value, e.g. `seed: -1`, `1.5`, 2³², `seconds: []`, `[1, -1]`, `["1"]`; the reasons do not have the value (24).
  - `roomCode.test.ts`: the saved code, one that is not on the list, none (23).
  - Code: `savedGame.ts`, `nextRoom.ts`, `roomCode.ts`, `index.ts`. `offerOf` comes in step 3, with its type.
- [x] 3. **The choice in the lobby and in the messages** (60 min). Together, because the fields do not compile without the views and the parser. Commit `feat(026): the host chooses between playing on and a new game`.
  - `savedGame.test.ts`: `offerOf` has the name of the room that opens, also of the new room B (12), and the saved level.
  - `lobby.test.ts`: a lobby with an offer opens on its level; `markAbsent`, a new host and one ended seat keep the choice (21); after the last seat it is „Gramy dalej” and the saved level again, before and after Start; `withSavedGame` keeps the level; without an offer everything is as today.
  - `reduceLobby.test.ts`: every row of the table of the level; nobody stops being ready, and `canStart` stays (16); the same choice gives the same object; every refusal and their order (19); another level and the same level with „Gramy dalej” → `notAllowed` and the same state (20).
  - `views.test.ts`: the field for the TV, the host and the others, with exactly `nextRoom` and `playOn`; left out without a save and after Start (15, 18). `tvView.test.ts`: `saved` only with `roomDone` and a next room.
  - `protocol.test.ts`: `chooseGame` with both values, and refused with anything else (19); the new fields, left out and wrong.
- [x] 4. **The file** (45 min). Commit `feat(026): the saved game on the disk`.
  - `src/server/saves.test.ts`, in temporary folders:
    - written, read again and equal; a folder that does not exist yet; the second save replaces the first; `remove`, also twice;
    - no file: `null` and no line. Not JSON (with the seed in the place of the mistake), cut off, another version, an unknown room, the last room, a folder instead of the file: `null` and exactly one line, without the seed (24);
    - a `rename` that fails twice and then works: `true` and no line. One that always fails: `false`, one line, the old save is whole and no `.tmp` is left; also with a real folder in the place of the file (5);
    - a cut-off `.tmp` next to a good save does not matter.
  - Code: `saves.ts`.
- [x] 5. **The server saves and plays on** (60 min). Commit `feat(026): the server plays a saved game on`.
  - `src/server/savedGame.test.ts`, with the three test rooms and a temporary folder. A helper `restart` closes the server and starts a new one with the same folder, with the code from `chooseRoomCode`:
    - a `Hub` with fake peers: at the first frame with `roomDone` or `done` the file is already there; at the end of the last room it is already gone (1, 3);
    - Hard: after the first room and a restart the second one opens on Hard, on its tiles, and 846 opens it (6); then its end, a second restart and the third room, with the sum of all times (13);
    - a restart in the middle of the second room (8), during the result and during the walk (9): the room that opens, and the total at its end;
    - seats of 300 ms: all phones go away in the second room, and the next lobby offers it (10); other names, elves and number of players (11);
    - the whole adventure: no file, no choice after „Zagraj jeszcze raz” and after a restart, and the level stays (3); one room: no file (4);
    - `write` gives `false`: `roomDone` without `saved`, the next room opens, one line (5);
    - „Od początku”: the TV and both phones know it within 1 s, nobody stops being ready; a level can be chosen; Start opens the first room with a new seed and without a total; the old file is the same byte by byte until this room ends, then it is the new game (16, 17);
    - refusals of `chooseGame`, then silence on the TV; a new TV and a returning phone in the lobby have the choice (19, 21);
    - **secrets** (26): the Packing Room and the room after it, with a seed of ten digits and `lanAddress: null`. In all frames and printed lines from before and after the restart we look for the seed and the codes of both rooms; `savedGame` has only its two fields. The file has no name, elf, player id or token (2).
  - Code: `hub.ts`, `gameServer.ts`.
- [x] 6. **The phone** (60 min). Commit `feat(026): the choice on the phone of the host`.
  - `phoneModel.test.ts`, `phoneSession.test.ts`: `chooseGame` sends the message, also for the marked one; without a connection nothing is sent, also not later. `strings.test.ts`: the texts in both languages.
  - `card-layout.spec.ts`, the test of the lobby: the cases of the table above, both choices, both languages, with every name of `content/adventure.json`, at 360×640 and once at 360×720. Page size, overlaps, 56 px, 16 px (27); ✓ and `aria-pressed` only on the chosen one (28); no levels with „Gramy dalej”, and the others have the line and no choice (15). Without a save: the skill is there, and no choice (18). Run this file, and look at the pictures.
- [x] 7. **The TV** (45 min). Commit `feat(026): the tv says what comes next and that the game is saved`.
  - `lobbyView.test.ts`: the three lines in both languages. `doneView.test.ts`: the line only with `saved`; 200 and 361 seconds are `03:20` and `06:01` (7); `sameDone` notices the new line. `doneLayout.test.ts`: the card with all seven rows, the longest name, 2 and 6 elves, both languages, letters of 0.6 (29).
  - `lobby.spec.ts`, the test under the hint: also with every room of `content/adventure.json` and every level, so a longer name of a later room is noticed (29). Run this file.
  - Code: the files of the TV. Look at the pictures of the lobby and the card.
- [x] 8. **Switched on** (45 min). Commit `feat(026): the game of the family is saved`.
  - `config.test.ts`: the three rules of the setting, and an empty folder (25).
  - `main.test.ts`, with the three test rooms and `SAVES_DIR`: the first room is completed, the process is killed at the first frame with the result, and a new one has the same code and offers the second room (1, 22); nothing printed has the seed (26). A damaged file: one line, and the server runs (24). `ADVENTURE_DIR` without `SAVES_DIR`: the first room is completed, `tvView` has no `saved`, and the list, sizes and dates of the files in `saves/` are as before (25).
  - Code: `config.ts`, `main.ts` (first the rooms, then `openSaves`, then the code), `runMain`.
- [ ] 9. **E2E** (60 min). Commit `test(026): a break with a tv and two phones`. Run the file, then the whole suite.
  - `ownServer.ts`: `startOwnServer(port, adventures, saves?)` is taken out of `playOnOwnServer`, with the code from `chooseRoomCode`; a test can close and start it.
  - `saving.spec.ts`, port 3111, the three test rooms: Ola and Kuba play the first one on Hard; the card has „Zapisano…”, at least 24 px, inside the card (`edgesOf`), in both languages (29). The server is closed and started: without a tap both phones show the choice of an elf, and the TV the same code (22).
  - They take other elves. Who is the host is read from the phones, because the first page to come back is. Only the host has the choice, with „Gramy dalej” marked, the name of the room and „Trudny”, and no levels (15). „Od początku” and back: the marks, the levels, the TV and the other phone within 1 s; nobody stops being ready (16). Start opens the second room, 846 opens it, and the card has the total (6).
  - A `pageerror` or a message that a page refuses fails the test, as everywhere (`expectNoProblems`); the errors of the closed connection are expected and are filtered by their text.
  - **Proof, not committed:** `saveRoom` after the frames → step 5 must fail; `playOn` with a new seed → steps 2 and 5; the message of `JSON.parse` printed → step 4; `NO_SAVES` replaced by the real folder → step 8. Write the results in the night log.
- [ ] 10. **Documents** (45 min). Test: `npm run check`. Commit `docs(026): …`.
  - `PROTOCOL.md`: `chooseGame`, `savedGame` and `saved` in the tables, the order of checks, the moments of the level. `ARCHITECTURE.md`: "Saving state" written anew (one file, after a room, no names, the retries), the signatures, the lobby in the table of modules, `SAVES_DIR` in "Running", the sentence about `startedAt` and S-25.
  - `GDD.md`: sections 3, 8 and 10 (the level after everybody has left is the saved one). Main `README.md`: breaks, restart, where the save is, how to start anew, and that a restart in development keeps the code while there is a save.
  - READMEs of `src/server`, `src/client/phone`, `src/client/tv`, `tests/e2e` (port 3111); `BACKLOG.md`: S-41, and what is left of S-25. S4 in the review 017 is closed in the night log.

### Criteria

| Criterion                        | Step    | Test                                                                           |
| -------------------------------- | ------- | ------------------------------------------------------------------------------ |
| 1. On the disk before the result | 5, 8    | `src/server/savedGame.test.ts` (order), `main.test.ts` (killed)                |
| 2. Nothing personal              | 2, 5    | `src/shared/game/savedGame.test.ts`, `src/server/savedGame.test.ts`            |
| 3. Gone after the last room      | 5       | `src/server/savedGame.test.ts`                                                 |
| 4. One room                      | 2, 5    | both `savedGame.test.ts`                                                       |
| 5. A write that fails            | 4, 5    | `saves.test.ts`, `src/server/savedGame.test.ts`                                |
| 6. Played on after a restart     | 2, 5, 9 | both `savedGame.test.ts`, `saving.spec.ts`                                     |
| 7. The times                     | 2, 7    | `src/shared/game/savedGame.test.ts` (seconds), `doneView.test.ts` (texts)      |
| 8. A restart inside a room       | 5       | `src/server/savedGame.test.ts`                                                 |
| 9. A restart between rooms       | 5       | `src/server/savedGame.test.ts`                                                 |
| 10. All phones gone              | 5       | `src/server/savedGame.test.ts`                                                 |
| 11. Other players                | 2, 5    | both `savedGame.test.ts`                                                       |
| 12. A new room in the list       | 2       | `src/shared/game/savedGame.test.ts`                                            |
| 13. A second restart             | 5       | `src/server/savedGame.test.ts`                                                 |
| 14. The map                      | 2       | `src/shared/game/savedGame.test.ts`                                            |
| 15. What the host sees           | 3, 6, 9 | `views.test.ts`, `card-layout.spec.ts`, `saving.spec.ts`                       |
| 16. „Od początku”                | 3, 5, 9 | `reduceLobby.test.ts`, `src/server/savedGame.test.ts`, `saving.spec.ts`        |
| 17. A new game                   | 5       | `src/server/savedGame.test.ts`                                                 |
| 18. Without a save as today      | 3, 6, 9 | the existing tests; `views.test.ts`, `card-layout.spec.ts`                     |
| 19. Refusals                     | 3, 5    | `reduceLobby.test.ts`, `protocol.test.ts`, `src/server/savedGame.test.ts`      |
| 20. No other level               | 3       | `reduceLobby.test.ts`                                                          |
| 21. Reload, a new host           | 3, 5    | `lobby.test.ts`, `src/server/savedGame.test.ts`                                |
| 22. The same code                | 8, 9    | `main.test.ts`, `saving.spec.ts`; `tests/integration/rejoin.test.ts`, existing |
| 23. Another code                 | 2       | `roomCode.test.ts`                                                             |
| 24. A damaged file               | 2, 4, 8 | `src/shared/game/savedGame.test.ts`, `saves.test.ts`, `main.test.ts`           |
| 25. The folder                   | 8       | `config.test.ts`, `main.test.ts`                                               |
| 26. Secrets                      | 4, 5, 8 | `saves.test.ts`, `src/server/savedGame.test.ts`, `main.test.ts`                |
| 27. 360×640                      | 6       | `card-layout.spec.ts`                                                          |
| 28. Not only the color           | 6       | `card-layout.spec.ts`                                                          |
| 29. The TV                       | 7, 9    | `doneLayout.test.ts`, `lobby.spec.ts`, `saving.spec.ts`                        |
| 30. A real break                 | –       | **Bartosz**, playtest                                                          |

## Risks and questions

- **The save of a rehearsal is offered on Christmas Eve.** The spec accepts it; the README and the night log say it. `npm run dev` uses `saves/` as well, so on the Christmas laptop nobody should try things out without `SAVES_DIR`.
- **`GAME_SEED` or `ADVENTURE_DIR` forgotten in the terminal** means that nothing is saved. The server already prints a line for both, and the TV does not say „Zapisano”.
- **Changed codes.** Another algorithm in `drawnCodes.ts` would change the codes of a saved game. Only an unfinished room is concerned, and it starts anew, so `version` does not have to change for it. `version` changes when a field gets another meaning.
- **A longer name of a later room** (S-42 to S-46): the column of the TV still has 121 px, the phone about 50 px of its 312 (calculated for 16 px); a second line there would cost 22 px. Steps 6 and 7 measure every name on the list, so a new room fails there and not on Christmas Eve.
- **Landscape** on the waiting screen scrolls, as today.
- **Not measured:** the phone in Safari, the disk of the Christmas laptop and its antivirus.
- **Linux in CI** can rename onto an open file, so the test of the tries uses a given `rename` and not a real lock.

### Open questions

Answered by Claude in night mode on 2026-12-20, to be confirmed by Bartosz (details in `docs/night-log/2026-12-20.md`). The recommended option was chosen for every question, and the plan is written for these.

1. **A page that was reloaded before the restart has no typed name, so it shows the form.** Criterion 22 speaks of the typed name of a page that stayed open, and the spec accepts the form only for a page reloaded "before it came back". Phones reload pages by themselves, so this will happen to somebody.
   - **Answer: a) the player types the name again.**
   - a) leave it: this player types the name again. **Recommended**: it is the rule of spec 007, works today, and costs ten seconds once.
   - b) use the name from `welcome` for the next `join`. A few lines, but a name with a number („Ola 2”) may be too long or get another number, and `isSilent` relies on the empty name.
2. **Where does a failed write leave the progress while the server runs?**
   - **Answer: a) only the disk counts.**
   - a) only the disk counts: after 10 minutes without phones the older save is offered, or none. **Recommended**: the lobby never offers what a restart would not.
   - b) the hub also remembers the newest progress in memory. Kinder to the players in a very rare case, but the lobby and the disk disagree.
3. **Everybody leaves the lobby before Start, after „Od początku” was chosen.** The spec decides only about seats of a game.
   - **Answer: a) „Gramy dalej” is chosen again.**
   - a) „Gramy dalej” is chosen again. **Recommended**: the level goes back at the same moment today, and it is one rule.
   - b) the choice stays until Start.
4. **„Od początku”, Hard, „Gramy dalej”, „Od początku”: which level?**
   - **Answer: a) Normal.**
   - a) Normal. **Recommended**: the spec says "starting with Normal", and one level in the state is enough.
   - b) Hard is remembered. A second field in the lobby.
5. **Does `npm run dev` save into `saves/`?**
   - **Answer: a) yes.**
   - a) yes, as the rules of the spec say. **Recommended**: no extra rule, and open pages survive the restarts of the server during development.
   - b) only `npm run start` does.

## ADR

Needed? No. ADR 0003 already says that state is saved as JSON, and `ARCHITECTURE.md` that the server writes it to `saves/`. ADR 0003 speaks of the whole `GameState`; here it is only the part that outlives a room, which follows from the spec (nothing inside a room is saved). The rules stay pure functions in `src/shared`, the new message follows the rules of the protocol, and there is no new dependency. What changes in `ARCHITECTURE.md` (one file, after a room, no names) was decided in the spec.
