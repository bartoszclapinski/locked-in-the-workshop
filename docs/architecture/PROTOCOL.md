# TV ↔ server ↔ phone protocol (version 0, draft)

All messages are JSON `{ "t": "<type>", ...fields }`. Types live in `src/shared/protocol.ts`;
the server validates every incoming message and rejects unknown ones. A protocol change = an update of this file + an ADR
if it changes the rules.

## v0 skeleton (S-01) – implemented

What `src/shared/protocol.ts` implements today. The tables further down are the target for later stories.

- Connect to `/ws?role=tv` or `/ws?role=phone`. A missing or unknown `role` is accepted and closed at once with
  code `1008` and reason `role must be tv or phone`. Other paths are refused.
- Every message has `v: 0`. Messages are text frames, at most 4 KiB. A larger frame closes the connection with
  code `1009` (the client reconnects); the server keeps running.
- An invalid message (not JSON, not an object, unknown `t`, wrong `v`, wrong field types, binary frame) is answered
  with `error { code: "badMessage", message }`; the connection stays open. The TV sends nothing in v0, so anything
  from the TV is `badMessage`.
- Heartbeat: the server sends a WebSocket protocol-level ping to every client every 5 s (browsers answer
  automatically). A client that has not answered since the previous ping is terminated, so a silently lost phone
  disappears within 10 s.

| Direction      | t         | fields                          | when                                                   |
| -------------- | --------- | ------------------------------- | ------------------------------------------------------ |
| phone → server | `ping`    | `id` (integer ≥ 0)              | Ping button; the phone measures the round trip by `id` |
| server → phone | `welcome` | `phoneNumber` (1, 2, …)         | on connect; lowest free number, freed on disconnect    |
| server → phone | `pong`    | `id`                            | answer to `ping`, only to the sender                   |
| server → any   | `error`   | `code: "badMessage"`, `message` | invalid message                                        |
| server → TV    | `status`  | `phones`                        | on connect and whenever a phone connects/disconnects   |
| server → TV    | `pinged`  | `phoneNumber`                   | a phone sent `ping`                                    |

`status` and `pinged` are skeleton messages, replaced by `lobbyInfo` / `tvView` from S-02. `welcome` gets
`playerId`, `sessionToken` and `isHost` in S-02/S-06.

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
| `welcome`   | `playerId`, `sessionToken`, `isHost`                                                                                        |
| `phoneView` | full `PhoneView`: screen (`lobby`/`chooseElf`/`pad`/`keypad`/`lever`/`done`), elf, "Next to you", open private panel, toast |
| `error`     | `code`, `message` (for the player, in their language)                                                                       |

## Server → TV

| t           | fields                                                                                                     |
| ----------- | ---------------------------------------------------------------------------------------------------------- |
| `tvView`    | full `TvView`: scene (`lobby`/`room`/`roomDone`/`route`/`finale`), room, elf positions, objects, HUD, hint |
| `lobbyInfo` | `room`, `joinUrl`, list of players                                                                         |

## Rules

- Snapshots, not diffs. The server sends a view after every state change and at least once per second while a timer is running.
- `TvView` never contains private information (note contents, label digits, parcel weights).
- Every message has a `v` field (protocol version) from the first implementation.
