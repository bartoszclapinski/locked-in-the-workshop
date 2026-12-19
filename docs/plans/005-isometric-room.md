# Plan 005. Isometric room on the TV

- Spec: `docs/specs/005-isometric-room.md` (story S-04)
- Status: Done <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Branch: `night/2026-12-18` (night mode, rule 1; otherwise `feat/005-isometric-room`)

## Approach

The room is a small JSON file, checked by one pure function. At Start a pure function puts every chosen elf on its starting tile;
the hub keeps that state next to the lobby and sends it in `tvView`. On the TV, pure functions turn the room into polygons
and the players into pills, and a new Phaser scene only fills them. The temporary start screen is replaced, not kept.
No new dependency and no ADR.

### Key decisions inside the plan

- **One function connects the lobby and the game.** `gameAfterLobbyChange(game, lobby, room)` covers all three cases: not started →
  `null`; just started → a new game with the starting tiles; somebody left → their elf is removed, the others stay. The hub
  calls it in `updateLobby`, its only place that changes the lobby, and contains no rule itself.
- **`GameState` is keyed by elf.** Elves cannot change after Start and nobody can join, so an elf means exactly one player.
  Names stay in the lobby, so `viewForTv` needs the game, the lobby and the room. The room itself is not copied into the state,
  only its id.
- **`TvView`, `TvPlayer` and `viewForTv` move** from `lobby/views.ts` to `game/tvView.ts`, because `lobby` may not import `game`.
  `PhoneView` stays where it is.
- **`rooms` imports `ElfId` and `ELF_IDS` from `lobby`.** This is new in the module table of `ARCHITECTURE.md`. There is no cycle, because
  `lobby` imports nothing.
- **The id of a room is its file name** (`content/rooms/<id>.json`, ADR 0004). The file does not repeat it, so the two cannot differ.
- **Who checks the file.** `parseRoom(id, data)` in `shared` says what is wrong; `loadRoom(id)` in the server reads the file and adds its path:
  `Cannot load the room from …/packing-room-v1.json: startTiles.tiny is missing`. `main.ts` calls it in the same `try` as the room
  codes, so the server prints the error and exits with code 1. The content test calls the same `loadRoom` for every file.
- **The room on the screen.** The picture is centred on x = 640 and the lowest point of the floor edge is at y = 614. From this:
  `origin.x = 640 − (cols − rows) · tileWidth / 4` and `origin.y = 614 − 18 − (cols + rows) · tileWidth / 4`, which gives 616 and 236, as
  in the design. The thickness of the walls cancels out, because it is the same on both sides. The numbers are only in the
  TV client; `src/shared/iso` gets the origin as an argument.
- **No flash.** `RoomScene` has two containers. The floor and the walls are drawn once and again only when `room` changes. Elves, strip,
  label and status are in the second one, which is emptied and filled inside one `update()`, so no frame shows it empty. The
  lobby already works like this.
- **`L` keeps the elves in place,** because only texts depend on the language; tiles come from the last `tvView`.
- **Two background textures.** `addBackground` gets a key and the centre of the glow (lobby 30% 40%, room 50% 48%). With one key
  the room would reuse the texture of the lobby.
- **The elf is the drawing from the lobby, unchanged** (`drawElf`), scaled to 0.95, with its point (30, 73) in the middle of the tile.
- **`data-testid` of the mirror.** In the room: `tv-room` (no text, `data-room`), then for every player `tv-player` with `data-elf` and
  `data-tile="4,4"`, and `tv-skill`. `tv-started` disappears.

### Types and signatures

