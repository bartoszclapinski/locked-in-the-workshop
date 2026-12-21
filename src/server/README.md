# src/server

Node server: HTTP (files from `dist/` in `--prod` mode), WebSocket `/ws`, lobby and room code, player sessions,
the `tick` loop, saving to `saves/`. It calls the game rules from `src/shared/` and contains none itself. After S-41: static files, `/` redirect, WebSocket roles, heartbeat,
lobby, elf choice, the difficulty level, the game state, moves, Action, the Magnifier, skills, the keypad, pressure plates, carried items, the end and playing again, secret tokens and returning players (`hub.ts`), the walk to the next room, room code, the saved game (`saves.ts`), the adventure (`adventureFile.ts`) and its rooms (`roomFile.ts`) from `content/`, laptop address for the QR code (`lanAddresses.ts`), startup banner.

The hub knows which connection and which `sessionToken` belong to which player; a token never leaves it except in `welcome`. When a connection ends, the player
only becomes absent, and `tick` (every 250 ms) ends the seats that have waited too long then opens the next room after the walk of 6 seconds, and then looks at the pressure plates (`settlePlates`), so a hold ends without any request. `LOBBY_SEAT_MS`, `GAME_SEATS_MS` and `WALK_MS` change these times for tests.
After a request in the game the hub compares all views before and after it and sends only those that have changed. `join` takes away an old message, an open close-up and the item in the hands, because they belong to the page that was there before;
if the loss of that page was not noticed, everybody whose view this changes gets it first: the TVs, or the magnifier would stay above the elf, and the phone of an elf under which the item has fallen.
The hub gives the game a clock that only goes forward (`performance.now()`), so a change of the time on the laptop cannot spoil the result. `playAgain` is handled like a request in the lobby, `nextRoom` like one in the game. The hub has no fixed room: it takes the adventure of the chosen level (`loadAdventures` reads all three at the start) and finds the current room in it by `GameState.roomId`. `safe.test.ts` plays a whole game over real connections and checks
that the code of the safe is in no message.
`adventure.test.ts` goes through three rooms and checks that nothing about later rooms is in a message of the first one, and that the walk shows only their names, on the TV. Its `receive` skips the map, `receiveMap` reads it.

The hub asks for a new seed at every Start (`newSeed`, by default `seed.ts`); the codes of the rooms are drawn from it in `src/shared/`. It is never sent and never printed. Test servers have `TEST_SEED`, and `codeIn` (`src/shared/rooms/testCodes.ts`) gives a test the code of a room. `drawnCodes.test.ts` checks that another game has another code, and that nobody's return changes it.

`levels.test.ts` plays on every level and checks that no message has a code, or a text that only another level has.

`plates.test.ts` holds plates over real connections: the seconds, lost and returning players, and that no message has the flag of a group. `plateRooms.test.ts` plays both rooms of `tests/adventures/pressure-plates` on every level with 2 to 6 players, without a network.

`items.test.ts` carries items over real connections: the lost player, the half second, and that a label goes only to the phone of the carrier, on every level. `itemRooms.test.ts` plays the room of `tests/adventures/carried-items` on every level with 2 to 6 players, without a network, and checks the name of the button before every press.

`warehouse.test.ts`, `reindeerStable.test.ts`, `boilerRoom.test.ts`, `letterSortingRoom.test.ts`, `toyWorkshop.test.ts`, `gingerbreadKitchen.test.ts`, `runeLibrary.test.ts`, `clockTower.test.ts` and `santasBedroom.test.ts` play the Packing Room and then their own room, as the last one, on every level over real connections, and search every message for secrets. `familyRooms(...ids)` of `testServer.ts` gives most of them the real adventure with only these rooms, so a new room does not change them. `letterSortingRoom.test.ts`, `toyWorkshop.test.ts`, `gingerbreadKitchen.test.ts`, `runeLibrary.test.ts` and `clockTower.test.ts` put the two room files on one floor with `onOneFloor` instead, because they were written before their rooms were on the list. `clockTower.test.ts` also checks that an open close-up changes on two phones when a third player moves the big clock, and that a clue comes only at its time.
`boilerRoom.test.ts` also checks that a phone in the dark gets no name, and loses the phone of the elf with the lantern. `familyFrom(id)` gives the real floors and names, but every room before `id` is completed by one Action; `adventure-middle.spec.ts` and `adventure-end.spec.ts` use it.
`pressAction(phone)` of `testPlayers.ts` presses Action after the half second in which the server ignores a second one of the same player, counted from its answer to the first. Use it for every press that may follow another one without a step.
`familyAdventure.test.ts` plays the whole real list, only on Easy; a new room has to be added there. `FamilyGame` (`testFamily.ts`) has the six phones, and `replay` (`testReplay.ts`) repeats the steps of `RecordedPlay` (`src/shared/game/testPlay.ts`), which plays the same game without a network and finds the ways itself. A step that changes nothing on the TV, such as a code that only unlocks something, is followed on the phone of the player, by its close-up and its message. The TV is compared by the id, `open` and the sign of every object and not by the number of open ones, because in the Toy Workshop one closes when another one opens, and in the Rune Library and the Clock Tower only the sign changes. Tests about the Packing Room or the end of the game take `packingRoomOnly()` of `testServer.ts`, so a new room does not change them.

`ADVENTURE_DIR` starts another adventure, e.g. the three small rooms for tests and playtests (their codes are on the phones). In PowerShell:

```powershell
$env:ADVENTURE_DIR="tests/adventures/three-rooms"; npm run start
# or the two rooms with pressure plates:
$env:ADVENTURE_DIR="tests/adventures/pressure-plates"; npm run start
# or the room with parcels to carry (at least 2 players; alone: one normal and one private window):
$env:ADVENTURE_DIR="tests/adventures/carried-items"; npm run start
Remove-Item Env:ADVENTURE_DIR   # afterwards, or the family gets the test rooms
```

The server prints `Test adventure: …` when the variable is set.

`GAME_SEED` (0 to 4294967295) gives every game the same codes, for tests. The server then says so, without the value. Remove it afterwards, or the family gets the same codes every time.

**The saved game.** `saves.ts` reads and writes `saves/game.json`; what is in it is decided in `src/shared/game/savedGame.ts`. The hub saves in `changeGame`, before any frame is sent, and keeps the last save in memory for the lobby. `openSaves` never throws while a game is played, and it never prints what is in the file, also not the message of `JSON.parse`, which quotes it.
`createGameServer` saves nothing (`NO_SAVES`) unless it gets `saves`, so no test can touch the game of the family. `SAVES_DIR` names another folder; with `ADVENTURE_DIR` or `GAME_SEED` nothing is saved without it. `saves.test.ts` breaks files and writes, `savedGame.test.ts` plays over real connections and restarts the server, and `main.test.ts` kills the real process right after a room; its `runMain` gives every run an empty folder.

**The start.** `main.ts` has only the process: the real console and browser, the exit code and the signals. `startGame.ts` does the rest and gets them from outside, so `startGame.test.ts` starts the real family mode with a fake browser. `openBrowser.ts` has the command of every system; its tests run real processes, but never a browser. The browser is opened last, when the server listens.
Only `--prod` opens it. Whoever starts the server with `--prod` in a test or by a script sets `OPEN_BROWSER=0`, as `playwright.config.ts` does.

`devClientPort.ts` is a file of its own, because the Vite config imports it.
