# Plan 027. Graphics and HUD

- Spec: `docs/specs/027-graphics-and-hud.md` (story S-11)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Branch: `night/2026-12-20` (night mode, rule 1; otherwise `feat/027-graphics-and-hud`)

## Approach

The server adds three public facts to the view of the TV: the number and the name of the room, and how long it has been open. It sends them only together with a real change. The TV turns the time into a moment on its own clock and counts on from there, so a second costs no message and no new view.
The decorations are ordinary shapes in the two layers that exist: those of the wall belong to the wall, those of an object belong to the object. So light, covering and sliding need no new rule.

_Measured_ means: run on 2026-12-20 on the development computer in a throwaway copy of the repo, in which the whole story was built roughly (Node 22, Chromium). Everything else is read from the code, calculated or expected.

### The view

```ts
// src/shared/game/tvView.ts; `protocol.ts` validates it
/** The room of the view. `TvRoom` (id, cols, rows, tileWidth) stays for the shapes, which also draw a parsed `Room`. */
export interface TvOpenRoom extends TvRoom {
  /** The place on the list of the adventure, from 1. */
  readonly number: number;
  readonly name: LocalizedText;
}
// scene 'room' and 'roomDone': `room: TvOpenRoom`
// scene 'room' only: whole milliseconds since the opening, at the moment of sending
readonly elapsedMs: number;
// TvObject, left out when the room file has none
readonly decor?: ObjectDecor;

// src/shared/rooms/adventure.ts
export function placeOf(adventure: Adventure, id: string): { number: number; name: LocalizedText };

// also src/shared/game/tvView.ts
export interface TvRoomInfo {
  readonly number: number;
  readonly name: LocalizedText;
  readonly now: number;
  readonly hasNextRoom?: boolean; // default false, as today
  readonly saved?: boolean; // default false, as today
}
export function viewForTv(game: GameState, lobby: LobbyState, room: Room, info: TvRoomInfo): TvRoomView;
```

- `elapsedMs = Math.max(0, Math.floor(now - game.startedAt))`. `now` is an argument, so `viewForTv` stays pure. `GameState` and `reduceGame` do not change and know nothing of this time.
- `roomDone` has no `elapsedMs`: its `seconds` are already the time of the card.
- `number` and `name` are only of the open room, so the promise about later rooms holds.
- `parseServerMessage` refuses a `number` that is not a whole number from 1, an `elapsedMs` that is not one from 0, a `name` without both languages, and a `decor` that does not fit the look. `v` stays `0`.

### Who has which clock

| Where                    | Clock                              | Rule                                                                                     |
| ------------------------ | ---------------------------------- | ---------------------------------------------------------------------------------------- |
| `GameState.startedAt`    | `performance.now()` of the server  | as today                                                                                 |
| `Hub.tvMessage(now)`     | one `now` for each change          | the caller reads the clock once and passes it down                                       |
| `TvModel.openedAt`       | `performance.now()` of the TV page | `now - elapsedMs` when a view arrives; the two clocks are never compared with each other |
| `RoomScene.update(time)` | `performance.now()` of the TV page | shows `floor((now - openedAt) / 1000)`; not the frame time of Phaser                     |

**A view that differs only in the time is not sent.** `changeGame` compares the view before and after as texts, as today, but makes **both with the same `now`**. The same room then has the same `elapsedMs` on both sides, and the comparison sees only real changes. Nothing has to be cut out of the view. `tick()` sends nothing as long as `changeGame` sees no change. `addTv` and `updateLobby` send always, as today, with the clock of now.

**Never back, and fresh in a new room.** For a view of scene `room` the model computes `candidate = now - elapsedMs`:

| Before this view                  | `openedAt`                      | Why                                                                                 |
| --------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------- |
| scene `room` with the same id     | `Math.min(openedAt, candidate)` | a late view has a later candidate and is ignored, so the timer never goes back      |
| another room, map, lobby, nothing | `candidate`                     | `00:00` in the next room, also when the same room is played again, and after reload |
| now `roomDone`, map or lobby      | `null`                          | a finished room shows `seconds` of the server                                       |

A message is never early, so the TV is never ahead of the server, and the smallest candidate is the most exact one.

**While the connection is lost** nothing changes in this rule: `openedAt` stays, the timer goes on, and the first view after the return corrects it if it can. A tab in the background is right at its first frame, because nothing is added up.

