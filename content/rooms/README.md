# content/rooms

Rooms as JSON (ADR 0004). The name of the file without `.json` is the id of the room.
Today: `packing-room-v1.json` (prototype, the first room of the adventure), `parcel-warehouse.json` (the second one), `reindeer-stable.json` (the third one), `boiler-room.json` (the fourth one, and the first on the first floor), `letter-sorting-room.json` (the fifth one), `toy-workshop.json` (the sixth one), `gingerbread-kitchen.json` (the seventh one, and the first on the second floor), `rune-library.json` (the eighth one), `clock-tower.json` (the ninth one) and `santas-bedroom.json` (the last one; new rooms go before it). Planned: `packing-room.json` (final),
`night-before-christmas-eve.json`. Every room has a playthrough test next to it (`<id>.test.ts`).

## The adventure

`content/adventure.json` is the list of rooms in the order of play, on the floors of the factory from the lowest one:

```json
{
  "floors": [
    {
      "name": { "pl": "Parter", "en": "Ground floor" },
      "rooms": [
        { "id": "packing-room-v1", "name": { "pl": "Pakowalnia", "en": "Packing Room" } },
        { "id": "parcel-warehouse", "name": { "pl": "Magazyn paczek", "en": "Parcel Warehouse" } },
        { "id": "reindeer-stable", "name": { "pl": "Stajnia reniferów", "en": "Reindeer Stable" } }
      ]
    },
    {
      "name": { "pl": "Pierwsze piętro", "en": "First floor" },
      "rooms": [
        { "id": "boiler-room", "name": { "pl": "Kotłownia", "en": "Boiler Room" } },
        { "id": "letter-sorting-room", "name": { "pl": "Sortownia listów", "en": "Letter Sorting Room" } },
        { "id": "toy-workshop", "name": { "pl": "Warsztat zabawek", "en": "Toy Workshop" } }
      ]
    },
    {
      "name": { "pl": "Drugie piętro", "en": "Second floor" },
      "rooms": [
        { "id": "gingerbread-kitchen", "name": { "pl": "Piernikowa kuchnia", "en": "Gingerbread Kitchen" } },
        { "id": "rune-library", "name": { "pl": "Biblioteka run", "en": "Rune Library" } },
        { "id": "clock-tower", "name": { "pl": "Wieża zegarowa", "en": "Clock Tower" } }
      ]
    },
    {
      "name": { "pl": "Strych", "en": "Attic" },
      "rooms": [{ "id": "santas-bedroom", "name": { "pl": "Sypialnia Mikołaja", "en": "Santa's Bedroom" } }]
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
| `plates`     | optional: pressure plates that elves hold together, see "Pressure plates"                               |
| `items`      | optional: what elves can carry, see "Items and places"                                                  |
| `darkUntil`  | optional: a flag; the room is dark until it is set, see "A dark room"                                   |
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

| Field                                                         | Required | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                                                          | yes      | not empty, unique in the room, and none of `drawnCodes`, `plates` and `items`                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `look`                                                        | yes      | `tree`, `conveyor`, `table`, `runeBoard`, `present`, `shaft`, `safe`, `door`, `crate`, `shelf`, `bed`, `clock`, `reindeer`, `boiler`, `valve`, `drawers`, `toy`, `cookie`, `book`, `bigClock`, `smallClock` or `tray`; a new one needs a shape in `src/client/tv/objectShapes.ts`                                                                                                                                                                                                                                                     |
| `sign`                                                        | no       | for a `reindeer`: `star`, `moon`, `bell` or `nose`, on a plate above its stall; with `nose` its own nose is red, too, and shines when it is fed. For a `valve`: `star`, `moon`, `heart`, `sun` or `drop`. For `drawers`, which needs one: `star`, `bell`, `heart`, `moon`, `mitten`, `snowflake`, `sun` or `drop`. For a `toy`, which needs one, too: `drum`, `duck`, `train` or `bear`; it is the toy itself and not a plate. For a `cookie`, which needs one as well: `star`, `heart` or `moon`, its shape. The same on every level |
| `signWhen`                                                    | no       | only for a `book`, a `bigClock` and a `smallClock`, which need it: which flag shows which sign, e.g. `{ "star": "book1Star", "moon": "book1Moon" }`, with `star`, `moon`, `heart` and `drop` for a book and `bell`, `sun`, `star` and `moon` for the clocks. The first flag in this order that is set decides; while none is set, the book is closed and the clock shows no time. The same on every level                                                                                                                             |
| `decor`                                                       | no       | a decoration that means nothing for the game: `presents` only on a `conveyor`, `noteAndCandle` only on a `table`; never on an object that is a place for items. Every `tree` has baubles without it. The same on every level                                                                                                                                                                                                                                                                                                          |
| `tiles`                                                       | yes      | at least one; the shape is drawn from the first one                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `blocks`                                                      | yes      | whether elves are kept away from `tiles`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `useFrom`                                                     | no       | the tiles from which it can be used; without it: one step from `tiles`, not diagonally                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `openWhen`                                                    | no       | a flag; while it is set, the object has its open shape. Only for `safe`, `door`, `bed` (open = awake), `reindeer` (open = fed), `boiler` (open = hot), `valve`, `drawers` (open = a drawer pulled out with a letter), `toy` (open = it is playing) and `cookie` (open = it has icing), because only they have one                                                                                                                                                                                                                     |
| `lastWhen`                                                    | no       | a flag; while it is set, the object is at the end of the list, so another one on the same tile goes first, e.g. the door before the safe that is already open                                                                                                                                                                                                                                                                                                                                                                         |
| `rules`                                                       | no       | what Action does; without it Action passes over the object                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `name`, `closeUps`                                            | no       | what the Magnifier shows, see below; without them the Magnifier passes over the object                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `waitsFor`, `completeFlag`, `completeMessage`, `wrongMessage` | no       | make the object a place for items, see "Items and places"; all four or none. `takesWhen` and `tooEarlyMessage` make it wait                                                                                                                                                                                                                                                                                                                                                                                                           |

- **Long objects** (`conveyor`, `table`, `shelf`, `bed`, `reindeer`, `boiler`, `tray`): write the tiles along `x`, one after another. A `tray` is a light band on the floor that shows what belongs together. It has no `sign` and no `openWhen`, and it needs `"blocks": false`. Flat objects are drawn in the order of the file, so write it before what lies on it. **On a wall**: `runeBoard` hangs on the left wall (`x` = 0) and `door` is in the right one (`y` = 0);
  their `tiles` are the floor in front of them, `blocks` is `false` and `useFrom` has the same tiles. Nothing checks this, but a mistake is seen on the TV at once.
- **The toys on a `shelf`** belong to its drawing. They are not items, and nobody can take them. They are never brown, so that they do not look like parcels. An elf beside the end of a shelf is half hidden behind it.
- **A `bed`** has Santa in it, so there is only one, three tiles long.
- **A `reindeer`** stands in a stall of exactly two tiles, at the right wall (`y` = 0), where its sign hangs. Nothing checks the two tiles when the file is read; another number is only drawn wrong. Its trough shows what it has eaten, one kind of feed for each of its two tiles, so it should wait for at most two buckets. The TV also says in a sentence who has just been fed with what, by the sign, so every reindeer needs one. Several stalls may stand side by side.
- **A `boiler`** is two tiles long, with the fire in the first one and the lever in the second. **A `valve`** has one tile; its wheel is turned and golden while it is open.
- **A cabinet of `drawers`** has one tile at a wall, with its front to the room: on the left wall (`x` = 0, `y` > 0) it faces `+x`, anywhere else `+y`. Its cream plate with the sign is above the front, so give it `"blocks": true` and the one tile in front of it as `useFrom`. Open, its middle drawer is pulled out with a white letter. Cabinets may stand side by side; the TV leaves out the window of the left wall when a cabinet is in front of it.
- **A `book`** stands on one tile, flat to the screen, with its rune above the head of an elf in front of it. It has no `sign` and no `openWhen`: `signWhen` says which rune it shows, and without one it is closed. A high book hides the face of an elf right behind it, so leave a free tile between two books. Errors: `objects[2].signWhen is missing, and the look book needs one`, `… is only for the looks book, bigClock, smallClock`, `… must have at least one sign`, `… has an unknown sign: "sun"` and `….star and ….moon have the same flag "x"`. The same rune written twice is not noticed, because JSON keeps only the last one.
- **A `bigClock` and a `smallClock`** stand on one tile, flat to the screen, with the picture of a time in their face: `bell` is the morning, `sun` the day, `star` the evening and `moon` the night. They have `signWhen` like a book, with the same errors. Without a time the big one has two hanging hands and the small one a dash. The big one also has a golden pointer, up, right, down or left. The pictures are above the magnifier bubbles of the elves in front of them, with only 2 to 3 px to spare. The high face of the big one hides the head of an elf diagonally behind it, so put nothing there that players need. A `clock` is something else: the alarm clock, without a sign.
- `shaft` is flat on the floor, so another object can stand on it.
- An object is **covered** while other blocking objects stand on all its tiles. It can then be neither used nor looked at, and its name is on no phone. An object on two tiles with only one of them covered still works.

**Action** takes the first object of the list that has rules and can be used from the tile of the elf, and then the first of its rules whose conditions are all met. All effects of this rule are applied in
order. It does not go on to the next object, so the last rule usually has `"conditions": []`, which is always met.

| Condition | Fields | Met when                                                                                              |
| --------- | ------ | ----------------------------------------------------------------------------------------------------- |
| `skill`   | `elf`  | the player has this elf, or this elf is not on the floor: nobody has chosen it, or its player is away |
| `flag`    | `flag` | the flag is set; "not set" is written as an earlier rule for the flag that is set                     |

| Effect         | Fields            | What it does                                                                                                                                                                                                                                                                                                                                                   |
| -------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `message`      | `text`            | shows the text for 4 seconds, only on the phone that pressed Action. **At most 70 characters** in each language (checked by a test), so that it fits on a small phone                                                                                                                                                                                          |
| `push`         | `blockedText`     | moves the object of the rule one tile away from the elf, which stays. When an elf, a blocking object or the edge of the room is in the way, nothing moves and the phone shows `blockedText` (at most 70 characters)                                                                                                                                            |
| `showCloseUp`  | –                 | opens the close-up of the object, as the Magnifier does; the object must have one                                                                                                                                                                                                                                                                              |
| `mistake`      | –                 | counts one public mistake, and the TV plays a soft sound; only where the family should hear it (today wrong notes in the Toy Workshop and the crunch of the crank in the Clock Tower). Put it last. A wrong code at a keypad counts by itself. A flag may have the same name: flags and effects are separate, e.g. the flag `mistake` of the Hard Toy Workshop |
| `completeRoom` | `title`, `ending` | ends the room; the TV shows the title and the time, and the host goes on to the next room. Put it last: the effects after it are not applied. `ending` is optional, see below                                                                                                                                                                                  |
| `setFlag`      | `flag`            | sets the flag until the next room opens, or until `clearFlag`                                                                                                                                                                                                                                                                                                  |

**Something that can be taken back**, such as a valve, needs two rules, the one for the set flag first:

```json
{
  "openWhen": "valveOpen",
  "rules": [
    {
      "conditions": [{ "type": "flag", "flag": "valveOpen" }],
      "effects": [{ "type": "clearFlag", "flag": "valveOpen" }]
    },
    { "conditions": [], "effects": [{ "type": "setFlag", "flag": "valveOpen" }] }
  ]
}
```

A flag may be taken back only when nothing but rules sets it and nothing waits for it. So what is done once stays done, and the room cannot get stuck. The playthrough test should also come back from a wrong setting.

**An order**, such as the notes of a melody, needs no new effect. Every step that is done has its own flag, `note1`, `note2` and so on, and every object that takes part has the same kind of rules:

- The rule for the highest flag goes first, because only the first rule that fits is applied and the lower flags are still set. The rule without any note is the last one.
- The right object sets the next flag. A wrong one clears all of them, so its rule must name every flag; a forgotten one leaves the room in the middle of the order.
- `openWhen` takes only one flag, and an object may be in the order more than once. So each one has its own flag for the picture, e.g. `drumPlays`: the rule that opens it clears the same flag of the others.
- The last step sets a flag that no rule clears.

`toy-workshop.json` is the pattern (spoilers), and its test plays every wrong object after every step.

**Something with more than two positions**, such as the pages of a `book`. Every position has its own flag, and only one of them may be set. So one rule for each position asks for its flag, clears it and sets the next one; a rule that forgets to clear leaves two flags, and the TV shows the first of them in the order of `signWhen`. The rule without conditions, for the first use, is the last one. When nothing may be turned any more at the end, the rule for that goes first. `rune-library.json` is the pattern (spoilers), and its test turns every page.
A thing that **takes over** the position of another one, such as a small clock in `clock-tower.json` (spoilers), has one rule for each position of the other: it asks for the flag of the other one, clears its own three other flags and sets its own for this position. Clearing a flag that is not set does nothing, so it does not matter what the thing showed before. The rule without conditions says that the other thing has no position yet.

**Something that must not be set.** A condition can only ask for a flag that is set. So "this must be off" is a rule of its own that asks for the flag and says no, one for every such flag, **before** the rule that succeeds. What must be set and is not is left over, so its "no" comes **after** the rule that succeeds. The first of all is the rule for the success itself, so that nothing can change after it. `gingerbread-kitchen.json` is the pattern (spoilers), and its test tries every possible setting.

| Error after the place of the effect, e.g. `objects[1].rules[0].effects[0]`    | Meaning                                                |
| ----------------------------------------------------------------------------- | ------------------------------------------------------ |
| `: no rule in the room sets the flag "x"`                                     | a typo                                                 |
| `: the flag "x" must stay set, because objects[2].closeUps[0].keypad sets it` | also `plates[0].flag` and `objects[3].completeFlag`    |
| `: the flag "x" must stay set, because darkUntil waits for it`                | also `plates[0].shinesWhen` and `objects[3].takesWhen` |

**The ending of the story** is a list of 1 to 3 sentences, each `{ "pl", "en" }` with at most 60 characters in each language: `"ending": [{ "pl": "Wesołych Świąt!", "en": "Merry Christmas!" }]`. The TV shows them with the picture of the sleigh instead of the card, but only when this room is the last one on the list.
So a room that gets another one after it keeps its `ending`, and nobody sees it. A list that is empty or too long and a sentence that is too long are refused with the place.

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
A look whose close-up has a `digit` needs a color for it that can be read on its card: `--digit` in `styles.css`, as the brown cards have.

Also refused: a tile outside the room, two blocking objects on one tile, a blocking object on a starting tile, and a flag in a condition, `openWhen`, `lastWhen`, `shinesWhen` or `takesWhen` that no effect, no keypad, no group of plates and no place for items in the room sets. The tests of this folder check
that every elf can walk to every object and that one elf standing still never cuts the floor in two. So every corner of the floor needs two ways in: an object one tile away from a corner, on the wall, closes one of them.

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

## Pressure plates

Plates on the floor that several elves occupy at once. They are done once and stay done.

```json
{
  "plates": [
    {
      "id": "power",
      "tiles": [
        { "x": 1, "y": 2 },
        { "x": 6, "y": 2 },
        { "x": 6, "y": 5 }
      ],
      "needed": { "2": 2, "3": 2, "4": 3, "5": 3, "6": 3 },
      "way": { "holdSeconds": 3 },
      "flag": "lightOn",
      "message": { "pl": "Jest prąd!", "en": "The power is on!" }
    }
  ]
}
```

| Field        | Meaning                                                                                                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`         | unique among the groups of the room; used by `levels`                                                                                                            |
| `tiles`      | 1 to 6 plates **in the order of shining**: only the first ones shine, as many as are needed now                                                                  |
| `needed`     | how many are needed with 2, 3, 4, 5 and 6 elves on the floor; all five numbers, at least 2, never more than elves or plates, and never fewer with more elves     |
| `way`        | `{ "holdSeconds": 3 }`: all are occupied for so many seconds without a break, a whole number from 1 to 10; or `{ "sameTime": true }`: stepped on within 1 second |
| `flag`       | set when the group is done; a door uses it in `openWhen` and in its rules                                                                                        |
| `message`    | for the players whose elves are on the shining plates at that moment; at most 70 characters in each language                                                     |
| `shinesWhen` | optional: a flag without which all plates of the group are dark and count nobody; left out = they shine from the beginning                                       |

