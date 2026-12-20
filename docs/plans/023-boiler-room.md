# Plan 023. Dark room and room 4: Boiler Room

- Spec: `docs/specs/023-boiler-room.md` (story S-40)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Branch: `night/2026-12-19` (night mode, rule 1; otherwise `feat/023-boiler-room`)

> **Spoilers.** Bartosz plays this room. "The room file", "The puzzle, checked", "Where the spec and the code disagree", "Steps", "Where each criterion is checked" and "Breakages" give the solution away. "Approach", "Who is in the light", "The file of a dark room", "The effect `clearFlag`", "The darkness on the TV", "The new looks", "The existing tests", "Choices" and "Risks" do not.

## Approach

Three new things in the engine, all small: the effect `clearFlag`, a room that is dark until a flag is set, and an item that gives light. One pure function says whether a tile is lit; the rules, the phone and the TV all use it.
First the rules and the views, then the darkness on the TV, the new looks, the room file with its tables and playthrough, and only then the room goes on the list. No room on the list is dark before that, so the game can be played after every step.

No new dependency. **No ADR**, as the spec says: rooms are data (ADR 0004), and optional fields of `tvView` and `phoneView` do not change the rules of the protocol. `v` stays `0`.

_Measured_ means: run on 2026-12-20 with throwaway scripts outside the repo: the logic of the valves, the map read by today's `parseRoom` (with looks of today), and the geometry of the dark layer. Everything else is read from the code or reasoned. **No new code was run, and nothing was seen on a screen.**

**One difference from the usual order** (shared → protocol → clients): a new look and its drawing are one step, and so are a new toast code and its text. `tsc` refuses one without the other.

**Every new field is left out when it is not used** (`darkUntil`, `radius`, `dark`, `inDark`), as `sign` in plan 022. So the views of the other rooms stay the same to the letter (criterion 8).

## Who is in the light

New file `src/shared/game/light.ts`, the only place with rule 2:

```ts
export interface Light {
  readonly tile: Tile;
  readonly radius: number;
}
export function isWithin({ tile, radius }: Light, { x, y }: Tile): boolean; // dx² + dy² <= radius²
export function isDark(game: GameState, room: Room): boolean; // darkUntil is there and its flag is not set
export function lightOf(game: GameState, room: Room): Light | null; // the lantern: on its tile, or on the one of its elf
export function isInLight(game: GameState, room: Room, tile: Tile): boolean; // true in every room that is not dark now
```

| Where                        | In the dark                                                                                                                                |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `deedAt` (`deeds.ts`)        | its first line gives the new deed `{ does: 'tooDark' }`, whatever is in the hands; `actionNameOf` says `use`                               |
| `use` (`reduceGame.ts`)      | the toast `tooDark`. The button says `use`, so a double tap is not swallowed; nothing but the toast changes                                |
| `inspect` (`reduceGame.ts`)  | an open close-up stays as it is (that check comes first, as today), otherwise the toast `tooDark`                                          |
| `typeCode`, `openCloseUp.ts` | **not changed**: they read `inspecting` and never ask about the light. So the keypad works on, and the close-up follows the flags (rule 5) |
| `step`                       | not changed: a step closes the close-up, and walking is always possible                                                                    |
| `viewForPhone`               | `nearby` and `itemHere` are `null`, `action` is `use`, and there is `inDark: true`. `closeUp` and `carrying` stay                          |

- **The carrier is always in the light**, because the distance is 0. So the lantern can be put down and picked up everywhere an item can lie.
- **An item that is not the lantern, in the dark:** it stays in the hands, Action says `tooDark` and does not put it down. The phone keeps its card, because the player knows what they hold. No room needs it; a test with a parcel holds it.
- **Others notice by themselves:** `changeGame` in `hub.ts` compares the view of every phone, so a phone gets the name as soon as the lantern comes near (criterion 4). Nothing to change there.
- **A lost phone:** `withItemsDropped` puts the lantern on a free tile where an elf can walk, and `lightOf` finds it there. Nothing to change.

## The file of a dark room

- **`darkUntil`**, an optional flag of the room (`room.ts`). `levels.easy.darkUntil` is refused by today's check („is not an object of the room”), so it is the same on every level.
- **`lantern`** in `ITEM_LOOKS`, and `radius?` in `RoomItem`: a number from 1 to 6, fractions allowed.
- **On a level** (`levels.ts`): `readLevels` gets the id of the lantern. For this item only `radius` may change; everything else, also `inRoom`, `name` and `label`, `must be the same on every level`. For other items `radius` is an unknown field.
- **New file `src/shared/rooms/dark.ts`** with `refuseWrongDark`, called by `readRoom` after `refuseEndlessWaiting`, so on every level. It looks at the whole list of items, also at those with `"inRoom": false`:

| In the file                                    | Error                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------ |
| nothing sets the flag (rules, keypads, places) | `darkUntil: no effect in the room sets the flag "x"`                     |
| no lantern                                     | `darkUntil needs an item with the look lantern`                          |
| two                                            | `items[0] and items[2] are both a lantern, and a dark room has only one` |
| `"inRoom": false` on the lantern               | `items[0].inRoom must be true for a lantern`                             |
| a place that waits for the lantern             | `objects[3].waitsFor[0] is the lantern, which would take the light away` |
| plates                                         | `plates must be left out in a room with darkUntil`                       |
| a lantern in a room without `darkUntil`        | `items[0].look is lantern, but the room has no darkUntil`                |
| a lantern without a radius, or a wrong one     | `items[0].radius must be a number from 1 to 6` (in `items.ts`)           |
| a radius on another item                       | `items[0].radius is only for a lantern` (in `items.ts`)                  |

"A place that waits for the lantern" means: its id is in `waitsFor`, on any level. `takesWhen` has nothing to do with it.

## The effect `clearFlag`

- `{ "type": "clearFlag", "flag": "x" }` in `rules.ts`; `withoutFlag` in `changes.ts` gives the same object when the flag is not set. `applyEffect` gets one more case.
- **Order:** effects are applied one after another, as today. With `setFlag` and `clearFlag` of the same flag in one rule the last one wins. Not refused: it is useless, but does no harm.
- **What depends on the flag** (`openWhen`, `lastWhen`, close-ups, rules) is computed from `flags` every time, so it changes by itself.
- **New file `src/shared/rooms/clearedFlags.ts`** with `refuseWrongClearFlags`, called by `readRoom` on every level. Each message begins with the place of the effect, e.g. `objects[1].rules[0].effects[0]`:

| The cleared flag                           | Error after the place                                                         |
| ------------------------------------------ | ----------------------------------------------------------------------------- |
| is set by no **rule**                      | `: no rule in the room sets the flag "x"`                                     |
| is also set by a keypad, plates or a place | `: the flag "x" must stay set, because objects[2].closeUps[0].keypad sets it` |
| is awaited                                 | `: the flag "x" must stay set, because darkUntil waits for it`                |

In the second row also `plates[0].flag` and `objects[3].completeFlag`; in the third also `plates[0].shinesWhen` and `objects[3].takesWhen`.

- Two comments become wrong and must be corrected: "they stay until the next room opens" at `GameState.flags`, and "Flags only come, so this ends" in `settlePlates`. The loop itself stays right, because `settlePlates` never clears a flag.

## The darkness on the TV

**What is sent.** `tvView` gets `dark?: true`, and the lantern `radius?`, **both only while it is dark**. `readTvView` accepts `dark` only with exactly one lantern with a radius, and a radius only with `dark`. `RoomView` gets `dark`, the mirror `data-dark` on `tv-room`.

**Why not one layer over everything.** _Measured_: at 72 px and radius 2 the oval reaches 53 px above the middle of the tile, but the cap of the carrier is 67 px above the feet, and the lantern in the hands starts at 72 px. A layer over the elves would hide the head and the lamp of the very elf that gives the light, and the whole rune board. A taller hole would show the unlit floor far behind. So the layer covers the floor and the walls, and what stands is shown or hidden by its tile.

**The order of drawing** in `RoomScene`, from the bottom:

| Container           | Content                                                                            | In the dark                                  |
| ------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------- |
| `empty`             | floor and walls                                                                    | covered by the layer                         |
| **`darkness`**, new | one `Graphics`                                                                     | moved with the light                         |
| **`flat`**, new     | `runeBoard`, `door`, `shaft`: one `Graphics` for each, until now a part of `empty` | alpha by the nearest of its tiles            |
| `plates`            | as today                                                                           | there are none                               |
| `standing`          | furniture, items, elves                                                            | alpha by the tile; elves in the dark as caps |
| `lines`, `texts`    | strip, card at the end, language label, status                                     | always on top, so nothing can cover them     |

For rooms that are not dark the order is the same as today: floor, flat things, plates, the rest.

**The layer**, in a new pure file `src/client/tv/darkness.ts`. `darknessShapes(tileWidth, radius)` gives shapes around the point (0, 0):

- A circle of `r` tiles on the floor is an oval with the half width `r · √2 · tileWidth / 2` and half of that as half height.
- Four rings between ovals of `radius` + 0.1, 0.3, 0.5 and 0.75 tiles, with the alpha 0.3, 0.6, 0.85 and 1. The last one goes out to a rectangle from −1280 to 1280 and from −720 to 720. The color is `palette.edge`.
- **The hole:** every ring is cut into an upper and a lower half, so none of the 8 polygons has a hole in it: along the inner oval, and back along the outer one, with 24 pieces for each half. The rings do not overlap, so the alpha of the whole `Graphics` can be faded.
- **Size:** the light is always somewhere on the 1280×720 screen, so this rectangle covers the whole screen at every place of the lantern. Nothing depends on the size of the room.

_Measured_ for 2, 2.5 and 3, on 97 929 points each: no overlap and no gap. The middle of every lit tile (13, 21 and 29 tiles) is clear, and the middle of every other tile has an alpha of at least 0.3, 0.6 and 0.3.