```ts
// src/client/tv/hudView.ts (new, pure)
export type RoomClock = { readonly openedAt: number } | { readonly seconds: number };
export interface HudView {
  readonly number: string;
  readonly name: string;
  readonly safe: { readonly text: string; readonly open: boolean } | null;
}
export function hudView(view: TvRoomView, language: Language): HudView;
export function clockSeconds(clock: RoomClock, now: number): number;
```

`RoomView` gets `hud` and `clock`. The safe is the first object with the look `safe`; its state is the `open` of the view. The time text is `timeText` of `doneView.ts`, which already writes `75:03`.

### The HUD on the screen

`src/client/tv/hudLayout.ts` (new, pure, gets a function that measures). _Measured_ widths in Chromium with the fonts of the game:

| Part     | Place                                                                         | Widest content                                                           |
| -------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Number   | x 40, middle y 40, Rubik 24, `palette.gold`                                   | "Room 10", 96 px                                                         |
| Name     | x 40, middle y 72, Fredoka 36, `fitName` with sizes 36, 34 … 24               | "Gingerbread Kitchen", 333 px; „Piernikowa kuchnia” 309 px. Limit 336 px |
| Timer    | right edge 1240, middle y 60, pill 137×52 (x 1103–1240)                       | `75:03`; from 100 minutes on 158 px                                      |
| Safe     | right edge 12 px left of the timer, middle y 60, height 36 (y 42–78), dot r 7 | „Sejf zamknięty”, 165 px of text                                         |
| Language | right edge 1240, top 92, only in a room                                       | "English · L", 115 px                                                    |

- **The name is 36 px and has 336 px**, not 345: the letters go below their line, and the wall of the 14×10 rooms passes there. The widest name ends about 8 px (calculated) from the wall.
- **Connection lost.** _Measured_: the longest status gives a pill from x 316 to 964. It would cover a part of the safe (from x 865) and of the long names (up to x 373). While there is a status, number, name and safe are not visible; timer and label stay, 139 px away.
- **The safe is 36 px high, so it ends at y 78.** `room.spec.ts` checks that `L` changes nothing in the part of the screen from y 78 on. _Measured_: with 42 px this test failed by 109 pixels, because the pill gets another width. With 36 px the check can stay as it is (calculated).
- The pictures of every room in both languages had no part of the HUD on a wall or on furniture.

**Digits that stand still.** _Measured_ at 36 px: the digits of Fredoka are **not** equally wide, from 13.8 px („1”) to 20.8 px („2”); `11:11` has 63 px, `00:00` 91 px. So every character has its own text object, centered in a cell of 21 px (colon 9 px). The pill is 22 + 4 × 21 + 9 + 22 = 137 px.

**What is drawn in a second.** `RoomScene` gets two containers between `lines` and `texts`: `hud` (number, name, safe) and `timer`. They lie under `texts`, so the dark layer of the card covers them (criterion 6), and above `darkness`, so a dark room does not change them (criterion 11).

- `update()` makes the text of the time and compares it with the one on the screen. Equal, so in almost every frame: nothing happens. Different: only the cells with another digit get `setText`.
- `refresh()`, the model and the other containers take no part. `hud` is drawn again only when `HudView`, the status or the scale of the picture changes.
- The whole `timer` is built again only when the number of characters or the scale changes.
- `create()` resets the fields of both, as for the others, because Phaser uses a scene again.

**The mirror** (the DOM for tests and screen readers) gets `tv-room-number`, `tv-room-name`, `tv-safe` (with `data-safe`: `open` or `locked`; not `data-open`, which tests count for the objects) and `tv-timer`. The mirror is `aria-live="polite"` and is rebuilt at every `refresh()`, so `tv-timer` has `aria-live="off"` and gets its text from a callback of the scene: nothing reads out every second.

### Decorations

| Decoration             | Drawn in                                                    | So                                                                                 |
| ---------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Garland, window        | `empty`, right after the walls, in the same graphics object | under `darkness`: as dark as the wall. Under board, door, furniture and elves      |
| Baubles                | the pieces of the tree                                      | light and covering as the tree                                                     |
| Presents, note, candle | the piece of the tile they stand on (conveyor, table)       | elves in front cover them, elves behind are covered; the light is that of the tile |

