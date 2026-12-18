# TV ↔ server ↔ phone protocol (version 0, draft)

All messages are JSON `{ "t": "<type>", ...fields }`. Types live in `src/shared/protocol.ts`;
the server validates every incoming message and rejects unknown ones. A protocol change = an update of this file + an ADR
if it changes the rules.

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
| `error`     | `code`, `message` (in Polish, for the player)                                                                               |

## Server → TV

| t           | fields                                                                                                     |
| ----------- | ---------------------------------------------------------------------------------------------------------- |
| `tvView`    | full `TvView`: scene (`lobby`/`room`/`roomDone`/`route`/`finale`), room, elf positions, objects, HUD, hint |
| `lobbyInfo` | `room`, `joinUrl`, list of players                                                                         |

## Rules

- Snapshots, not diffs. The server sends a view after every state change and at least once per second while a timer is running.
- `TvView` never contains private information (note contents, label digits, parcel weights).
- Every message has a `v` field (protocol version) from the first implementation.
