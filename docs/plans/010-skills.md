# Plan 010. Skills: crate, shaft, runes and UV Torch

- Spec: `docs/specs/010-skills.md` (story S-09)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Branch: `night/2026-12-18` (night mode, rule 1; otherwise `feat/010-skills`)

## Approach

`GameState` remembers only the new tiles of objects that were moved. One function, `roomNow`, combines them with the room file, and its result has its own type, so the rules do not compile with the starting tiles.
Pushing is a new effect in the room file. Whose skill it is follows from the elves on the floor, in one function for rules and close-ups. The hub needs **no change**: since S-08 it compares all views and sends
those that differ. The TV slides furniture with the same code as elves. No new dependency, no ADR, no protocol field or message.

_Measured_ below means: run in a throwaway prototype of the shared code, room file, TV and card styles, outside the repo. Everything else is calculated or assumed, and says so.

### Where things stand now

```ts
// src/shared/game/gameState.ts
export interface GameState {
  /* … */
  /** Current tiles of the objects that were moved; the others are where the room file puts them. */
  readonly movedTiles: MovedTiles;
}

// src/shared/rooms/placedRoom.ts (new)
export type MovedTiles = Readonly<Record<string, Tile>>; // by the id of the object
export interface PlacedObject extends RoomObject {
  /** Blocking objects stand on all its tiles: it can be neither used nor looked at. */
  readonly isCovered: boolean;
}
export interface PlacedRoom extends Omit<Room, 'objects'> {
  readonly objects: readonly PlacedObject[];
}
/** The room at this moment. The only place that reads the starting tiles of objects during a game. */
export function roomNow(room: Room, moved: MovedTiles): PlacedRoom;
export function isBlocked(objects: readonly PlacedObject[], tile: Tile): boolean; // these three move here from objects.ts
export function objectInReach(objects: readonly PlacedObject[], tile: Tile): PlacedObject | null;
export function objectToInspect(objects: readonly PlacedObject[], tile: Tile): PlacedObject | null;
/** Not covered, and the tile is in `useFrom`. */
export function canUse(object: PlacedObject, tile: Tile): boolean;

// src/shared/game/floor.ts – only the type of `room` changes
export function isFree(tiles: GameState['tiles'], room: PlacedRoom, tile: Tile): boolean;
export function nearestFreeTile(tiles: GameState['tiles'], room: PlacedRoom, wanted: Tile): Tile;
```

- **A moved object** gets `tiles: [current]` and a new `useFrom` from `tilesNextTo` (exported from `objects.ts` together with `hasTile`). That is right, because the parser allows pushing only for one-tile
  objects without their own `useFrom`.
- **The compiler guards it.** `RoomObject` has no `isCovered`, so `isFree(tiles, room, tile)` with the plain `Room` is an error. `viewForTv` picks its fields in a helper with the parameter
  `PlacedObject`. After step 2 `grep -rn "room\.objects" src/shared/game` may find nothing that is not from `roomNow`.
- **Covered** = another blocking object on **every** tile. With a crate on (0, 2) the runes can still be used from (0, 3), as the spec says in its edge cases.
- Every function calls `roomNow` from the state it has. Nothing is cached, so nothing can be old; a room has about ten objects.

| Who                           | Uses                                                                        |
| ----------------------------- | --------------------------------------------------------------------------- |
| a step, a return, a push      | `isFree`, `nearestFreeTile` with `roomNow(room, game.movedTiles)`           |
| Action, Magnifier, "Next to…" | `objectInReach`, `objectToInspect`, both through `canUse`                   |
| open close-up, `tvView`       | the objects of `roomNow`; the TV and the phone get finished tiles and texts |
| parser (`refuseBlockedStart`) | the starting tiles, with `hasTile`, because there is no game yet            |

**New game and identity.** `gameAfterLobbyChange` creates `movedTiles: {}` when there was no game, and otherwise keeps the old object through `...game`. No change of the lobby moves an object, so `isSame`
needs no new comparison; a test freezes that (same object back, `movedTiles` the same reference). The comment of `nearestFreeTile` gets a new reason: a push never changes the number of blocked tiles, so at
least six tiles are always free.

### The effect