All are redrawn only with the thing they belong to. No decorated object slides; if one ever does, its decoration is in its pieces and moves with it.

**`decor` in the room file.** `ObjectDecor = 'presents' | 'noteAndCandle'`, with one table `decor → look` in `src/shared/rooms/objects.ts`, read as strictly as `signs`. An unknown value, another look, or an object that is a place for items gives an error with `objects[i].decor`; the name of the file is added where it is added today. `levels.ts` gets `'decor'` in the list of fields that must be the same on every level. Only `packing-room-v1.json` uses it, twice.

**Places** (from `scene()` of the design):

- **Presents**: one on each tile of the conveyor, in the order red, green, blue, purple, at 0.25, 0.3, 0.5 and 0.3 of their tiles. A longer conveyor begins again.
- **Note** on the first tile of the table, **candle** on the last one. **Baubles**: five on the tree.
- **Window**: the frame from 2.1 to 3.9 tiles and the sill from 2 to 4 tiles after the first tile of the board, heights 44 to 132; only when the board is there and the wall is long enough.
- **Garland**: on each wall a wire at `128 - 10 · sin(π (u mod 2) / 2)`, and a bulb under it every 0.42 of a tile, in six colors.

**Bulbs that would touch something.** `wallSigns(objects)` in `src/client/tv/wallDecor.ts` (new, pure) gives polygons on the screen for the lamp of every door, the frame of the board and the round signs with their chains. It uses the same constants as `objectShapes.ts`, which are exported for it, so the two cannot differ. A bulb with less than 2 px between its edge and a polygon is left out.
The spec says "nothing of it touches", and in the design the **wire** crosses both the lamp and the board. So the wire is made of pieces of 0.25 tile, and a piece that touches is left out, too. A single piece left between two gaps is also left out: in the pictures of the copy such bits hung alone at the board and the lamp. So the numbers for the wire below are the most it can have. The signs of the valves are treated as those of the reindeer.

_Measured_, all five rooms, with bulbs of 10 corners, wire pieces of 4, and the window:

| Room             | Bulbs kept | Smallest gap of a bulb | Window to board | Corner points: wire / bulbs / window / objects | Total (limit 1200) |
| ---------------- | ---------- | ---------------------- | --------------- | ---------------------------------------------- | ------------------ |
| Packing Room     | 28 of 34   | 7.1 px                 | 32 px           | 196 / 280 / 78 / 252                           | **806**            |
| Parcel Warehouse | 51 of 56   | 2.6 px                 | 24 px           | 348 / 510 / 78 / 70                            | **1006**           |
| Reindeer Stable  | 39 of 56   | 2.6 px                 | 24 px           | 280 / 390 / 78 / 0                             | **748**            |
| Boiler Room      | 51 of 56   | 2.6 px                 | 24 px           | 348 / 510 / 78 / 0                             | **936**            |
| Santa's Bedroom  | 46 of 51   | 9.0 px                 | 24 px           | 316 / 460 / 78 / 70                            | **924**            |

`circle` in `isoBox.ts` has 14 corners. With them the warehouse would have about 1210, so it gets an optional number of corners: 10 for a bulb, 8 for a snowflake. At a radius of 3 to 4 px nobody sees this.

**Colors**, converted from the design as those in the repo, in `src/client/tv/decorColors.ts` (new):

| Part            | Colors                                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Bulbs           | `ff9b92` `ffab55` `e3c23b` `75df8f` `66cdff` `dbaaff`                                                                                      |
| Wire, window    | `1a3520`; frame `dccfbc`, glass `162e50`, snow `f0f6fc`, sill `efe3cf` and `b5a996`                                                        |
| Presents        | red as the present of today; green `009342 007b2a 37b05d 005700`; blue `0080d1 0067b7 1e9cf0 004390`; purple `915dc5 7945ab ac78e3 571f84` |
| Note, candle    | `f0ebdc d6d1c3 fffff0 b0ab9d`; `e7ddc8 cdc3af fffbe5 a79d8a`, flame `ffc039`                                                               |
| Baubles         | red `e8605b`, blue `2b99e7`, gold `palette.gold`                                                                                           |
| Dot of the safe | `e64343` locked, `56d57b` open                                                                                                             |

