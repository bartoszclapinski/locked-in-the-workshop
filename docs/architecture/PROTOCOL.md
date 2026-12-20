# TV ↔ server ↔ phone protocol (version 0, draft)

All messages are JSON `{ "t": "<type>", ...fields }`. Types live in `src/shared/protocol.ts`;
the server validates every incoming message and rejects unknown ones. A protocol change = an update of this file + an ADR
if it changes the rules.

## Implemented today (S-40: lobby, elf choice, the level, Start, the room with its objects, movement, Action with pushing, the Magnifier, skills, the keypad, pressure plates, carried items, the dark, the end of a room, going on to the next one, the ending, playing again and returning after a disconnect)

What `src/shared/protocol.ts` implements. The tables further down are the target for later stories.

- Connect to `/ws?role=tv` or `/ws?role=phone`. A missing or unknown `role` is accepted and closed at once with
  code `1008` and reason `role must be tv or phone`. Other paths are refused.
- The room code travels in `join`, not in the WebSocket address. One server = one room.
- Every message has `v: 0`. Messages are text frames, at most 4 KiB. A larger frame closes the connection with
  code `1009` (the client reconnects); the server keeps running.
- An invalid message (not JSON, not an object, unknown `t`, wrong `v`, wrong field types, binary frame) is answered
  with `error { code: "badMessage", message }`; the connection stays open. The TV sends nothing in v0, so anything
  from the TV is `badMessage`.
- Heartbeat: the server sends a WebSocket protocol-level ping to every client every 5 s (browsers answer
  automatically). A client that has not answered since the previous ping is terminated, so a silently lost phone
  counts as absent within 10 s.

| Direction      | t             | fields                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | when                                                                                                                                                                                                                                                                                                                          |
| -------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| phone → server | `join`        | `room`, `name`, `sessionToken?` (strings)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Join button; again by itself after a reconnect or a page load; „Graj tutaj”                                                                                                                                                                                                                                                   |
| phone → server | `chooseElf`   | `elf` (elf id)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | tap on an elf                                                                                                                                                                                                                                                                                                                 |
| phone → server | `ready`       | `ready` (boolean)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Ready button; `false` = back to the choice                                                                                                                                                                                                                                                                                    |
| phone → server | `chooseLevel` | `level`: `easy`, `normal` or `hard`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Łatwy, Normalny or Trudny on the phone of the host, before Start                                                                                                                                                                                                                                                              |
| phone → server | `start`       | –                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Start button of the host                                                                                                                                                                                                                                                                                                      |
| phone → server | `move`        | `dir`: `ne`, `se`, `sw` or `nw`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | arrow on the pad; one message = one tile                                                                                                                                                                                                                                                                                      |
| phone → server | `action`      | –                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Action on the pad, Space on a computer                                                                                                                                                                                                                                                                                        |
| phone → server | `inspect`     | –                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Magnifier on the pad, Enter on a computer, when no close-up is open                                                                                                                                                                                                                                                           |
| phone → server | `closePanel`  | –                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | the Magnifier again, „Zamknij”, Escape on a computer                                                                                                                                                                                                                                                                          |
| phone → server | `keypad`      | `digits`: 1–6 characters `0`–`9`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | OK on the keypad, Enter on a computer                                                                                                                                                                                                                                                                                         |
| phone → server | `nextRoom`    | –                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | „Następny pokój” of the host after a room that is not the last one; everybody sets off for the next room                                                                                                                                                                                                                      |
| phone → server | `playAgain`   | –                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | „Zagraj jeszcze raz” of the host after the last room                                                                                                                                                                                                                                                                          |
| server → phone | `welcome`     | `playerId` (`p1`, `p2`…), `name` (final name), `sessionToken`                                                                                                                                                                                                                                                                                                                                                                                                                                                              | answer to a successful `join`                                                                                                                                                                                                                                                                                                 |
| server → phone | `phoneView`   | see below                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | after `welcome`, after every change of the lobby, and after any request in the game that changes this view                                                                                                                                                                                                                    |
| server → any   | `error`       | `code`, `message`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | refused request or invalid message                                                                                                                                                                                                                                                                                            |
| server → TV    | `lobbyInfo`   | `room`, `joinUrl` or `null`, `players[{id,name,elf,ready,connected}]`, `hostId` or `null`, `canStart`, `level`                                                                                                                                                                                                                                                                                                                                                                                                             | before Start: on connect and after every change                                                                                                                                                                                                                                                                               |
| server → TV    | `tvView`      | `scene`: `room` or `roomDone`, `room{id,cols,rows,tileWidth}`, `players[{id,name,elf,connected,tile{x,y} or null,looking}]`, `objects[{id,look,sign?,tiles[{x,y}],open}]`, `plates[{plates[{tile{x,y},state}],progress}]`, `items[{look,color,hasLabel,at,radius?}]`, `dark?`; with `roomDone` also `title{pl,en}`, `seconds`, `hostId` or `null`, `hasNextRoom`, `totalSeconds` or `null`, `ending[{pl,en}]` or `null`. Or `scene`: `map` with `floors[{name{pl,en},rooms[{pl,en}]}]`, `next`, `players[{elf,connected}]` | after Start: on connect, after every change of the lobby, after every step, when a plate or the seconds of a hold change, when an object is pushed or opens, when an item is picked up, put down or falls, when a close-up opens or closes, at the end of a room, when everybody sets off for the next one, and when it opens |

