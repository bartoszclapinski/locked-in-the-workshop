# Plan 011. Safe, door and "Room complete"

- Spec: `docs/specs/011-safe-and-room-complete.md` (story S-10)
- Status: Done <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Branch: `night/2026-12-18` (night mode, rule 1; otherwise `feat/011-safe-and-room-complete`)

## Approach

The safe is only data: a close-up can have a keypad, a flag can open an object and move it to the end of the queue, and two new effects show a close-up and complete the room. The server checks the code in
`reduceGame`; a view gets the length of the code and a counter of wrong codes, never the code. The phone treats an open keypad as **its own screen** made from the same `phoneView`, so the 400 ms pause and
"no arrows, no Action" come from code that already exists. The end is one field in `GameState`; "play again" is a change of the lobby, after which the old game disappears by itself.

_Measured_ below means: run in a throwaway prototype of the whole feature outside the repo (shared code, server, room file, both clients, Chromium on this laptop). Everything else is calculated or expected, and says so.

### The room file

```json
{
  "id": "safe",
  "look": "safe",
  "openWhen": "safeOpen",
  "lastWhen": "safeOpen",
  "rules": [{ "conditions": [], "effects": [{ "type": "showCloseUp" }] }],
  "closeUps": [
    { "conditions": [{ "type": "flag", "flag": "safeOpen" }], "title": "…Sejf otwarty", "lines": ["…"] },
    {
      "conditions": [{ "type": "skill", "elf": "keenEar" }],
      "title": "…Sejf",
      "lines": ["…", "…"],
      "keypad": "the same"
    },
    {
      "conditions": [],
      "title": { "pl": "Sejf", "en": "Safe" },
      "lines": [{ "text": { "pl": "Wpisz 4 cyfry i naciśnij OK.", "en": "Type 4 digits and press OK." } }],
      "keypad": {
        "code": "4719",
        "flag": "safeOpen",
        "message": { "pl": "Klik! Sejf otwarty.", "en": "Click! The safe is open." }
      }
    }
  ]
}
```

(Shortened; the real file has both languages everywhere.) The door gets `"openWhen": "safeOpen"`, a first rule with the condition `safeOpen` and the effect
`{ "type": "completeRoom", "title": { "pl": "Pakowalnia otwarta!", "en": "The Packing Room is open!" } }`, and a first close-up „Drzwi otwarte”.

| New field or effect   | Where    | Meaning                                                                                             |
| --------------------- | -------- | --------------------------------------------------------------------------------------------------- |
| `keypad`              | close-up | `code`: a text of 1–6 digits; `flag`: set by the right code; `message`: for the player who typed it |
| `openWhen`            | object   | the flag with which it is open: another shape on the TV, another color of the card                  |
| `lastWhen`            | object   | the flag after which it comes after all other objects in reach, for Action and the Magnifier        |
| effect `showCloseUp`  | rule     | Action does what the Magnifier does at this object. With the close-up already open nothing changes  |
| effect `completeRoom` | rule     | ends the game for everybody; `title` is the big text of the end screen                              |

- The two keypads of the safe repeat the code. A test of all room files says that the keypads of one object are equal (criterion 31 checks the code itself).
- `title` is in the effect and not in the room, so a room that can be completed always has one: no field that may be missing, and the check is an ordinary missing text.

### State and rules

```ts
// src/shared/rooms/keypad.ts (new): Keypad, MAX_CODE_LENGTH = 6, isDigits(value): value is string, readKeypad
// src/shared/rooms/placedRoom.ts
export interface RoomChanges { readonly movedTiles: MovedTiles; readonly flags: readonly string[] } // GameState fits
export interface PlacedObject extends RoomObject { isCovered: boolean; isOpen: boolean; isLast: boolean } // all readonly
export function roomNow(room: Room, changes: RoomChanges): PlacedRoom; // was (room, movedTiles)

// src/shared/game/gameState.ts – new fields of GameState
readonly wrongCodes: Readonly<Record<PlayerId, number>>; // since the close-up was opened; left out = none
readonly startedAt: number;                              // ms of the clock of the server
readonly completed: { readonly durationMs: number; readonly title: LocalizedText } | null;
export function gameAfterLobbyChange(game, lobby, room, now: number): GameState | null;
export function withCloseUp(game: GameState, id: PlayerId, objectId: string): GameState; // also forgets the wrong codes

// src/shared/game/reduceGame.ts
export type GameAction = /* … */ { t: 'keypad'; digits: string };
export function reduceGame(game, lobby, id, action, room, now: number): GameResult;
// src/shared/game/openCloseUp.ts (new): the object and the close-up a player has open; used by the view and by `keypad`

// src/shared/lobby/lobby.ts and src/shared/game/playAgain.ts (new)
export function reopenLobby(state: LobbyState, now: number): LobbyState;
export function playAgain(game, lobby, id, now): { ok: true; state: LobbyState } | { ok: false; code: 'notAllowed' };
```