The baubles of the design have exactly the colors of two elves, so they are darker here. The E2E tests count elf pixels with a tolerance of 3 per channel, so the unit test asks for a difference of more than 3 in some channel, not only for "not equal".

**The shadow.** `drawElf` gets an optional shadow. Only `RoomScene` passes the one of the design, 38×18 px with 0.28; lobby, map and ending keep 34×10 with 0.3.

## Files

| File                                                                                           | Change                                         |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `src/shared/rooms/objects.ts`, `levels.ts`, `adventure.ts`                                     | change – `decor`, `placeOf`                    |
| `src/shared/game/tvView.ts`, `src/shared/protocol.ts`, `src/shared/index.ts`                   | change – the new fields                        |
| `content/rooms/packing-room-v1.json`                                                           | change – `decor` twice                         |
| `src/server/hub.ts`                                                                            | change – one `now` for each change             |
| `src/client/tv/hudView.ts`, `hudLayout.ts`, `wallDecor.ts`, `objectDecor.ts`, `decorColors.ts` | new, pure, with tests                          |
| `src/client/tv/tvModel.ts`, `roomView.ts`, `strings.ts`                                        | change – clock, HUD, three texts               |
| `src/client/tv/RoomScene.ts`, `sceneParts.ts`, `mirror.ts`, `drawElf.ts`, `main.ts`            | change – drawing; place of the label; shadow   |
| `src/client/tv/objectShapes.ts`, `isoBox.ts`                                                   | change – exported places, decorations, corners |
| `src/server/testPlayers.ts`, `tests/e2e/pages.ts`                                              | change – helpers, below                        |
| `tests/e2e/hud.spec.ts`                                                                        | new, port 3112                                 |
| Documents                                                                                      | step 12                                        |

`GameState`, `reduceGame`, `nextRoom.ts`, `savedGame.ts`, `tvMap.ts`, `roomShapes.ts`, `darkness.ts`, `LobbyScene.ts`, `FactoryScene.ts`, `EndingScene.ts` and the phone do not change.

### Existing tests that change

Found by building the fields in the copy and running everything. No test is removed, and none expects less than today.

| Step | Test                                                                                                                                                                              | Change and why                                                                                                                         |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | `FURNITURE` in `src/server/testPlayers.ts`                                                                                                                                        | `decor` on conveyor and table                                                                                                          |
| 2    | calls of `viewForTv`: `itemsInSight.test.ts`, `testBoilerRoom.ts` (content), `familyAdventure.test.ts`, `clearFlag`, `light`, `savedGame`, `tvView` tests in `src/shared/game`    | the new argument; typecheck lists them                                                                                                 |
| 2, 3 | views written by hand: `protocol.test.ts`; `doneLayout`, `doneView`, `endingView`, `feedings`, `roomView`, `tvModel` tests; `ending`, `feeding`, `fonts`, `items`, `plates` specs | the new required fields                                                                                                                |
| 2    | `ROOM` in `testPlayers.ts`; `reindeerStable`, `santasBedroom`, `warehouse` tests of the server                                                                                    | `number` and `name` in the expected room                                                                                               |
| 2    | `action.test.ts`, "gets no rules, flags or texts"                                                                                                                                 | it forbids every `"pl"` in the frames of the TV. Only the public name of the room is taken out first, and it must be exactly that name |
| 3    | `adventure` (coming back), `inspect`, `items` (reloaded TV), `levels` (phone and TV that come back) tests of the server                                                           | they compare two whole views of different moments: `withoutTime`                                                                       |
| 3    | `rawFrames` in `testPlayers.ts`                                                                                                                                                   | below                                                                                                                                  |
| 6    | `room.spec.ts` (Action changes nothing), `sharp-picture.spec.ts`, `adventure.spec.ts` (reloaded TV)                                                                               | they compare the whole picture of a room: all of it except the pill of the timer                                                       |

- **`withoutTime(view)`** checks that `elapsedMs` is a whole number from 0 and gives the view without it. Everything else is still compared.
- **`rawFrames` writes `"elapsedMs":0`.** Many tests look for a secret code such as `025` in all frames, and the digits of a time can be the same by chance. _Measured_: in three of three runs one test of the Boiler Room failed for this reason. One place for all tests means that none can become unreliable later. The real value has tests of its own (step 3), and it comes only from the clock.
- **`changedOutside(tv, before, part)`** in `pages.ts` compares the whole canvas except one part; the part is exactly the pill, 137×52 px.

