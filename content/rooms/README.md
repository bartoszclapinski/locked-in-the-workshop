# content/rooms

Rooms as JSON (ADR 0004). The name of the file without `.json` is the id of the room.
Today: `packing-room-v1.json` (prototype, the room that opens after Start). Planned: `packing-room.json` (final),
`night-before-christmas-eve.json`. From S-07 every room has a playthrough test.

## Fields

| Field        | Meaning                                                                                      |
| ------------ | -------------------------------------------------------------------------------------------- |
| `cols`       | number of tiles along `x` (to the right and down on the TV)                                  |
| `rows`       | number of tiles along `y` (to the left and down on the TV)                                   |
| `tileWidth`  | width of a tile in pixels of the 1280×720 screen; the height is half of it                   |
| `startTiles` | the tile `{ "x", "y" }` of every elf at Start; all six elves, inside the room, all different |

`parseRoom` in `src/shared/rooms/room.ts` checks the file. `npm run test` does it for every file in this folder, and the server for
the room it opens: with a wrong file it does not start and prints the file and the problem. Unknown fields are ignored.
S-07 adds objects, conditions and effects.

## Player-facing texts

Every text a player sees or hears is an object with both languages next to each other, both filled in and nothing else:

```json
{ "name": { "pl": "Pakowalnia", "en": "Packing Room" } }
```

`npm run test` checks every JSON file in `content/`, at any depth and with nothing to register. It fails and names the
file and the place (e.g. `rooms/packing-room.json: objects[2].name`) when a language is missing or blank, when there is
another key, or when both texts are identical. Texts that are meant to be identical go on the `SAME_IN_BOTH` list in
`tests/tooling/translationCheck.ts`.

**Not caught:** a text written as a plain string (`"name": "Pakowalnia"`), because nothing shows that it is meant for
players. The room schema (S-07) must require the format above in such fields (`LocalizedText` in `src/shared/i18n/`).
