# Plan 019. Carried items

- Spec: `docs/specs/019-carried-items.md` (story S-36)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Branch: `night/2026-12-19` (night mode, rule 1; otherwise `feat/019-carried-items`)

## Approach

Items are an optional list in the room file, and a place is four more fields of an object. The game keeps one thing about them: where each item is.
One pure function, `deedAt(game, room, elf, tile)`, says what Action will do. The rules carry it out, and the view of the phone takes the name of the button from it, so the button cannot lie.
The TV draws a lying item as one more thing that stands on the floor, and a carried one into the picture of its elf, so it slides and is sorted with the elf without any new code.

_Measured_ means: run on 2026-12-20 in a throwaway copy outside the repo (desktop, Windows, Chromium) with a prototype of the shared code, the protocol, the hub, the card, the pictures of the TV and the test room. Everything else is read from the code or reasoned. Nothing was seen on the TV, on a real phone or on the Christmas laptop.

### The room file

```jsonc
{
  "objects": [
    {
      "id": "table", "look": "table", "tiles": [{ "x": 1, "y": 2 }, { "x": 2, "y": 2 }], "blocks": true,
      "waitsFor": ["parcelA", "presentRed"], // with this field the object is a place
      "completeFlag": "tableFull",
      "completeMessage": { "pl": "Stół jest pełny!", "en": "The table is full!" },
      "wrongMessage": { "pl": "To nie należy na stół.", "en": "This does not belong on the table." }
    }
  ],
  "items": [
    {
      "id": "parcelA", "look": "parcel", "tile": { "x": 8, "y": 5 },
      "name": { "pl": "Brązowa paczka", "en": "Brown parcel" },
      "label": { "pl": "Nalepka: na stół", "en": "Sticker: to the table" } // optional
    },
    { "id": "presentRed", "look": "present", "color": "red", "tile": { "x": 6, "y": 4 }, "name": { … } },
    { "id": "parcelD", "look": "parcel", "tile": { "x": 3, "y": 4 }, "name": { … }, "inRoom": false } // only on Hard
  ],
  "levels": {
    "easy": {
      "items": { "parcelA": { "inRoom": false } }, // left out, so the place must not wait for it
      "table": { "waitsFor": ["presentRed"] }
    },
    "hard": {
      "items": { "parcelD": { "inRoom": true }, "presentRed": { "label": null } },
      "table": { "wrongMessage": { … } }
    }
  }
}
```

- `color`: `red`, `green`, `blue`, `gold`, `purple` (the five hues of file 02); exactly for a present.
- A field cannot be taken away on a level. So `inRoom` (left out = `true`) says whether the item is there, and `"label": null` means no label.
- **Levels** replace whole fields by id, as for objects and plates. Items: `name`, `label`, `inRoom` may change; `id`, `look`, `color`, `tile` may not. Places: `waitsFor`, `completeMessage`, `wrongMessage` may change; `completeFlag` may not.
  Four flat fields need no new kind of merging. The price: an object is a place on every level or on none.
- `items` joins `NOT_IDS` in `objects.ts`, so no object may have this id.
- An item that is not in the room is still read (shape, texts, size of the room), but its tile is not compared with anything.

- `src/shared/rooms/items.ts` (new): the looks and colors, `RoomItem { id, look, color | null, tile, name, label | null }`, `readRoomItems(value, size)`, `refuseCoveredItems(items, objects, plates, startTiles)`, `refuseWrongPlaces(objects, items)`.
- `objects.ts`: `MAX_ITEMS_IN_PLACE = 6`; `RoomObject.place: { items, flag, message, wrongMessage } | null`, whose flag joins the set in `refuseFlagsNobodySets`. `Room.items` has only the items that are in the room on this level.

The two checks run at the end of `readRoom` on the whole list, so that `items[3]` in an error is the third entry of the file also when an earlier one is not in the room. `readLevels` gets the ids of all items, also of those with `inRoom: false`.

**Errors.** In front stands `Cannot load the room from …: `, and for a mistake only on a level `levels.hard: `. _Measured_, except the two marked \*: the wording for the table is a little better than that of the prototype, and the example with `size` was not run.