- **Time** comes in as the last argument, like in `markAbsent`. The hub passes `performance.now()`, which never jumps. Only Start and `completeRoom` use it.
- **Order**: `roomNow` keeps the order of the file, because `tvView` promises it. Only `objectInReach` and `objectToInspect` prefer objects that are not `isLast`.
- **`keypad`**: no open close-up with a keypad → the same state. A code of another length is simply wrong. Wrong → `wrongCodes[id] + 1`. Right → the flag and the message. The close-up stays open on the same object,
  and every view chooses its content again, so all keypads change to „Sejf otwarty” together.
- **`wrongCodes`** is forgotten in one place, when a close-up opens. An old number left after closing is never seen, because a view shows it only with an open keypad.
- **The end**: `completeRoom` sets `completed` and empties `toasts` and `inspecting` (no magnifier stays on the TV). After that `reduceGame` returns the same state for every request of a player in the game, so nobody gets a message or an error.
  Somebody who has not joined still gets `notAllowed`, and `start`, `ready` and `chooseElf` still get `gameStarted`.

### From a finished game to the elf choice

`playAgain` checks in this order: joined, host, `completed` – each failure is `notAllowed`. `reopenLobby` sets `started: false`, everybody `ready: false`, keeps names, elves, ids and the order, and sets `absentSince`
of the absent ones to `now`. The hub gives the result to the existing `updateLobby`, and everything else follows from code that is there:

- `gameAfterLobbyChange` returns `null`, so flags, crate, messages, close-ups and time are gone; the next Start makes a new `GameState`.
- `tick` ends a seat 60 s (`lobbyMs`) after `now`; within them the token gives the same name and elf back.
- The host is the first **connected** player, as always. Somebody who returns with an earlier place takes the role back, as in the lobby today.
- Until a napping player returns or the seat ends, Start waits for them, as before every Start.

### Protocol (`v` stays 0)

```ts
// phone → server
{ v: 0, t: 'keypad', digits: string }  // 1–6 characters 0–9, otherwise badMessage (the reason does not repeat the digits)
{ v: 0, t: 'playAgain' }

// phoneView
screen: 'chooseElf' | 'lobby' | 'pad' | 'done'
closeUp: { look, open: boolean, title, lines, digit, helper, keypad: { length: number, wrongCodes: number } | null } | null

// tvView
objects: [{ id, look, tiles, open: boolean }]
{ scene: 'room', room, players, objects }
{ scene: 'roomDone', room, players, objects, title: { pl, en }, seconds: number, hostId: PlayerId | null }
```

- **A second identical wrong code** makes `wrongCodes` 2 instead of 1, so the view differs, the hub sends it, and the phone sees a new number.
- **No leak**: both views still pick fields one by one. `keypad` has only the length, which everybody at the safe sees as slots; typed digits are compared and dropped, and are in no state. `wrongCodes` goes only to the phone that typed.
- With `done` `toast`, `nearby` and `closeUp` are `null`. `isHost` and `hostName` are already in the view.
- `seconds` is rounded down in `viewForTv`; the TV only writes `mm:ss`.
- `open` in the close-up and `hostId` are not named in the "System impact" of the spec, but its look needs them: the golden card of the open door, and „Ola naciska Zagraj jeszcze raz”.

### The phone

```ts
// src/client/phone/keypad.ts (new, pure)
export interface KeypadEntry {
  readonly digits: string;
  readonly isWrong: boolean;
}
export function entryAfter(entry, before: KeypadView | null, after: KeypadView | null): KeypadEntry;
export function pressKeypadKey(entry, keypad, key: KeypadKey): { entry: KeypadEntry; code: string | null };
```

| What happens                                              | Digits on the phone                                            |
| --------------------------------------------------------- | -------------------------------------------------------------- |
| a view with the same `wrongCodes`, a language switch      | stay (the language is not in the model at all)                 |
| a view with another `wrongCodes`                          | empty and red, until the next digit or C                       |
| OK with all slots filled                                  | sent and emptied at once, so a double tap on OK sends one code |
| OK with fewer, a digit too many                           | nothing                                                        |
| close, reopen, any change of the status of the connection | empty, not red                                                 |

- **Own screen**: `screenOf` returns `keypad` for `screen: 'pad'` with a keypad in the close-up. `showScreen` then gives the 400 ms pause (`inert`) at opening, closing and when somebody else opens the safe. `move`,
  `pressAction` and `pressMagnifier` work only on the screen `pad`, so they send nothing. `closeCloseUp` uses the same check today, so it must be allowed on `keypad`, too.
- **Keys of a computer** (`keypadKeyOf` in `padKeys.ts`): 0–9 also from the numeric block, Backspace = C, Enter = OK, Escape = close. Arrows and Space are swallowed, or Space would click the focused button. Enter belongs to a
  focused button with `data-keeps-enter` (language, „Zamknij”). Repeats, modifiers and the first 400 ms are ignored, as on the pad.