**What stands.** `brightness(tiles, light, radius)`: 1 up to the radius, 0 from 0.15 tiles more, in between linear. This is only for the time of a slide. **When the slide of the light is over, `isWithin` alone decides (1 or 0)**, so a thing is either there or not, exactly by rule 2, for every radius that a file may have. _Measured_: for 2, 2.5 and 3 the nearest unlit tile is at least 0.16 tiles farther than the radius, so both answers are the same and nothing jumps; for 5 and 6 it is only 0.10 and 0.08, and there a thing at the edge would jump from about half to nothing at the end of a step. It is only `setAlpha`; nothing is drawn again. For a long object every piece counts for itself.

**The light moves** with its own slide: `roomSlidesAfter` gets `items` (optional for the old tests) and gives `light: Slide | null`, made with `slidesAfter` from the tile of the lantern, also when an elf has it. It starts in the same view and takes the same 130 ms as the slide of the carrier, so they move together. When the lantern is picked up or put down, its tile does not change, so the light does not jump.

**Elves in the dark.** Decided once for every view, from the tiles in the view and with `isWithin`, not from the slide: so it is the same answer as on the phone, and an elf changes at most once for a step. `elfInDarkShapes(color)` gives the cap with its brim and bobble on the place of today's drawing, and two light eyes. No body, shadow, item or magnifier. It is a part of the `key` in `updatePictures`; only the small picture of this elf is drawn again when it crosses the edge, as today with the magnifier. Caps are in `standing`, so above the layer.

**When what happens:**

| Moment                          | What the scene does                                                                                                                                                               |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| first picture of a dark room    | draws the layer once, at the light at once, without fading in; also after a reload of the TV                                                                                      |
| a step of the carrier           | `setPosition` of the layer and `setAlpha` of the things, in `placeStanding`                                                                                                       |
| an open valve, another close-up | nothing for the layer                                                                                                                                                             |
| the room is no longer dark      | elves look normal at once. For 1000 ms the layer goes from 1 to 0, and hidden things from 0 to 1; then the layer is destroyed. `drawRoom` runs once, because something has opened |
| the TV is opened after that     | no layer and no fading: it starts only when the last drawn view of the same room was dark                                                                                         |
| another size of the window      | nothing: shapes follow the camera, only texts are textures                                                                                                                        |
| a new game, another room        | `create` starts without a layer                                                                                                                                                   |

The state of the fading is a pure function in `darkness.ts`: `darkAfter(before, view, now)` gives `{ roomId, radius, liftedAt } | null`.

## The new looks

- **Lantern** (`itemShapes.ts`): a small lamp with a base, a glass with a yellow flame, a roof and a handle; as wide as a parcel. `carriedShapes` leaves out the question mark for it. After the dark it is drawn in the same way.
- **Valve and boiler** in a new file `src/client/tv/boilerShapes.ts`; both in `OBJECT_LOOKS` and at the end of `OPENING_LOOKS`. **Signs depend on the look:** `SIGNS_OF = { reindeer: REINDEER_SIGNS, valve: ['star', 'moon', 'heart', 'sun', 'drop'] }`, also in `readTvObject`. A reindeer with a sun is still refused.
  - Valve, one tile: a short pipe with a wheel, behind it a plate with the sign, at most 100 px high and in the columns of its tile. Open = the wheel is turned by 45° and golden. The drawings of `star` and `moon` can be taken from `reindeerShapes.ts`.
  - Boiler, two tiles, drawn also with one, because a test draws every look on one tile: copper, with the fire door in the first piece and the lever in the second. Hot = orange fire and two small white clouds. Nothing moves. At most 140 px high, because the walls are 150 px.
- **Colors from file 03:** lines 478–487 for the dark; its stage with steam for the copper.
- **Cards on the phone** (`styles.css`), both with gold digits: `boiler` `#5a3222`, `valve` `#2b3a44`. _Measured_: contrast of gold 6.2 and 6.7, of the text 9.7 and 10.4; the usual red has 1.7 and 1.8.
- **The card „Ciemno tu!”:** a new kind `dark` in `cardKind`, after `closeUp` and `carrying`, before the others. Title and one line.

## The room file

`content/rooms/boiler-room.json`, objects in the order `boiler`, `door`, `runes`, `star`, `moon`, `heart`, `sun`, `drop`, `crate`, `vent`; one item with the id `lamp` and the look `lantern`, so that a test can see a leaked id; `"darkUntil": "steamOn"`.

| Flag                                                       | Set by                | Cleared by            | Read by                                                                 |
| ---------------------------------------------------------- | --------------------- | --------------------- | ----------------------------------------------------------------------- |
| `starOpen`, `moonOpen`, `heartOpen`, `sunOpen`, `dropOpen` | the rule of the valve | the rule of the valve | `openWhen` of the valve, the lever; close-ups of `heart`, `sun`, `drop` |
| `steamOn`                                                  | the lever             | –                     | `darkUntil`, `openWhen` of `boiler`, rules and close-ups                |
| `doorOpen`                                                 | the keypad of `door`  | –                     | `openWhen`, rules and close-ups of `door`                               |

A condition can only ask for a flag that is set, and the first rule that fits wins. "Not set" is therefore an earlier rule for the flag that is set. **The order is the logic:**