| Mistake (the order of the spec)    | The rest of the error                                                                                                                                        |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| same id                            | `items[0] and items[1] have the same id "parcelA"`                                                                                                           |
| unknown look, color                | `items[0].look is not a known look: "box"`, `items[3].color is not a known color: "teal"`                                                                    |
| present without, parcel with       | `items[3].color is missing, but the item is a present`, `items[0].color is only for a present`                                                               |
| no name                            | `items[0].name: must be an object with the texts "pl" and "en"`                                                                                              |
| one language                       | `items[0].name: "en" is missing`; the same for `.label`, `objects[1].completeMessage`, `.wrongMessage`                                                       |
| outside the room                   | `items[0].tile (10, 2) is outside the room`                                                                                                                  |
| blocking object                    | `objects[1] blocks items[0].tile (1, 2)`                                                                                                                     |
| starting tile                      | `items[0].tile (3, 6) is also startTiles.strongman`                                                                                                          |
| plate                              | `items[0].tile (8, 5) is also plates[0].tiles[0]`                                                                                                            |
| another item                       | `items[0].tile and items[1].tile are both (8, 5)`                                                                                                            |
| a place without items              | `objects[1].waitsFor must be a list that is not empty` (also when only the other fields are there)                                                           |
| more than 6                        | `objects[1].waitsFor has 7 items, and the most is 6`                                                                                                         |
| not in the room                    | `objects[1].waitsFor[0]: no item in the room has the id "parcelD"`                                                                                           |
| twice; in two places               | `objects[1].waitsFor[0] and objects[1].waitsFor[1] are both "parcelA"`; `… and objects[2].waitsFor[1] are both …`                                            |
| no flag                            | `objects[1].completeFlag must be a text that is not empty`                                                                                                   |
| no message                         | `objects[1].wrongMessage: must be an object with the texts "pl" and "en"`                                                                                    |
| a pushed place                     | `objects[1].waitsFor must be left out, because rules[0].effects[0] pushes the object`                                                                        |
| table or conveyor too small \*     | `objects[1].waitsFor has 3 items, but its table has room for 2`                                                                                              |
| _not in the spec:_ shapes          | `items must be a list`, `items[0].inRoom must be true or false`, `items[0].size is not a known field` \*, `objects[1].id must not be "items"`                |
| _not in the spec:_ levels          | `levels.hard.items.foo is not an item of the room`, `levels.hard.items.parcelA.tile must be the same on every level`, `levels.hard.table.completeFlag must…` |
| left out, but a place waits for it | `levels.easy: objects[1].waitsFor[2]: no item in the room has the id "presentBlue"`                                                                          |

### What the game keeps

```ts
// gameState.ts: GameState. Plain JSON, as the rest.
/** Where every item of the room is, by its id. */
readonly items: Readonly<Record<string, ItemSpot>>;
/** When the player last picked up or put down, on the clock of the server. */
readonly handsUsedAt: Readonly<Record<PlayerId, number>>;

// src/shared/game/items.ts (new)
export type ItemSpot = { tile: Tile } | { elf: ElfId } | { object: string; nth: number };
```

`nth` counts the items of the place as they come, so an item never moves on the table when the next one arrives. An id is read with `Object.hasOwn`, because it may be `constructor` (S1 of review 018).
A place is **complete** when all its items are in it; its flag is only set, never read. For S-41: `items` belongs in a save; `handsUsedAt` does not, as `plates`, because the clock starts again.

### What Action does (`src/shared/game/deeds.ts`, new)

```ts
export type Deed =
  | { does: 'pickUp'; item }
  | { does: 'putIn'; item; object; place; filled }
  | { does: 'refuse'; place }
  | { does: 'use'; object; rule }
  | { does: 'putDown'; item }
  | { does: 'cannotLieHere' }
  | { does: 'nothing' };
export function deedAt(game: GameState, room: Room, elf: ElfId, tile: Tile): Deed;
export const ACTION_NAMES = ['use', 'pickUp', 'putDown'] as const;
export function actionNameOf(deed: Deed): ActionName; // nothing and use = use; pickUp; the other four = putDown
```