- **Layout, 360×640** (_measured_, both languages, with the sentence of the Keen Ear and the error): section 312×532 at y 84; „Zamknij” 56 high; lines 16 px; slots 52×60; a place of 22 px that is always there for the error; keys **90.7×56**,
  the first row at y 358, the last one ends at 606. 35 px are free, the page is exactly 360×640, and the keys do not move when the error comes. Six slots shrink to 41 px (calculated).
- **End** (_measured_): golden card over the whole section, „Zagraj jeszcze raz” at y 364–429 (64 high). Action was at y 516–616, so they cannot overlap. The sentence for the others with the widest name (12 × W) takes 3 lines and fits.
- `card[data-open]` colors the open door gold. The messages of 4 seconds are hidden while the keypad is open; „Klik!…” comes together with the pad.

### The TV

- `Shape` gets an optional `alpha` (light on the floor). Open shapes, converted from the design: inside of the safe `#0c121a`, dot 5 px at height 40; doorway `#f5cb70`, the same with 0.3 on the floor up to y = 1.3, lamp `#56d57b`.
  The parser allows `openWhen` only for `OPENING_LOOKS = ['safe', 'door']` in `objects.ts`; a test of the TV checks that exactly these have another shape when open.
- `RoomScene` draws the furniture again when `sameFurniture(drawn, view)` is false: another room or another `open`. Elves and their slides stay.
- _Measured_ pixels, with an elf on (6, 0):

  | Part of the canvas        | Color     | Closed | Open |
  | ------------------------- | --------- | ------ | ---- |
  | safe, (900, 320) 64×110   | `#0c121a` | 0      | 1675 |
  | doorway, (862, 250) 40×70 | `#905a33` | 990    | 0    |
  | doorway, (862, 250) 40×70 | `#f5cb70` | 0      | 1823 |
  | lamp, (892, 238) 24×24    | `#e64343` | 76     | 0    |
  | lamp, (892, 238) 24×24    | `#56d57b` | 0      | 76   |

- **Room complete** is drawn by `RoomScene` over the room, not by another scene, so the room stays in the background without being drawn twice. `RoomView.done` has the finished texts; `doneLayout.ts` (pure) places them.
  Dark layer `#020511` with 0.72 over the room and the strip; language label and status on top of it. _Measured_ widths at 24 and 60 px: titles 577 (pl) and 762 (en), the sentence with the host „WWWWWWWWWWWW 2”
  695 and 622. The card may have 1008 px of text; a longer title goes down to 52 and 44 px.

## Files

| File                                                                                                                 | Change                                                 |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `src/shared/rooms/keypad.ts`; `src/shared/game/openCloseUp.ts`, `playAgain.ts`                                       | new                                                    |
| `src/shared/rooms/closeUps.ts`, `objects.ts`, `rules.ts`, `placedRoom.ts`                                            | change – fields, effects, checks, open and last        |
| `src/shared/game/gameState.ts`, `reduceGame.ts`, `push.ts`, `phoneView.ts`, `tvView.ts`; `src/shared/lobby/lobby.ts` | change – time, keypad, the end, views, `reopenLobby`   |
| `src/shared/protocol.ts`, `src/shared/index.ts`, `src/server/hub.ts`                                                 | change – two messages, new fields, `performance.now()` |
| `content/rooms/packing-room-v1.json`                                                                                 | change – safe and door                                 |
| `src/client/phone/keypad.ts`, `keypadScreen.ts`                                                                      | new                                                    |
| `src/client/phone/phoneModel.ts`, `phoneSession.ts`, `phoneScreens.ts`, `padKeys.ts`, `card.ts`, `strings.ts`        | change – digits, screens `keypad` and `done`, texts    |
| `src/client/phone/main.ts`, `index.html`, `styles.css`                                                               | change – two sections, keys                            |
| `src/client/tv/doneView.ts`, `doneLayout.ts`                                                                         | new                                                    |
| `src/client/tv/objectShapes.ts`, `roomShapes.ts`, `roomView.ts`, `RoomScene.ts`, `mirror.ts`, `strings.ts`           | change – open shapes, the end                          |
| `src/server/safe.test.ts`, `tests/e2e/safe.spec.ts`                                                                  | new                                                    |
| `tests/tooling/translationCheck.ts`                                                                                  | change – `C` and `OK` on `SAME_IN_BOTH`                |
| `PROTOCOL.md`, `ARCHITECTURE.md`, `GDD.md`, `BACKLOG.md`; READMEs of rooms, server, phone, TV and E2E                | change – step 16                                       |

### Existing tests that change

_Measured_: with the whole shared part, server and new room file, and only the literals and calls adapted, 35 of 1490 unit tests failed, all because of the new fields or the texts of the spec:

| Test                                                                                                                             | Change                                                                                  | Step |
| -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ---- |
| `closeUps`, `room` tests that read a whole close-up or object; `RoomObject` literals in `floor`, `gameState`, `reduceGame` tests | `keypad: null`, `openWhen: null`, `lastWhen: null`                                      | 1    |
| `placedRoom.test.ts` (5 cases); calls of `roomNow` in `floor`, `reduceGame`, `objectShapes`, `rooms` and `packing-room-v1` tests | `{ movedTiles, flags: [] }`; `isOpen`, `isLast: false`                                  | 2    |
| `GameState` literals; calls of `gameAfterLobbyChange` and `reduceGame` in `src/shared/game` and `content/rooms`                  | `startedAt`, `completed: null`, a time as the last argument; `wrongCodes: {}` in step 4 | 3, 4 |
| `card-layout.spec.ts` `longestMessage`                                                                                           | takes the texts of `message` and `push` only, because not every effect has one now      | 3    |
| `phoneView`, `tvView`, `protocol`, `roomView`, `objectShapes`, `phoneModel`, `phoneScreens`, `phoneSession` tests; `FURNITURE`   | `open: false`, `keypad: null` in exact values                                           | 5    |
| `roomView.test.ts` exact `RoomView`                                                                                              | `done: null`                                                                            | 14   |
| `packing-room-v1.test.ts` "has a locked door, and next to it a locked safe…", `CLOSE_UPS.safe`                                   | the texts of the spec; Action opens the close-up instead of a message                   | 8    |
| `packing-room-v1.test.ts` "the four digits of the safe" (two cases)                                                              | go on to the end of the room                                                            | 8    |
| `rooms.test.ts` (70 characters), `close-up.spec.ts` (`dist/`)                                                                    | also read `keypad.message` and, for `dist/`, the title of the end and the quoted code   | 8    |
| `phoneModel.test.ts`, exact initial model                                                                                        | the empty entry                                                                         | 10   |
| `card-layout.spec.ts` "…and the buttons never move"                                                                              | close-ups with a keypad are measured by a test of their own; nothing else is left out   | 11   |

The last row and the texts of the closed safe are the only expectations that are **narrowed**, as the spec allows. The others get the new fields and stay exact.

## Steps

Each step: test first (red), then code (green), `npm run check`, tick the box, commit. The E2E tests run after steps 6, 8 and 11–15, never at the same time as anything else (see Risks).

### Shared

- [x] 1. **Keypads and opening in the room file** — tests: `keypad.test.ts` (new): `isDigits` for `0`, `0719`, 6 digits, and not for an empty text, 7 digits, a letter, a space, a number, other digits of Unicode.
      `closeUps.test.ts`, `room.test.ts`, `roomFile.test.ts`: the rows of "Checks of the room file" marked 1; a flag set by a keypad is good for conditions, `openWhen` and `lastWhen`.
      Code: `keypad.ts`, `closeUps.ts`, `objects.ts`. Nothing uses the fields yet, and no room has them.
      Commit `feat(011): keypads and opening objects in the room file`.
- [x] 2. **Open and last objects** — tests: `placedRoom.test.ts`: `isOpen` and `isLast` with and without the flag; the list keeps the order of the file; both searches take the second object once the first one is last, and still take the
      last one where it is alone (15); two last ones keep their order; a covered one is still passed over.
      Code: `placedRoom.ts` and the callers of `roomNow`.
      Commit `feat(011): objects open and go last by a flag`.
- [x] 3. **Time and the end** — tests: `rules.test.ts`: `completeRoom`, with the rows marked 3. `gameState.test.ts`: `startedAt` is the time of Start and no later change of the lobby moves it; same object back when nothing changed. `reduceGame.test.ts`,
      in a room of the test: `completeRoom` at 161 999 ms gives this `durationMs` (19), empties messages and close-ups; afterwards `move`, `action`, `inspect`, `closePanel` of both players give the same object (21), a stranger `notAllowed`.
      Code: `rules.ts`, `gameState.ts`, `reduceGame.ts`, `hub.ts` (passes the time).
      Commit `feat(011): an effect completes the room`.
- [x] 4. **The keypad on the server** — tests: `reduceGame.test.ts` with a **present** that has a keypad `071` (33): `showCloseUp` opens the close-up, twice = the same object; wrong, the same wrong one again, a too short one: 1, 2, 3, no flag (4); the number starts again after
      closing and opening; right: flag, message, close-up still open; a player without an open keypad, and one whose safe was just opened by another: the same object (14); two players count separately; a code after the end gives the same object (21). `rules.test.ts`,
      `room.test.ts`: rows marked 4. `protocol.test.ts`: `keypad` accepted and refused, the reason without the digits.
      Code: `openCloseUp.ts`, `rules.ts`, `objects.ts`, `gameState.ts`, `reduceGame.ts`, `protocol.ts`, the case in `hub.ts`.
      Commit `feat(011): the server checks the code`.
