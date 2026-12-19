# content/rooms

Rooms as JSON (ADR 0004). The name of the file without `.json` is the id of the room.
Today: `packing-room-v1.json` (prototype, the first and only room of the adventure). Planned: `packing-room.json` (final),
`night-before-christmas-eve.json`. Every room has a playthrough test next to it (`<id>.test.ts`).

## The adventure

`content/adventure.json` is the list of rooms in the order of play, on the floors of the factory from the lowest one:

```json
{
  "floors": [
    {
      "name": { "pl": "Parter", "en": "Ground floor" },
      "rooms": [{ "id": "packing-room-v1", "name": { "pl": "Pakowalnia", "en": "Packing Room" } }]
    }
  ]
}
```

To add a room, write its file here and put its id and name at the end of its floor; for a new floor add another item to `floors`. No code changes. The map on the TV shows the names, also of rooms that have not been played yet, so a name must not give away a solution.
`content/adventure.test.ts` says which rooms are on the list, so change it, too. A name wider than its room on the map (about 20 letters with 3 rooms on the floor) is cut with „…”.
A room that does not exist yet is not on the list. A file that is not on it is allowed: the tests check it, but nobody plays it.

The server does not start, and prints the file and the problem, when:

- the list is missing, is not JSON, has an unknown field or is empty, or a floor has no rooms,
- a floor or a room has no name, or the name is not in both languages,
- there are more than 4 floors, or more than 3 rooms on a floor: the map has no place for them,
- an entry is not the id of a room (lowercase letters, digits and hyphens), or a room is there twice,
- a listed room has no file or a wrong one,
- no rule of a listed room has the effect `completeRoom`, so nobody could leave it. This does not say that the room can be solved; its playthrough test does.

## Fields

| Field        | Meaning                                                                                                 |
| ------------ | ------------------------------------------------------------------------------------------------------- |
| `cols`       | number of tiles along `x` (to the right and down on the TV)                                             |
| `rows`       | number of tiles along `y` (to the left and down on the TV)                                              |
| `tileWidth`  | width of a tile in pixels of the 1280×720 screen; the height is half of it                              |
| `startTiles` | the tile `{ "x", "y" }` of every elf when the room opens; all six elves, inside the room, all different |
| `objects`    | list of objects, may be empty; its order is the priority of Action and the Magnifier                    |
| `drawnCodes` | optional: codes that are different in every game, see "Drawn codes"                                     |
| `levels`     | optional: what is different on Easy and on Hard, see "Levels"                                           |

`parseRoom` in `src/shared/rooms/room.ts` checks the file. `npm run test` does it for every file in this folder, and the server for
every room of the adventure: with a wrong file it does not start and prints the file, the place and the problem, e.g. `objects[6].rules[0].effects[0].text: "en" is missing`.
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
  "openWhen": "gateOpen",
  "rules": [
    {
      "conditions": [{ "type": "flag", "flag": "gateOpen" }],
      "effects": [{ "type": "completeRoom", "title": { "pl": "Brama otwarta!", "en": "The gate is open!" } }]
    },
    {
      "conditions": [],
      "effects": [{ "type": "message", "text": { "pl": "Zamknięte na klucz.", "en": "The door is locked." } }]
    }
  ]
}
```

| Field              | Required | Meaning                                                                                                                                                       |
| ------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`               | yes      | not empty, unique in the room, and not `drawnCodes`                                                                                                           |
| `look`             | yes      | `tree`, `conveyor`, `table`, `runeBoard`, `present`, `shaft`, `safe`, `door` or `crate`; a new one needs a shape in `src/client/tv/objectShapes.ts`           |
| `tiles`            | yes      | at least one; the shape is drawn from the first one                                                                                                           |
| `blocks`           | yes      | whether elves are kept away from `tiles`                                                                                                                      |
| `useFrom`          | no       | the tiles from which it can be used; without it: one step from `tiles`, not diagonally                                                                        |
| `openWhen`         | no       | a flag; while it is set, the object has its open shape. Only for `safe` and `door`, because only they have one                                                |
| `lastWhen`         | no       | a flag; while it is set, the object is at the end of the list, so another one on the same tile goes first, e.g. the door before the safe that is already open |
| `rules`            | no       | what Action does; without it Action passes over the object                                                                                                    |
| `name`, `closeUps` | no       | what the Magnifier shows, see below; without them the Magnifier passes over the object                                                                        |