Recommended numbers:

|                 | Easy           | Normal         | Hard      |
| --------------- | -------------- | -------------- | --------- |
| 2 or 3 elves    | 2 plates       | 2 plates       | 2 plates  |
| 4, 5 or 6 elves | 2 plates       | 3 plates       | 3 plates  |
| Way             | hold 2 seconds | hold 3 seconds | same time |

A finale in which everybody is needed writes 2, 3, 4, 5 and 6.

- **An elf of an absent player does not count**, so a lost phone can make fewer plates shine. With one elf left, one plate is enough.
- **At least one tile away from the walls**, because the light of a plate is wider than its tile.
- **Not next to an object with a close-up**, if possible: the phone then shows „Obok ciebie” instead of the card about the plate, and „Za wcześnie!” is seen only as a gray plate on the TV. It may also be meant: who holds the plate reads a clue to the others.
- **At most two groups at once in a big room.** Each has two lines on the TV above the strip; for three there is no place next to a 16×12 floor. In a wider room look at the TV: the lines in the bottom right corner can cover the floor.
- **The flag belongs to the group.** Another effect or keypad that sets the same flag finishes the group, without its message.
- **A group that waits** (`shinesWhen`) says nothing on the phones before its flag is set. Elves who already stand there count from that moment. The flag must come from something else in the room, not only from the group itself; it is the same on every level. Groups and places that wait for each other are refused, see "Items and places".
- Nothing can be pushed onto a plate, also a dark one. Check that a crate has enough other tiles.
- **On a level** `plates` stands next to the ids of the objects, with the id of the group as the key: `{ "hard": { "plates": { "power": { "way": { "sameTime": true } } } } }`. Every field replaces the whole field of the group. `needed`, `way` and `message` may differ; `id`, `tiles`, `flag`, `shinesWhen` and the number of groups may not.