- [x] 5. **Views of the keypad and of open objects** — tests: `phoneView.test.ts`: length and number; with every flag, elf and wrong code the code is not in the text of the view; the sentence of the Keen Ear only for this elf, and for everybody when nobody plays her (12); `open` after the flag. `tvView.test.ts`: `open`; nothing of the keypad. `protocol.test.ts`: accepts and refuses each new field, extra fields (a `code`!) are dropped.
      Code: `phoneView.ts`, `tvView.ts`, `protocol.ts`; `testPlayers.ts` and the literals of the client tests.
      Commit `feat(011): views know keypads and open objects`.
- [x] 6. **Views of the end** — tests: `phoneView.test.ts`: `done` for everybody, also back from a nap, without toast, nearby and close-up. `tvView.test.ts`: `roomDone`, 161 999 ms → 161, host and no host, players also when napping (20). `protocol.test.ts`.
      Code: `phoneView.ts`, `tvView.ts`, `protocol.ts`. `Record<PhoneScreen, …>` in `main.ts` does not compile without a section, so `index.html`, `strings.ts` and `main.ts` get `done` with „Brawo, elfy!” and „Spójrz na telewizor.” already here, plain. The TV still
      shows the room.
      Commit `feat(011): views of a completed room`.
- [x] 7. **Play again** — tests: `lobby.test.ts`: `reopenLobby` keeps ids, names, elves and order; a seat absent for 50 s waits 60 more, not 10, and ends at exactly 60 000 ms; a return before that gives the same id, name and elf (27). `playAgain.test.ts` (new): host yes; another player, a stranger, a game that is on, no
      game: `notAllowed`; the next player after the host is gone yes. `gameState.test.ts`: Start after it has no flags, moved tiles, wrong codes, and `startedAt` is new (26). `protocol.test.ts`.
      Code: `lobby.ts`, `playAgain.ts`, `protocol.ts`, `hub.ts`.
      Commit `feat(011): the host can play again`.
- [x] 8. **The Packing Room** — tests: `packing-room-v1.test.ts`: the new texts for all elves, closed and open; (6, 0) safe → door, (7, 1) always the safe, (5, 0) „Zamknięte na klucz.” and not completed (1, 15, 16). The playthroughs of S-09 go on (29): with six elves the Keen Ear
      steps `ne` from the start to (6, 0); with two she goes `se ne` from (5, 1) to (6, 0). Action, the code **joined from the found digits by their places**, then Action (or `nw` to (5, 0) and Action) → completed. _Measured_, both work.
      `rooms.test.ts`: the digits of all close-ups in order are the code of every keypad (31); for all 57 choices and 45 tiles of the crate somebody reaches the safe, types the code and then reaches the door (30). _Measured_ only: for each of the 45 tiles there is a free tile next to the safe and one next to the door; with the
      crate on (7, 1) only (6, 0) is left for the safe. The way there and the 57 choices are not measured.
      Code: the JSON; the changed tests of step 8. Until step 10 the phone shows the keypad as a card without keys, then an empty screen until step 11.
      Commit `feat(011): the safe and the door of the packing room`.

### Server

- [x] 9. **Over a real connection** — tests, `safe.test.ts` (new), Ola = Keen Ear, Kuba = Handyman, two TVs: the keypad only on Ola's phone (1); wrong twice → two views, nothing to the others (4); the right one → every screen, `open` on both TVs (13); Kuba's
      keypad at (7, 1) changes and his late code gets no answer (14); a phone that returns has no keypad (9); a TV and a phone opened later (17); the end on all screens within a second (18) and the same `seconds` after a reload (22), at most the
      time that the test itself measured; `playAgain` refused for Kuba, a stranger and before the end, accepted from Ola; the lobby with the same code, names and elves (23, 25); the second game starts fresh and its time is shorter (26).
      Raw frames of the whole course, without the tokens: no `4719`, no typed wrong code, and no `keypad` with a field other than `length` and `wrongCodes`, on any screen (8).
      Code: none expected, so check that the tests can fail: send the whole `keypad` in `phoneView`, and drop `wrongCodes`, for a moment.
      Commit `test(011): the safe over a websocket`.

### Clients

- [x] 10. **Digits on the phone, without a screen** — tests: `keypad.test.ts` of the phone: every row of the table above (2–5). `padKeys.test.ts`: `keypadKeyOf` (11). `phoneModel.test.ts`: `keypad` screen only with a keypad; arrows, Action and Magnifier send nothing there, but `closeCloseUp` sends `closePanel` (6); disconnected and
      joining again: no key changes anything; after the return closed (9). `phoneSession.test.ts`: OK without a connection is not sent later.
      Code: `keypad.ts`, `padKeys.ts`, `phoneModel.ts`, `phoneSession.ts`, an empty section `keypad` for the same reason as in step 6.
      Commit `feat(011): the phone collects the digits`.
