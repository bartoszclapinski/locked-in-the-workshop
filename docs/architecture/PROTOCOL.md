# TV ↔ server ↔ phone protocol (version 0, draft)

All messages are JSON `{ "t": "<type>", ...fields }`. Types live in `src/shared/protocol.ts`;
the server validates every incoming message and rejects unknown ones. A protocol change = an update of this file + an ADR
if it changes the rules.

## Implemented today (S-05, lobby, elf choice, Start, the room and movement)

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
  disappears within 10 s.

| Direction      | t           | fields                                                                                      | when                                                |
| -------------- | ----------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| phone → server | `join`      | `room`, `name` (strings)                                                                    | Join button; again by itself after a reconnect      |
| phone → server | `chooseElf` | `elf` (elf id)                                                                              | tap on an elf                                       |
| phone → server | `ready`     | `ready` (boolean)                                                                           | Ready button; `false` = back to the choice          |
| phone → server | `start`     | –                                                                                           | Start button of the host                            |
| phone → server | `move`      | `dir`: `ne`, `se`, `sw` or `nw`                                                             | arrow on the pad; one message = one tile            |
| server → phone | `welcome`   | `playerId` (`p1`, `p2`…), `name` (final name)                                               | answer to a successful `join`                       |
| server → phone | `phoneView` | see below                                                                                   | after `welcome` and after every change of the lobby |
| server → any   | `error`     | `code`, `message`                                                                           | refused request or invalid message                  |
| server → TV    | `lobbyInfo` | `room`, `joinUrl` or `null`, `players[{id,name,elf,ready}]`, `hostId` or `null`, `canStart` | before Start: on connect and after every change     |
| server → TV    | `tvView`    | `scene: "room"`, `room{id,cols,rows,tileWidth}`, `players[{id,name,elf,tile{x,y}}]`         | after Start: on connect and after every change      |

In `tvView` `players` is in joining order, `tile` is the current tile of the elf and is always inside `room`. The TV gets only these
fields of a room, because the room file will also hold codes and solutions.

Elf ids: `strongman`, `handyman`, `tiny`, `uvTorch`, `runeReader`, `keenEar`; `elf: null` = not chosen yet.

**`phoneView`** is everything one phone shows:

| field        | meaning                                                                                      |
| ------------ | -------------------------------------------------------------------------------------------- |
| `screen`     | `chooseElf` (not ready), `lobby` (ready) or `pad` (after Start)                              |
| `elf`        | the player's own elf or `null`                                                               |
| `takenElves` | `[{elf,name}]`, elves of the others                                                          |
| `isHost`     | the host is the player who joined first among those present, so it can change                |
| `hostName`   | name of the host                                                                             |
| `canStart`   | at least 2 players and all of them ready                                                     |
| `waitingFor` | names of players who are not ready; empty while `canStart` is `false` = fewer than 2 players |

**`move`** takes the elf of the player to the next tile: `ne` = y − 1, `se` = x + 1, `sw` = y + 1, `nw` = x − 1. At the edge of the
room and next to another elf the move is accepted, but nothing changes. Moves are handled in the order they arrive.

**Who gets what.** After an accepted lobby request that changes something, and after a player leaves: `phoneView` to every joined phone,
then `lobbyInfo` or `tvView` to every TV. After a move that changes something: only `tvView` to every TV, because `phoneView` has no positions.
After a `join` the new phone gets `welcome` before its `phoneView`. A request that changes nothing (a repeated tap, a blocked move) gets no answer. A refused request: one `error` to the sender, nothing to the others.

**Order of checks.** The first problem is the answer, and the state does not change:

| Request     | Checks                                                                                                                                               |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `join`      | wrong field type → `badMessage`; joined already → `alreadyJoined`; `wrongRoom`; after Start → `gameStarted`; `badName`; `roomFull`                   |
| `chooseElf` | unknown elf → `badMessage`; not joined → `notAllowed`; after Start → `gameStarted`; player is ready → `notAllowed`; somebody else's elf → `elfTaken` |
| `ready`     | not a boolean → `badMessage`; not joined → `notAllowed`; after Start → `gameStarted`; `true` without an elf → `notAllowed`                           |
| `start`     | not joined → `notAllowed`; after Start → `gameStarted`; not the host → `notAllowed`; fewer than 2 players or somebody not ready → `cannotStart`      |
| `move`      | missing or unknown `dir` → `badMessage`; not joined → `notAllowed`; before Start → `notAllowed`                                                      |

- `wrongRoom`: letter case, surrounding spaces and diacritics are ignored (`mroz` = `MRÓZ`). `badName`: empty, blank, longer than
  12 characters after trimming, or with control characters. `roomFull`: 6 players have already joined.
- When the last player leaves after Start, the lobby opens again with the same code. Until S-06 a phone that comes back is a
  new player: without an elf, at the end of the list, and refused with `gameStarted` while the others play.

- A taken name gets a number: the second "Ola" becomes "Ola 2", so `welcome.name` can differ from the typed name
  (and be longer than 12 characters).
- `error.message` is a technical text in English. The phone picks the text for the player by `code` from its `strings.ts`,
  because the server does not know the player's language.
- `joinUrl` is the address in the QR code, with the code without diacritics: `http://192.168.1.20:3000/phone/?room=MROZ`.
  It is `null` when the laptop has no network address. `players` is in joining order.
- `playerId` is public. The secret for returning to the same seat is `sessionToken` (S-06).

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

| t           | fields                                                                                             |
| ----------- | -------------------------------------------------------------------------------------------------- |
| `tvView`    | full `TvView`: scene (`room`/`roomDone`/`route`/`finale`), room, elf positions, objects, HUD, hint |
| `lobbyInfo` | `room`, `joinUrl`, `players` (`id`, `name`, `elf`, `ready`) in joining order, `hostId`, `canStart` |

## Rules

- Snapshots, not diffs. After a state change the server sends a view to those whose view has changed, and at least once per second while a timer is running.
- `TvView` never contains private information (note contents, label digits, parcel weights).
- Every message has a `v` field (protocol version) from the first implementation.
