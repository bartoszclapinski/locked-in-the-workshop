# src/server

Node server: HTTP (files from `dist/` in `--prod` mode), WebSocket `/ws`, lobby and room code, player sessions,
the `tick` loop, saving to `saves/`. It calls the game rules from `src/shared/` and contains none itself. After S-07: static files, `/` redirect, WebSocket roles, heartbeat,
lobby, elf choice, the game state, moves and Action, secret tokens and returning players (`hub.ts`), room code and room file (`roomFile.ts`) from `content/`, laptop address for the QR code (`lanAddresses.ts`), startup banner.

The hub knows which connection and which `sessionToken` belong to which player; a token never leaves it except in `welcome`. When a connection ends, the player
only becomes absent, and `tick` (every 250 ms) ends the seats that have waited too long. `LOBBY_SEAT_MS` and `GAME_SEATS_MS` change these times for tests.
After a step only the TVs get a message, after an Action only the phone whose message has changed. `join` takes away an old message, because a page that was just loaded would show it again.
`devClientPort.ts` is a file of its own, because the Vite config imports it.