```ts
// src/shared/grid/tile.ts – imports nothing
export interface Tile {
  readonly x: number;
  readonly y: number;
}
export interface GridSize {
  readonly cols: number;
  readonly rows: number;
}
export function isPositiveInteger(value: unknown): value is number;
export function readTile(value: unknown): Tile | null; // two whole numbers, extra fields dropped; may be outside a room
export function isInside(tile: Tile, size: GridSize): boolean;

// src/shared/iso/iso.ts – imports grid
export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}
export interface Projection {
  readonly origin: ScreenPoint; // where the corner (0, 0) of the floor is
  readonly tileWidth: number; // the height is half of it
}
export function project(projection: Projection, x: number, y: number, z?: number): ScreenPoint; // corners, also fractions
export function tileCentre(projection: Projection, tile: Tile): ScreenPoint;
/** A new list: smaller `x + y` first, then smaller `x`. */
export function inDrawingOrder<T extends { readonly tile: Tile }>(items: readonly T[]): T[];

// src/shared/rooms/room.ts – imports grid, lobby/elves
export interface Room extends GridSize {
  readonly id: string;
  readonly tileWidth: number;
  readonly startTiles: Readonly<Record<ElfId, Tile>>;
}
export function parseRoom(id: string, data: unknown): Room; // throws an Error that says what is wrong

// src/shared/game/gameState.ts
export interface GameState {
  readonly roomId: string;
  readonly tiles: Readonly<Partial<Record<ElfId, Tile>>>; // only elves in the game
}
/** The same object when nothing changed. */
export function gameAfterLobbyChange(game: GameState | null, lobby: LobbyState, room: Room): GameState | null;

// src/shared/game/tvView.ts
export interface TvPlayer {
  readonly id: PlayerId;
  readonly name: string;
  readonly elf: ElfId;
  readonly tile: Tile;
}
export interface TvRoom extends GridSize {
  readonly id: string;
  readonly tileWidth: number;
}
export interface TvView {
  readonly scene: 'room';
  readonly room: TvRoom;
  readonly players: readonly TvPlayer[]; // in joining order
}
export function viewForTv(game: GameState, lobby: LobbyState, room: Room): TvView; // picks the four fields, no startTiles

// src/server/roomFile.ts
export const FIRST_ROOM = 'packing-room-v1';
export const ROOMS_DIR: string;
export function loadRoom(id: string, dir?: string): Room;

// src/server/gameServer.ts, hub.ts – `room` is already the room code, so the new name is different
interface GameServerOptions {
  /* … */ gameRoom: Room; // required
}
class Hub {
  constructor(room: string, joinUrl: string | null, gameRoom: Room);
}

// src/client/tv/roomShapes.ts – no Phaser, so it can be tested
export interface Shape {
  readonly points: readonly ScreenPoint[];
  readonly fill: number;
  readonly stroke?: number; // 1 px, the joints of the floor
}
export function roomProjection(room: TvRoom): Projection;
export function roomShapes(room: TvRoom): Shape[]; // walls, then floor, then front edge

// src/client/tv/stripLayout.ts – no Phaser
export interface Pill {
  readonly x: number;
  readonly width: number;
  readonly name: { text: string; size: number };
  readonly skill: { text: string; size: number };
}
export function stripPills(
  players: readonly { name: string; skill: string }[],
  measure: (text: string, size: number, bold: boolean) => number,
): Pill[];

// src/client/tv/roomView.ts – replaces startView.ts
export interface RoomView {
  readonly scene: 'room'; // the key of RoomScene
  readonly language: Language;
  readonly status: string; // empty when connected
  readonly room: TvRoom;
  readonly players: readonly TvPlayer[];
}
export type TvScreen = LobbyView | RoomView;
export function tvScreen(model: TvModel, language: Language): TvScreen;

// src/client/tv/sceneParts.ts
export function addBackground(scene: Phaser.Scene, glow: { key: string; x: number; y: number }): void;
```

### The room file

`content/rooms/packing-room-v1.json`, tiles from the table in the spec:

```json
{
  "cols": 8,
  "rows": 7,
  "tileWidth": 96,
  "startTiles": {
    "strongman": { "x": 4, "y": 4 },
    "handyman": { "x": 6, "y": 4 },
    "tiny": { "x": 5, "y": 5 },
    "uvTorch": { "x": 1, "y": 3 },
    "runeReader": { "x": 1, "y": 1 },
    "keenEar": { "x": 6, "y": 1 }
  }
}
```

### Validation of `tvView`