In `tvView` `players` is in joining order, `looking` says whether the player has a close-up open (never what it shows, and always `false` for an absent player), `tile` is the current tile of the elf and is always inside `room`; it is `null` exactly when
`connected` is `false`, because the elf of an absent player is not on the floor. The TV gets only these
fields of a room, because the room file also holds rules, texts and the code of the safe.

`objects` has all objects of the room in the order of the room file. `look` is `tree`, `conveyor`, `table`, `runeBoard`, `present`, `shaft`, `safe`, `door`,
`crate`, `shelf`, `bed`, `clock`, `reindeer`, `boiler` or `valve`; `sign` is `star`, `moon`, `bell` or `nose` for a `reindeer` and `star`, `moon`, `heart`, `sun` or `drop` for a `valve`, and the field is left out when there is none; `tiles` are where the object stands **now** (a pushed one moves), at least one tile, always inside `room`, and the shape is drawn from the first one. An object under another one is on the list, too. `open` says whether it has its open shape; for `bed` this means that the one who slept there is awake, for `reindeer` that it is fed, and for `boiler` that it is hot. Rules, close-ups, flags, texts and the tiles from which an object can be used stay on the server.

`plates` has the groups of pressure plates in the order of the room file; it is empty in a room without them. `state` of a plate is `shining` (waits for an elf), `occupied`, `out` (stepped on too early, see below), `dark` (not needed now, or the whole group waits for something else in the room; the TV does not know which) or `done`. `progress` is
`{occupied, needed, sameTime, secondsLeft}` while an elf is on a shining plate of a group that is not done, otherwise `null`; it is always `null` with `roomDone`. `secondsLeft` is a whole number, rounded up, while all needed plates of a held group are occupied, otherwise `null`. The id, the flag and the message of a group, and the numbers of plates for other numbers of players, stay on the server.

`items` has the items that elves can carry, in the order of the room file; it is empty in a room without them. The TV knows an item by its number in the list, which does not change within a room. `look` is `parcel`, `present`, `lantern` or a bucket of feed (`hayBucket`, `appleBucket`, `carrotBucket`, `acornBucket`, `sugarBucket`, `mossBucket`, `gingerbreadBucket`), `color` is `red`, `green`, `blue`, `gold` or `purple` for a present and `null` for everything else, and
`hasLabel` says that the carrier can read something. `at` is one of `{tile{x,y}}` (on the floor), `{elf}` (in the hands of this elf) and `{object, nth}` (in its place, as the `nth` item that came there, from 0). Ids, names and labels of items, which items a place waits for, its flag, how many are missing and whether it takes anything yet stay on the server: an id may say which one is a decoy.