- [x] 11. **The keypad screen** — tests, `safe.spec.ts` (new), Ola (Keen Ear, `ne` = safe) and Kuba (Handyman, `ne se ne ne` = (7, 1)): tap and read the slots, fifth digit, C, inactive OK (2, 3); wrong twice (4); language (5); close and reopen (6);
      two phones with different digits (7); quick second tap on Action and at once after „Zamknij” (10); all keys, also with the focus on the two buttons and Space on a focused key (11); keys look inactive offline (9).
      `card-layout.spec.ts`: keypads of all room files and one with 6 digits, both languages, with and without the error: sizes of (34), keys on the same places.
      Code: `keypadScreen.ts`, `main.ts`, `index.html`, `styles.css`, `strings.ts`, `translationCheck.ts`.
      Commit `feat(011): keypad on the phone`.
- [x] 12. **The end and the golden door on the phone** — tests, `card-layout.spec.ts` with the fake server: `done` for the host and for the others, longest name, both languages (34); the button does not touch the place of Action, measured on the pad before (28). `safe.spec.ts`: colors of the
      cards „Sejf otwarty” and „Drzwi otwarte”; the button only for the host, and for the next one when the host's page closes (24).
      Code: `main.ts`, `index.html`, `styles.css`, `card.ts`, `phoneModel.ts`, `phoneSession.ts`, `strings.ts`.
      Commit `feat(011): end screen on the phone`.
- [x] 13. **Open safe and door on the TV** — tests: `objectShapes.test.ts`: exactly `OPENING_LOOKS` have other shapes when open; an open object stays in its columns and on the screen. `roomView.test.ts`: `sameFurniture`. `safe.spec.ts`: the pixels of the table, with limits well below the measured
      numbers, again after a reload of the TV (13, 17).
      Code: `roomShapes.ts`, `objectShapes.ts`, `roomView.ts`, `RoomScene.ts`, `mirror.ts` (`data-open`).
      Commit `feat(011): open safe and door on the tv`.
- [x] 14. **"Room complete" on the TV** — tests: `doneView.test.ts` (new): `00:00`, `02:41`, `75:30` (19); 2, 4, 5 and 6 elves in both languages (20); no sentence without a host. `doneLayout.test.ts` (new): with letters 0.6 of their size wide (_measured_ at most 0.54) and the longest name, 2 and 6
      dots: everything inside the card, lines apart, card on the screen, texts at least 24 px; with 0.75 the title gets smaller and fits (35). `roomView.test.ts`: `sameTexts` notices the end and a new host. `safe.spec.ts`: pixels of the cream card and of two dots.
      Code: `doneView.ts`, `doneLayout.ts`, `roomView.ts`, `RoomScene.ts`, `mirror.ts`, `strings.ts`.
      Commit `feat(011): room complete on the tv`.

### E2E and documents

- [x] 15. **A whole evening** — test, `safe.spec.ts`, 1 TV and 2 phones: find the four digits with the Handyman and the Keen Ear, type them, both screens open, Action at the door → TV and both phones within a second (18), „2 elfy”, reload of the TV (22), play again (23), other elf for
      Kuba, second Start with the safe closed (26). Then all E2E tests twice in a row.
      Commit `test(011): two players complete the room twice`.
- [x] 16. **Documents** — check: `npm run check`; the example in the README of the rooms goes through the parser.
      `PROTOCOL.md`: both messages, checks, new fields, `roomDone`, "who gets what". `ARCHITECTURE.md`: signatures with `now`, effects, `lastWhen`, the way back to the lobby. `GDD.md`: section 2 (keypad with Action, keys), section 3 (a game also ends when the room is complete).
      `content/rooms/README.md`: fields, effects, all checks. READMEs of server, phone, TV and E2E. `BACKLOG.md`: status.
      Commit `docs(011): safe, door and room complete`.

## Criteria → steps and tests