| Hands | In this order                                                      | Deed                                                        | Button    |
| ----- | ------------------------------------------------------------------ | ----------------------------------------------------------- | --------- |
| empty | an item under the elf                                              | `pickUp`                                                    | `pickUp`  |
| empty | the first object in reach with rules has one that fits / otherwise | `use` / `nothing` (today's `nothingHere` or `tryMagnifier`) | `use`     |
| full  | a place in reach has the carried item in `waitsFor`                | `putIn`: `itFits`, or with the last one flag and message    | `putDown` |
| full  | another place in reach that is not complete                        | `refuse`: its `wrongMessage`                                | `putDown` |
| full  | the first object in reach with rules has one that fits             | `use`                                                       | `use`     |
| full  | no plate and no item under the elf / otherwise                     | `putDown` / `cannotLieHere`                                 | `putDown` |

- **An object whose rules do not fit now** (full hands): Action cannot use it, so the item is put down. As today, only the first object with rules is asked, not the next one. An object that always has a message "uses" it; so next to it nothing can be put down, as the spec says.
- **Several places:** at most one waits for the item, because an item belongs to one place. Among the others the order of the file, and those with a set `lastWhen` last, as for every object (`firstInReach` in `placedRoom.ts`).
- **A covered object** is out of reach, also as a place. **A complete place** counts only with its rules and close-ups; without rules the next line of the table is used.
- **A crate in reach with full hands** is pushed, when it has a rule that fits. An item can lie on the tiles of objects that do not block, e.g. a door.

**The double tap.** With `now - handsUsedAt[id] < 500`, a deed whose button is `pickUp` or `putDown` is ignored: `use` returns the same state object, so nothing is sent and the time does not start again. At exactly 500 ms it counts.

- After picking up this covers all four deeds with full hands, also putting into a place and its "wrong" message. After putting down or into a place it covers picking up whatever lies here.
- `pickUp`, `putDown` and `putIn` write the time; `refuse` and `cannotLieHere` do not, because the hands have not changed.
- **`use` is not ignored**, because it is not the opposite. So two taps on an item in front of a usable door pick it up and go through the door. The README for authors says not to put items there.
- The views have no clock: the name of the button changes at once, and a tap in this half second does nothing.
- When the player disappears, the time goes with the hands.

### Nothing gets lost

| The carrier goes away                            | What happens                                                                                                              |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| absent, or the seat has ended                    | `gameAfterLobbyChange`: every carried item whose elf is not in the new `tiles` falls from its old tile, `game.tiles[elf]` |
| several at once                                  | one after the other in the order of the file, each seeing where the one before has landed                                 |
| a return whose loss was not noticed              | `withoutPrivate(game, lobby, id, room)` drops it at the elf, which has never left the floor, and clears the time          |
| the next room; playing again; the last seat ends | a new `GameState` with the items of its room and `handsUsedAt: {}`; or `null`                                             |
| the room is completed                            | nothing. A player lost after that still drops the item, or it would be carried by nobody                                  |

- **`isSame`** also compares `items` and `handsUsedAt` (both come back as the same object when nothing fell). `settlePlates` stays the last line: an item changes nothing about plates.
- **The hub.** The item may fall under another elf, whose button and card then change. Today `join` writes `this.game` directly and informs only the new phone and the TVs. It will call `changeGame(withoutPrivate(…))` **before** the new phone is put into `players`, and then go on as today; `wasLooking` is not needed any more.
  _Measured:_ with this change all existing tests of the server pass without an edit, the new page gets one `phoneView` with empty hands and „Podnieś”, the TV gets the item on the floor, and the third client gets nothing.

**Where it lands** (`landingTile`): a search step by step from the tile of the elf over tiles that no object blocks, elves left out; the first one without a plate and without an item. `DIRECTIONS` is the order of equally near tiles. So an elf can walk there from here.

- _It can fail:_ a crate may shut off a corner whose tiles all have items or plates. Then the nearest allowed tile of the whole room by the number of steps in an empty room, then the smallest `y`, then `x`, as in `nearestFreeTile`; the way there opens when the crate is moved. _Measured_ with an item in a corner closed by furniture and a crate: it lands behind the crate.
- _There always is one:_ at Start the 6 starting tiles, the plates, the items and the blocked tiles are all different, so at least 6 tiles are allowed. A push does not change the number of blocked tiles and never ends on a plate or an item. Items only leave the floor or come back one by one. So at least 6 remain, whatever is carried.

**`pushObject`** refuses a tile where nothing may lie, with one function for both: `canLieOn(game, room, tile)` = no plate, no item. It returns `null`, and the player gets `blockedText` (_measured_).

### What is sent

- `tvView`, in `room` and `roomDone`: `items: TvItem[]` in the order of the file, `TvItem = { look, color | null, hasLabel, at: ItemSpot }`.
- `phoneView`: `carrying: { name, label | null } | null`; `itemHere`, the name of the item under the elf or `null`; `action: ActionName`.
- `TOAST_CODES`: also `itFits` and `cannotLieHere`.
- **Never sent:** ids of items (an author will call one `decoy`), names and labels to the TV, `waitsFor`, the flag, how many are missing. The TV knows an item by its number in the list, which does not change within a room. `action` is `putDown` at a right and at a wrong place, so it tells nothing. The phone gets neither look nor color, because the card does not use them.
- On `done`, `onTheWay` and before Start: `null`, `null`, `use`.
- **Validation** in `protocol.ts`: known look; a known color exactly for a present, otherwise `null`; `hasLabel` a boolean; `at` is a tile inside the room, or an elf of a player on the floor, or an object of this view with `nth` 0–5; `carrying` has a name in both languages and a label in both or `null`; a known `action`. A missing field is an invalid message. `v` stays `0`.

### The TV

`src/client/tv/itemShapes.ts` (new, pure) makes a box from a point on the floor and its width on the screen: its own small `Projection`, whose one tile is the item. Height 0.4 of the width for a parcel, 0.5 for a present. The tape goes over the top and down the left face; the ribbon is two thin boxes, as of today's `present`.

| Where (width in px)      | 44 px tiles | 72 px | 96 px | Rule                                                         |
| ------------------------ | ----------- | ----- | ----- | ------------------------------------------------------------ |
| on the floor             | 30          | 36    | 48    | half a tile as in the design, at least 30                    |
| above an elf             | 22.5        | 27    | 36    | 0.75 of that; the lowest corner 72 px above the feet         |
| on a table or a conveyor | 16.7        | 27.4  | 36.5  | 0.38 of a tile, at 0.25 and 0.75 along `x`, 46 or 29 px high |

| Color (from `oklch` in file 02)     | left      | right     | top       | edge      |
| ----------------------------------- | --------- | --------- | --------- | --------- |
| parcel 0.62 0.08 70; tape `#7d5c35` | `#a57e4f` | `#8c6638` | `#c2996a` | `#6e4a1a` |
| `red` 0.58 0.16 25                  | `#c74b47` | `#ac3031` | `#e76761` | `#8a0314` |
| `green` … 150                       | `#009342` | `#007b2a` | `#37b05d` | `#005d06` |
| `blue` … 245                        | `#0080d1` | `#0067b7` | `#1e9cf0` | `#004996` |
| `gold` … 85                         | `#a56f00` | `#8c5700` | `#c28b00` | `#6e3a00` |
| `purple` … 305                      | `#915dc5` | `#7945ab` | `#ac78e3` | `#5d258b` |
| ribbon 0.82 0.13 85                 | `#ebbd57` | `#d0a43a` | `#ffdb76` | –         |

- **In hands:** drawn into the `Graphics` of the elf in `updatePictures`, again only when the elf gets or loses an item or opens a close-up. So it slides and is sorted with its elf.
- **The „?”** on a light circle in the middle of a carried item with a label, parcel or present: dark lines from `line` and `circle`, not a text, so no texture is made. On the ribbon a „?” without the circle could not be read.
- **The magnifier** of an elf with an item moves to the right by half the width of the item and 21 px, at its usual height. Above the item it would be cut at the top of a 16×12 room (calculated: about 20 px over the edge; today it already is 4 px over in the farthest corner).
- **On the floor and in places:** one `Graphics` per item in `standing`, kept in a `Map` by the number of the item and made again only when its key (look, color, place, room) changes. In `placeStanding` the order of the input is furniture, items by `nth`, elves. `inDrawingOrder` keeps it for equal tiles: an item is over its table, the right one over the left one, and an elf over the item it stands on. `nth` gives the tile of the object, `floor(nth / 2)`.
- In an object with another look there is no picture.
- **The hidden text:** one `tv-item` per item with `data-look`, `data-color`, `data-label` and `data-at`: `3,4`, `elf:tiny` or `object:table`.

_Measured:_ screenshots at 44, 72 and 96 px with six elves, four items on a table, two on a conveyor and four on the floor: the order and the sizes are as described, the item, the „?” and the magnifier can be seen together, no errors. One thing to know: a carried item covers the face of an elf that stands one tile behind (up the screen) on the same line.

### The phone

`CardKind`: `closeUp`, `carrying`, `itemHere`, `nearby`, `plate`, `empty`. One new content in `card.ts` for both item cards: heading, name (22 px), label on a light sheet (20 px, bold), the sentence, and „Obok ciebie: …” in bold when there is `nearby`. `carrying` has the colors of a parcel (`#a57e4f`, tape `#98734a`, text `#141a29`: contrast 4.7 and 4.0, calculated).

- **Limits, checked by tests:** a name of an item has at most **24** characters, a label **40**. The name of an object in a room with items has at most 40.
- _Measured_ at 360×640 in both languages with ordinary words of these lengths: the content is at most 212 px high, and there is room for 216. A name of 30 with a label of 40 was too high by 8 px before the padding of the sheet became 6 px.
- **The button** (22 px, circle of 100 px): „Podnieś” 81 px, „Połóż” 57, „Pick up” 76, „Put down” 99, which touches the edge. With `padding: 0 8px; line-height: 1.1` „Put down” takes two lines; the others stay in one. The circle does not change.

## The test adventure

`tests/adventures/carried-items` with one room, `test-parcels`, 10×8, 88 px, starting tiles as in `test-together`.

| Part     | Content                                                                                                                                                                                                                         |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Door     | (4,0) (5,0), `openWhen: "doorOpen"`. Rules: `doorOpen` → the end; `tableFull` and `beltFull` → sets `doorOpen`, message; otherwise a message. `openWhen` takes one flag, so the first Action opens it and the second one leaves |
| Table    | (1,2) (2,2), a place with a close-up (a note), so „Obok ciebie” can be tried                                                                                                                                                    |
| Conveyor | (7,2) (8,2), a place without rules and close-ups                                                                                                                                                                                |
| Items    | parcels A (8,5), B (1,5), C (4,3); presents red (6,4), blue (8,7), green (1,7). A, red, blue belong on the table, the others on the conveyor. Labels „Nalepka: na stół” / „Nalepka: na taśmę”                                   |
| Easy     | 4 items: without C and the blue present                                                                                                                                                                                         |
| Hard     | a decoy D at (3,4), „Nalepka: pusta, donikąd”; the green present has no label; another `wrongMessage` of the conveyor                                                                                                           |

All parcels look the same on the TV, so only the one who carries one can say where it belongs. _Measured:_ it loads on every level and is completed with 2, 3, 4, 5 and 6 players by real steps; every elf can walk to every item; nobody cuts the floor in two.

**The playtest**, in PowerShell in the folder of the repo (at least 2 players; alone: one normal and one private window):

```powershell
$env:ADVENTURE_DIR="tests/adventures/carried-items"; npm run start
Remove-Item Env:ADVENTURE_DIR   # afterwards, or the family gets the test room
```

**The helper:** `itemsOutOfReach(room)` and `placesOutOfReach(room)` in `testFloor.ts`, like `platesOutOfReach`; used by `rooms.test.ts` for every room and level, and by the test of the new adventure, which proves with a walled-in item and place that they can fail.

## Files

| File                                                                                                                         | Change                                       |
| ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `src/shared/rooms/items.ts`, `src/shared/game/items.ts`, `src/shared/game/deeds.ts`, each with its test                      | new                                          |
| `src/shared/rooms/{objects,levels,room,placedRoom}.ts`                                                                       | change – read items and places, find a place |
| `src/shared/game/{gameState,reduceGame,push,phoneView,tvView,testFloor}.ts`, `src/shared/protocol.ts`, `src/shared/index.ts` | change                                       |
| `src/server/hub.ts`                                                                                                          | change – `join`                              |
| `src/server/items.test.ts`, `itemRooms.test.ts`; `testServer.ts` (`ITEMS_ADVENTURE_DIR`)                                     | new; change                                  |
| `src/client/tv/itemShapes.ts` with its test                                                                                  | new                                          |
| `src/client/tv/{RoomScene,roomView,drawElf,mirror}.ts`                                                                       | change                                       |
| `src/client/phone/{card,phoneScreens,main,strings}.ts`, `styles.css`                                                         | change                                       |
| `tests/adventures/carried-items/`, `tests/e2e/items.spec.ts`                                                                 | new                                          |
| `content/rooms/rooms.test.ts`, `tests/e2e/card-layout.spec.ts`                                                               | change                                       |
| Documents                                                                                                                    | step 10                                      |

**Existing tests that only get the new fields.** _Measured_ with `tsc` and a run of all 3324 unit and integration tests: 23 test files build whole states or views. After the fields were added, 3 tests that compare a whole view or list the fields of `tvView` still had to learn `items`. All playthroughs and all tests of the server passed without a change of what they check (16). The 8 E2E tests of `card-layout.spec.ts` and `plates.spec.ts` passed, too; the rest of the E2E suite was not checked.

| Step | New in                                                                                                                                                                                  |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | `items: []` in whole `Room`s, `place: null` in whole objects: `finder`, `floor`, `gameState`, `playAgain`, `reduceGame`, `tvView`, `adventure`, `placedRoom`, `room` tests              |
| 2    | `items: {}`, `handsUsedAt: {}` in whole `GameState`s: `gameState`, `nextRoom`, `phoneView`, `playAgain`, `reduceGame`, `tvView` tests, `rooms.test.ts`                                  |
| 3    | two more arguments of `withoutPrivate` in `gameState.test.ts`                                                                                                                           |
| 4    | the views: `protocol`, `tvView`, `phoneView`, `roomView`, `doneView`, `doneLayout`, `tvModel`, `phoneModel`, `phoneSession`, `elfChoice` tests; `card-layout.spec.ts`, `plates.spec.ts` |

## Steps

Each step: tests first and see them fail, then code, `npm run check`, tick, commit. The family's game can be played after every step. The minutes are the size of a step in the scale of the workflow, not a forecast.

- [x] 1. **Items and places in the room file** (60 min). Commit `feat(019): items and their places in the room file`.
  - `src/shared/rooms/items.test.ts`: a parcel and a present as written; no items; every row of the table of errors with its exact text, also on a level (17). Levels: an item left out on Easy, one only on Hard, `label: null`, another name, other items and messages of a place with the same flag, the other level as Normal (18). The flag of a place may be used by `openWhen` and by a rule. An item may lie on the tile of a door.
  - `roomFile.test.ts`: the name of the file in front of one new error, and of one on a level (17).
  - Code: `rooms/items.ts`, `objects.ts`, `levels.ts`, `room.ts`.
- [x] 2. **What Action does** (60 min). Commit `feat(019): elves pick up, carry and put down items`.
  - `src/shared/game/deeds.test.ts`, with a room made in the test (a table and a chest that are places, a door that waits for a key item, a safe with a keypad, a crate, a shaft, plates): every row of the table, the deed and the name of the button **before** the press (4); every corner case in the list under it.
  - `src/shared/game/items.test.ts`: picking up (1), walking and putting down elsewhere (2), a tile with an item and a plate, also a dark and a done one (3), 499.9 ms and 500 ms, the same state object, the time that does not start again, for both directions and for a place (5), walking over (6), both orders of two items and who gets which message (7), a wrong item and a decoy change nothing but the toast (8), two places (9), the complete door with empty and full hands (10), plates, code and Magnifier with an item in the hands (15).
  - `strings.test.ts`: the two messages. Code: `game/items.ts`, `deeds.ts`, `placedRoom.ts`, `gameState.ts`, `reduceGame.ts`, `strings.ts`.
- [x] 3. **Nothing gets lost** (60 min). Commit `feat(019): the item of a lost player falls on the floor`.
  - `game/items.test.ts`: a lost player and another one who takes the item, the returning player with empty hands and without the time (11); on a plate and on an item (12); behind furniture the near tile across a wall is not taken; several players at once; the fallback with the crate; a seat that ends; the crate next to an item, in all four directions, with `blockedText` (13); the state survives `JSON.parse(JSON.stringify())`.
  - `gameState.test.ts`: nothing changed = the same object, also with an item in the hands; `withoutPrivate` alone. `nextRoom.test.ts`, `playAgain.test.ts`: nothing is left (14).
  - Code: `game/items.ts`, `gameState.ts`, `push.ts`, `hub.ts`.
- [x] 4. **Views, the protocol and real connections** (60 min). Commit `feat(019): the tv and the phones are told about items`.
  - `tvView.test.ts`, `phoneView.test.ts`: the fields in every situation, also `done` and `onTheWay`; the card data of 21–23. `protocol.test.ts`: both messages go through unchanged; every wrong value of "What is sent" is refused.
  - `src/server/items.test.ts`: the connection is lost and the player returns (11); a loss that was not noticed, with another elf on the tile where the item lands: its phone gets the new button, a third one nothing; a reloaded TV shows the same items (26). A whole game on every level, all frames: a label only to the phone that carried it at that moment, no id, no `waitsFor`, no flag, no „decoy” anywhere; the same search finds the label where it should be (25).
  - Code: `tvView.ts`, `phoneView.ts`, `protocol.ts`.
- [x] 5. **The TV draws items** (60 min). Commit `feat(019): the tv shows the items`.
  - `itemShapes.test.ts`: for 44, 72 and 96 px: a lying item inside its tile (all its floor corners), the carried one smaller and above 70 px, two on a tile of a table that do not touch, none in a safe; looks and colors differ; the „?” exactly with a label and only in hands; the boxes of the item and of the magnifier do not overlap (20); the order furniture, items, elves on equal and neighbouring tiles (19); the key changes only with look, color, place and room.
  - `roomView.test.ts`: the items are in the view. `roomSlides.test.ts` does not change.
  - Code: `itemShapes.ts`, `drawElf.ts`, `roomView.ts`, `RoomScene.ts`, `mirror.ts`. Look at it once in the browser with a temporary adventure outside the repo and compare with file 02.
- [x] 6. **The card and the button** (60 min). Commit `feat(019): the phone shows what its elf carries`.
  - `phoneScreens.test.ts`: the order of the six kinds (21–23). `strings.test.ts`: all texts of the spec in both languages.
  - `card-layout.spec.ts`: carrying with and without a label, lying, each with and without `nearby`, with the longest name, label and names of objects; the three names of the button. `measure` gets the width of the text of the button (a `Range`), because today it sees only its box; it must fit the circle at its height (24). Run this file; it has a limit of 120 s.
  - Code: `card.ts`, `phoneScreens.ts`, `main.ts`, `strings.ts`, `styles.css`.
- [x] 7. **The helper and the limits for all rooms** (30 min). Commit `test(019): every elf can walk to every item and place`.
  - `testFloor.ts`, used by `rooms.test.ts` for every room and level; 24, 40 and 70 characters. `src/shared/game/testFloor.test.ts`: a walled-in item and place are found.
- [ ] 8. **The test adventure** (45 min). Commit `test(019): a test adventure with parcels`.
  - `src/server/itemRooms.test.ts`: completed on every level with 2 to 6 players by real steps of `reduceGame`, which also checks before each press that the button says the right name (28); items, labels and places per level (18); the decoy fits nowhere; helpers and limits; `content/adventure.test.ts` (existing, unchanged) (29).
  - Start the server once with the command of the playtest.
- [ ] 9. **E2E** (60 min). Commit `test(019): two players carry the parcels and leave`. Run the file, then the whole suite.
  - `tests/e2e/items.spec.ts` with its own server on port 3103, on Easy: „Podnieś”, the card with the label on one phone only and not in the page of the other or of the TV (21); next to the table „Obok ciebie: Stół z kartką”, and the Magnifier opens the note and the TV shows both (20, 22); the conveyor refuses it; every item in its place; the first Action opens the door, the second one leaves (27). `tv-item` follows every change (19).
  - On the canvas: the color of a present above the moved elf and no longer on the floor.
  - **Proof, not committed:** `viewForPhone` with its own copy of the decision that forgets places; `<=` instead of `<` at 500 ms; an ignored tap that writes the time; no drop in `gameAfterLobbyChange`; no drop in `withoutPrivate`; `join` that informs only the new phone; the search for a tile through furniture; no item in `canLieOn`; the label in `tvView`; the id in `tvView`; elves before items in `placeStanding`; a place that sets its flag with the first item. Each must make a test fail; write the results in the night log.
- [ ] 10. **Documents** (45 min). Test: `npm run check`. Commit `docs(019): …`.
  - `PROTOCOL.md`: `items`, `carrying`, `itemHere`, `action`, the two codes, what Action does with an item, the half second, the lost player, and the sentence about who gets what after a `join`. `ARCHITECTURE.md`: "Items" in "Rooms as data", the third test adventure.
  - `GDD.md` section 0 (carried item, right place), section 2 (the names of the button), section 4 (the block).
  - `content/rooms/README.md`: the fields, errors, levels (leaving out, only on Hard, `label: null`), the limits; no item where a usable door or safe is in reach; a gold present looks a little like a parcel; a place needs an object that is one on every level; two places with the same flag.
  - README files of `src/server` (with the command of the playtest), `src/client/tv`, `src/client/phone`, `tests/e2e`.

### Criteria

GAME = `src/shared/game/items.test.ts`, DEEDS = `src/shared/game/deeds.test.ts`, FILE = `src/shared/rooms/items.test.ts`, SRV = `src/server/items.test.ts`, ROOMS = `src/server/itemRooms.test.ts`, E2E = `tests/e2e/items.spec.ts`.

| Criterion                                                 | Step    | Test                                                              |
| --------------------------------------------------------- | ------- | ----------------------------------------------------------------- |
| 1–3. Pick up, carry, cannot lie here                      | 2       | GAME                                                              |
| 4. Every row and the button                               | 2, 4    | DEEDS, `phoneView.test.ts`                                        |
| 5–10. Double tap, walking over, places, the complete door | 2       | GAME                                                              |
| 11. The connection is lost                                | 3, 4    | GAME, SRV                                                         |
| 12, 13. On a plate or an item; the crate                  | 3       | GAME                                                              |
| 14. Next room, playing again                              | 3       | `nextRoom.test.ts`, `playAgain.test.ts`                           |
| 15. Plates, code, Magnifier                               | 2       | GAME                                                              |
| 16. Rooms without items                                   | 1–9     | existing: `packing-room-v1*.test.ts`, `src/server/*.test.ts`, E2E |
| 17. Mistakes in the file                                  | 1       | FILE, `roomFile.test.ts`                                          |
| 18. Levels                                                | 1, 8    | FILE, ROOMS                                                       |
| 19. Drawn where they are                                  | 5, 9    | `itemShapes.test.ts`, E2E; the look: **Bartosz**, playtest        |
| 20. Item and magnifier                                    | 5, 9    | `itemShapes.test.ts`, E2E                                         |
| 21, 22. The card, „Obok ciebie”                           | 4, 6, 9 | `phoneView.test.ts`, `phoneScreens.test.ts`, E2E                  |
| 23. Standing on an item                                   | 4, 6    | `phoneView.test.ts`, `phoneScreens.test.ts`                       |
| 24. 360×640                                               | 6       | `card-layout.spec.ts`                                             |
| 25, 26. What is sent; a reloaded TV                       | 4       | SRV                                                               |
| 27. Two phones leave the room                             | 9       | E2E                                                               |
| 28. Every level with 2 and 6                              | 8       | ROOMS                                                             |
| 29. The adventure of the family                           | 8       | `content/adventure.test.ts` (existing)                            |
| 30. Nobody explains; a smooth picture                     | –       | **Bartosz**, playtest, on the Christmas laptop                    |

## Risks and questions

- **The „?” is small.** At 72 px tiles it is about 12 px high, 18 on a 1080p TV, like in the design. Whether it makes others ask from the sofa, only the playtest can say. The size is one number.
- **Fonts of real phones** are a little wider or narrower than in Chromium on Windows. The card scrolls inside when a text does not fit, and no button moves.
- **A short loss of Wi-Fi drops the item** (decided by the spec). The player stands on it afterwards and has „Podnieś”.
- **A smooth picture:** up to about ten more small `Graphics` that stand still. Not measured on the laptop.

There are no open questions. Choices of this plan, made by Claude in night mode on 2026-12-20, to be confirmed by Bartosz:

| #   | Question                                         | Options                                                                 | Chosen            | Why                                                                                     | Cost to change later |
| --- | ------------------------------------------------ | ----------------------------------------------------------------------- | ----------------- | --------------------------------------------------------------------------------------- | -------------------- |
| 1   | The fields of a place                            | one nested `place` / four flat fields                                   | flat              | levels replace whole fields, so the flag stays the same without a new kind of merging   | small: reader, files |
| 2   | An item only on some levels                      | a list of items per level / `inRoom`                                    | `inRoom`          | look and tile are written once                                                          | small                |
| 3   | The „?” of the design                            | only on a parcel, as the table of the spec says / any item with a label | any item          | its purpose is that others ask, and a present can have a label, too                     | one condition        |
| 4   | Putting into a place right after picking up      | allowed / ignored for half a second                                     | ignored           | with 5: "it still carries it"; otherwise a double tap next to the place skips the label | one condition        |
| 5   | Using a door right after picking up              | ignored / works                                                         | works             | the spec ignores only the opposite                                                      | one condition        |
| 6   | No tile to walk to for a fallen item             | stack two on a tile / the nearest allowed tile of the room              | the nearest       | one tile never has two items; possible only behind a crate                              | small                |
| 7   | Several wrong places next to an elf              | file order only / also `lastWhen`                                       | also `lastWhen`   | the rule of all objects; only the message depends on it                                 | one line             |
| 8   | What makes a place complete                      | its flag / its items                                                    | its items         | another effect with this flag must not swallow the items                                | small                |
| 9   | Where the magnifier is above an elf with an item | above the item / beside it                                              | beside            | above it would leave the screen in a big room                                           | two numbers          |
| 10  | Ids of items in `tvView`                         | sent / left out                                                         | left out          | they can give a decoy away                                                              | one field            |
| 11  | Order on a table                                 | by the file / as they come                                              | as they come      | nothing that lies there moves                                                           | small                |
| 12  | Limits of texts                                  | –                                                                       | name 24, label 40 | measured on the smallest phone                                                          | a test and the card  |
| 13  | The test adventure                               | one room / two                                                          | one               | what is left in the next room is a unit test                                            | small                |
| 14  | A door for two places                            | several flags in `openWhen` / a rule that sets a third flag             | a rule            | works with the format of today                                                          | small                |

## ADR

Needed? No. ADR 0003 already says that the server decides and the logic is pure, ADR 0004 that a new block is a new type with a spec and tests. There is no new dependency. The protocol gets new fields in two views and two codes, without a new message or rule.