- **Long objects** (`conveyor`, `table`): write the tiles along `x`, one after another. **On a wall**: `runeBoard` hangs on the left wall (`x` = 0) and `door` is in the right one (`y` = 0);
  their `tiles` are the floor in front of them, `blocks` is `false` and `useFrom` has the same tiles. Nothing checks this, but a mistake is seen on the TV at once.
- `shaft` is flat on the floor, so another object can stand on it.
- An object is **covered** while other blocking objects stand on all its tiles. It can then be neither used nor looked at, and its name is on no phone. An object on two tiles with only one of them covered still works.

**Action** takes the first object of the list that has rules and can be used from the tile of the elf, and then the first of its rules whose conditions are all met. All effects of this rule are applied in
order. It does not go on to the next object, so the last rule usually has `"conditions": []`, which is always met.

| Condition | Fields | Met when                                                                                              |
| --------- | ------ | ----------------------------------------------------------------------------------------------------- |
| `skill`   | `elf`  | the player has this elf, or this elf is not on the floor: nobody has chosen it, or its player is away |
| `flag`    | `flag` | the flag is set; "not set" is written as an earlier rule for the flag that is set                     |

| Effect         | Fields        | What it does                                                                                                                                                                                                        |
| -------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `message`      | `text`        | shows the text for 4 seconds, only on the phone that pressed Action. **At most 70 characters** in each language (checked by a test), so that it fits on a small phone                                               |
| `push`         | `blockedText` | moves the object of the rule one tile away from the elf, which stays. When an elf, a blocking object or the edge of the room is in the way, nothing moves and the phone shows `blockedText` (at most 70 characters) |
| `showCloseUp`  | –             | opens the close-up of the object, as the Magnifier does; the object must have one                                                                                                                                   |
| `completeRoom` | `title`       | ends the room; the TV shows the title and the time, and the host goes on to the next room. Put it last: the effects after it are not applied                                                                        |
| `setFlag`      | `flag`        | sets the flag until the next room opens                                                                                                                                                                             |

**Pushing**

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

- Put `push` first. After a blocked push the rest of the rule is not applied, but the effects before it stay.
- The object must block, have exactly one tile and no `useFrom`; it is always used from the tiles around it. Otherwise the file is refused.
- Give it a look that stands. Flat ones (`shaft`, `runeBoard`, `door`) belong to the picture of the empty room and would not move on the TV. Nothing checks this.
- Add a test that no push makes the room impossible, like "there is no dead end" in `rooms.test.ts`.

## Close-ups

What the **Magnifier** shows, only on the phone of the player who pressed it. An object with close-ups also has a name, which stands on the phone under „Obok ciebie”; one without the other is an error.

```json
{
  "name": { "pl": "Stół z kartką", "en": "Table with a note" },
  "closeUps": [
    {
      "conditions": [{ "type": "skill", "elf": "tiny" }],
      "title": { "pl": "Kartka", "en": "Note" },
      "lines": [
        { "text": { "pl": "1. Zapakować kolejki", "en": "1. Wrap the toy trains" }, "crossedOut": true },
        { "text": { "pl": "2. Kod zaczyna się od:", "en": "2. The code starts with:" } }
      ],
      "digit": { "value": 4, "place": 1, "of": 4 }
    },
    {
      "conditions": [],
      "title": { "pl": "Za wysoko", "en": "Too high" },
      "lines": [
        { "text": { "pl": "Przeczyta to tylko Żółty, czyli Mały.", "en": "Only Yellow, Tiny, can read it." } }
      ],
      "helper": "tiny"
    }
  ]
}
```