| Criterion                    | Steps        | Automatic test                                                                  | Only in the playtest      |
| ---------------------------- | ------------ | ------------------------------------------------------------------------------- | ------------------------- |
| 1. Magnifier and Action open | 4, 8, 9, 11  | `reduceGame.test.ts`, `packing-room-v1.test.ts`, `safe.test.ts`, `safe.spec.ts` | –                         |
| 2. Digits, fifth, C          | 10, 11       | `keypad.test.ts` (phone), `safe.spec.ts`                                        | –                         |
| 3. OK with fewer             | 10, 11       | `keypad.test.ts` (phone), `safe.spec.ts`                                        | –                         |
| 4. Wrong code, twice         | 4, 9–11      | `reduceGame.test.ts`, `safe.test.ts`, `keypad.test.ts` (phone), `safe.spec.ts`  | is the message clear      |
| 5. Digits stay               | 10, 11       | `keypad.test.ts` (phone), `safe.spec.ts` (language)                             | –                         |
| 6. Close and reopen          | 10, 11       | `safe.spec.ts`                                                                  | –                         |
| 7. Own digits                | 11           | `safe.spec.ts`                                                                  | –                         |
| 8. Code never sent           | 5, 9         | `phoneView.test.ts`, `safe.test.ts` (raw frames)                                | –                         |
| 9. Lost connection           | 9–11         | `phoneModel.test.ts`, `phoneSession.test.ts`, `safe.test.ts`, `safe.spec.ts`    | Wi-Fi off on a real phone |
| 10. 400 ms                   | 11           | `safe.spec.ts`                                                                  | –                         |
| 11. Computer keys            | 10, 11       | `padKeys.test.ts`, `safe.spec.ts`                                               | –                         |
| 12. Keen Ear                 | 5, 8         | `phoneView.test.ts`, `packing-room-v1.test.ts`                                  | –                         |
| 13. Right code               | 4, 9, 11, 13 | `reduceGame.test.ts`, `safe.test.ts`, `safe.spec.ts` (pixels)                   | seen from the sofa        |
| 14. Keypad of another phone  | 4, 9         | `reduceGame.test.ts`, `safe.test.ts`                                            | –                         |
| 15. Order at (6, 0)          | 2, 8         | `placedRoom.test.ts`, `packing-room-v1.test.ts`                                 | –                         |
| 16. Closed door              | 8            | `packing-room-v1.test.ts`                                                       | –                         |
| 17. Reload, still open       | 9, 13        | `safe.test.ts`, `safe.spec.ts`                                                  | –                         |
| 18. End for everybody        | 3, 6, 9, 15  | `reduceGame.test.ts`, `safe.test.ts`, `safe.spec.ts`                            | do they cheer             |
| 19. Time                     | 3, 6, 14     | `reduceGame.test.ts`, `tvView.test.ts`, `doneView.test.ts`                      | –                         |
| 20. Number and dots          | 6, 14        | `tvView.test.ts`, `doneView.test.ts`, `safe.spec.ts`                            | –                         |
| 21. Late requests            | 3, 4         | `reduceGame.test.ts`                                                            | –                         |
| 22. Same end after reload    | 9, 15        | `safe.test.ts`, `safe.spec.ts`                                                  | –                         |
| 23. Play again               | 7, 9, 15     | `lobby.test.ts`, `safe.test.ts`, `safe.spec.ts`                                 | –                         |
| 24. Not the host             | 7, 12        | `playAgain.test.ts`, `safe.spec.ts`                                             | –                         |
| 25. Refused requests         | 7, 9         | `playAgain.test.ts`, `safe.test.ts`                                             | –                         |
| 26. Second game              | 7, 9, 15     | `gameState.test.ts`, `safe.test.ts`, `safe.spec.ts`                             | –                         |
| 27. Napping at the button    | 7            | `lobby.test.ts`                                                                 | –                         |
| 28. Button and Action        | 12           | `card-layout.spec.ts`, 360×640                                                  | –                         |
| 29. Playthrough              | 8            | `packing-room-v1.test.ts`, six elves and two                                    | with the family           |
| 30. All choices, all tiles   | 8            | `rooms.test.ts`                                                                 | –                         |
| 31. Digits are the code      | 8            | `rooms.test.ts`                                                                 | –                         |
| 32. Mistakes in the file     | 1, 3, 4      | see the next table                                                              | –                         |
| 33. Another object, 3 digits | 4            | `reduceGame.test.ts`                                                            | –                         |
| 34. Phone 360×640            | 11, 12       | `card-layout.spec.ts`                                                           | fonts of real phones      |
| 35. Card on the TV           | 14           | `doneLayout.test.ts`                                                            | fonts of the laptop       |

### Checks of the room file

| Step | Mistake                                                   | Where it is checked     | Test               | Error (wording of the prototype)                                           |
| ---- | --------------------------------------------------------- | ----------------------- | ------------------ | -------------------------------------------------------------------------- |
| 1    | code empty, 7 digits, with a letter, a number, missing    | `readKeypad`            | `closeUps.test.ts` | `closeUps[0].keypad.code must be a text of 1 to 6 digits`                  |
| 1    | keypad with a digit; with a helper                        | `readCloseUp`           | `closeUps.test.ts` | `closeUps[0].keypad cannot be together with digit`                         |
| 1    | keypad without `flag`                                     | `readKeypad`            | `closeUps.test.ts` | `closeUps[0].keypad.flag must be a text that is not empty`                 |
| 1    | keypad without `message`, without Polish or English       | `readKeypad`            | `closeUps.test.ts` | `closeUps[0].keypad.message: "en" is missing`                              |
| 1    | `openWhen` (and `lastWhen`) with a flag that nothing sets | `refuseFlagsNobodySets` | `room.test.ts`     | `objects[6].openWhen: no effect in the room sets the flag "x"`             |
| 1    | `openWhen` for a look without an open shape               | `readObject`            | `room.test.ts`     | `objects[1].openWhen is only for the looks safe, door`                     |
| 3    | `completeRoom` without a title, without Polish or English | `readEffect`            | `rules.test.ts`    | `rules[0].effects[0].title: "en" is missing`                               |
| 1–4  | an unknown field of a keypad, an object, the new effects  | `readFields`            | all three          | `closeUps[0].keypad.flags is not a known field`                            |
| 4    | `showCloseUp` at an object without close-ups (added here) | `readObject`            | `room.test.ts`     | `objects[1].closeUps is missing, but rules[0].effects[0] shows a close-up` |