`parseServerMessage` gives `invalid field room in tvView` when `room` is not an object, `id` is empty, or `cols`, `rows` or `tileWidth` is
not a positive whole number; `invalid field players in tvView` when a player has no `tile`, a coordinate is not a whole number, or the tile
is outside `room`. `room` is read first, because the players need its size. Two players on one tile are not refused:
this is a game rule, not the shape of a message.

### Colors

Converted from the `oklch` values in `scene()`; Chromium and the formula gave the same hex values (one differs by 1 in one channel).
They are constants in `roomShapes.ts`, because only the room uses them.

| Part                        | Left wall | Right wall | `oklch` left / right          |
| --------------------------- | --------- | ---------- | ----------------------------- |
| wall                        | `#7e2f31` | `#9c4340`  | 0.42 0.11 22 / 0.5 0.12 24    |
| darker planks               | `#73292a` | `#903c3a`  | 0.39 0.105 22 / 0.47 0.115 24 |
| board at the floor (14 px)  | `#482a1d` | `#593a2c`  | 0.32 0.05 45 / 0.38 0.05 45   |
| board at the top (10 px)    | `#cbbba1` | `#e4d6be`  | 0.8 0.04 80 / 0.88 0.035 80   |
| side of the wall at its end | `#47211e` | `#3c1715`  | 0.3 0.06 25 / 0.26 0.06 25    |
| floor edge (18 px)          | `#623e29` | `#4a2d1d`  | 0.4 0.06 50 / 0.33 0.05 50    |
| floor tile, odd / even      | `#a57449` | `#9b6941`  | 0.6 0.085 62 / 0.565 0.085 58 |
| top of both walls; joints   | `#efe3cf` | `#82583b`  | 0.92 0.03 80 / 0.5 0.07 55    |

"Odd / even" is `(x + y) % 2`. In the last two rows the columns are not walls but the two values named in the first column. The background uses
`palette.glow` and `palette.edge`, the strip `palette.tile`, `cream` and `soft`.

### Player strip

| What                  | Value                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------- |
| Place                 | x 40–1240, y 632–696; 18 px below the lowest point of the room and 24 px from the edge            |
| Pill                  | height 64, radius 32, gap 8; as wide as its text needs, at most `(1200 − 5 · 8) / 6 = 193`        |
| Inside, left to right | 6, circle 30, 8, text at most 135, 14                                                             |
| Texts                 | centre y − 13: name, bold, `fitName` with 24, 22, 20 px; centre y + 14: skill, 20 px              |
| Position              | the whole row is centred on x = 640; the limit of 193 px does not depend on the number of players |

Measured in Chromium on this laptop (system font):

| Text                          | 24 px | 22 px | 20 px | In the strip                            |
| ----------------------------- | ----- | ----- | ----- | --------------------------------------- |
| Ola / Kuba (bold)             | 38/58 | 35/53 | 32/48 | 24 px                                   |
| Bartłomiej K (bold)           | 141   | 129   | 117   | 22 px                                   |
| Maksymiliana (bold)           | 156   | 143   | 130   | 20 px, pill 188                         |
| Wilhelmina M (bold)           | 158   | 145   | 132   | 20 px, pill 190                         |
| 12 × "W" (bold)               | 289   | 265   | 241   | "WWWWW…", as in the lobby               |
| Rune Reader, the widest skill | –     | –     | 112   | fits; Tłumacz run 108, Złota rączka 107 |

- **6 players with the widest pills:** 6 · 193 + 5 · 8 = 1198 px, x 41–1239.
- **2 players, Ola (Strongman, skill 49 px) and Kuba (Tiny, name 58 px), in Polish:** pills of 107 and 116 px, together 231 px,
  x 524–755.

## Files