**`dark`** is `true` while the room is dark, otherwise the field is left out. Then exactly one item is a `lantern`, and it has a `radius`: how far it shines, in tiles, from 1 to 6, also with a fraction. Without `dark` no item has one. A tile is lit when `dx² + dy² ≤ radius²`, counted from the lantern or from the elf that carries it;
the TV decides this by itself and hides the rest. Objects, items and elves in the dark are sent as always: their positions are no secret. Whatever ends the dark stays on the server.

**`roomDone`** comes after the room is completed and until the host goes on or plays again. `seconds` is the time from the opening of the room to its end, rounded down; a TV that is reloaded gets the same one. `title` is the big text of the card, and `hostId` is
the player who can go on or play again, `null` when nobody is connected. `hasNextRoom` says which of the two it is; `false` = this was the last room. `totalSeconds` is the sum of `seconds` of this room and all before it, and `null` in the
first room. So the adventure has ended when `hasNextRoom` is `false` and `totalSeconds` is not `null`; an adventure of one room only says that the room is complete, unless it has an `ending`.
`ending` has the 1 to 3 sentences with which the story ends, each of at most 60 characters (the reader of the room file enforces the length, the reader of the message only the number); the TV then shows the picture with the sleigh instead of the card. It is `null` when the room has none, and always while `hasNextRoom` is `true`; before the end of the room nothing of it is sent. While a room is played the TV gets nothing about later ones, not even how many there are.

**`map`** comes between two rooms, while everybody walks to the next one. `floors` are all floors of the adventure from the lowest one, with the names of their rooms in the order of play. `next` is the number of the next room, counted from 0 through all floors, so it is at least 1:
all rooms before it are finished, and the elves come from the last of them. `players` are in joining order. There are no ids of rooms and no names of players. The map does not say how long the walk has lasted: a TV that comes in the middle shows it from the beginning, and the next `tvView` with a room ends it.

Elf ids: `strongman`, `handyman`, `tiny`, `uvTorch`, `runeReader`, `keenEar`; `elf: null` = not chosen yet.

**`phoneView`** is everything one phone shows:

| field         | meaning                                                                                                                                                                                                                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `screen`      | `chooseElf` (not ready), `lobby` (ready), `pad` (after Start), `done` (after the end) or `onTheWay` (during the walk to the next room); in the last two `toast`, `nearby`, `closeUp`, `plate`, `carrying` and `itemHere` are `null`, and `action` is `use`                      |
| `elf`         | the player's own elf or `null`                                                                                                                                                                                                                                                  |
| `takenElves`  | `[{elf,name}]`, elves of the others                                                                                                                                                                                                                                             |
| `isHost`      | the host is the **connected** player who joined first, so it can change and come back; the same for `hostId` on the TV                                                                                                                                                          |
| `hostName`    | name of the host                                                                                                                                                                                                                                                                |
| `canStart`    | at least 2 players and all of them ready                                                                                                                                                                                                                                        |
| `waitingFor`  | names of players who are not ready, also absent ones; empty while `canStart` is `false` = fewer than 2 players                                                                                                                                                                  |
| `toast`       | the last message of this player, or `null`: `{number, text}`                                                                                                                                                                                                                    |
| `nearby`      | the name of the object that the Magnifier would show, `{pl, en}`, or `null`                                                                                                                                                                                                     |
| `closeUp`     | the open close-up of this player, or `null`; see below                                                                                                                                                                                                                          |
| `plate`       | the shining plate under the elf, `{occupied, needed, goneOut}`, or `null`: also on a dark plate and when the group is done. `goneOut` = the player was too early and must step off and on again. The phone shows it only without `nearby`, `closeUp`, `carrying` and `itemHere` |
| `carrying`    | the item in the hands of the elf, `{name{pl,en}, label{pl,en} or null}`, or `null`. The label goes only to this phone                                                                                                                                                           |
| `itemHere`    | the name of the item that lies under the elf, `{pl, en}`, or `null`                                                                                                                                                                                                             |
| `inDark`      | `true` while the elf stands in the dark of a dark room, see below; otherwise the field is left out                                                                                                                                                                              |
| `action`      | what `action` will do now, so the name of the big button: `use`, `pickUp` or `putDown`. It is `putDown` also at a wrong place, so it does not say where an item belongs, and always `use` in the dark                                                                           |
| `hasNextRoom` | whether the host can go on to the next room; `true` only with `done`. With `done` and `false` the host can play again                                                                                                                                                           |
| `level`       | the chosen level: `easy`, `normal` or `hard`; on every screen, but only the lobby shows it                                                                                                                                                                                      |