| Object   | Rules, the first that fits                                                                                                                                                                                                                              |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| valve    | 1. `steamOn` → „Para już płynie…”; 2. its flag → `clearFlag`, „Zawór zamknięty.”; 3. `[]` → `setFlag`, „Zawór otwarty.”                                                                                                                                 |
| `boiler` | 1. `steamOn` → „Para już płynie…”; 2. Strongman + `starOpen` → wrong; 3. Strongman + `heartOpen` → wrong; 4. Strongman + `sunOpen` + `dropOpen` + `moonOpen` → `setFlag steamOn`, „Jest para!…”; 5. Strongman → wrong; 6. `[]` → „Dźwignia ani drgnie…” |
| `door`   | 1. `doorOpen` → `completeRoom`; 2. `steamOn` → `showCloseUp`; 3. `[]` → „Te drzwi działają na parę…”                                                                                                                                                    |

`runes`, `crate` and `vent` have no rules, so Action says "try the Magnifier", as in the other rooms. The three "wrong" rules have the same text; Easy replaces all rules of `boiler`, because the text is another one, and Hard, because rule 6 names nobody.

| Object                 | Close-ups, the first that fits                                                                                                                |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `runes`                | Normal, Hard: `steamOn` + Rune Reader, digit 4 → Rune Reader, clue → others. Easy: `steamOn`, for all → Rune Reader, clue → others            |
| `boiler`               | `steamOn` + Keen Ear, digit 3 → `steamOn`, others → Keen Ear, clue → others                                                                   |
| `moon`                 | `steamOn`, for all → UV Torch, clue → others                                                                                                  |
| `star`                 | Easy, Normal: `steamOn`, for all → Handyman, clue → others. Hard: `steamOn` + Handyman, digit 5 → `steamOn`, others → Handyman, clue → others |
| `heart`, `sun`, `drop` | `steamOn` → its flag, "open" → `[]`, "closed"                                                                                                 |
| `crate`, `vent`        | Strongman, digit 2 → others; Tiny, digit 1 → others                                                                                           |
| `door`                 | `doorOpen` → `steamOn`, keypad → `[]`, "the lock is cold"                                                                                     |

- Drawn code `lock`: 3, 4 and 5 digits, on Hard `"without": [3]`. The keypad has one close-up on each level.
- `vent` writes its `useFrom`: (12, 8), (12, 7), (13, 8), (12, 9) and (11, 8), because without it the own tile is left out. `door` and `runes` write their own tiles.
- A level replaces whole fields, so a level that changes one close-up repeats all of this object.
- **Texts:** copy them from the spec by a script. _Measured_: the longest message has 53 of 70 characters, the label 37 of 40, the longest close-up 87 (162 in a room of today). Whether they fit on 360×640 is only known after step 7.

## The puzzle, checked

_Measured_ with all 32 settings and the clues of the spec written as conditions:

| Level  | All four clues          | Without the Rune Reader | Without the Keen Ear | Without the UV Torch | Without the Handyman |
| ------ | ----------------------- | ----------------------- | -------------------- | -------------------- | -------------------- |
| Normal | only sun, drop and moon | 4                       | 2                    | 2                    | 2                    |
| Hard   | only sun, drop and moon | 2                       | 2                    | 4                    | 3                    |
| Easy   | only sun, drop and moon | 4                       | 2                    | 2                    | 1                    |

- Criterion 15 holds. On Easy only the first two name what to open, and together they name all three.
- **The lever:** the six rules above start the steam for exactly one of the 32 settings.
- **The map:** 132 free tiles, all reachable from all six starting tiles. No tile on which one standing elf cuts the floor in two. Every object can be used, and from no free tile are two of them in reach. Every elf has a free first step when all six stand there.
- **At the start** all elves are in the light with the radii 3 and 2.5. With 2, the UV Torch and the Keen Ear begin in the dark; the spec promises the light only on Easy and Normal.
- **The lantern has to be moved:** from its first tile only `sun` can be used on Hard, `sun` and `heart` on Normal and Easy.

## Where the spec and the code disagree

The spec is not changed. Each time the smallest option that can be taken back is chosen.

1. **"The darkness lies over the room."** One layer over everything would hide the carrier and the rune board, see "The darkness on the TV". **Chosen:** the layer over floor and walls, and things shown or hidden by their tile. Criteria 20 to 22 hold: one drawing that is moved, no mask, filter or shader.
2. **An oval cannot be the same as a set of square tiles.** With radius 3 a lit tile is 3 away and an unlit one 3.16. So a thin edge of the floor of unlit tiles can be seen in the fading steps. **Things** on them are hidden exactly by rule 2. "The light" in criterion 20 is therefore the oval with its edge, up to 0.75 tiles beyond the radius.
3. **Criterion 7, "sent as a room that was never dark", and "the lantern has its radius".** The radius is sent only while it is dark.
4. **The card of a carried item says „Tylko ty to widzisz. Powiedz innym, zanim to położysz.” under every label**, so also under „Idź przodem…”. It does not suit a lantern, but the phone does not know what it carries, and the spec asks for nothing else. **Chosen: leave it**; see Choices, 4.
5. **Putting the lantern down next to a valve.** "Edge cases" says that its carrier can do that. But Action uses the object there, as with every item in every room: it turns the valve. One step away it can be put down, and the button says which it is. **Chosen: leave it.**
6. **"The existing tests pass unchanged" (criterion 8) is true for the rules of the dark, not for the looks.** A test in `objects.test.ts` wants that only a reindeer may have a sign. It must leave out `valve`, and the error says `only for the looks reindeer, valve`.
7. **More tests are affected than the spec names**, see the next section. One of them would be wrong, not only incomplete: `familyAdventure.test.ts` proves the level by the number of items, and here it is 1 on every level.