| File                                                                                                                  | Change                                                   |
| --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `src/shared/grid/tile.ts`, `src/shared/iso/iso.ts` + `.test.ts` each                                                  | new – tiles, projection, drawing order                   |
| `src/shared/rooms/room.ts` + `.test.ts`                                                                               | new – type and check of a room                           |
| `src/shared/game/gameState.ts`, `tvView.ts` + `.test.ts` each                                                         | new – state of the game, view for the TV                 |
| `src/shared/lobby/views.ts` + `.test.ts`                                                                              | change – `TvView`, `TvPlayer` and `viewForTv` move out   |
| `src/shared/protocol.ts` + `.test.ts`, `src/shared/index.ts`                                                          | change – `tvView` with room and tiles, exports           |
| `content/rooms/packing-room-v1.json`, `content/rooms/rooms.test.ts`                                                   | new – the room, check of every room file                 |
| `src/server/roomFile.ts` + `.test.ts`                                                                                 | new – reads a room file                                  |
| `src/server/hub.ts`, `gameServer.ts`, `main.ts`, `testServer.ts`                                                      | change – game state, option `gameRoom`                   |
| `src/server/elfChoice.test.ts`, `tests/integration/reconnect.test.ts`, `rejoin.test.ts`                               | change – new fields and option, starting again           |
| `src/client/tv/roomShapes.ts`, `stripLayout.ts` + `.test.ts` each                                                     | new – polygons of the room, pills                        |
| `src/client/tv/startView.ts` → `roomView.ts` (+ test), `StartScene.ts` → `RoomScene.ts`                               | replaced                                                 |
| `src/client/tv/sceneParts.ts`, `LobbyScene.ts`, `mirror.ts`, `main.ts`, `strings.ts`, `tvModel.ts`, `tvModel.test.ts` | change – background, import, mirror, scene, text removed |
| `tests/e2e/room.spec.ts`                                                                                              | new – scenarios of this story                            |
| `tests/e2e/elf-choice.spec.ts`, `pages.ts`                                                                            | change – `tv-started` gone, helpers shared by two files  |
| `PROTOCOL.md`, `ARCHITECTURE.md`, READMEs, `BACKLOG.md`                                                               | change – see step 10                                     |

## Steps

Each step: test first (red), then code (green), `npm run check`, tick the box, commit. `npm run test:e2e` is also green after
steps 4 and 6–9. A step that turns out bigger than 60 minutes is split and noted under "Deviations".

### Shared

- [x] 1. **Tiles, projection, drawing order** — tests: `grid/tile.test.ts`: `isPositiveInteger` refuses 0, −1, 1.5, `'8'`, `NaN`;
      `readTile` refuses `null`, `[]`, a missing or fractional coordinate and drops extra fields; `isInside` at all four edges.
      `iso/iso.test.ts`: with origin (616, 236) and width 96 the six starting tiles give the pixels from the spec (3); `z` moves a point
      up; `inDrawingOrder` gives the same list for every order of the six elves (4), also for the Handyman (6, 4) and Tiny (5, 5),
      which have the same `x + y`; frozen input is not changed.
      Code: both files, exports in `index.ts`. Nothing uses them yet.
      Commit `feat(005): tiles, isometric projection and drawing order`.
- [x] 2. **The room file** — tests: `rooms/room.test.ts`: a valid room; a text in the error for: not an object, each of `cols`, `rows`,
      `tileWidth` missing, 0, 1.5 or a string, `startTiles` missing, an elf without a tile, a tile that is not two whole numbers, a tile
      outside the room (also negative), two elves on one tile, with both names (13). `server/roomFile.test.ts` (a temporary folder, as in
      `roomCodesFile.test.ts`): a missing file, broken JSON and a bad room are named with the file and the problem (13).
      `content/rooms/rooms.test.ts`: `loadRoom` accepts every `*.json` in the folder, the list contains `packing-room-v1`, and its
      size and tiles are as in the spec (14).
      Code: `room.ts`, `roomFile.ts`, the JSON. The translation check finds the new file by itself and has nothing to complain about.
      Commit `feat(005): packing room file and its check`.
- [x] 3. **Game state** — test: `game/gameState.test.ts`: no game before Start; at Start every chosen elf is on its starting tile,
      nobody else is in the state, and another joining order gives the same tiles (2); one of three leaves → their elf is gone, the others
      keep their tiles, also tiles that are not the starting ones (9); the last one leaves → `null`; the next Start → starting tiles
      again (10); nothing changed → the same object; frozen input.
      Code: `gameState.ts`.
      Commit `feat(005): game state with the tiles of the elves`.