| Error                                                            | Meaning                                            |
| ---------------------------------------------------------------- | -------------------------------------------------- |
| `plates[0].tiles has 7 plates, and the most is 6`                | there are only 6 elves                             |
| `plates[0].tiles[1] (8, 2) is outside the room`                  | –                                                  |
| `objects[1] blocks plates[0].tiles[0] (1, 2)`                    | no elf could step on it                            |
| `plates[0].tiles[0] (2, 5) is also startTiles.strongman`         | nobody may stand on a plate when the room opens    |
| `plates[0].tiles[0] and plates[1].tiles[0] are both (1, 2)`      | one tile has one plate                             |
| `plates[0].needed.4 is missing`                                  | all numbers from 2 to 6 must be there              |
| `plates[0].needed.4 must be a whole number from 2 to 4`          | more plates than elves, or only one                |
| `plates[0].needed.6 is 4, but the group has only 3 plates`       | –                                                  |
| `plates[0].needed.6 is 2, less than for 5 elves`                 | a player who disappears would make the room harder |
| `plates[0].way must have either holdSeconds or sameTime`         | none of them, or both                              |
| `plates[0].way.holdSeconds must be a whole number from 1 to 10`  | –                                                  |
| `plates[0] and plates[1] have the same id "power"`               | –                                                  |
| `levels.hard.plates.power.tiles must be the same on every level` | also `id` and `flag`                               |
| `levels.hard.plates.powr is not a group of plates of the room`   | a typo in the id                                   |