## Steps

Each step: tests first and see them fail, then code, `npm run check`, tick, commit. The game can be played after every step. The minutes are the size of a step in the scale of the workflow, not a forecast.

- [x] 1. **`decor` in the room file** (45 min). Commit `feat(027): a room file can ask for decorations`.
  - `objects.test.ts`: both values on their look; an unknown one, each on another look, on a place for items, and a value that is not a text: the error names `objects[i].decor`. `levels.test.ts`: a level that changes, adds or removes it is refused. `adventureFile.test.ts`: the error names the file (16).
  - `src/server/familyAdventure.test.ts`: in the rooms of the family only the conveyor and the table of the Packing Room have `decor` (15).
  - `tvView.test.ts`, `protocol.test.ts`: the field is in the view only when it is set; a wrong one is refused.
  - Nothing is drawn yet.
- [x] 2. **The number and the name** (45 min). Commit `feat(027): the tv knows the number and the name of the room`.
  - `adventure.test.ts`: `placeOf` for every room, also on the second floor; an unknown id throws. `familyAdventure.test.ts`: every room of `content/adventure.json` gives its number and both names (1).
  - `tvView.test.ts`: both fields in `room` and `roomDone`, and nothing about other rooms. `protocol.test.ts`: 0, 1.5, a missing language are refused. `savedGame.test.ts` (shared): a game played on has the number of its room.
  - Code: `TvRoomInfo` still without `now`, which comes in step 3; the hub.
- [x] 3. **The time in the view** (60 min). Commit `feat(027): the tv gets the time since the room has opened`.
  - `tvView.test.ts`: 0, 65 000 and 65 000.9 ms; never below 0; no field with `roomDone`.
  - `src/server/roomTime.test.ts` (new), a `Hub` with fake peers and `performance.now` replaced by a clock of the test:
    - 5 s of ticks, and an action that changes nothing on the TV: no message (3);
    - a TV that comes after 65 s gets `elapsedMs` 65 000 (4); a second TV gets the same time as the first (edge case);
    - a step of an elf sends exactly one message with the time of now; the next room begins with 0.
  - The same file over a real WebSocket: 1.2 s of silence, then a new TV gets a time between 1200 ms and the time measured by the test.
  - Code: `tvView.ts`, `protocol.ts`, `tvMessage(now)` and `sendToTvs(now)` in `hub.ts`, `withoutTime`, `rawFrames`.
- [x] 4. **The clock of the TV** (45 min). Commit `feat(027): the tv counts the time by itself`.
  - `tvModel.test.ts`, with a given clock: every row of the table "never back"; views that are 0, 300 and 2000 ms late, in any order, never lower the seconds (5); a lost connection changes nothing; a fresh page with 65 000 ms shows `01:05` (4).
  - `hudView.test.ts`: the texts in both languages, every room of the family; safe locked, open, none (7); `clockSeconds` after 5 s (3), after an hour, and standing still for a finished room with the same text as the card (6).
  - `roomView.test.ts`: the new fields.
- [x] 5. **The layout of the HUD** (45 min). Commit `feat(027): places for the hud`.
  - `hudLayout.test.ts`, with the measured widths of all 20 names and all texts as a table in the test:
    - every room of the family, every name of the GDD in both languages, safe locked and open, `00:00`, `59:59` and `100:00`: no part touches another, the polygons of the walls, the furniture or the label (8). Polygons come from `roomShapes` and `objectShapes`;
    - all ten names keep 36 px; a longer one gets smaller, but not below 24 px;
    - the status in both languages and all its texts: what stays visible is not under it (9);
    - the cells of `11:11` and `20:58` are in the same places, and every digit is narrower than its cell (10).
- [x] 6. **The HUD is drawn** (60 min). Commit `feat(027): room, time and safe on the tv`.
  - First the three E2E comparisons with `changedOutside`; run them on the old code, where they must pass.
  - `fonts.spec.ts` pattern (`recordTexts`): the real browser measures the names, and they are as wide as in the table of step 5 (±1 px), so the table cannot become old.
  - Code: `RoomScene.ts`, `sceneParts.ts`, `mirror.ts`, `strings.ts`, `main.ts`. Run the E2E files of the table above, and look at the pictures of all rooms.