### Server and protocol

- [x] 4. **`tvView` with the room** — tests: `game/tvView.test.ts`: the test of `viewForTv` moves here from `lobby/views.test.ts` and
      gets room and tiles; joining order; no `startTiles` in the result.
      `protocol.test.ts`: the new `tvView` is accepted and extra fields are dropped, also inside `room` and `tile`; every wrong value from
      "Validation of `tvView`" is rejected.
      `elfChoice.test.ts` (real WebSocket): Start with 2 and 6 players → the exact `tvView` with room and starting tiles within 1 s (1);
      of three players one leaves → the others with the same tiles (9); all leave → `lobbyInfo`; two new players in another order start →
      starting tiles (10); a TV opened after Start gets room and tiles (11).
      Code: `tvView.ts`, `protocol.ts`, `hub.ts` (`this.game`, set in `updateLobby` before sending; `tvMessage` sends `tvView` when there
      is a game), `gameRoom` in `gameServer.ts`, `loadRoom(FIRST_ROOM)` in `main.ts`.
      Fixtures changed here, because the types do not compile without them: `gameRoom` in `testServer.ts`, `reconnect.test.ts` and
      `rejoin.test.ts`; `room` and `tile` in `tvModel.test.ts` and `startView.test.ts`. Imports of `TvView` and `TvPlayer` change in
      `protocol.ts`, `hub.ts`, `tvModel.ts`, `startView.ts`, `StartScene.ts`. The TV still shows the start screen.
      Commit `feat(005): server sends the room and the tiles of the elves`.

### TV

- [x] 5. **Polygons and pills** — tests: `roomShapes.test.ts` with the real `packing-room-v1.json`: `roomProjection` has the origin
      (616, 236); the smallest and biggest coordinates of all polygons are 272.3, 1007.7, 78.3 and 614 (3); 56 floor tiles, neighbours in
      different colors; walls come before the floor; another size of room is also centred and ends at 614.
      `stripLayout.test.ts` with a fake `measure`: 2 pills are centred and as wide as their longer text; 6 of the widest fit in 40–1240
      without touching; a long name gets 22 px, then 20 px, then "…"; a number at the end stays; no players → no pills.
      Code: both files. They do not import `sceneParts.ts`, which needs a DOM.
      Commit `feat(005): shapes of the room and layout of the player strip`.
- [x] 6. **Room scene** — tests: `startView.test.ts` becomes `roomView.test.ts`: the lobby before Start, the room with players after it, and
      while disconnected the same room with the status text (12).
      E2E: `countPixels` and `readyPair` move to `pages.ts`. `room.spec.ts`, first scenario: after Start `tv-room` is there within 1 s with
      `data-room="packing-room-v1"`, the lobby elements are gone, the players have `data-tile` `4,4` and `5,5` (1); the canvas has
      the Strongman's red in x 596–636, y 382–452 and Tiny's yellow in x 596–636, y 430–500, and no purple around the empty tile
      of Keen Ear (856, 428); the 4×4 px around (616, 449), where both elves are, is all yellow (5).
      `elf-choice.spec.ts`: the three tests with `tv-started` use `tv-room` instead, and `tv-skill` in the language test; the red is
      counted in the box above, where the lobby has none.
      Code: `roomView.ts` and `RoomScene.ts` replace the two start files; `addBackground` with a key and centre; `mirror.ts`; `main.ts`;
      `started` is removed from the TV's `strings.ts`, not from the phone's. `create()` sets `drawn` and the drawn room back to
      "nothing". `fillPoints` takes `Phaser.Math.Vector2[]`, so the scene converts the points.
      Until step 7 the canvas has no strip; the mirror already has the names and skills.
      Commit `feat(005): isometric room with the elves on the tv`.