`toast.text` is a text of the room in both languages (`{pl, en}`) or a code, whose text is in the `strings.ts` of the phone: `nothingHere`, `tryMagnifier` (Action does nothing here,
but there is a close-up), `moveCloser` (the Magnifier with nothing next to the elf), `itFits` (the item is in its place, but the place is not complete yet), `cannotLieHere` (an item cannot be put on this tile), or `tooDark` (Action or the Magnifier in the dark). `number` counts the messages of
this player, so two identical ones in a row differ. The phone shows a message for 4 seconds; a later `phoneView` with the same `number` neither shows it again nor makes it longer.

**`chooseLevel`** of the host sets the level for the whole adventure. Nobody stops being ready. The level that is chosen already changes nothing and gets no answer. The host does not have to be ready for it, but the phone has the buttons only after „Gotowe”.
`tvView` has no level, and no message has the codes or texts of the other levels.

| Moment                                           | The level                                       |
| ------------------------------------------------ | ----------------------------------------------- |
| the server starts                                | `normal`                                        |
| Start, the walk, the next room                   | stays; `chooseLevel` gets `gameStarted`         |
| `playAgain`                                      | stays, and can be changed before the next Start |
| the host or another player disappears or returns | stays; the new host can change it               |
| the last seat ends, before or after Start        | `normal`                                        |

**`action`** uses the object next to the elf; the server decides which one. It takes the first object of the room file that has rules and can be used from this tile, and applies
the first of its rules whose conditions are all met. Without such an object or rule the message is `tryMagnifier` when the Magnifier would show something, otherwise `nothingHere`. A rule may also only set flags, and then the phone gets nothing.
A rule can **push** its object one tile away from the elf, onto a tile an elf could enter. The elf stays. When the way is blocked, nothing moves and the player gets a message. A push closes every close-up whose object
can no longer be used from the tile of the looking elf.

**A covered object**, with another blocking object on all its tiles, is passed over by `action`, `inspect` and `nearby`. No phone gets its name or texts until it is free.

**In the dark.** In a room that is dark now, an elf on a tile that is not lit can only walk. `action` and `inspect` change nothing but `toast`, which is `tooDark`; `nearby` and `itemHere` are `null`, and `phoneView` has `inDark: true`. An item in the hands stays there.
The elf with the lantern is always in the light. When the light comes or goes, every phone whose view is different gets it, without a step of its elf. A close-up or a keypad that is already open stays open, and the keypad works; it closes with the next step, as always.

**Whose skill it is.** Rules and close-ups can ask for the skill of an elf. A player has the skill of the own elf, and every skill whose elf is not on the floor: nobody has chosen it, or its player is absent.
When that player returns, the skill is only theirs again.

**Items.** There is no request of their own: `action` does the first of these that is possible.

| Hands | What is there                                          | What happens                                                                                                               | `action`  |
| ----- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- | --------- |
| empty | an item under the elf                                  | the elf picks it up                                                                                                        | `pickUp`  |
| empty | no item                                                | as described above                                                                                                         | `use`     |
| full  | a place in reach that waits for this item              | the item goes in and stays there; message `itFits`, or that of the place when it is the last one, which also sets its flag | `putDown` |
| full  | a place in reach that waits for others                 | nothing moves; message of the place. A complete place is passed over                                                       | `putDown` |
| full  | one of these two places, before the flag that it needs | nothing moves; another message of the place, the same for every item                                                       | `putDown` |
| full  | an object with a rule that is met                      | the rule, as described above; the item stays in the hands                                                                  | `use`     |
| full  | neither a pressure plate nor another item on the tile  | the item lies on the tile of the elf                                                                                       | `putDown` |
| full  | a plate or an item on the tile                         | nothing moves; message `cannotLieHere`                                                                                     | `putDown` |