| Field        | Required | Meaning                                                                                                                   |
| ------------ | -------- | ------------------------------------------------------------------------------------------------------------------------- |
| `conditions` | yes      | as in a rule; the first close-up whose conditions are all met is shown. `[]` in the last one, so everybody sees something |
| `title`      | yes      | a text in both languages                                                                                                  |
| `lines`      | yes      | at least one; `text` in both languages, optional `crossedOut`                                                             |
| `digit`      | no       | a digit of a fixed code (`value` from 0 to 9) and its place: `place` from 1 to `of`; or of a drawn one, see "Drawn codes" |
| `helper`     | no       | the elf that can help; the phone shows its picture and color                                                              |
| `keypad`     | no       | the phone shows keys for typing a code, see below; not together with `digit` or `helper`                                  |

**Keypad**

```json
{
  "conditions": [],
  "title": { "pl": "Sejf", "en": "Safe" },
  "lines": [{ "text": { "pl": "Wpisz 3 cyfry.", "en": "Type 3 digits." } }],
  "keypad": {
    "code": "071",
    "flag": "gateOpen",
    "message": { "pl": "Klik!", "en": "Click!" }
  }
}
```

| Field       | Meaning                                                                                         |
| ----------- | ----------------------------------------------------------------------------------------------- |
| `code`      | a **text** of 1 to 6 digits; a number would lose the 0 at the start. It never leaves the server |
| `drawnCode` | instead of `code`: the name of a drawn code, see "Drawn codes"                                  |
| `flag`      | set by the right code                                                                           |
| `message`   | for the player who typed it; at most 70 characters in each language                             |

- Put a close-up for the flag before the one with the keypad, or the open safe will still ask for a code.
- The same object may have more close-ups with a keypad, e.g. one with a hint for one elf. Write the same code in each; a test checks this, and that the digits found in the room are the code.

The Magnifier takes the first object of the list that has close-ups and can be used from the tile of the elf, whether it has rules or not. A flag that changes while a close-up is open changes what it
shows. The colors of the card and the signs on the rune board come from `look` (`src/client/phone/card.ts`, `styles.css`). `npm run test` checks for every choice of 2–6 elves that a player is sent only to another elf who plays, and `npm run test:e2e` that
every close-up fits on a 360×640 phone.

Also refused: a tile outside the room, two blocking objects on one tile, a blocking object on a starting tile, and a flag in a condition, `openWhen` or `lastWhen` that no effect and no keypad in the room sets. The tests of this folder check
that every elf can walk to every object and that one elf standing still never cuts the floor in two.

## Drawn codes

A code that is different in every game. The file says only how long it is and where its digits are; nobody writes their values, so a close-up and the safe cannot disagree.

```json
{
  "drawnCodes": { "safe": { "length": 4, "without": [2, 8] } }
}
```

The key is the name of the code, unique in the room. A digit and a keypad use it like this:

```json
{ "digit": { "drawnCode": "safe", "place": 1 } }
```

```json
{
  "keypad": { "drawnCode": "safe", "flag": "safeOpen", "message": { "pl": "Klik!", "en": "Click!" } }
}
```

| Field     | Required | Meaning                                     |
| --------- | -------- | ------------------------------------------- |
| `length`  | yes      | from 1 to 6 digits                          |
| `without` | no       | digits that are never drawn, each only once |

- The digits of one code are all different, and 0 can be the first one. A room may have several drawn codes, and fixed ones next to them.
- **No text may describe the value of a digit** („tyle, ile dni ma tydzień”), because it changes. Nothing checks this. The phone shows the digit and „cyfra 2 z 4” by itself.
- **The numbers of the decoys** belong to `without`, or a decoy could be a real digit.
- **On a level** `drawnCodes` stands next to the ids of the objects, and it replaces all codes of Normal. Write it when the length is different, and then change the close-ups, too: every place needs one.

