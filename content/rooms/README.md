# content/rooms

Rooms as JSON (ADR 0004). The name of the file without `.json` is the id of the room.
Today: `packing-room-v1.json` (prototype, the room that opens after Start). Planned: `packing-room.json` (final),
`night-before-christmas-eve.json`. Every room has a playthrough test next to it (`<id>.test.ts`).

## Fields

| Field        | Meaning                                                                                      |
| ------------ | -------------------------------------------------------------------------------------------- |
| `cols`       | number of tiles along `x` (to the right and down on the TV)                                  |
| `rows`       | number of tiles along `y` (to the left and down on the TV)                                   |
| `tileWidth`  | width of a tile in pixels of the 1280×720 screen; the height is half of it                   |
| `startTiles` | the tile `{ "x", "y" }` of every elf at Start; all six elves, inside the room, all different |
| `objects`    | list of objects, may be empty; its order is the priority of Action                           |

`parseRoom` in `src/shared/rooms/room.ts` checks the file. `npm run test` does it for every file in this folder, and the server for
the room it opens: with a wrong file it does not start and prints the file, the place and the problem, e.g. `objects[6].rules[0].effects[0].text: "en" is missing`.
**An unknown field is an error** at every level, because a typo in an optional field would silently change a puzzle.

## Objects

```json
{
  "id": "gate",
  "look": "door",
  "tiles": [
    { "x": 5, "y": 0 },
    { "x": 6, "y": 0 }
  ],
  "blocks": false,
  "useFrom": [
    { "x": 5, "y": 0 },
    { "x": 6, "y": 0 }
  ],
  "rules": [
    {
      "conditions": [{ "type": "flag", "flag": "leverPulled" }],
      "effects": [{ "type": "message", "text": { "pl": "Otwarte!", "en": "Open!" } }]
    },
    {
      "conditions": [],
      "effects": [{ "type": "message", "text": { "pl": "Zamknięte na klucz.", "en": "The door is locked." } }]
    }
  ]
}
```

| Field     | Required | Meaning                                                                                                                                             |
| --------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`      | yes      | not empty, unique in the room                                                                                                                       |
| `look`    | yes      | `tree`, `conveyor`, `table`, `runeBoard`, `present`, `shaft`, `safe`, `door` or `crate`; a new one needs a shape in `src/client/tv/objectShapes.ts` |
| `tiles`   | yes      | at least one; the shape is drawn from the first one                                                                                                 |
| `blocks`  | yes      | whether elves are kept away from `tiles`                                                                                                            |
| `useFrom` | no       | the tiles from which it can be used; without it: one step from `tiles`, not diagonally                                                              |
| `rules`   | no       | what Action does; without it Action passes over the object                                                                                          |

- **Long objects** (`conveyor`, `table`): write the tiles along `x`, one after another. **On a wall**: `runeBoard` hangs on the left wall (`x` = 0) and `door` is in the right one (`y` = 0);
  their `tiles` are the floor in front of them, `blocks` is `false` and `useFrom` has the same tiles. Nothing checks this, but a mistake is seen on the TV at once.
- `shaft` is flat on the floor, so another object can stand on it.

**Action** takes the first object of the list that has rules and can be used from the tile of the elf, and then the first of its rules whose conditions are all met. All effects of this rule are applied in
order. It does not go on to the next object, so the last rule usually has `"conditions": []`, which is always met.

| Condition | Fields | Met when                                                                          |
| --------- | ------ | --------------------------------------------------------------------------------- |
| `skill`   | `elf`  | the player has this elf                                                           |
| `flag`    | `flag` | the flag is set; "not set" is written as an earlier rule for the flag that is set |

| Effect    | Fields | What it does                                                                                                                   |
| --------- | ------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `message` | `text` | shows the text for 4 seconds, only on the phone that pressed Action. **At most 3 lines of a small phone**, about 70 characters |
| `setFlag` | `flag` | sets the flag until the end of the game                                                                                        |

Also refused: a tile outside the room, two blocking objects on one tile, a blocking object on a starting tile, and a condition on a flag that no effect in the room sets. The tests of this folder check
that every elf can walk to every object and that one elf standing still never cuts the floor in two.

## Player-facing texts

Every text a player sees or hears is an object with both languages next to each other, both filled in and nothing else:

```json
{ "name": { "pl": "Pakowalnia", "en": "Packing Room" } }
```

`npm run test` checks every JSON file in `content/`, at any depth and with nothing to register. It fails and names the
file and the place (e.g. `rooms/packing-room.json: objects[2].name`) when a language is missing or blank, when there is
another key, or when both texts are identical. Texts that are meant to be identical go on the `SAME_IN_BOTH` list in
`tests/tooling/translationCheck.ts`.

A text written as a plain string (`"text": "Pakowalnia"`) is refused by the check of the room file.