- **Half a second.** After picking up or putting down, an `action` of the same player that would be `pickUp` or `putDown` is ignored for 500 ms and gets no answer, because children tap twice. The views do not know it: `action` changes at once.
- An elf walks over items. Nothing can be pushed onto one.
- **A lost player.** The item of an elf that leaves the floor falls at once: on its tile, or on the nearest one where an item can lie and to which an elf can walk. The same happens at a `join` with the token of a seat whose loss was not noticed. The player returns with empty hands.

**`inspect`** opens the close-up of the first object of the room file that has close-ups and can be used from this tile; `nearby` is the name of the same object. With a close-up already open it changes nothing, so
two quick presses leave it open. **`closePanel`** closes it, and changes nothing when none is open. The phone decides which of the two a press of the Magnifier sends. A step also closes the
close-up, a blocked move does not.

`closeUp` is `{look, open, title, lines[{text, crossedOut}], digit, helper, keypad}`: `look` is the look of the object, `open` whether it is open, `title` and `text` are in both languages, there is at least one line, `digit` is
`{value, place, of}` (e.g. 4, the first of 4) or `null`, `helper` is the elf that can help or `null`, `keypad` is `{length, wrongCodes}` or `null`. It is chosen by the skills and the flags for every view, so a flag set by another player, or a player who goes away or returns, can change
an open one. Its content leaves the server only after `inspect` and only to this phone.

**`keypad`** tries a code. The phone collects the digits and sends them only with OK; nobody else sees them. The server compares them with the code of the keypad in the open close-up, and keeps neither them nor the code in any view:
the phone knows only the `length`.

- Wrong: `wrongCodes` grows by one, so also the second identical mistake changes the view. It counts for this player since the keypad was opened.
- Right: the flag of the keypad is set, the player gets its message, and every open close-up and the TV show what is open now.
- With no keypad open (the safe was opened by somebody else at that moment, or the room is completed) nothing happens, and there is no error.

A rule of an object can also open a close-up, so Action at the closed safe shows the same keypad as the Magnifier. The screen with the keys is a matter of the phone: `screen` is still `pad`.

**Pressure plates** have no request: an elf steps on one with an ordinary `move`. As many first plates of a group shine as the elves on the floor need, so their number also changes when a player disappears or returns.

- **Held:** all shining plates are occupied without a break for some seconds. A step off, or another number of shining plates, starts the time again.
- **Same time:** the plates are stepped on within 1 second. A plate that has waited longer goes `out` and counts again only after its elf has stepped off and on.
- **Done** for the rest of the room: the flag of the group is set, and every player whose elf is on one of its shining plates gets the message as `toast`.

Time passes without any request, so the server looks at the plates every 250 ms, too. A hold is therefore never shorter than it should be, and at most 0.25 s longer.

**The end.** A rule can complete the room. Every phone gets `screen: "done"`, every TV `roomDone`. After that `move`, `action`, `inspect`, `closePanel` and `keypad` change nothing and get no answer.
**`nextRoom`** of the host, after a room that is not the last one, starts the walk: every TV gets `map` and every phone `screen: "onTheWay"`, at once. After 6 seconds (at most 0.25 s later) the server opens the next room by itself, also when nobody is connected; when all seats end first, the lobby opens instead.
During the walk the requests of the game change nothing and get no answer, as after the end of a room, and `nextRoom` and `playAgain` get `notAllowed`. The new room is like a new game for the same players: elves on its starting tiles (the elf of an absent player waits there), no flags, pushed objects, messages, close-ups or
wrong codes. Only the times of the finished rooms stay; the time between rooms, with the walk, is in none of them. A `move` that arrives just after the opening already moves the elf in the new room.
**`playAgain`** of the host, only after the last room, opens the lobby again with the same code: names, elves and the joining order stay, nobody is ready, and the rooms with their times are forgotten; the next Start opens the first room. A player who is absent at that moment has 60 s to return, as always before Start.