- [x] 7. **Decorations on objects** (45 min). Commit `feat(027): baubles, presents, a note and a candle`.
  - `objectDecor.test.ts`: four presents on a conveyor of four tiles, each in the piece of its tile; note and candle on a table of two tiles and of one; nothing without `decor`; five baubles on every tree; everything lies above the top of its object and inside its tiles.
  - The same file: every color of `decorColors.ts` against every elf color (14).
  - `objectShapes.test.ts`, `roomPictures.test.ts` keep their expectations.
- [x] 8. **The garland and the window** (60 min). Commit `feat(027): lights and a winter window on the walls`.
  - `wallDecor.test.ts`:
    - every room of the family: no bulb, piece of wire or part of the window touches a polygon of `wallSigns`, and everything is between the top of the wall and the floor (13); the number of bulbs is as in the table above, so a garland cannot vanish unnoticed;
    - `wallSigns` covers what is really drawn: every corner of the lamp, the board and the signs from `objectShapes` is inside its polygon;
    - no board, and a board too near to the end of the wall: no window;
    - corner points of all decorations, also of step 7: at most 1200 (19).
  - Code: `wallDecor.ts`, `isoBox.ts`, `RoomScene.ts` (only in `drawRoom`).
- [x] 9. **The shadow** (15 min). Commit `feat(027): a wider shadow in a room`.
  - `room.spec.ts`: a point that only the wider shadow reaches is darker than the floor. The lobby test of `elf-choice.spec.ts` stays as it is.
- [x] 10. **E2E** (60 min). Commit `test(027): the hud and the decorations with a tv and two phones`. Run the file, then the whole suite.
  - `hud.spec.ts`, port 3112, 1 TV and 2 phones, the family adventure:
    - the first two rooms have their number and name; `L` changes number, name and safe, and the timer does not go back (1, 2);
    - 5 s without an action: the timer has gone on by 5 ± 1, and the page got no frame (`page.on('websocket')`) (3);
    - the safe opens: the text, `data-safe` and the color of the dot; no pill in the second room (7).
  - The same file with the fake server of `fonts.spec.ts`:
    - the connection is lost, in both languages: number, name and safe are gone, the timer goes on (9);
    - `recordTexts` over 3 s: only single digits are drawn, and `changedOutside` is 0, also for the edge of the pill (10, 20);
    - a dark room: the pixels of the window and the garland are those of the dark, the HUD has the same pixels as in the light; after the light they are there (11, 17).
  - **Proof, not committed:** the two views of `changeGame` with two clocks → step 3 fails; `Math.min` taken away → step 4; `setText` for all cells and one text for the whole time → step 10; a bulb at the lamp kept → step 8. Write the results in the night log.
- [ ] 11. **The pictures** (30 min). Test: `npm run check` and all E2E files that count pixels.
  - Screenshots of all five rooms in both languages, and the Packing Room next to file 01 of the design (12). Corrections only of places and colors, inside the tests of steps 5, 7 and 8. Commit `fix(027): …` only if something changes.
- [ ] 12. **Documents** (45 min). Test: `npm run check`. Commit `docs(027): …`.
  - `PROTOCOL.md`: the fields; the sentence "at least once per second while a timer is running" under "Rules" is wrong from now on: the TV counts by itself. `ARCHITECTURE.md`: the signature of `viewForTv`, the two clocks, why both views of a comparison have one `now`.
  - `GDD.md` section 8, `content/rooms/README.md` (`decor`), `src/client/tv/README.md` (layers, HUD; it says today that the TV counts nothing), `tests/e2e/README.md` (port 3112, `changedOutside`), `BACKLOG.md` (S-11).

### Criteria

