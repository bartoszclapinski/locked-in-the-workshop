# TV ↔ server ↔ phone protocol (version 0, draft)

All messages are JSON `{ "t": "<type>", ...fields }`. Types live in `src/shared/protocol.ts`;
the server validates every incoming message and rejects unknown ones. A protocol change = an update of this file + an ADR
if it changes the rules.

## Implemented today (S-07: lobby, elf choice, Start, the room with its objects, movement, Action and returning after a disconnect)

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

| Direction      | t           | fields                                                                                                                                   | when                                                                                                     |
| -------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| phone → server | `join`      | `room`, `name`, `sessionToken?` (strings)                                                                                                | Join button; again by itself after a reconnect or a page load; „Graj tutaj”                              |
| phone → server | `chooseElf` | `elf` (elf id)                                                                                                                           | tap on an elf                                                                                            |
| phone → server | `ready`     | `ready` (boolean)                                                                                                                        | Ready button; `false` = back to the choice                                                               |
| phone → server | `start`     | –                                                                                                                                        | Start button of the host                                                                                 |
| phone → server | `move`      | `dir`: `ne`, `se`, `sw` or `nw`                                                                                                          | arrow on the pad; one message = one tile                                                                 |
| phone → server | `action`    | –                                                                                                                                        | Action on the pad, Space on a computer                                                                   |
| server → phone | `welcome`   | `playerId` (`p1`, `p2`…), `name` (final name), `sessionToken`                                                                            | answer to a successful `join`                                                                            |
| server → phone | `phoneView` | see below                                                                                                                                | after `welcome`, after every change of the lobby, and after an `action` that gives this player a message |
| server → any   | `error`     | `code`, `message`                                                                                                                        | refused request or invalid message                                                                       |
| server → TV    | `lobbyInfo` | `room`, `joinUrl` or `null`, `players[{id,name,elf,ready,connected}]`, `hostId` or `null`, `canStart`                                    | before Start: on connect and after every change                                                          |
| server → TV    | `tvView`    | `scene: "room"`, `room{id,cols,rows,tileWidth}`, `players[{id,name,elf,connected,tile{x,y} or null}]`, `objects[{id,look,tiles[{x,y}]}]` | after Start: on connect, after every change of the lobby and after every step                            |

In `tvView` `players` is in joining order, `tile` is the current tile of the elf and is always inside `room`; it is `null` exactly when
`connected` is `false`, because the elf of an absent player is not on the floor. The TV gets only these
fields of a room, because the room file also holds rules and texts, and later codes and solutions.

`objects` has all objects of the room in the order of the room file. `look` is `tree`, `conveyor`, `table`, `runeBoard`, `present`, `shaft`, `safe`, `door` or
`crate`; `tiles` has at least one tile, always inside `room`, and the shape is drawn from the first one. Rules, flags, texts and the tiles from which an object can be used stay on the server.

Elf ids: `strongman`, `handyman`, `tiny`, `uvTorch`, `runeReader`, `keenEar`; `elf: null` = not chosen yet.

**`phoneView`** is everything one phone shows:

| field        | meaning                                                                                                                |
| ------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `screen`     | `chooseElf` (not ready), `lobby` (ready) or `pad` (after Start)                                                        |
| `elf`        | the player's own elf or `null`                                                                                         |
| `takenElves` | `[{elf,name}]`, elves of the others                                                                                    |
| `isHost`     | the host is the **connected** player who joined first, so it can change and come back; the same for `hostId` on the TV |
| `hostName`   | name of the host                                                                                                       |
| `canStart`   | at least 2 players and all of them ready                                                                               |
| `waitingFor` | names of players who are not ready, also absent ones; empty while `canStart` is `false` = fewer than 2 players         |
| `toast`      | the last message of this player, or `null`: `{number, text}`                                                           |

`toast.text` is a text of the room in both languages (`{pl, en}`) or the code `nothingHere`, whose text is in the `strings.ts` of the phone. `number` counts the messages of
this player, so two identical ones in a row differ. The phone shows a message for 4 seconds; a later `phoneView` with the same `number` neither shows it again nor makes it longer.