| Error                                                                                    | Meaning                                                                |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `drawnCodes.safe.length must be a whole number from 1 to 6`                              | also when it is missing                                                |
| `drawnCodes.safe.length is 6, but only 5 digits are left to draw`                        | too many digits in `without`                                           |
| `drawnCodes.safe.without has 2 twice`                                                    | –                                                                      |
| `objects[2].closeUps[0].digit.drawnCode is not a code of the room: "saef"`               | a typo in the name; the same for a keypad                              |
| `levels.easy: objects[5].closeUps[0].digit.place is 4, but the code "safe" has length 3` | the code is shorter on this level, and this close-up is as on Normal   |
| `objects[2].closeUps[0].digit cannot have both drawnCode and value`                      | a digit is either drawn or fixed; the same with `of`, and for a keypad |
| `drawnCodes.safe: no keypad in the room uses this code`                                  | nobody needs the code                                                  |
| `drawnCodes.safe: no close-up in the room shows the digit at place 1`                    | nobody could find it out                                               |

In tests `codeIn(room, seed)` from `src/shared/rooms/testCodes.ts` gives the code. A playthrough should read the digits instead, with several seeds, like `packing-room-v1.levels.test.ts`.

## Levels

The file is the room on **Normal**. The optional `levels` says only what is different on Easy and on Hard:

```json
{
  "levels": {
    "easy": { "table": { "closeUps": [] } },
    "hard": { "conveyor": { "useFrom": [], "name": {}, "closeUps": [] } }
  }
}
```

(The values are shortened here; a real one is complete.) The key is the `id` of an object. A field in a level **replaces the whole field** of this object, so write all its close-ups or rules, also those that stay the same. A field or an object that is not there is as on Normal, and a level that is not there is the same room as Normal.
A field cannot be taken away, only replaced.

- **May differ:** `useFrom`, `rules`, `name`, `closeUps`, `openWhen`, `lastWhen`, and `drawnCodes` of the room.
- **Always the same:** `id`, `look`, `tiles`, `blocks`, the size, the starting tiles, and the number and order of objects. It is one room with one map.

Every level is checked like a whole room when the server starts, and by all tests in `rooms.test.ts`.

| Error                                                   | Meaning                                                                                                     |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `levels.medium is not a known field`                    | only `easy` and `hard`; Normal is the room itself                                                           |
| `levels.hard.sofa is not an object of the room`         | a typo in the id, or a field of the room, e.g. `cols`                                                       |
| `levels.hard.safe.look must be the same on every level` | this field may not differ                                                                                   |
| `levels.easy.safe.nmae is not a known field`            | a typo in the name of a field                                                                               |
| `levels.easy: objects[6].closeUps[1]…`                  | a mistake that is only on this level. `6` is the place in `objects`, counted from 0; look up the `id` there |
| `levels.hard: no rule completes the room`               | nobody could leave the room on this level                                                                   |

An error without a level is a mistake of Normal. It is always reported first.

### How to design them

1. **Normal first**, with its playthrough test. A room without `levels` can be played on every level, so Easy and Hard may come later.
2. Then change only what the table says:

|                              | Easy                        | Normal     | Hard                                   |
| ---------------------------- | --------------------------- | ---------- | -------------------------------------- |
| Length of the code           | shorter                     | –          | longer                                 |
| Steps                        | fewer                       | –          | more                                   |
| Hints                        | a list of places to look at | –          | no list                                |
| Who can help ("not for you") | names the elf, with picture | as on Easy | says only what kind of skill is needed |
| Decoys                       | none                        | none       | a few, always fair                     |

3. Add a playthrough of both levels with 2 and with 6 players (`packing-room-v1.levels.test.ts` is the pattern; `testPackingRoom.ts` has its helpers).

- **A fair decoy** can be told from a real clue by a careful player. A real digit is always a `digit` with its place („cyfra 2 z 5”); a decoy is only a number in a sentence, and it is not a digit of the code (put it in `without`).
- **The digits** of a fixed code need the right `of` on every level, also in objects where nothing else changes. A drawn code knows its length itself.
- **An object that can be used only on one level** must not take the place of another one. Next to a door give it its own `useFrom` without the tiles of the door, like the conveyor of the Packing Room on Hard.
- **Copies.** Because a whole field is replaced, e.g. the text of the open safe is in the file three times. Whoever changes such a part on Normal must change it on every level. A test of the Packing Room finds a forgotten copy; write one for a new room, too.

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