`roomFile.test.ts` checks once that the error of a keypad also names the file.

## Risks and questions

**Risks**

- **Secrets.** The room in memory now has the code. The danger is a view that copies a whole close-up; `CloseUpView` has its own `keypad` type with other fields, but TypeScript does not refuse extra ones, so the tests of steps 5 and 9 matter. The code is also in the
  repository and in the JSON, which no client imports outside tests.
- **`performance.now()` and saving (S-25).** `startedAt` means nothing after a restart of the server. A save must store the time that has passed, not `startedAt`.
- **Long steps.** 8 and 11 are the biggest. If 11 grows, the computer keys become a commit of their own.
- **A digit typed in the moment between OK and the answer** is lost when the code was wrong. On the home network this is a few milliseconds.
- **E2E is sensitive to load.** _Measured_: of the 52 existing tests 50 passed on the prototype; two of `close-up.spec.ts` ran out of time while another browser script was running next to them. Run again alone, that whole file passed (6 of 6). Run nothing next to E2E.
  For this run `card-layout.spec.ts` already had the changes of steps 3 and 11.
- **Only Chromium, only the fonts of this laptop** were measured. 35 px on the phone and 246 px on the TV are the reserve for wider ones.

**Readings of the spec.** Nothing contradicts the code so badly that it cannot be done. Two places need a reading:

- "After that nothing in the room changes any more" – read as: nothing a **player does** changes it. An elf whose phone falls asleep still disappears from the darkened room behind the card, as always, because `tile: null` means absent. Its dot and the number of elves stay.
- The "System impact" lists fewer fields than the look needs: see `open` and `hostId` under Protocol.

**Questions, answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz**

- [x] **1. Where is the title of the end screen: in the room or in the effect?** In the effect `completeRoom`. Later: small, one field.
- [x] **2. The code is written twice in the room file, for the Keen Ear and for the others. Lines with conditions instead?** Twice, guarded by a test. Conditions for single lines would be a new idea in the format for one sentence. Later: small.
- [x] **3. Are the digits emptied at OK or at the answer?** At OK: a double tap then sends one code, without a "waiting" state. Later: one line.
- [x] **4. Is the keypad a screen of the server (`screen: 'keypad'`, as in the draft of the protocol) or of the phone?** Of the phone. The server already says it with `closeUp.keypad`; a second field could disagree with it. Later: small.
- [x] **5. More checks than in the list of the spec?** Two: `lastWhen` with an unknown flag, and `showCloseUp` without close-ups (the TV would show a magnifier over nothing). Later: none.
- [x] **6. Do elves disappear from the background of the end screen when phones fall asleep?** Yes, see above. Freezing them would need a second meaning of `tile` in `tvView`. Later: medium.
- [x] **7. Does "Room complete" get its own Phaser scene?** No, it is a layer in `RoomScene`. The route to the sleigh (S-27) will be a scene. Later: small.

## ADR

Needed? No. ADR 0003 covers the code checked on the server and time as an argument, ADR 0004 new fields and effects with a spec and a test. `playAgain` is a new message, but changes no rule of the protocol, and there is no new dependency.

## Deviations

- **E2E runs**: one full run after step 8 (52 of 52), none after step 6. After step 15 the first runs were not green: 1, 3 and 1 failed tests. Then came one green run, a small change of a test, and two green runs in a row (62 of 62) on the final code.
  - Three of the five failures were in existing tests of `return.spec.ts`, all at the same place: a phone page is closed and the TV must show it within 1 s. In the one trace I read, the page had closed 1.1 s earlier and the TV did not know it yet. Alone, the two tests tried passed
    16 of 16 times on the code before this story and 32 of 32 on the present one, so they were not changed.
  - Two were races in the new `safe.spec.ts`, now fixed: the second tap is made by the page itself at the moment of the change, and the test of the golden door waits until the close-up of the safe is gone.
- **Effects after `completeRoom`** in the same rule are not applied. The README of the rooms says to put it last.
- **An absent player after the end**: a late request of an elf without a tile gets no error, like every other late request.
- **`phoneScreens.ts`** takes only the fields it needs (`Pick`), because the end screen came before its buttons.
- **`countAllPixels` in `pages.ts`** is new: many colors from one screenshot. One screenshot for each color passed the limit of 30 s. The two tests of `safe.spec.ts` with pixels and the whole evening have a limit of 90 s, as `room.spec.ts` has.
- **The heading of the card on the TV** is „Pokój ukończony” as in the spec, without the capitals and wide letters of the design.
- **`Numpad` keys** are only in the unit test: Playwright presses them without Num Lock.
- **After the reviews** (cause of the failures in `return.spec.ts`, graphics card in the E2E tests, tolerance in `changedPixels`, ESLint skips `.night/`): see "Fixes" in the [review](../reviews/011-safe-and-room-complete.md).