**`action`** uses the object next to the elf; the server decides which one. It takes the first object of the room file that has rules and can be used from this tile, and applies
the first of its rules whose conditions are all met. Without such an object or rule the message is `nothingHere`. A rule may also only set flags, and then the phone gets nothing.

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
- The message of a player who was away is gone: the first `phoneView` after every `join` has `toast: null`. Flags set by that player stay.

**Who gets what.** After an accepted lobby request that changes something, and after a player becomes absent, returns or loses the seat: `phoneView` to every joined phone,
then `lobbyInfo` or `tvView` to every TV. After a move that changes something: only `tvView` to every TV, because `phoneView` has no positions. After an `action`: only `phoneView`, and only to the phone
whose message has changed; the TV gets nothing, because nothing it shows has changed.
After a `join` the new phone gets `welcome` before its `phoneView`; when nothing has changed for the others (the loss was not noticed), only this phone gets them. A request that changes nothing (a repeated tap, a blocked move) gets no answer. A refused request: one `error` to the sender, nothing to the others.

**Order of checks.** The first problem is the answer, and the state does not change:

| Request     | Checks                                                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `join`      | wrong field type → `badMessage`; joined already → `alreadyJoined`; `wrongRoom`; known `sessionToken` → the seat; after Start → `gameStarted`; `badName`; `roomFull` |
| `chooseElf` | unknown elf → `badMessage`; not joined → `notAllowed`; after Start → `gameStarted`; player is ready → `notAllowed`; somebody else's elf → `elfTaken`                |
| `ready`     | not a boolean → `badMessage`; not joined → `notAllowed`; after Start → `gameStarted`; `true` without an elf → `notAllowed`                                          |
| `start`     | not joined → `notAllowed`; after Start → `gameStarted`; not the host → `notAllowed`; fewer than 2 players or somebody not ready → `cannotStart`                     |
| `move`      | missing or unknown `dir` → `badMessage`; not joined → `notAllowed`; before Start → `notAllowed`                                                                     |
| `action`    | not joined → `notAllowed`; before Start → `notAllowed`                                                                                                              |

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

| t            | fields                          | when                                   |
| ------------ | ------------------------------- | -------------------------------------- |
| `join`       | `room`, `name`, `sessionToken?` | joining / returning after a disconnect |
| `chooseElf`  | `elf`                           | elf choice screen                      |
| `ready`      | `ready: boolean`                | ready in the lobby, or not any more    |
| `start`      | `difficulty?`                   | host only                              |
| `move`       | `dir: "ne"\|"se"\|"sw"\|"nw"`   | D-pad                                  |
| `action`     | –                               | Action button                          |
| `inspect`    | –                               | Magnifier button                       |
| `closePanel` | –                               | closing the close-up                   |
| `keypad`     | `digits: string`                | safe / lock                            |
| `hold`       | `down: boolean`                 | lever in the finale, hold-down plates  |

## Server → phone

| t           | fields                                                                                                                            |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `welcome`   | `playerId`, `name`, `sessionToken`                                                                                                |
| `phoneView` | full `PhoneView`: screen (`lobby`/`chooseElf`/`pad`/`keypad`/`lever`/`done`), elf, host, "Next to you", open private panel, toast |
| `error`     | `code`, `message` (technical, in English; the phone shows its own text for `code`)                                                |

## Server → TV

| t           | fields                                                                                                          |
| ----------- | --------------------------------------------------------------------------------------------------------------- |
| `tvView`    | full `TvView`: scene (`room`/`roomDone`/`route`/`finale`), room, elf positions, objects, HUD, hint              |
| `lobbyInfo` | `room`, `joinUrl`, `players` (`id`, `name`, `elf`, `ready`, `connected`) in joining order, `hostId`, `canStart` |

## Rules

- Snapshots, not diffs. After a state change the server sends a view to those whose view has changed, and at least once per second while a timer is running.
- `TvView` never contains private information (note contents, label digits, parcel weights).
- Every message has a `v` field (protocol version) from the first implementation.