## The existing tests

| File                                  | What assumes it                                            | Change                                                                                                                                                       |
| ------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/shared/rooms/objects.test.ts`    | 1: a sign on every look but `reindeer` is refused          | also leaves out `valve`; the new message (step 6)                                                                                                            |
| `src/client/tv/objectShapes.test.ts`  | its list of scenes                                         | gets the room (step 7)                                                                                                                                       |
| `src/client/tv/roomPictures.test.ts`  | its list of rooms; „only the stable has no plates”         | gets the room; the name of this test becomes "only these rooms have plates" (step 7)                                                                         |
| `tests/e2e/card-layout.spec.ts`       | gold digits on five looks; no card about the dark          | the dark (step 3); `boiler` and `valve` (step 6)                                                                                                             |
| `content/adventure.test.ts`           | the whole list                                             | three floors (step 9)                                                                                                                                        |
| `src/server/adventureFile.test.ts`    | the list and the floors `[3, 1]`, also in its name         | five rooms, `[3, 1, 1]` (step 9)                                                                                                                             |
| `src/server/familyAdventure.test.ts`  | the map, the rooms, **fewer items on Easy than on Normal** | the floor and `{ id, Solver }`; the items are compared with `viewForTv` of the room on Easy, and these must differ from Normal (here by the radius) (step 9) |
| `src/client/tv/factoryLayout.test.ts` | `familyMap(3)` is "the way to the attic"                   | `familyMap(3)` to the Boiler Room, `familyMap(4)` to the attic (step 9). The widths of the new names are already in `testFactory.ts`                         |
| `tests/e2e/replay.ts`                 | after Action only the phone of this player is watched      | it also waits until the TV has as many open objects as the game, or the lever could be pulled before a valve of another phone is open (step 10)              |
| `tests/e2e/santas-bedroom.spec.ts`    | the whole adventure in one test                            | split, see below (step 10)                                                                                                                                   |

- `src/server/testReplay.ts` needs no change: it already waits for the number of open objects, and every valve changes it by one.
- `rooms.test.ts`, the translation tests and `card-layout.spec.ts` find a new file by themselves, `itemsInSight.test.ts` a new room on the list.
- Not affected, as in plan 022: tests that use `familyRooms(…)`, the Packing Room alone, one room file, or a test adventure.

**The split of the E2E test.** _Measured_ in plan 022: 2.2 of 4 minutes with four rooms. With five it would be about 3 minutes (estimated). The old file becomes two, each with its own limit of 4 minutes:

| New file                  | Server                                          | What it plays                                                                                                                                                                   |
| ------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `adventure-start.spec.ts` | the shared one, with the real list              | Packing Room, warehouse, stable, each with all checks of today; then the map with **three floors and five names**, and the Boiler Room opens with the same elves, dark, on Easy |
| `adventure-end.spec.ts`   | its own, port 3108, `familyFrom('boiler-room')` | three quick rooms, then the Boiler Room and Santa's Bedroom for real, the maps in between, the end of the story, the golden screens and the new game                            |

- `familyFrom(id)`, new in `testServer.ts`: the adventure of the family with all floors and names, but every room before `id` is a stand-in with the same id, size and starting tiles, and one door that completes the room from every tile. So the host needs one Action and one walk for each, and the map counts right. Leaving the rooms out would not do: `viewForMap` takes the number of the next room from `rooms`.
- `goOn`, the two players and the map checks move to a new `tests/e2e/familyPair.ts`, used by both files.
- **Nothing is lost** except one thing: no browser plays all five rooms in one go any more. `familyAdventure.test.ts` still does it over real connections, with the total time.
- The next room goes into the second file, or gets a third one with `familyFrom`.

## Steps

The minutes are the size of a step in the scale of the workflow, not a forecast. In every step the tests come first, and it ends with a green `npm run check` and one commit. Tick the step off in this file in the same commit.

- [x] 1. **A flag can be taken back** (45) — criteria 10, 11. Before it, as a commit of its own (`test(023): more time for the test of items in sight`): the test in `content/rooms/itemsInSight.test.ts` gets a time limit of 30 seconds instead of the usual 5, and no check in it changes. See "Risks". Then: New `src/shared/game/clearFlag.test.ts`: the flag is gone, the object is closed again on the TV, another phone with an open close-up sees the change; a flag that is not set changes nothing but the toast; set and clear in one rule, in both orders. New `src/shared/rooms/clearedFlags.test.ts`: every row of the table with its exact text, also on a level only. Then `rules.ts`, `changes.ts`, `reduceGame.ts`, `clearedFlags.ts`, `room.ts`. The row `darkUntil` comes in step 2.
      Commit: `feat(023): a rule can take a flag back`
- [x] 2. **The file of a dark room, and the lantern** (60) — criterion 9, the shapes of the lantern. New `src/shared/rooms/dark.test.ts`: a good room on all levels with three radii; every row of the table; each field of the lantern on a level. `itemShapes.test.ts`: the lantern in the tests of place, hands and magnifier; differs from every other item without colors; no question mark, although it has a label. `protocol.test.ts`: a lantern without `dark`. Then the code with the drawing. Look at a screenshot.
      Commit: `feat(023): a room can be dark and have a lantern`
- [x] 3. **Who is in the light** (60) — criteria 3–8, the card. New `src/shared/game/testDarkRoom.ts` (a small room with a lantern, a parcel, a table as a place, an object with a rule, a keypad, a lever) and `light.test.ts`: every tile of the room for 2, 2.5 and 3 against lists written by hand; carried, on the floor, of a lost player, picked up by another; Action and the Magnifier in the dark at an object, on an item, with a parcel in the hands; **the lantern comes nearer by the step of another player, and the name is there**; an open keypad in the dark: right code, wrong code, a step; after the flag the same views as in the room without `darkUntil`. `phoneScreens.test.ts`, `strings.test.ts` and `protocol.test.ts`: `inDark`, `tooDark`. Then `light.ts`, `deeds.ts`, `reduceGame.ts`, `phoneView.ts`, `protocol.ts`, the phone (`strings.ts`, `phoneScreens.ts`, `card.ts`) and the case in `card-layout.spec.ts`.
      Commit: `feat(023): in the dark an elf can only walk`
- [x] 4. **The TV knows about the dark** (30) — criterion 7. `tvView.test.ts`: `dark` and the radius while it is dark, no such fields after it and in other rooms. `protocol.test.ts`: accepted; refused: `dark: false`, no lantern, two, no radius, a radius without `dark`, on a parcel, 0 and 7. `roomView.test.ts`. Then `tvView.ts`, `protocol.ts`, `roomView.ts`, `mirror.ts`.
      Commit: `feat(023): the TV knows that a room is dark`
- [x] 5. **The darkness** (60) — criteria 20–22. New `src/client/tv/darkness.test.ts`: for 2, 2.5 and 3 at 44, 72 and 96 px: no gap, no overlap, clear middles of lit tiles, alpha 1 from 0.75 tiles beyond; the whole screen covered with the light in each corner; `brightness` is exactly 0 or 1 for every tile of a 14×10 room when the light stands still, also for the radii 5 and 6; `darkAfter`: no fading at the first picture, after another room, or without a dark view before; 0, 500 and 1000 ms. `elfInDarkShapes`: the color of each elf, two eyes, nothing below the face. `roomSlides.test.ts`: the light moves with the carrier at 0, 65 and 130 ms, and does not jump when the lantern is put down or picked up. Then `RoomScene.ts`. **Look at screenshots** of a test room: lit and dark elves, the edge, the language label and the strip, the fading, and a room of today, which must look as before. Run `sharp-picture`, `room` and `items.spec.ts`.
      Commit: `feat(023): the TV shows only what the lantern lights`
- [x] 6. **The boiler and the valves** (60) — criterion 23. `objects.test.ts`, `protocol.test.ts`: the five signs, a wrong one, a sun on a reindeer, a nose on a valve. `objectShapes.test.ts`: in the columns of their tiles; open and closed differ also without colors; five different signs, also without colors and the same for open and closed; an elf in front does not cover the sign; the boiler is cold and hot, with one and with two tiles. Then shared, protocol, drawings, `styles.css`, the gold digits in `card-layout.spec.ts`. Look at a screenshot.
      Commit: `feat(023): a boiler and valves with signs`
- [ ] 7. **The room file, not yet on the list** (60) — criteria 13–19, 24. First `content/rooms/boiler-room.test.ts`, tables written by hand from the spec for all levels: size, tiles, looks, signs, the lantern and its radius; the 32 settings at the lever, reached by real turns, and from each the way to the right one; the table of clues against the 32 settings; each object in each state × the right elf, others, and others without this elf, in both languages; the door in its three states; valves and lever with steam; on Hard no name, color or helper, and no 3 in 200 seeds. `roomPictures.test.ts`, `objectShapes.test.ts`. Then the JSON file, and run `card-layout.spec.ts`.
      Commit: `feat(023): the room file of the Boiler Room`
- [ ] 8. **Playthrough** (60) — criteria 6, 12, 13. New `content/rooms/testBoilerRoom.ts`, a solver like `testReindeerStable.ts`: it knows only what a phone has shown and what the TV shows (where things stand, which valves are open, where the lantern is), never a flag or a code. One elf carries the lantern to a free tile near the target, then the other one goes there, looks, and the solver checks that its phone does not say „Ciemno tu!”; the carrier looks, too. The lantern changes hands at least once. It leaves out the settings that a clue does not allow. Tests: levels × 2–6 players × 5 seeds; all 57 choices; from the first tile of the lantern some valve, the boiler and the runes cannot be used; the carrier is lost in the dark, with and without coming back; the light goes away from an open keypad. Try the breakages below.
      Commit: `test(023): the Boiler Room can be completed by every group`
- [ ] 9. **On the list, over real connections** (60) — criteria 1, 2, 6, 25. First the four tests of the table above. New `src/server/boilerRoom.test.ts`: `familyRooms('packing-room-v1', 'boiler-room')` on every level with the recorded steps of the solver; every frame of the TV searched for clues, names, digits, the code, flags, the id `"lamp"` and the new fields of the file; a phone gets a clue **only inside an open `closeUp`** (suggestion S1 of review 022) and no name while `inDark`; the phone of the carrier is closed, the lantern lies on the floor, and another phone picks it up. Then `content/adventure.json`: a new floor „Pierwsze piętro”, "First floor", with `boiler-room`, „Kotłownia”, "Boiler Room", between the two floors of today.
      Commit: `feat(023): the adventure goes up to the Boiler Room`
- [ ] 10. **E2E** (60) — criteria 2, 20, 24, 26. First `familyFrom` with a unit test, `replay.ts` and `familyPair.ts`, then the split: move the old file with `git mv` to `adventure-start.spec.ts` and cut it, write `adventure-end.spec.ts`. In the Boiler Room: `data-dark` is there and the phone of an elf in the dark says „Ciemno tu!”; a far corner of the floor has the color of the dark (`colorsAt`) and the strip its usual one; after the steam `data-dark` is gone and the corner is the floor; „Pokój ukończony”, and on to the bedroom. Write down how long both files take. Then **all** E2E files.
      Commit: `test(023): two phones go through the Boiler Room`
- [ ] 11. **Documents** (30) — see below.
      Commit: `docs(023): the dark and the Boiler Room in the guides`

**Documents of step 11:**

- `docs/product/GDD.md`: glossary, section 4 (the dark, the lantern, things that can be taken back), a short entry 6c without the solution; the bedroom becomes 6d.
- `docs/architecture/PROTOCOL.md`: `dark`, `radius`, `inDark`, `tooDark`, the looks and signs, Action and the Magnifier in the dark. `docs/architecture/ARCHITECTURE.md`: `light.ts` as the one place of the rule, the layer on the TV.
- `content/rooms/README.md`: `darkUntil`, the lantern, `clearFlag`, each with its errors; the looks and signs; the list of rooms and the example of the adventure; the new solver.
- `README.md` (four rooms → five), `src/server/README.md`, `src/client/tv/README.md`, `src/client/phone/README.md`, `tests/e2e/README.md` (two files, port 3108, `familyFrom`).
- `docs/backlog/BACKLOG.md`: S-40. Not touched: `docs/design/`, `CLAUDE.md`, `.claude/` and the night section of `WORKFLOW.md`.

## Where each criterion is checked

| Criterion | Step  | Test                                                                                              |
| --------- | ----- | ------------------------------------------------------------------------------------------------- |
| 1         | 9     | `content/adventure.test.ts`, `src/server/adventureFile.test.ts`                                   |
| 2         | 9, 10 | `src/server/familyAdventure.test.ts`; `adventure-start.spec.ts`, `adventure-end.spec.ts`          |
| 3 – 5     | 3     | `src/shared/game/light.test.ts`                                                                   |
| 6         | 3, 9  | `light.test.ts`, `src/server/boilerRoom.test.ts`                                                  |
| 7         | 3, 4  | `light.test.ts`, `src/shared/game/tvView.test.ts`                                                 |
| 8         | 3, 4  | the tests of today; `git diff` shows only added tests in `src/shared/game`                        |
| 9         | 2     | `src/shared/rooms/dark.test.ts`                                                                   |
| 10, 11    | 1, 2  | `src/shared/game/clearFlag.test.ts`, `src/shared/rooms/clearedFlags.test.ts`                      |
| 12        | 8     | `content/rooms/boiler-room.test.ts`, the playthrough                                              |
| 13        | 7, 8  | `content/rooms/rooms.test.ts`; the 57 choices also in `boiler-room.test.ts`                       |
| 14 – 19   | 7     | `content/rooms/boiler-room.test.ts`, the tables; that a text says what its row says: the reviewer |
| 20        | 5, 10 | `src/client/tv/darkness.test.ts`, `adventure-end.spec.ts`; the look: Bartosz's playtest           |
| 21        | 5     | `src/client/tv/darkness.test.ts`; the look: Bartosz's playtest                                    |
| 22        | 5     | the reviewer reads `RoomScene.ts`; smoothness on the laptop: Bartosz's playtest                   |
| 23        | 6     | `src/client/tv/objectShapes.test.ts`                                                              |
| 24        | 3, 7  | `tests/e2e/card-layout.spec.ts`                                                                   |
| 25        | 9     | `src/server/boilerRoom.test.ts`                                                                   |
| 26        | 10    | `tests/e2e/adventure-end.spec.ts`                                                                 |
| 27, 28    | –     | **left for Bartosz's playtest**                                                                   |

## Breakages

Each is made by hand once, must turn a test red, and is taken back. None was tried yet.

| Breakage                                                                  | Must be noticed by                                           |
| ------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `<` instead of `<=` in `isWithin`                                         | `light.test.ts`, the lists for 2 and 3                       |
| `inspect` asks for the light before the open close-up, or `typeCode` asks | `light.test.ts`, criterion 5                                 |
| `nearby` is sent in the dark                                              | `light.test.ts`, `boilerRoom.test.ts`                        |
| `lightOf` forgets the lantern in the hands                                | `light.test.ts`, playthrough                                 |
| the check of a cleared flag without keypads, or without `darkUntil`       | `clearedFlags.test.ts`                                       |
| rule 2 and rule 3 of a valve change places                                | table of 14 (a valve never closes)                           |
| the lever without its rule for `heartOpen`                                | table of 14, the 32 settings. A playthrough would not see it |
| the steam does not stop the valves                                        | table of 18                                                  |
| digit 3 or 4 without `steamOn`                                            | table of 16                                                  |
| on Hard the code may have a 3, or one close-up has a `helper`             | table of 19                                                  |
| two outer rings change places, or one is left out                         | `darkness.test.ts`                                           |
| the light gets no slide                                                   | `roomSlides.test.ts`                                         |
| the layer is made in `texts`                                              | `adventure-end.spec.ts`, the colors of the strip             |
| two signs differ only in color; the open wheel is only golden             | `objectShapes.test.ts`                                       |
| a lantern with a question mark                                            | `itemShapes.test.ts`                                         |
| `replay.ts` does not wait for the open valve                              | perhaps nothing: it is a race. Read it in the review         |

## Choices

Bartosz can change each of them later. None is hard to reverse, so there is no ⚠️.

| Question                                                          | Options                                                                                   | Chosen | Why                                                                                              | Cost to change later       |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------ | -------------------------- |
| 1. How is the darkness built?                                     | a) one layer over everything, b) a layer over floor and walls, things shown by their tile | b      | with a) the carrier, the lamp and the rune board are in the dark; b) also matches rule 2 exactly | medium: `RoomScene.ts`     |
| 2. How dark is it outside the light?                              | a) 92 percent as in file 03, b) completely                                                | b      | criterion 20 says that nothing can be seen                                                       | one number                 |
| 3. When does an elf become a cap?                                 | a) at the beginning of the step, by the tiles of the view, b) in the middle of the slide  | a      | the same answer as on the phone, and drawn at most once for a step; the difference is 130 ms     | small                      |
| 4. The hint about the label on the card of the lantern            | a) leave it, b) a new field, so that the phone can leave it out                           | a      | the spec does not ask for it, and the sentence does no harm                                      | small: one field, one line |
| 5. Action with full hands at a valve                              | a) uses the valve, b) puts the lantern down                                               | a      | the same in every room; the one with the lantern can use objects, as the spec wants              | small                      |
| 6. Another item in the hands in the dark                          | a) it cannot be put down, b) it can                                                       | a      | rule 3 says that only walking works; no room has this case                                       | one line                   |
| 7. Is the bubble of the Magnifier shown above an elf in the dark? | a) no, b) yes                                                                             | a      | the spec says only the cap and the eyes                                                          | one line                   |
| 8. What may change for the lantern on a level?                    | a) only the radius, b) also name and label, as for other items                            | a      | criterion 9 says it literally                                                                    | one word                   |
| 9. Where do the E2E tests split?                                  | a) two files at the Boiler Room, with stand-ins for what came before, b) a longer limit   | a      | each half stays far from its limit, and the next room has a place                                | small, only tests          |

## Risks

- **The darkness was not tried in a browser.** Its geometry is _measured_, its look is not. Edges of neighbouring polygons could show as thin lines, and half-visible furniture could look odd while it fades, because every face has its own alpha. Look at it in step 5. If lines are seen, draw each ring as one polygon with a cut, or let the rings overlap by half a pixel.
- **The Christmas laptop.** One layer of 8 polygons that do not overlap covers the screen once, and hidden things are not drawn, so it should be light. This is reasoned, not measured. If it is slow, use fewer pieces for the ovals.
- **Lit furniture on black ground** may look cut out. The sign of a valve is then easy to see, but only the playtest can judge the mood.
- **The flat things move to their own container**, also in the rooms of today. The order stays the same; the pixel tests of the Packing Room in E2E are the protection.
- **The solver is harder than the others:** two elves have to move together. If step 8 grows beyond an hour, commit the solver with the levels first, and the lost players after it.
- **`npm run check` gets longer**: by the new integration test in its own file, and by one more room in `familyAdventure.test.ts` (15 s of 120 s with four rooms).
- **A test that already fails now and then:** `itemsInSight.test.ts` failed in one of two full runs of `npm run check` in the plan phase, with no code changed. Its slowest case takes 3.6 s alone (_measured_), and the limit is 5 s, so too little time is the likely cause; the message itself was not kept. If it fails again with 30 s, it is another problem: read the message and do not raise the limit again.
- **5 to 10 minutes** is an estimate of the spec. Waiting for the light could bore somebody; only the playtest can show it.

No open questions that would stop the work.

## ADR

Needed? No, see "Approach".