| Criterion                          | Step     | Test                                                         |
| ---------------------------------- | -------- | ------------------------------------------------------------ |
| 1. Number and name                 | 2, 10    | `familyAdventure.test.ts`, `hud.spec.ts`                     |
| 2. Language                        | 10       | `hud.spec.ts`                                                |
| 3. Five seconds, no message        | 3, 4, 10 | `roomTime.test.ts`, `hudView.test.ts`, `hud.spec.ts`         |
| 4. Reload after 65 s               | 3, 4     | `roomTime.test.ts`, `tvModel.test.ts`                        |
| 5. Never back, then `00:00`        | 4        | `tvModel.test.ts`                                            |
| 6. Stands still at the end         | 4        | `hudView.test.ts`                                            |
| 7. Safe                            | 4, 10    | `hudView.test.ts`, `hud.spec.ts`                             |
| 8. Nothing touches                 | 5, 6     | `hudLayout.test.ts`; the widths in the browser               |
| 9. Connection lost                 | 5, 10    | `hudLayout.test.ts`, `hud.spec.ts`                           |
| 10. Digits stand still             | 5, 10    | `hudLayout.test.ts`, `hud.spec.ts`                           |
| 11. HUD in the dark                | 10       | `hud.spec.ts`                                                |
| 12. Like the design                | 11       | screenshots, and again in the review                         |
| 13. Never at a lamp, board, sign   | 8        | `wallDecor.test.ts`                                          |
| 14. No elf color                   | 7        | `objectDecor.test.ts`                                        |
| 15. Other rooms have no `decor`    | 1        | `familyAdventure.test.ts`                                    |
| 16. Wrong `decor`                  | 1        | `objects.test.ts`, `levels.test.ts`, `adventureFile.test.ts` |
| 17. Garland and window in the dark | 10       | `hud.spec.ts`                                                |
| 18. Playthroughs                   | all      | the existing tests                                           |
| 19. 1200 corner points             | 8        | `wallDecor.test.ts`                                          |
| 20. Only the timer                 | 10       | `hud.spec.ts`                                                |
| 21. Speed on the laptop            | –        | **Bartosz**, playtest                                        |
| 22. Readable from the sofa         | –        | **Bartosz**, playtest                                        |
| 23. Nobody takes it for a clue     | –        | **Bartosz**, playtest                                        |

## Risks and questions

- **The speed on the Christmas laptop is not measured.** The decorations add at most about 1000 corner points that are drawn only with the room, and one digit a second changes. If it is still too slow, the garland is one call in `drawRoom` and can be taken out alone.
- **A digit uploads a small texture** (`setText`), at most four in a second. This is the only new work while elves walk, and what criterion 21 listens for "in the rhythm of the timer".
- **A test that searches frames for a code** must use `rawFrames`. A new test that reads the frames by another way would be unreliable; the comment at the helper says it.
- **The wall is near to the name** in the 14×10 rooms, about 8 px. A room with a longer name (S-42 to S-46) gets smaller letters by itself, and a bigger room fails in step 5's test and not on Christmas Eve.
- **An old time after a restart of the server.** If the TV page sleeps while the server is restarted and the _same_ room is opened again, it keeps the earlier moment until it is reloaded. Normally the lobby comes in between and clears it.
- **The garland has a gap** at the board, the lamp and the signs, the biggest one in the Reindeer Stable. It is a visible difference from the design, and wanted by the spec.
- **Pixel tests and new colors.** The bulbs and presents are near the elf colors by intention. Step 7 tests the distance, and step 11 runs all files that count pixels.

### Questions

Nobody could be asked during the night, so each has the smallest option that can be taken back. To be confirmed by Bartosz.

1. **May the wire of the garland pass behind the lamp and the board, as in the design?**
   - **Answer: a) no, it has gaps.** The rule says "nothing of it touches", although criterion 13 names only bulbs and the window.
   - b) only bulbs are left out. Nearer to the design. One condition in `wallDecor.ts` and its test.
2. **What does the TV do with a view that came late?**
   - **Answer: a) the smallest `openedAt` wins.** One line, never back, never ahead.
   - b) the newest one wins when the difference is over some seconds. Repairs the rare case under "Risks", but needs a threshold. One line in `tvModel.ts`.
3. **How do tests that search for secrets treat the time?**
   - **Answer: a) `rawFrames` writes 0 for it,** in one place.
   - b) the server sends whole seconds. Fewer digits, but collisions stay possible, and the timer is up to a second wrong after a reload.
4. **A room with two safes?**
   - **Answer: a) the pill shows the first one.** There is no such room. Otherwise the room file would need a new field.
5. **A conveyor or a table of another length with `decor`?**
   - **Answer: a) it works:** the presents repeat, and a table of one tile has both things. b) the file is refused; one check in `objects.ts`.

## ADR

Needed? No. There is no new dependency, message or structure. The server stays the only source of the time; the TV only draws it forward, as it already does for the walk on the map. The rules stay pure functions, and `decor` is data in the room file.
