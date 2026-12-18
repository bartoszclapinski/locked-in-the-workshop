# TV ↔ server ↔ phone protocol (version 0, draft)

All messages are JSON `{ "t": "<type>", ...fields }`. Types live in `src/shared/protocol.ts`;
the server validates every incoming message and rejects unknown ones. A protocol change = an update of this file + an ADR
if it changes the rules.

## Implemented today (S-02, lobby)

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

| Direction      | t           | fields                                            | when                                           |
| -------------- | ----------- | ------------------------------------------------- | ---------------------------------------------- |
| phone → server | `join`      | `room`, `name` (strings)                          | Join button; again by itself after a reconnect |
| server → phone | `welcome`   | `playerId` (`p1`, `p2`…), `name` (final name)     | answer to a successful `join`                  |
| server → any   | `error`     | `code`, `message`                                 | refused `join` or invalid message              |
| server → TV    | `lobbyInfo` | `room`, `joinUrl` or `null`, `players[{id,name}]` | on connect and after every join and leave      |

**`join`** is checked in this order; the first problem is the answer, and the lobby does not change:

| code            | when                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------ |
| `badMessage`    | `room` or `name` is not a string                                                           |
| `alreadyJoined` | this connection has already joined                                                         |
| `wrongRoom`     | another code; letter case, surrounding spaces and diacritics are ignored (`mroz` = `MRÓZ`) |
| `badName`       | empty, blank, longer than 12 characters after trimming, or with control characters         |
| `roomFull`      | 6 players have already joined                                                              |

- A taken name gets a number: the second "Ola" becomes "Ola 2", so `welcome.name` can differ from the typed name
  (and be longer than 12 characters).
- `error.message` is a technical text in English. The phone picks the text for the player by `code` from its `strings.ts`,
  because the server does not know the player's language.
- `joinUrl` is the address in the QR code, with the code without diacritics: `http://192.168.1.20:3000/phone/?room=MROZ`.
  It is `null` when the laptop has no network address. `players` is in joining order.
- `playerId` is public. The secret for returning to the same seat is `sessionToken` (S-06); `isHost` comes with S-03.

## Phone → server

| t            | fields                          | when                                   |
| ------------ | ------------------------------- | -------------------------------------- |
| `join`       | `room`, `name`, `sessionToken?` | joining / returning after a disconnect |
| `chooseElf`  | `elf`                           | elf choice screen                      |
| `ready`      | –                               | ready in the lobby                     |
| `start`      | `difficulty?`                   | host only                              |
| `move`       | `dir: "ne"\|"se"\|"sw"\|"nw"`   | D-pad                                  |
| `action`     | –                               | Action button                          |
| `inspect`    | –                               | Magnifier button                       |
| `closePanel` | –                               | closing the close-up                   |
| `keypad`     | `digits: string`                | safe / lock                            |
| `hold`       | `down: boolean`                 | lever in the finale, hold-down plates  |

## Server → phone

| t           | fields                                                                                                                      |
| ----------- | --------------------------------------------------------------------------------------------------------------------------- |
| `welcome`   | `playerId`, `name`, `sessionToken`, `isHost`                                                                                |
| `phoneView` | full `PhoneView`: screen (`lobby`/`chooseElf`/`pad`/`keypad`/`lever`/`done`), elf, "Next to you", open private panel, toast |
| `error`     | `code`, `message` (technical, in English; the phone shows its own text for `code`)                                          |

## Server → TV

| t           | fields                                                                                                     |
| ----------- | ---------------------------------------------------------------------------------------------------------- |
| `tvView`    | full `TvView`: scene (`lobby`/`room`/`roomDone`/`route`/`finale`), room, elf positions, objects, HUD, hint |
| `lobbyInfo` | `room`, `joinUrl`, `players` (`id`, `name`) in joining order                                               |

## Rules

- Snapshots, not diffs. The server sends a view after every state change and at least once per second while a timer is running.
- `TvView` never contains private information (note contents, label digits, parcel weights).
- Every message has a `v` field (protocol version) from the first implementation.