- [x] 7. **Strip on the canvas** — test in `room.spec.ts`: the part y 632–696 of the canvas has the red and the yellow of the two
      circles (more than 400 px each) after Start, and `tv-player` / `tv-skill` are in joining order (6).
      Code: `RoomScene.ts` draws the pills from `stripPills` with `measureText`.
      Commit `feat(005): player strip under the room`.

### E2E, look and documents

- [x] 8. **E2E: 1 TV + 2 phones** — test: `room.spec.ts`: (a) `L` changes the skill names, the `data-tile` values stay, and the
      part of the canvas with the room (x 272–1008, y 78–614) is the same picture before and after (8); (b) Kuba leaves: one
      `tv-player`, Ola on the same tile, no yellow left on the canvas (9); (c) the TV page is reloaded: the room with Ola at once (11);
      (d) Ola leaves: the lobby with the same code (10); no console errors.
      Commit `test(005): e2e room, language and leaving`.
- [x] 9. **Look at the screenshots** (criteria 5, 7) — a throwaway Playwright script outside the repository with made-up messages
      (`page.routeWebSocket`), both languages, 1280×720 and 1920×1080: 2 players; 6 with 12-character names ("Maksymiliana",
      "Wilhelmina M", 12 × "W", "Bartłomiej 2"); without a connection. Compare with the design by eye: walls, planks, joints, shadows, Tiny in
      front of the Strongman, nothing overlapping.
      Test: `npm run check` and `npm run test:e2e` after the fixes.
      Commit `fix(005): …` if anything changed, otherwise `docs(005): look checked in both languages`.
- [x] 10. **Documents** — test: `npm run check`, `npm run test:e2e`, `prettier --check` on the changed files.
      `PROTOCOL.md`: "Implemented today" describes S-04 with `room` and `tile` in `tvView`. `ARCHITECTURE.md`: `rooms` imports `lobby` (elf
      ids), `protocol` also `grid` and `game`, the signature of `viewForTv`, tile sizes (96 px in the prototype room, 72 px in the final small
      rooms, 44 px on the big map; a field of the room file). `content/rooms/README.md`: today's fields and checks, the id is the file
      name, S-07 extends the schema. READMEs of `src/server` and `src/client/tv`, `BACKLOG.md`, plan status `Done`.
      `CLAUDE.md` still says 72 px for small rooms; it may not be edited in night mode (already in the night log).
      Commit `docs(005): isometric room`.

## Traceability

| Criterion                         | Step    | Test                                                         |
| --------------------------------- | ------- | ------------------------------------------------------------ |
| 1. Room after Start               | 4, 6    | `elfChoice.test.ts` with 2 and 6; `room.spec.ts`             |
| 2. Starting tiles of the elves    | 2, 3    | `rooms.test.ts`, `gameState.test.ts`                         |
| 3. Same pixels as in the design   | 1, 5    | `iso.test.ts`, `roomShapes.test.ts`                          |
| 4. Drawing order                  | 1       | `iso.test.ts`                                                |
| 5. Tiny in front of the Strongman | 6, 9    | pixel check in `room.spec.ts`; screenshots; playtest         |
| 6. Player strip                   | 5, 7    | `stripLayout.test.ts`; `room.spec.ts`                        |
| 7. Six long names, two languages  | 5, 9    | `stripLayout.test.ts`; screenshots; playtest                 |
| 8. Language in the room           | 8       | `room.spec.ts` (a)                                           |
| 9. A player leaves                | 3, 4, 8 | `gameState.test.ts`, `elfChoice.test.ts`; `room.spec.ts` (b) |
| 10. Everybody leaves, new start   | 3, 4, 8 | `gameState.test.ts`, `elfChoice.test.ts`; `room.spec.ts` (d) |
| 11. TV reloaded or second TV      | 4, 8    | `elfChoice.test.ts`; `room.spec.ts` (c)                      |
| 12. Connection lost               | 6       | `roomView.test.ts`; review                                   |
| 13. Wrong room file               | 2, 4    | `room.test.ts`, `roomFile.test.ts`; review of `main.ts`      |
| 14. Every room file is checked    | 2       | `rooms.test.ts`                                              |

## Risks and questions

