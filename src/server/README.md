# src/server

Node server: HTTP (files from `dist/` in `--prod` mode), WebSocket `/ws`, lobby and room code, player sessions,
the `tick` loop, saving to `saves/`. It calls the game rules from `src/shared/` and contains none itself. After S-10: static files, `/` redirect, WebSocket roles, heartbeat,
lobby, elf choice, the game state, moves, Action, the Magnifier, skills, the keypad, the end and playing again, secret tokens and returning players (`hub.ts`), room code and room file (`roomFile.ts`) from `content/`, laptop address for the QR code (`lanAddresses.ts`), startup banner.

The hub knows which connection and which `sessionToken` belong to which player; a token never leaves it except in `welcome`. When a connection ends, the player
only becomes absent, and `tick` (every 250 ms) ends the seats that have waited too long. `LOBBY_SEAT_MS` and `GAME_SEATS_MS` change these times for tests.
After a request in the game the hub compares all views before and after it and sends only those that have changed. `join` takes away an old message and an open close-up, because they belong to the page that was there before;
if the loss of that page was not noticed, the TVs get a message too, or the magnifier would stay above the elf.
The hub gives the game a clock that only goes forward (`performance.now()`), so a change of the time on the laptop cannot spoil the result. `playAgain` is handled like a request in the lobby. `safe.test.ts` plays a whole game over real connections and checks
that the code of the safe is in no message.
`devClientPort.ts` is a file of its own, because the Vite config imports it.