```json
{
  "conditions": [{ "type": "skill", "elf": "strongman" }],
  "effects": [
    {
      "type": "push",
      "blockedText": { "pl": "Nie ma miejsca, żeby ją pchnąć.", "en": "There is no room to push it." }
    },
    { "type": "message", "text": { "pl": "Skrzynia przesunięta!", "en": "The crate has moved!" } }
  ]
}
```

```ts
// rules.ts
export type Effect = /* message, setFlag */ { readonly type: 'push'; readonly blockedText: LocalizedText };

// src/shared/game/push.ts (new)
/** `null` = the way is blocked. Moves the object one tile away from `by`, and closes the close-ups it makes impossible. */
export function pushObject(
  game: GameState,
  by: Tile,
  objectId: string,
  lobby: LobbyState,
  room: Room,
): GameState | null;
```

- **What is pushed** is the object whose rule it is, so the effect has no id. The direction is the one from the elf to the object. The target must pass `isFree`.
- **A blocked push ends the rule**: the player gets `blockedText`, and the effects after it are not applied. Effects before it stay. The README says: put `push` first.
- `use` goes through the effects in a loop instead of `reduce`, because it must be able to stop. `play` and `use` also get the lobby.
- Two pushes in one rule: the object is then no longer next to the elf, so the second one is blocked. Useless, but defined.

**How the parser refuses mistakes.** `readEffect` checks the effect itself. `readObject` then calls `refuseWrongPush(rules, { blocks, tiles, hasUseFrom }, place)`, because only there are the fields of the object
known; `hasUseFrom` is `fields.useFrom !== undefined`. The messages are in the table "Checks of the room file".

### Whose skill it is

```ts
// conditions.ts – `elf` is replaced by `skills`
export interface Finder {
  readonly skills: readonly ElfId[];
  readonly flags: readonly string[];
}
// src/shared/game/finder.ts (new), used by `use` and by `openCloseUp`
/** The own elf, and every elf that is not on the floor: not chosen, or its player is absent. */
export function finderOf(game: Pick<GameState, 'tiles' | 'flags'>, elf: ElfId): Finder;
```

`game.tiles` already has exactly the elves on the floor, so the lobby is not needed. A view chooses the close-up every time and every change of the lobby sends all views, so criterion 19 needs nothing else.

### Open close-ups (21)

After a successful push `pushObject` keeps an entry of `inspecting` only if `canUse(object, tile of that player's elf)` is true in the new `roomNow`. It checks **all** players. A table, the runes from the free tile or
an uncovered shaft stay open, also when "Next to you" now names something else. The magnifier on the TV follows, because `looking` comes from `inspecting`.

### Who gets what after a push (22)

| Screen                                                               | Message                           |
| -------------------------------------------------------------------- | --------------------------------- |
| the player who pushed                                                | `phoneView`: message and `nearby` |
| a phone whose `nearby` or close-up has changed                       | `phoneView`                       |
| the other phones                                                     | nothing                           |
| every TV                                                             | one `tvView`                      |
| after a blocked push, or a push without the skill: the TV and others | nothing                           |

### "Nothing sent to the TV" (10) and the `shaft` in `tvView`

`tvView` has had `{ "id": "shaft", "look": "shaft", … }` since S-07 and the TV draws it under the crate. It stays. The criterion forbids the **name, the texts and the digit**, and those never reach the
TV. The tests therefore search all frames for „Szyb wentylacyjny”, “Ventilation shaft”, every title and line, and `"value":9`, not for the word `shaft`.

### TV (N3 of review 008)

```ts
// slide.ts – works for elves and objects; the rules of sliding do not change
export type Slides<K> = ReadonlyMap<K, Slide>;
export function slidesAfter<K>(
  slides: Slides<K>,
  places: readonly (readonly [K, Tile | null])[],
  now: number,
): Slides<K>;

// objectShapes.ts
export interface ObjectPiece {
  readonly id: string;
  /** The first tile of the object when its shapes were made. */
  readonly origin: Tile;
  readonly tile: Tile;
  readonly shapes: readonly Shape[];
}
/** The tile of a piece while the first tile of its object is at `first`, also in the middle of a slide. */
export function pieceTile(piece: Pick<ObjectPiece, 'origin' | 'tile'>, first: Tile): Tile;
```