The tests of this folder also check that every elf can walk to every plate. For a playthrough see `src/server/plateRooms.test.ts`; its rooms are in `tests/adventures/pressure-plates`.

## Items and places

Items lie on the floor, an elf picks one up and carries it to the object that waits for it. An object becomes a **place** with four more fields:

```json
{
  "items": [
    {
      "id": "doll",
      "look": "present",
      "color": "red",
      "tile": { "x": 6, "y": 4 },
      "name": { "pl": "Czerwony prezent", "en": "Red present" },
      "label": { "pl": "Nalepka: na stół", "en": "Label: to the table" }
    }
  ],
  "objects": [
    {
      "id": "table",
      "look": "table",
      "tiles": [{ "x": 1, "y": 2 }],
      "blocks": true,
      "waitsFor": ["doll"],
      "completeFlag": "tableFull",
      "completeMessage": { "pl": "Na stole jest już wszystko.", "en": "Everything is on the table now." },
      "wrongMessage": { "pl": "To nie na stół.", "en": "This does not go on the table." }
    }
  ]
}
```

| Field of an item | Required  | Meaning                                                                                                                                                                               |
| ---------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`             | yes       | unique among the items; used by `waitsFor` and `levels`, never sent to a phone or the TV                                                                                              |
| `look`           | yes       | `parcel`, `present`, `lantern` (only in a dark room) or a bucket of feed: `hayBucket`, `appleBucket`, `carrotBucket`, `acornBucket`, `sugarBucket`, `mossBucket`, `gingerbreadBucket` |
| `color`          | a present | `red`, `green`, `blue`, `gold` or `purple`; a parcel and a bucket have none                                                                                                           |
| `tile`           | yes       | where it lies when the room opens                                                                                                                                                     |
| `name`           | yes       | on the phone of the elf that stands on it or carries it; **at most 24 characters**                                                                                                    |
| `label`          | no        | only on the phone of the carrier; **at most 40 characters**. The others see a „?” on the item. `null` = none                                                                          |
| `radius`         | a lantern | how far it shines, see "A dark room"                                                                                                                                                  |
| `inRoom`         | no        | `false` = the item is not in the room on this level; without it `true`                                                                                                                |

| Field of a place  | Meaning                                                                                                                                            |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `waitsFor`        | from 1 to 6 ids of items, for a `table` and a `conveyor` at most 2 for every tile; the order does not matter, and nobody sees how many are missing |
| `completeFlag`    | set when all of them are there; a door uses it in its rules                                                                                        |
| `completeMessage` | for the player who brought the last one; before that the phone says „Pasuje!”                                                                      |
| `wrongMessage`    | for a player with an item that belongs somewhere else, which stays in the hands                                                                    |
| `takesWhen`       | optional: a flag without which the place takes nothing; left out = it never waits                                                                  |
| `tooEarlyMessage` | for a player who brings any item before this flag; only together with `takesWhen`                                                                  |

Write the first four or none, and the last two or none. Messages have at most 70 characters, and in a room with items the `name` of every object at most 40, because it is also a line of the card about the item. All limits are checked by a test for each language.

- **What Action does**, in this order. Empty hands: pick up the item under the elf, then the rules of an object as always. Full hands: the place that waits for the item, then a place that waits for others (refuses; with `takesWhen` and without its flag both refuse), then the rules of an object, and at last put the item down on the tile.
- **A place can also have rules and close-ups.** With a fitting item Action gives the item first.
- **A place that waits** (`takesWhen`) says `tooEarlyMessage` for a right and for a wrong item, so nobody learns from it whether the item is right. The flag may come from a rule, a keypad (also one of the same object), a group of plates or another place, but not only from the place itself.
- **A full place with a rule.** A full place is passed over, so with an item in the hands Action then does the rule and does not put the item down. One step away it can be put down.
- **The looks of the buckets** are not the same words as the ids of the items in the Reindeer Stable, because tests look for the ids in the messages. Give new ones other ids, too.
- Any object that is not pushed can be a place. Items are drawn on a `table` and a `conveyor`, two on every tile; into the others they go inside and cannot be seen any more.
- **No item where a usable door or safe is in reach.** Two presses, one after the other, pick the item up and go through the door; only a double tap within half a second is ignored.
- **A gold present looks a little like a parcel** from the sofa. Do not make a puzzle of this difference.
- **Two places may set the same flag**, but then it is set when the first of them is complete. For a door that waits for both give them different flags, and the door a rule that needs both and sets a third one for `openWhen`, as in `tests/adventures/carried-items`.
- **Never give a place the flag of a group of pressure plates.** A full place would finish the plates, and finished plates would open the door without the items.
- **A door that is a place itself** opens with its last item, and the next press, half a second later, already goes through it. Nobody would read its `completeMessage`, so write nothing important there.
- **The id of an item** is never sent, and tests look for it in the messages. So write a whole word that is nowhere else, not `p1`: the ids of the players look like that.
- **A decoy** is an item that no place waits for. Its label must let a careful player find that out.
- An item cannot lie on a pressure plate or on another item, and nothing can be pushed onto it. Check that a crate has enough other tiles.
- The item of a player who disappears falls where the elf stood, or on the nearest free tile. Behind a crate it may wait until the crate is moved.
- **On a level** `items` stands next to the ids of the objects: `{ "hard": { "items": { "decoy": { "inRoom": true }, "doll": { "label": null } } } }`. `name`, `label` and `inRoom` may differ; `id`, `look`, `color` and `tile` may not, so an item that is only on Hard is in the list with `"inRoom": false`. Of a place `waitsFor` and all messages may differ, `completeFlag` and `takesWhen` may not:
  an object that is a place on one level is one on every level. Leave an item out together with its id in `waitsFor`.

| Error                                                                                 | Meaning                                                                             |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `items[0].color is missing, but the item is a present`                                | –                                                                                   |
| `items[0].color is only for a present`                                                | a parcel is always brown                                                            |
| `items[0].tile (3, 6) is also startTiles.strongman`                                   | an elf would stand on it when the room opens                                        |
| `objects[1] blocks items[0].tile (1, 2)`                                              | no elf could step on it                                                             |
| `items[0].tile (2, 5) is also plates[0].tiles[1]`                                     | an item cannot lie on a plate                                                       |
| `items[0].tile and items[1].tile are both (3, 4)`                                     | one tile has one item                                                               |
| `objects[1].waitsFor[0]: no item in the room has the id "dol"`                        | a typo, or the item is left out on this level: then the error begins with the level |
| `objects[1].waitsFor[0] and objects[2].waitsFor[1] are both "doll"`                   | an item belongs to one place                                                        |
| `objects[1].waitsFor has 5 items, but its table has room for 4`                       | 2 for every tile                                                                    |
| `objects[1].waitsFor must be left out, because rules[0].effects[0] pushes the object` | a place stays where it is                                                           |
| `objects[1].tooEarlyMessage is missing, but the place has takesWhen`                  | both or neither                                                                     |
| `objects[1].takesWhen is only for a place with waitsFor`                              | also `tooEarlyMessage`                                                              |
| `objects[1].takesWhen: nothing else in the room sets the flag "x"`                    | a typo, or only the place itself sets it                                            |
| `objects[1].takesWhen: what sets the flag "x" waits for ever, too`                    | places or groups of plates wait for each other                                      |
| `levels.hard.items.doll.look must be the same on every level`                         | also `id`, `color` and `tile`                                                       |
| `levels.hard.items.dol is not an item of the room`                                    | a typo in the id                                                                    |

The tests of this folder also check that every elf can walk to every item and to a tile from which every place can be used. For a playthrough see `src/server/itemRooms.test.ts`.

## A dark room

With `darkUntil` the TV shows only what the lantern lights, and an elf in the dark can only walk, until the flag is set. From then on it is an ordinary room, and the lantern an ordinary item.

```json
{
  "darkUntil": "lampsOn",
  "items": [
    {
      "id": "lamp",
      "look": "lantern",
      "radius": 2.5,
      "tile": { "x": 5, "y": 6 },
      "name": { "pl": "Lampa", "en": "Lantern" },
      "label": { "pl": "Idź przodem.", "en": "Go first." }
    }
  ]
}
```

- **`radius`** is a number from 1 to 6, also with a fraction. A tile is lit when `dx² + dy² ≤ radius²`: 13 tiles with 2, 21 with 2.5 and 29 with 3. Furniture does not stop the light.
- **The same flag** may be in `openWhen`, rules and close-ups, e.g. for digits that appear only in the light.
- **Put the lantern near the starting tiles**, so that everybody begins in the light, at least on Easy and Normal. No „?” is above it, although it may have a label.
- **Leave free tiles from which nothing can be used**, because the lantern can be put down only there: next to an object with rules Action uses the object.
- **Objects that hang or lie flat** are lit when one of their tiles is. Two elves must fit into the light in front of an object, also on Hard; a playthrough test shows that.
- **On a level** only the `radius` of the lantern may differ. `darkUntil` is the same on every level.

| Error                                                                    | Meaning                                                               |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| `darkUntil: no effect in the room sets the flag "x"`                     | it would be dark for ever                                             |
| `darkUntil needs an item with the look lantern`                          | –                                                                     |
| `items[0] and items[2] are both a lantern, and a dark room has only one` | –                                                                     |
| `items[0].inRoom must be true for a lantern`                             | it is there on every level                                            |
| `objects[3].waitsFor[0] is the lantern, which would take the light away` | a place keeps what it gets                                            |
| `plates must be left out in a room with darkUntil`                       | no room has needed both yet                                           |
| `items[0].look is lantern, but the room has no darkUntil`                | –                                                                     |
| `items[0].radius must be a number from 1 to 6`                           | also when it is missing                                               |
| `items[0].radius is only for a lantern`                                  | –                                                                     |
| `levels.hard.items.lamp.name must be the same on every level`            | everything but `radius`; for other items `radius` is an unknown field |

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

- **May differ:** `useFrom`, `rules`, `name`, `closeUps`, `openWhen`, `lastWhen`, `waitsFor`, `completeMessage`, `wrongMessage`, `tooEarlyMessage`, and `drawnCodes`, `plates` and `items` of the room (of a group only `needed`, `way` and `message`, of an item only `name`, `label` and `inRoom`, of a lantern only `radius`).
- **Always the same:** `id`, `look`, `sign`, `signWhen`, `decor`, `tiles`, `blocks`, `completeFlag`, `takesWhen`, `darkUntil`, the size, the starting tiles, and the number and order of objects. It is one room with one map.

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

3. Add a playthrough of both levels with 2 and with 6 players (`packing-room-v1.levels.test.ts` is the pattern; `testPackingRoom.ts` has its helpers). For a room with items, plates and a code see `testParcelWarehouse.ts`: its `Solver` plays by the rules of the game and finds the ways itself, so it works for every group and level. `testSantasBedroom.ts` does the same for a room with a group of plates that waits, and `testReindeerStable.ts` for places that wait: it finds their order from the clues. `testBoilerRoom.ts` plays a dark room: one elf goes first with the lantern, the others follow into its light. `testLetterSortingRoom.ts` plays a search: it keeps the drawers that the clues read so far allow, by sign, wall and place in the row, and opens one only when exactly one is left. `testToyWorkshop.ts` plays an order: it takes the melodies that the clues read so far allow, plays only when exactly one is left, and can make a mistake on purpose and start again. `testGingerbreadKitchen.ts` plays a picture: it works out the one pattern that fits the clues and changes only what is different on the TV. `testRuneLibrary.ts` plays a dictionary: it works out the one setting of the books that fits the clues, turns each book until the TV shows the right rune, and can say the spell too early on purpose. `testClockTower.ts` plays a shared state: before anybody looks at something that is seen only at one time, it sets the big clock to it, and it can set one small clock wrong on purpose.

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