### Risks

- **The system font of another laptop may be wider.** "Wilhelmina M" has 3 px to spare. Then the name ends with "…" but stays in
  its pill.
- **Edges of the polygons.** Phaser smooths edges in another way than SVG, so thin lines may show between neighbouring polygons. To be
  seen in step 9; the fix would be a stroke in the color of the fill.
- **Pixel checks need the exact 1280×720 canvas.** `openTv` uses this size. The regions lie inside the elves, and colors have a
  tolerance of 3.
- **That the server does not start with a wrong file** is tested only up to `loadRoom`. The exit with code 1 is the same `try` in `main.ts` as
  for a wrong `PORT`, which has a test.
- **`TvView` is public.** `viewForTv` picks its fields one by one, so codes and solutions that S-07 adds to the room file cannot slip into it.

### Questions

Answered by Claude in night mode on 2026-12-19 with the recommended option, to be confirmed by Bartosz (see `docs/night-log/2026-12-18.md`):

- [x] **Q1. Is the state keyed by elf or by player?** (a) By elf; (b) by player id. **Chosen: (a)**: the spec says "the tile of every
      elf", and S-06 lets a player return to the same elf, so nothing has to be renamed then. Cost of changing later: small,
      `src/shared/game` only.
- [x] **Q2. Where does the id of a room come from?** (a) The file name; (b) a field `id` that must be equal to it. **Chosen: (a)**: the spec does not list such a field, and there is one mistake less to make. Cost: small.
- [x] **Q3. What about a name that does not fit even at 20 px?** The spec only says it shrinks to 20 px. Twelve wide letters need
      241 px and there are 135. (a) "…" at the end, as in the lobby; (b) an even smaller font; (c) a second row of pills, for which there is
      no room. **Chosen: (a)**: 20 px is the smallest size readable from the sofa, and normal 12-letter names fit. Cost: small.
- [x] **Q4. Unknown fields in a room file?** (a) Ignore; (b) an error. **Chosen: (a)**: required fields already catch a typo
      today, and S-07 decides again when there are optional ones. Cost: small.
- [x] **Q5. Draw all elves again on every change, or keep one object per elf?** (a) Again; (b) keep them. **Chosen: (a)**: the
      elves stand still, and it is the same as in the lobby. S-05 will need (b) if the elves slide between tiles. Cost: small, one method of
      `RoomScene`.
- [x] **Q6. May `rooms` import the elf ids from `lobby`?** (a) Yes; (b) move `elves.ts` to its own module; (c) elf ids as plain
      strings in a room. **Chosen: (a)**: no file moves and a missing elf is a type error. Cost: small, imports only.

## ADR

Needed? **No.** The modules `grid`, `iso`, `rooms` and `game` are already in `ARCHITECTURE.md`, rooms as checked JSON are ADR 0004,
and the state on the server with pure functions is ADR 0003. `tvView` gets fields that the draft in `PROTOCOL.md` already plans; no rule of
the protocol changes and there is no new dependency.

## Deviations

Small ones, made during the implementation; none changes the scope.

- Step 5: `WIDTH` and `HEIGHT` moved from `sceneParts.ts` to a new `screen.ts`, because `roomShapes.ts` and `stripLayout.ts` need them and
  may not import a file that needs a DOM.
- Step 6: `countPixels` and the new `picture` in `pages.ts` share the type `Part`. The number of pixels of one color is smaller than first
  guessed: a whole elf has 687, the Strongman behind Tiny 500. The limits in the tests are 600 and 400.
- Step 8: the scenario was green on the first run, because steps 4 to 7 had already implemented everything; it is a confirmation
  test, not test-first.
- Step 9: 12 screenshots (2 and 6 players, no connection; both languages; 1280×720 and 1920×1080) compared with the design. Nothing
  overlaps, no lines show between the polygons, nothing had to be fixed. Of the long names only 12 × "W" is cut.
- Step 10: `README.md` of the repository also says what works now. The exit of the server with a wrong room file (criterion 13) was tried
  by hand: it prints the file and the problem and exits with code 1.