**`move`** takes the elf of the player to the next tile: `ne` = y − 1, `se` = x + 1, `sw` = y + 1, `nw` = x − 1. At the edge of the
room, next to another elf and next to an object that blocks the way the move is accepted, but nothing changes. Moves are handled in the order they arrive.

**Returning.** A player has a seat that outlives the connection: name, elf, ready, place in the joining order and, after Start, the tile.

- `welcome.sessionToken` is the secret of the seat (128 random bits in base64url). It goes only to this phone, never to the TV, to other phones or
  to the log. The phone remembers it together with the room code and sends it in every later `join`.
- A `join` with the token of an existing seat gives the seat back, also after Start and in a full lobby. `name` is ignored, and the token stays the
  same. An unknown token is ignored, so the ordinary checks follow. A page that was just loaded sends an empty `name`; the resulting `badName`
  only means that the seat is gone.
- If another connection still has the seat, the newest one gets it. The older one gets `error { code: "replaced" }` and counts as not joined:
  its late messages get `notAllowed`, and its end changes nothing. It may send `join` again.
- A player whose connection has ended is **absent** (`connected: false`). Before Start the seat waits 60 s. After Start it waits as long as anybody is
  connected; 10 minutes after the last connection is lost all seats end, and the lobby opens again with the same code.
- After Start the tile of an absent elf is free to enter. On return the elf stands on the same tile or the nearest free one, never on an object that blocks.
- The message, the open close-up and the carried item of a player who was away are gone: the first `phoneView` after every `join` has `toast: null`, `closeUp: null` and `carrying: null`. Flags set by that player stay.

**Who gets what.** After an accepted lobby request that changes something, and after a player becomes absent, returns or loses the seat: `phoneView` to every joined phone,
then `lobbyInfo` or `tvView` to every TV. After a `move`, `action`, `inspect`, `closePanel` or `keypad` the server compares every view before and after it, and sends only those that have changed: after a step `tvView`, and `phoneView` to the player who
moved if `nearby`, `closeUp`, `itemHere` or `action` is different; after `inspect` and `closePanel` `phoneView` to this player and `tvView` (`looking`); after an `action` `phoneView`, usually to one phone; when an item moves also `tvView`; after a push also `tvView`, and `phoneView` to everybody whose `nearby` or `closeUp` is different; after a wrong code `phoneView` only to the one who typed; after the right one `tvView`, and `phoneView` to everybody who sees the change; at the end of a room, after `nextRoom` and at the end of the walk everybody gets a message. While plates are held `tvView` goes out once a second, and `phoneView` to the elves on the plates only when `plate` or `toast` is different. After `playAgain` the
same goes out as after a request in the lobby.
After a `join` the new phone gets `welcome` before its `phoneView`; when the loss was not noticed, the others first get only the views that the closed close-up and the fallen item change: the TVs, and e.g. the phone of an elf under which the item has fallen. A request that changes nothing (a repeated tap, a blocked move) gets no answer. A refused request: one `error` to the sender, nothing to the others.

**Order of checks.** The first problem is the answer, and the state does not change:

| Request                           | Checks                                                                                                                                                                |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `join`                            | wrong field type → `badMessage`; joined already → `alreadyJoined`; `wrongRoom`; known `sessionToken` → the seat; after Start → `gameStarted`; `badName`; `roomFull`   |
| `chooseElf`                       | unknown elf → `badMessage`; not joined → `notAllowed`; after Start → `gameStarted`; player is ready → `notAllowed`; somebody else's elf → `elfTaken`                  |
| `ready`                           | not a boolean → `badMessage`; not joined → `notAllowed`; after Start → `gameStarted`; `true` without an elf → `notAllowed`                                            |
| `chooseLevel`                     | not one of the three levels → `badMessage`; not joined → `notAllowed`; after Start → `gameStarted`; not the host → `notAllowed`                                       |
| `start`                           | not joined → `notAllowed`; after Start → `gameStarted`; not the host → `notAllowed`; fewer than 2 players or somebody not ready → `cannotStart`                       |
| `move`                            | missing or unknown `dir` → `badMessage`; not joined → `notAllowed`; before Start → `notAllowed`                                                                       |
| `keypad`                          | not 1–6 digits → `badMessage` (the answer does not repeat them); not joined → `notAllowed`; before Start → `notAllowed`                                               |
| `playAgain`                       | not joined → `notAllowed`; not the host → `notAllowed`; before the end of the last room → `notAllowed`                                                                |
| `nextRoom`                        | not joined → `notAllowed`; not the host → `notAllowed`; before the end of the room → `notAllowed`; during the walk → `notAllowed`; after the last room → `notAllowed` |
| `action`, `inspect`, `closePanel` | not joined → `notAllowed`; before Start → `notAllowed`                                                                                                                |

- `wrongRoom`: letter case, surrounding spaces and diacritics are ignored (`mroz` = `MRÓZ`). `badName`: empty, blank, longer than
  12 characters after trimming, or with control characters. `roomFull`: 6 players have already joined.
- A taken name gets a number: the second "Ola" becomes "Ola 2", so `welcome.name` can differ from the typed name
  (and be longer than 12 characters).
- `error.message` is a technical text in English. The phone picks the text for the player by `code` from its `strings.ts`,
  because the server does not know the player's language.
- `joinUrl` is the address in the QR code, with the code without diacritics: `http://192.168.1.20:3000/phone/?room=MROZ`.
  It is `null` when the laptop has no network address. `players` is in joining order.
- `playerId` is public. The secret for returning to the same seat is `sessionToken`.

## Phone → server

| t             | fields                            | when                                             |
| ------------- | --------------------------------- | ------------------------------------------------ |
| `join`        | `room`, `name`, `sessionToken?`   | joining / returning after a disconnect           |
| `chooseElf`   | `elf`                             | elf choice screen                                |
| `ready`       | `ready: boolean`                  | ready in the lobby, or not any more              |
| `chooseLevel` | `level: "easy"\|"normal"\|"hard"` | host only, before Start                          |
| `start`       | –                                 | host only                                        |
| `move`        | `dir: "ne"\|"se"\|"sw"\|"nw"`     | D-pad                                            |
| `action`      | –                                 | Action button                                    |
| `inspect`     | –                                 | Magnifier button                                 |
| `closePanel`  | –                                 | closing the close-up                             |
| `keypad`      | `digits: string`                  | safe / lock                                      |
| `playAgain`   | –                                 | host only, after the last room                   |
| `nextRoom`    | –                                 | host only, after a room that is not the last one |
| `hold`        | `down: boolean`                   | lever in the finale; plates need no message      |

## Server → phone

| t           | fields                                                                                                                              |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `welcome`   | `playerId`, `name`, `sessionToken`                                                                                                  |
| `phoneView` | full `PhoneView`: screen (`lobby`/`chooseElf`/`pad`/`lever`/`done`/`onTheWay`), elf, host, "Next to you", open private panel, toast |
| `error`     | `code`, `message` (technical, in English; the phone shows its own text for `code`)                                                  |

## Server → TV

| t           | fields                                                                                                                   |
| ----------- | ------------------------------------------------------------------------------------------------------------------------ |
| `tvView`    | full `TvView`: scene (`room`/`roomDone`/`map`/`finale`), room, elf positions, objects, HUD, hint                         |
| `lobbyInfo` | `room`, `joinUrl`, `players` (`id`, `name`, `elf`, `ready`, `connected`) in joining order, `hostId`, `canStart`, `level` |

## Rules

- Snapshots, not diffs. After a state change the server sends a view to those whose view has changed, and at least once per second while a timer is running.
- `TvView` never contains private information (note contents, labels of items, label digits, parcel weights).
- Every message has a `v` field (protocol version) from the first implementation.