- `RoomScene` keeps a second map of slides, by the id of the object. The shapes are still drawn once per room. In every frame a piece only gets a position: the pixels between its tile now and its `tile`.
  Elves are not drawn again, and `SLIDE_MS` (130 ms) is the same for both.
- **Depth**: pieces enter `inDrawingOrder` with their tile at this moment, like elves. _Measured_: all 108 possible pushes in 10 parts each, against the other furniture and an elf on every free tile, 8071
  comparisons of overlapping pictures, 0 wrong.
- **A reloaded TV** knows no slide, so the crate stands on its tile at once, like a new elf. A TV that only lost its connection lets the crate slide from where it was.
- **The shaft** is already in the picture of the empty room, under the crate. _Measured_: 0 of its dark pixels before the push, 560 after it.
- `create()` also resets the new map. The mirror needs no change.

### Cards on the phone

`card.ts` puts the attribute `data-digit` on the card when the close-up has a digit, and wraps the digit and its place in one `.digit-box`. The color of the digit becomes the variable `--digit`. The torch card
is then `[data-look='present'][data-digit]`: no new field is needed, because the present shows a digit only to the one with the torch.

| Card                | Background                              | Digit                                                           |
| ------------------- | --------------------------------------- | --------------------------------------------------------------- |
| runes               | `#492a18`, as before                    | gold `#ebbd57` (contrast 7.3; today's red would have 2.0)       |
| torch               | radial gradient `#47137c` → `#0f022c`   | `#81fda0`, glow `#3be074` and `#00bf54`                         |
| shaft, with a digit | stripes `#21272e` 22 px, `#1a2026` 4 px | `#1b2130` on paper `#f5eedc`, radius 10 px, turned by 3 degrees |
| shaft, not for you  | `#21272e`                               | –                                                               |
| table               | as before                               | `#ac3031`, as before                                            |

Colors converted from oklch in Chromium. _Measured_ at 360×640 with these styles (the card has 240 px): runes 178 pl / 199 en, torch 146 / 167, shaft 154 / 154, shaft not for you 150 / 150, crate 168 / 147. The
tallest card is still an old one (208). The unchanged `card-layout.spec.ts` passed.

## Files

| File                                                                                                            | Change                                                              |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `src/shared/game/finder.ts`, `push.ts`; `src/shared/rooms/placedRoom.ts`                                        | new                                                                 |
| `src/shared/rooms/conditions.ts`, `rules.ts`, `objects.ts`, `room.ts`                                           | change – `skills`, `push`, checks, three functions moved out        |
| `src/shared/game/gameState.ts`, `floor.ts`, `reduceGame.ts`, `phoneView.ts`, `tvView.ts`; `src/shared/index.ts` | change – `movedTiles`, `roomNow`, `finderOf`, loop over the effects |
| `content/rooms/packing-room-v1.json`                                                                            | change – the texts of the spec, `push`, the shaft                   |
| `src/client/tv/slide.ts`, `objectShapes.ts`, `RoomScene.ts`                                                     | change – furniture slides                                           |
| `src/client/phone/card.ts`, `styles.css`                                                                        | change – colors, `.digit-box`                                       |
| `src/server/skills.test.ts`, `tests/e2e/skills.spec.ts`                                                         | new                                                                 |
| `src/server/testPlayers.ts`, `tests/e2e/pages.ts`                                                               | change – a game with any elves                                      |
| `PROTOCOL.md`, `ARCHITECTURE.md`, `GDD.md`, `BACKLOG.md`; READMEs of rooms, phone, TV, server and E2E           | change – step 11                                                    |

Not changed: `src/server/hub.ts`, `src/shared/protocol.ts`, `src/client/tv/mirror.ts`.

### Existing tests that change

_Measured_: the prototype ran all 1315 unit tests after each shared part; these, and the literals that no longer compile, are all that broke. All 49 E2E tests passed **unchanged** with the new room file.

| Test                                                                                           | Change                                                                                                                                                             | Step |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---- |
| `conditions.test.ts`, 3 cases                                                                  | `elf: 'tiny'` → `skills: ['tiny']`; new: several skills                                                                                                            | 1    |
| `packing-room-v1.test.ts` "at the object … are right for …"; `rooms.test.ts` "never send…"     | `finderOf` with the elves on the floor instead of one `elf`; all six there for the first, every choice of 2–6 for the second (stricter)                            | 1    |
| `action.test.ts` "through a newer connection, when the loss of the old one was not noticed"    | **the only game without the elf it expects**: Ola (Strongman) is gone when Kuba presses. She returns first; Kuba still gets „Ani drgnie…” with number 1            | 1    |
| `GameState` literals in `gameState`, `phoneView`, `reduceGame`, `tvView` and `rooms` tests     | `movedTiles: {}`                                                                                                                                                   | 2    |
| calls in `floor`, `objectShapes`, `reduceGame` (random moves) and `rooms` tests                | `roomNow(room, {})` instead of `room`                                                                                                                              | 2    |
| `objects.test.ts`: `isBlocked`, `objectInReach`, `objectToInspect`                             | move to `placedRoom.test.ts`, same cases                                                                                                                           | 2    |
| `packing-room-v1.test.ts` "tells the Strongman that the crate can be moved later"              | the temporary text → the crate moves, „Skrzynia przesunięta!”                                                                                                      | 5    |
| `packing-room-v1.test.ts` `CLOSE_UPS` (runes, present, crate for the owner; "belong to these") | the table of the spec; the shaft is added                                                                                                                          | 5    |
| `action.test.ts` "at the crate answers only the phone that pressed, by its elf, and…"          | Ola's press now moves the crate: exact tiles on the TV, and Kuba gets a view with the shaft. The part about Kuba's press stays                                     | 5    |
| `action.test.ts` "a move after a message does not send the message again…"                     | Kuba takes Ola's part, because her press moves the crate: message, `ne` to (5, 4) gives one view with the same toast, `se` to (6, 4) is silent                     | 5    |
| `action.test.ts`, constant `FOR_THE_STRONGMAN`                                                 | the new text; the test "the tv gets no rules, flags or texts" uses it too                                                                                          | 5    |
| `inspect.test.ts` "is on the phone at Start"                                                   | Kuba presses instead of Ola, and the crate stays next to him                                                                                                       | 5    |
| `rooms.test.ts` (70 characters), `close-up.spec.ts` (`dist/`), `card-layout.spec.ts` (longest) | also read `blockedText`, or the new text would not be checked                                                                                                      | 5    |
| `pad.spec.ts` "on a small phone the whole pad fits…"                                           | only the comment: the Strongman now gets „Skrzynia przesunięta!” and, at the second press, „Tu nic nie da się zrobić. Spróbuj Lupy.”, now the longest message (40) | 5    |
| `slide.test.ts`                                                                                | `at` and `absent` return `[elf, tile]` pairs; same checks                                                                                                          | 8    |

Games that expect "not for you" and **do** have the elf, so they stay: all others in `action.test.ts`, `action.spec.ts`, `close-up.spec.ts`, `pad.spec.ts` (Ola or Kuba is the Strongman). `forTiny` in `reduceGame.test.ts`
has Tiny on the floor, too.

## Steps

Each step: test first (red), then code (green), `npm run check`, tick the box, commit. The E2E tests run after steps 1, 5, 8, 9 and 10; not at the same time as `npm run check`.

### Shared

- [x] 1. **A skill without an elf belongs to everybody** — tests: `finder.test.ts` (new): the own skill always; an elf not chosen; an absent one; only the own skill with all six on the floor. `conditions.test.ts`.
      `reduceGame.test.ts`: in the test room the rule for Tiny works for p1 while Tiny is away and not after the return. `phoneView.test.ts`: an open "not for you" changes to the close-up of the owner
      when that player becomes absent, and back after the return (19). `rooms.test.ts`: for every room file, all 57 choices and every set of flags, the helper is another elf **on the floor** (20).
      Code: `finder.ts`, `conditions.ts`, `reduceGame.ts`, `phoneView.ts`; the first three changed tests.
      Commit `feat(010): skills of missing elves belong to everybody`.
- [x] 2. **Objects have a current tile** — tests: `placedRoom.test.ts` (new): the moved cases; tiles and `useFrom` of a moved object in the middle, in a corner and at an edge; the others are unchanged; an object
      under a blocking one is covered, one of two tiles is not enough, and nothing covers itself; a covered object is passed over by both searches, and works again when it is free (10). `floor.test.ts`: the
      old tile is free, the new one blocked (3). `gameState.test.ts`: a changed lobby keeps `movedTiles`, and nothing changed gives the same object; a new game has `{}` (8); an elf whose last tile is
      now under the object returns to the nearest free one (9). `phoneView.test.ts`, `tvView.test.ts`: `nearby` and `tiles` of a moved object. The 2000 random moves also run with a moved crate.
      Code: `placedRoom.ts`, `objects.ts`, `room.ts`, `floor.ts`, `gameState.ts`, `reduceGame.ts`, both views.
      Commit `refactor(010): one source for where objects stand now`.
- [x] 3. **The effect `push`** — tests: `rules.test.ts`, `room.test.ts`, `roomFile.test.ts`: every row of "Checks of the room file" (25). `reduceGame.test.ts` with a room of the test, in which a **present** is pushed
      with the skill of the **Keen Ear** (26): four directions, the elf stays (1); blocked by each edge, a blocking object, an elf; not by an absent elf or an object that does not block (2); blocked: the
      same tiles and flags, only `blockedText`, effects after it not applied; another elf cannot push while the Keen Ear is there (4) and can when nobody has it (16); one press = one tile, two players one
      after the other in both orders (7); back onto the covered object.
      Code: `rules.ts`, `objects.ts`, `push.ts`, `reduceGame.ts`. One step, because a new effect does not compile without its meaning. No room uses it yet.
      Commit `feat(010): objects can be pushed`.
- [x] 4. **A push closes what can no longer be used** — tests, `reduceGame.test.ts`: the close-ups of the pushed object close for two players, also for the one who pushed; the object that gets covered closes; one
      that is uncovered and still in reach stays, and so does one elsewhere (21); a blocked push closes nothing and keeps the same `inspecting`.
      Code: `push.ts`.
      Commit `feat(010): a push closes close-ups out of reach`.
- [x] 5. **The Packing Room** — tests: `packing-room-v1.test.ts`: the table of close-ups for all six elves (11–14), the three messages, all five other elves at the crate (4). The playthrough (24) in the order of the
      design. _Measured_, all six: Strongman Action (crate to (4, 6)); Tiny Magnifier on (5, 5): 9; Rune Reader `sw nw` to (0, 2): 7; UV Torch `sw` to (1, 4): 1; Strongman `ne ne` to (4, 2): 4.
      Handyman and Keen Ear: `nw nw`, Action, Magnifier: 9; `ne nw nw nw nw` to (0, 3): 7; `sw se` to (1, 4): 1; Keen Ear `nw` to (5, 1): 4. The places are 4, 2, 3, 1, together 4–7–1–9.
      `phoneView.test.ts` is not enough for (10), so here too: at Start no view of any elf next to the crate has a text of the shaft.
      Code: the JSON, formatted as today; the changed tests of step 5. The parser from step 3 knows everything in it. Until step 8 the canvas shows the crate in its old place, and until step 9 the
      digits have plain colors; no test sees either.
      Commit `feat(010): the crate, the shaft, the runes and the torch`.
- [x] 6. **No dead ends** — tests, `rooms.test.ts`, with the real `reduceGame`: from the starting tile, Action from every free tile from which it reaches the crate, until there is no new tile. For each tile of the
      crate the floor is in one piece, and every object **with rules or close-ups** that is not covered can be used from a tile that can be reached (23). _Measured_: 45 tiles, 108 pushes, stuck in
      (0, 1), (0, 6), (7, 1), (7, 6); the test expects the 45, so that it cannot pass by trying nothing. For all 57 choices somebody can push the crate from (4, 4), and somebody opens each of the four
      digits; the other elves stand in the corner (6–7, 4–6), out of the way (18, _measured_).
      Code: only tests. If one fails, stop and correct the room file or the spec.
      Commit `test(010): no push and no choice of elves is a dead end`.

### Server

- [x] 7. **Over a real connection** — tests, `skills.test.ts` (new), with `startedPlayers(server, ...elves: ElfId[]): Promise<TestClient[]>` in `testPlayers.ts`:
      a push: Ola gets the message and „Szyb wentylacyjny”, Kuba on (5, 5) the same name without a message,
      the Keen Ear on (6, 1) nothing, and each TV one view (1, 22); Ola can step onto (4, 5), and Kuba cannot
      enter (4, 6) (3); a TV opened afterwards gets the new tile first (6). Raw frames: until the push nobody gets the name, texts or digit of the shaft; the TV never does (10). The Handyman plays all of the
      second playthrough and also opens the table from (4, 2) (way from (1, 4): `ne se se se ne`): no frame to the TV or to the Keen Ear has a digit or a text of a close-up (11, 15). Tiny's phone goes away
      while Ola looks at "Za wąsko": she gets the 9, and after the return "Za wąsko" again (19).
      Code: none expected, so check that the tests can fail: break `roomNow` in `viewForTv` and `finderOf` for a moment.
      Commit `test(010): pushing and skills over a websocket`.

### Clients

- [x] 8. **The crate slides on the TV** — tests: `slide.test.ts`: the pairs; an object seen for the first time does not slide. `objectShapes.test.ts`: `pieceTile` of a two-tile object; the order of a crate in ten places
      between every two neighbouring free tiles, against the elves and the furniture. `skills.spec.ts` (new): Ola presses Action, then both walk `sw`: Ola to (4, 5) behind the crate, Kuba to (5, 6) in front of it
      (5). _Measured_ pixels:

      | Part of the canvas                                    | Color     | Before | After the push | After the steps      |
      | ----------------------------------------------------- | --------- | ------ | -------------- | -------------------- |
      | old front face, (526, 412) 42×86                      | `#a47641` | 2120   | 0              | 0                    |
      | new front face, (478, 436) 42×86                      | `#a47641` | 0      | 2120           | 2120                 |
      | shaft, (520, 452) 96×48                               | `#1d252d` | 0      | 560            | 178                  |
      | (556, 464) 4×4, the crate over Ola                    | `#8b5e29` | –      | –              | 16                   |
      | (558, 500) 4×4, Kuba over the crate                   | Tiny      | –      | –              | 16                   |

      Within 1 s after the press the old face is at 0 and the new one above 1500. Then the TV is reloaded and shows the same (6).
      Code: `slide.ts`, `objectShapes.ts`, `RoomScene.ts`.
      Commit `feat(010): pushed furniture slides on the tv`.

- [x] 9. **Colors of the cards** — tests: `card-layout.spec.ts` measures the new cards by itself (27). `skills.spec.ts`: computed background and color of the digit on the torch and shaft cards, and the present of
      somebody without the torch is still red.
      Code: `card.ts`, `styles.css`. Look at the cards next to the design.
      Commit `feat(010): torch and shaft cards`.

### E2E and documents

- [x] 10. **Four phones find the digits** — test, `skills.spec.ts`, with `startedPlayers(browser, tv, { name, elf }[])` in `pages.ts` (`startedPair` uses it): Strongman, Tiny, Rune Reader and UV Torch. Push → 9 and „cyfra 4
      z 4”, 7 and „cyfra 2 z 4”, 1 and „cyfra 3 z 4”, each only on its own phone (11, 13, 14); the Strongman at the shaft sees „Za wąsko” and „Żółty” with the picture. Then all E2E tests twice in a row.
      Commit `test(010): four players find the digits`.
- [ ] 11. **Documents** — check: `npm run check`; the example in the README of the rooms goes through the parser.
      `PROTOCOL.md`: `tiles` are current, what an `action` sends (and the sentence about "only `phoneView`"), whose skill it is, a covered object. `ARCHITECTURE.md`: `movedTiles`, `roomNow`, `finderOf`, `push`
      instead of the planned `moveObject`. `GDD.md`: section 3 and the first open question. `content/rooms/README.md`: the effect, its checks, "put it first", meaning of `skill`, covered objects, "a pushed
      object needs a look that stands". READMEs of phone, TV, server and E2E. `BACKLOG.md`: status.
      Commit `docs(010): skills`.

## Criteria → steps and tests

| Criterion                       | Steps    | Automatic test                                                                 | Only in the playtest      |
| ------------------------------- | -------- | ------------------------------------------------------------------------------ | ------------------------- |
| 1. Push, four directions        | 3, 5, 7  | `reduceGame.test.ts`, `packing-room-v1.test.ts`, `skills.test.ts`              | –                         |
| 2. Blocked way                  | 3        | `reduceGame.test.ts`                                                           | –                         |
| 3. New tile blocked, old free   | 2, 7     | `floor.test.ts`, `skills.test.ts`                                              | –                         |
| 4. Others cannot push           | 3, 5     | `reduceGame.test.ts`, `packing-room-v1.test.ts` (five elves)                   | –                         |
| 5. Slide and covering           | 8        | `slide.test.ts`, `objectShapes.test.ts`, `skills.spec.ts` (pixels)             | smooth on the real TV     |
| 6. Reloaded TV                  | 7, 8     | `skills.test.ts`, `skills.spec.ts`                                             | –                         |
| 7. One press, one push          | 3        | `reduceGame.test.ts`; held finger: `action.spec.ts` (S-07)                     | –                         |
| 8. New game                     | 2        | `gameState.test.ts`                                                            | –                         |
| 9. Return under the crate       | 2        | `gameState.test.ts`                                                            | –                         |
| 10. Covered shaft               | 2, 5, 7  | `placedRoom.test.ts`, `packing-room-v1.test.ts`, `skills.test.ts` (raw frames) | –                         |
| 11. Tiny finds 9                | 5, 7, 10 | `packing-room-v1.test.ts`, `skills.test.ts`, `skills.spec.ts`                  | –                         |
| 12. "Too narrow" for the others | 5, 10    | `packing-room-v1.test.ts` (five elves), `skills.spec.ts`                       | do children understand it |
| 13. Runes 7                     | 5, 10    | `packing-room-v1.test.ts`, `skills.spec.ts`                                    | –                         |
| 14. Torch 1                     | 5, 10    | `packing-room-v1.test.ts`, `skills.spec.ts`                                    | –                         |
| 15. Digits are private          | 7        | `skills.test.ts` (raw frames)                                                  | –                         |
| 16. No Strongman                | 3, 5     | `reduceGame.test.ts`, `packing-room-v1.test.ts`                                | –                         |
| 17. No Tiny, Rune Reader, Torch | 1, 5     | `finder.test.ts`, `packing-room-v1.test.ts` (each)                             | is it still fun for two   |
| 18. All 57 choices              | 6        | `rooms.test.ts`                                                                | –                         |
| 19. Napping elf                 | 1, 7     | `phoneView.test.ts`, `reduceGame.test.ts`, `skills.test.ts`                    | –                         |
| 20. Helper is on the floor      | 1        | `rooms.test.ts`, over all files and choices                                    | –                         |
| 21. Close-ups close             | 4        | `reduceGame.test.ts`                                                           | –                         |
| 22. "Next to you" after a push  | 7        | `skills.test.ts`                                                               | –                         |
| 23. Every push                  | 6        | `rooms.test.ts`                                                                | –                         |
| 24. Playthrough                 | 5        | `packing-room-v1.test.ts`, six elves and two                                   | with the family           |
| 25. Mistakes in the file        | 3        | `rules.test.ts`, `room.test.ts`, `roomFile.test.ts`                            | –                         |
| 26. Another object and skill    | 3        | `reduceGame.test.ts`                                                           | –                         |
| 27. Everything fits             | 5, 9     | `card-layout.spec.ts`                                                          | fonts of real phones      |

### Checks of the room file → step 3

| Mistake                            | Test            | Error (_measured_ in the prototype for the crate)                                            |
| ---------------------------------- | --------------- | -------------------------------------------------------------------------------------------- |
| no text for a blocked way          | `rules.test.ts` | `objects[8].rules[0].effects[0].blockedText: must be an object with the texts "pl" and "en"` |
| the text without Polish or English | `rules.test.ts` | `objects[8].rules[0].effects[0].blockedText: "en" is missing`                                |
| an unknown field of the effect     | `rules.test.ts` | `objects[8].rules[0].effects[0].dir is not a known field`                                    |
| the object does not block          | `room.test.ts`  | `objects[8].blocks must be true, because rules[0].effects[0] pushes the object`              |
| the object has more than one tile  | `room.test.ts`  | `objects[8].tiles must be one tile, because rules[0].effects[0] pushes the object`           |
| the object has its own `useFrom`   | `room.test.ts`  | `objects[8].useFrom must be left out, because rules[0].effects[0] pushes the object`         |

`roomFile.test.ts` checks once that the error also names the file. In `rules.test.ts` the place begins with `rules[0]`.

## Risks and questions

**Risks**

- **The room file's tiles used by accident.** The types stop the rules and `viewForTv`. Reading `room.objects[i].tiles` directly still compiles elsewhere, so the `grep` of step 2 and the tests with a moved object stay important.
- **Two things moving at once.** An elf that steps onto the old tile within the 130 ms of the slide may be drawn through the crate for a few frames. Not measured; accepted.
- **A pushed object with a flat look** (`shaft`, `door`, `runeBoard`) would not move on the canvas, because flat things belong to the empty room. The parser does not know looks of the TV; the README says it.
- **Double tap on Action**: the second message („…Spróbuj Lupy.”) replaces „Skrzynia przesunięta!” at once. The spec accepts it. Watch it in the playtest.
- **Pixels** were measured in Chromium on this laptop. The test uses limits well below the measured numbers, as in the older tests.
- **Long E2E run**: 49 tests took 8.7 minutes. Four phones in one test are new and not tried; the test gets a longer timeout.

**Questions, answered in night mode (to be confirmed by Bartosz)**

- [x] **1. What is covered when an object has two tiles?** Only when all of them are under blocking objects. "Any tile" would close the runes with a crate on (0, 2), against the edge case of the spec. Later: one word.
- [x] **2. What happens to the rest of a rule after a blocked push?** It is not applied; what came before stays. Undoing the earlier effects would need a second pass over the rule for a case no room has. Later: small.
- [x] **3. Must `push` be the first effect?** No check, only advice in the README; the list of checks in the spec does not have it. Later: one check.
- [x] **4. Does criterion 23 include the tree?** No: only objects with rules or close-ups. With the crate on (0, 1) nobody can stand next to the tree, but there is nothing to do or see there. Later: only the test.
- [x] **5. Should a covered object disappear from `tvView`?** No. Its look is public since S-07, has no text, and the TV can draw it once. Leaving it out would need redrawing of the floor. Later: one filter and the TV.
- [x] **6. How does the phone know the torch card?** From the look and the digit. A style in the room file or the protocol would be a new field, which the spec rules out. If a present ever shows a digit to
      everybody, it needs a field. Later: small.
- [x] **7. Enforce the current tiles by a type or by renaming the fields of the file?** By the extra field `isCovered` in `PlacedObject`. Renaming is stricter, but touches every object literal in the tests. Later: mechanical.
- [x] **8. Keep the order shared → server → clients, although the canvas is wrong between steps 5 and 8?** Yes: the branch is not played on in between, and all tests stay green. Later: none.

## ADR

Needed? No. ADR 0003 (authoritative server, pure functions) and ADR 0004 (a new block type comes with a spec and a test) cover it, and the protocol has no new message or field.

## Deviations

- **Full E2E runs**: after steps 1, 5 and 8 as planned, and after step 10 until two runs in a row were green (52 tests each). The first run after step 10 had one failure:
  "the tv switches its language with a key and with a click" passed the limit of 30 s while the laptop was 3–4 times slower for a few minutes. It then passed 6 times out of 6 alone. The test was not changed. After step 9 only `card-layout.spec.ts` and the new color test ran; both runs at the end cover that step.
- **`startedPlayers` of `pages.ts`** came in step 9 instead of 10, because the color test needs a game with the UV Torch.
- **`keepCloseUps`** is a small new function in `gameState.ts`, so that `push.ts` does not repeat how the close-ups are stored.
- **Not seen red first**: the tests of steps 6, 7 and 10, which need no new code. Those of step 7 were checked by breaking `roomNow` in `viewForTv` and `finderOf`, as planned: 3 and 2 of 6 failed.
  In step 8 the E2E test was written after the code; its unit tests were red first.
- **Crate in `skills.spec.ts`**: the picture is checked 300 ms after the TV knows the new tile, once and without polling. Making a screenshot takes longer than a second here, so "within 1 s" is not measured with a clock.
