# Architecture

## Context

```
   ┌──────────── home Wi‑Fi ──────────────┐
   │                                      │
 Phones (browser)                 Laptop ──HDMI──► TV
 /phone/  ◄──WebSocket──►  Node server (port 3000)
                           │  serves /tv/ and /phone/
                           │  holds GameState
                           └► saves/game.json (saved game)
 TV = browser on the laptop, full screen, /tv/
```

Phones scan the QR code on the TV (address `http://<laptop-IP>:3000/phone/?room=MROZ`) and install nothing.

## Main rule: authoritative server, logic in pure functions

```ts
// src/shared/game (contract sketch; randomness comes only from `GameState.seed`)
reduceGame(game: GameState | null, lobby: LobbyState, id: PlayerId | undefined, action: GameAction, room: Room, now: number): GameResult
viewForTv(game: GameState, lobby: LobbyState, room: Room, info: TvRoomInfo): TvRoomView  // what may be shown to everyone; info = {number, name, now, hasNextRoom?, saved?}
viewForMap(game: GameState, lobby: LobbyState, adventure: Adventure): TvMapView  // the same during the walk to the next room
viewForPhone(game: GameState | null, lobby: LobbyState, id: PlayerId, room: Room, hasNextRoom = false): PhoneView  // private: own messages, "Next to you", the open close-up; later hints
startWalk(game: GameState | null, lobby: LobbyState, id: PlayerId | undefined, adventure: Adventure, now: number)  // everybody on the way to the next room, or a refusal
openAfterWalk(game: GameState | null, lobby: LobbyState, adventure: Adventure, now: number, walkMs: number)  // the game in the next room once the walk is over
playAgain(game: GameState | null, lobby: LobbyState, id: PlayerId | undefined, adventure: Adventure, now: number)  // the lobby that opens after the last room, or a refusal
savedAfter(game: GameState, lobby: LobbyState, adventure: Adventure): SavedGame | null  // what to save now; null before the end of the room and after the last one
readSavedGame(data: unknown, adventure: Adventure): SavedGame  // throws an Error that names the wrong field and never its value
playOn(saved: SavedGame, lobby: LobbyState, adventure: Adventure, now: number): GameState  // the saved game in the room after the last finished one
```

- Server: receives a message → validates it → `reduceLobby` or `reduceGame` → sends the new `TvView` to the TV
  and a `PhoneView` to each phone. After a request in the game only the screens whose view has changed get a message, so after most steps
  only the TV: a phone shows no positions, only the name of what is next to its elf.
- The client never computes game rules. This keeps private information from leaking (a phone gets only its own view).
- `now` is a clock in milliseconds that only goes forward (`performance.now()` in the hub). `GameState.startedAt` is the moment when the room opened, its time is fixed in `GameState.completed` at the end, and `GameState.earlierSeconds` has the times of the rooms before it.
  `startedAt` means nothing after a restart of the server, so a save has only the whole seconds of finished rooms. If a save ever keeps an unfinished room (S-25), it must store the time that has passed.
- Two clocks: the server's `now` decides the rules, and the TV has its own `performance.now()` only to draw the timer. `viewForTv` sends `elapsedMs` = `now − startedAt`, and the TV keeps `openedAt` = its own clock − `elapsedMs`, never later than before in the same room, so the timer never goes back. The hub reads `now` once for a change and uses it for both views it compares; with two readings every step would differ in `elapsedMs` and the TV would get a message for nothing.
- Time (the walk, plates held for 3 seconds, later hints) is looked at in the `tick` of the server, every 250 ms. It calls pure functions with `now`, e.g. `settlePlates(game, lobby, room, now)`, which return the same object when nothing has changed; then nothing is sent.

## Modules

| Module                | Responsibility                                                                                                                                                 | May import                                                                                   |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `src/shared/grid`     | tile coordinates, size of a room, directions                                                                                                                   | –                                                                                            |
| `src/shared/iso`      | isometric projection (tile ↔ pixel), depth sorting                                                                                                             | grid                                                                                         |
| `src/shared/rooms`    | room schema (JSON) with a strict check, objects, conditions, effects and close-ups; the order of rooms; what Easy and Hard change                              | grid, i18n, lobby (elf ids, levels)                                                          |
| `src/shared/puzzles`  | puzzle types (scale…) as rules; planned, does not exist yet                                                                                                    | rooms                                                                                        |
| `src/shared/game`     | `GameState`, `reduceGame` (movement, collisions, applying effects), `viewFor*`                                                                                 | all of shared                                                                                |
| `src/shared/lobby`    | room code and name rules, joining, absence and returning, elves, ready, host, the difficulty level, the choice of the saved game and Start, views of the lobby | i18n (the type `LocalizedText`)                                                              |
| `src/shared/i18n`     | the two languages, the format of a bilingual text in `content/`                                                                                                | –                                                                                            |
| `src/shared/protocol` | message types + validation                                                                                                                                     | game, grid, i18n, lobby, rooms (types and the checks `isElfId`, `readTile`, `isObjectLook`…) |
| `src/server`          | HTTP (static files), WebSocket, sessions, lobby, room code, saving                                                                                             | shared, `ws`                                                                                 |
| `src/client/tv`       | Phaser 4: scenes, tiles, elves, HUD, QR; `sound/`: the sounds and the music of the TV (Web Audio, no Phaser)                                                   | shared (game, grid and rooms types, iso, i18n, lobby, protocol), common                      |
| `src/client/phone`    | phone DOM screens, sending actions                                                                                                                             | shared (game and grid types, i18n, lobby, protocol), common                                  |
| `src/client/common`   | code shared by the TV and the phone: reconnecting connection, language setting, palette, names of elves and levels                                             | shared (i18n, lobby, protocol)                                                               |

## Rooms as data

**The adventure** is `content/adventure.json`: floors from the lowest one, with a name in both languages, and their rooms in the order of play, each with its id and name. The server reads it with all its rooms at the start (`src/server/adventureFile.ts`) and gives the hub an `Adventure` for every level
(`Adventures`, `src/shared/rooms/adventure.ts`). `GameState.roomId` says which room is played; the ids are unique, so there is no number of the room. Names and floors are only in `Adventure`, and only `viewForMap` reads them, so nothing about later rooms can get into another view. With a mistake in the list or in a listed room the server does not start.

**Levels.** The room file is the room on Normal. Its optional part `levels` has, for Easy and Hard, whole fields of single objects that replace those of Normal (`src/shared/rooms/levels.ts`). They are put into the raw data, and the ordinary parser reads the result, so every check is also made on every level.
The floor and the picture (`id`, `look`, `tiles`, `blocks`, the size, the starting tiles) cannot differ.

```ts
parseRoom(id: string, data: unknown, level: Level = 'normal'): Room  // src/shared/rooms: Normal first, then the changes of the level
loadAdventures(dir = CONTENT_DIR): Adventures  // src/server: Record<Level, Adventure>, all read at the start
```

The chosen level is only in `LobbyState.level`. The hub plays `adventures[lobby.level]`; `GameState`, `reduceGame` and the views of the game do not know that levels exist. A started lobby refuses to change the level, so it cannot change during a game.
When the last seat ends, it is Normal again, or the level of the saved game, in the same call that closes the game; this is safe, because the three adventures have the same ids of rooms.

`content/rooms/<id>.json` describes: dimensions, starting tiles of the elves and objects (look, tiles, whether it blocks, from where it can be used, rules, name, close-ups). A rule has
conditions (today `skill`, `flag`) and effects (today `message`, `setFlag`, `clearFlag`, `push`, `showCloseUp`, `mistake`, `completeRoom`). The engine names no object: `rooms` finds the object in reach and the first rule that is met,
and `reduceGame` applies its effects to `GameState.flags`, `GameState.toasts`, `GameState.movedTiles` and `GameState.mistakes`.

**Mistakes** ([ADR 0005](adr/0005-public-mistake-count.md)). `GameState.mistakes` counts the wrong codes at any keypad and the rules with the effect `mistake` in the room; a new room starts at 0, and it is never saved. The TV view of an open room carries the number, so that the TV can play a soft sound; it says nothing else.

**Where objects stand.** The room file has the starting tiles, and `GameState.movedTiles` only the new tiles of objects that were pushed. `roomNow` (`src/shared/rooms/placedRoom.ts`) combines them and says which
objects are covered. Every rule and view takes the objects from it: its type `PlacedRoom` has a field that `Room` does not, so most functions do not compile with the starting tiles.
**Open objects.** An object with `openWhen` is open while that flag is set; the TV and the cards then draw it differently. One with `lastWhen` goes to the end of the list, so something else on the same tile is used first. `roomNow` takes the flags
and does both, so nothing else asks for them.
**Whose skill it is** is decided in one place, `finderOf` (`src/shared/game/finder.ts`), for rules and close-ups: the own skill, and those of elves that are not on the floor.

A close-up is what the Magnifier shows; it is chosen by the same conditions. `GameState.inspecting` holds only the id of the object a player is looking at, and `viewForPhone` takes the content from the room. All fields and checks are in `content/rooms/README.md`.

**Keypads** are a part of a close-up. The code is compared in `reduceGame` and is in no view: `viewForPhone` writes only the length and the number of wrong codes, field by field. `src/server/safe.test.ts` reads every frame of a whole game and looks for the code.

**Plates.** A room file can have groups of pressure plates (`plates`, `src/shared/rooms/plates.ts`): where they are, how many are needed with 2 to 6 elves, and whether they are held for some seconds or stepped on together. They are not objects: nothing is used there, and they block nobody; only `pushObject` refuses their tiles.
`settlePlates` (`src/shared/game/plates.ts`) compares the plates with the tiles of the elves and the time. It runs after every accepted action (`reduceGame`), after every loss and return of a player (`gameAfterLobbyChange`) and in the `tick`; whoever adds another way to move an elf must call it, too. `GameState.plates` has only the groups with an elf on a shining plate:
since when each plate counts, or that it has gone out, and the seconds that are left. So the views need no clock. A group is done when its flag is set, and nothing else remembers it; another effect that sets this flag therefore finishes the group, without its message.
A group with `shinesWhen` waits for another flag: until then all its plates are dark and nothing about it is remembered. When one action sets that flag, the plates are compared again in the same call, so the hold of elves who already stand there starts at this moment.

**Items.** A room file can have items that elves carry (`items`, `src/shared/rooms/items.ts`), and an object can be a place that waits for some of them (`RoomObject.place`). `GameState.items` says where every item is: on a tile, in the hands of an elf, or in an object as the n-th one that came there. Nothing else remembers who carries what,
and a place is complete when it has as many items as it waits for, because it refuses wrong ones.
A place can also wait for a flag (`ItemPlace.waits`): before it `deedAt` answers `tooEarly` for every item. `refuseEndlessWaiting` (`src/shared/rooms/waiting.ts`) checks these places together with the groups of plates that wait: a file in which something waits for a flag that nothing sets, or in which things wait for each other, is refused.
`deedAt` (`src/shared/game/deeds.ts`) is the only place that decides what Action does. `reduceGame` carries it out, and `viewForPhone` takes the name of the button from it, so the button cannot lie. `GameState.lastActionAt` is the moment of the last Action of every player since their last step, for the half second in which a second tap is ignored (`src/shared/game/doubleTap.ts`).
An elf that leaves the floor drops its item in the same call (`withItemsDropped`, from `gameAfterLobbyChange` and `withoutPrivate`). The label is only in the view of the carrier, and the ids are in no view; `src/server/items.test.ts` reads every frame of a whole game on every level and looks for them.

**The dark.** A room file can say that the room is dark until a flag is set (`darkUntil`), and then it has one lantern, an item with a radius. `src/shared/game/light.ts` is the only place that says what is lit: `deedAt`, `inspect`, `viewForPhone` and the TV ask there. Nothing about it is in `GameState`: the dark comes from `flags`, the light from `items` and `tiles`.
The lantern cannot be lost, because it is an item like any other. `refuseWrongDark` (`src/shared/rooms/dark.ts`) refuses a file in which there could be no light. The TV gets everything and hides what is dark: one drawing over the floor and the walls is only moved with the lantern, and what stands is shown or hidden by its tile (`src/client/tv/darkness.ts`), so there is no mask, filter or shader.

**Flags that are taken back.** The effect `clearFlag` takes a flag back, e.g. for a valve. `refuseWrongClearFlags` (`src/shared/rooms/clearedFlags.ts`) allows it only for flags that rules alone set and that nothing waits for. So what a keypad, plates or a place have done stays done, and plates and places can still count on flags that only come.

**The way to the next room.** `completeRoom` fills `GameState.completed`; from then on no request of the game changes anything. `startWalk` only writes the time into `Completed.walkingSince`: during the walk the game is still the finished room, so lost and returning players and late requests
are handled as before. The `tick` of the hub asks `openAfterWalk` whether `WALK_MS` has passed, after it has ended the old seats. There is no timer of its own, so nothing has to be cancelled. `openAfterWalk` makes a new game in the next room with the function that Start uses (`gameAfterLobbyChange` without a game) with the same seed, and adds only the time
of the finished room. So nothing has to be cleared, and an absent player returns to a tile of the new room. The lobby does not change.

**The ending.** `completeRoom` may have the sentences with which the story ends. They are fixed in `Completed.ending`, and only `viewForTv` decides about them: it sends them when there is no next room. On the TV they open the ending film (`FilmScene`) and after it the results (`EndingScene`), scenes of their own; without them the card over the room comes, as after every other room.
The film belongs to the TV alone. `TvModel.filmStartedAt` is the moment when the end came live, that is after a view of the same room still open, so a TV that is reloaded has no film. Picture and sound both count from this moment, so a lost connection, another language or another window size changes nothing. `filmFrame(ms, elves)` is a pure function of the time that gives the place of everything that moves. The server only tells the phones (`film`), and they count the same `FILM_MS` themselves; it does not refuse to play again earlier.

**The way back to the lobby.** After the last room `playAgain` gives the lobby with nobody ready (`reopenLobby`), and the hub handles it like every change of the lobby:
a lobby that has not started has no game, so flags, pushed objects, messages and the time are gone without clearing them one by one.

**Drawn codes.** A room file can say that a code is drawn: how long it is, which digits it never has, and where its digits are (`drawnCodes`, `src/shared/rooms/drawnCodes.ts`). `GameState.seed` is one random number for the whole adventure, given by the hub to `gameAfterLobbyChange` at every Start of a new game and passed on by `openAfterWalk` and `playOn`. The parameter has no default, so nobody can forget it.
`roomNow` draws the codes from the seed, the id of the room and the name of the code, and puts them into the close-ups and the keypads, so a digit and the safe cannot disagree. A `Room` from the file only names its codes (`CloseUpInFile`), and code that forgets `roomNow` does not compile.
The seed and the codes are in no message and are never printed, because Bartosz plays, too.

More types (`playerOnTile`, `showPrivate`…) come with the stories that need them: a new member of `Condition` (`src/shared/rooms/conditions.ts`,
with its meaning in `firstMet`) or of `Effect` (`rules.ts`, with its meaning in `reduceGame`). Otherwise a new room = a new JSON + graphics.

## Languages

- The language (`pl` or `en`) is a setting of one screen: every phone and the TV page has its own. It starts as Polish
  and is remembered in that browser (`src/client/common/languageSetting.ts`). The server, `GameState` and the protocol
  do not know it.
- Texts of the interface are in `strings.ts` of each client and of `common` (names of elves and levels), as `strings.pl` and `strings.en` with the same keys. Texts of rooms
  are `{ "pl": "…", "en": "…" }` objects in `content/`.
- `tests/tooling/translations.test.ts` finds every `strings.ts` and every JSON file in `content/` and fails when a text is
  missing, empty, identical in both languages or does not show its value.

## Isometry

- Diamond tile 2:1 (width = 2 × height). The width is the field `tileWidth` of the room file: 96 px in the prototype room (8×7),
  72 px in the Parcel Warehouse (14×10) and the final small rooms (16×12), 44 px on the big map (30×20).
- `screenX = (x - y) * tileW/2`, `screenY = (x + y) * tileH/2`; depth = `x + y` (+ layer). Both are in `src/shared/iso`; where the room
  is on the screen is decided by the TV (`roomShapes.ts`).
- The four diagonal arrows map 1:1 onto the grid axes (↗ = −y, ↘ = +x, ↙ = +y, ↖ = −x), in `src/shared/grid/direction.ts`.
- A held arrow is a series of ordinary `move` messages, timed on the phone (`src/client/phone/arrowWalk.ts`); the server cannot tell it from quick taps.

## Size of the TV picture

- **The layout** is always 1280×720: every position and size in the scenes and in `docs/design/`. **The drawing** has the physical pixels of the place on the screen, from 1280×720 to 1920×1080 (`src/client/tv/pictureSize.ts`). On a bigger screen the browser enlarges it.
- The camera of a scene enlarges the layout to the drawing, so shapes are sharp by themselves. Texts and the dashed empty place are textures, so they are made again for every new size.
- The page compares the window with the drawing every 200 ms, so F11, another window, the zoom and another screen need nothing more. The server does not know the size.
- On the laptop itself the lobby reminds of F11 until the browser is in full screen. The page asks the browser (`display-mode: fullscreen`) and does not compare sizes, which depend on the zoom and the scaling.
- The limit is Full HD, because on Christmas Eve a laptop with integrated graphics plays on a 4K TV (GDD section 10, "Hardware").
  `/tv/?picture=2160` allows 4K for a strong graphics card, and `/tv/?picture=720` helps a slow computer.

## Sound

Only the TV makes sound, and only the phones vibrate. Everything is synthesized in the TV browser with Web Audio: no files, no library, no internet (spec 036).

- **Sound follows the picture.** `soundCues(before, after)` (`src/client/tv/sound/soundCues.ts`) compares the view before with the new one and gives at most one cue of each kind. It reads only what the TV draws, plus the count of mistakes, so no sound can tell more than the picture. Nothing sounds on a first view, also after a reload.
- **The film has its own player.** `filmPlayer.ts` plays the bells and the fanfare of the ending film (`filmSounds.ts`) by the same `filmStartedAt` as the picture, 1.5 s ahead, and stops them when the film is gone. There is no cue for the end of the last room. The carol fades from the take-off on and stays silent until the lobby.
- **Sounds are data.** Every sound is a list of notes (`notes.ts`, `recipes.ts`, `concertTune.ts`, `carol.ts`), tested without audio. Only `webAudioOutput.ts` touches Web Audio: one `AudioContext` for the page, one noise buffer, a few oscillators per sound, no convolver and no worklet. Phaser runs with `audio: { noAudio: true }`.
- **Light on the laptop.** At most 6 effects and the 2 lines of the music sound at once; the music is scheduled every 250 ms for the next 1.5 s, and the tower ticks with a 1-second timer. Nothing runs on a frame of the picture.
- **Turning it on.** The context is made at page load. If the browser has not allowed it after 500 ms, the TV asks for a click or a key; the first one on the page turns the sound on. Without Web Audio the TV simply stays silent. The key M mutes the music, and the TV browser remembers it (`music-tv`).
- **Vibration.** `isPrivateNews(before, after)` (`src/client/phone/vibration.ts`) says when something only for this player has appeared; `phoneSession` calls `navigator.vibrate(50)` at most once in 300 ms. Nothing about it goes to the server.

## Fonts

Fredoka and Rubik are files in `assets/fonts/`, with their licenses, so nothing comes from the internet. Both pages load them from the laptop (`src/client/common/fonts.css`); the TV draws its first text when they are there, or after 3 seconds with the font of the device.

## Network

- One WebSocket per client: `/ws?role=tv|phone`. The room code travels in the `join` message, not in this address.
- A player has a **seat** (`LobbyPlayer`) that outlives the connection. The rules are pure functions in `src/shared/lobby` (who is absent, who
  returns, when a seat ends) and `src/shared/game` (the elf of an absent player leaves the floor and its tile is remembered). They get the time as an argument.
- A phone gets a secret `sessionToken`, keeps it in `localStorage` with the room code and returns to the same elf after a disconnect or a page load. On
  the server the tokens are only in the hub, apart from the state that views are made of.
- The newest connection with a token gets the seat, because the server cannot tell a second tab from a phone whose old connection has silently died.
  The phone page also writes its random id next to the token, so an older page that was offline does not take the seat back without a tap.
- The hub has a `tick` every 250 ms, which ends the seats that have waited too long, then opens the next room after the walk, and then looks at the pressure plates.
- The phone also listens to the browser (`offline`, `online`, the page visible again) and then replaces its socket at once. The TV does not: it runs on
  the laptop itself.
- JSON messages, described in `PROTOCOL.md`. Full views (snapshots) instead of diffs – the state is small.

## Running

- Dev: `npm run dev` – Vite (hot reload of the clients, `/ws` proxied to the server) + `tsx watch` for the server.
- Family night: `npm run start` – builds the clients into `dist/`, the server serves `dist/` and the WebSocket on `0.0.0.0:3000`,
  and prints the TV and phone addresses. `/` redirects the laptop (loopback) to `/tv/` and other devices to `/phone/`.
  When the server listens, it opens the TV page in the default browser with a command of the system (`src/server/openBrowser.ts`). `family-night.cmd` does the same after a double click on Windows. The TV browser runs in full screen (F11).
- `OPEN_BROWSER=0` leaves the browser alone, for tests; without `--prod` it is never opened.
- The TV page asks the browser to keep the screen on (`src/client/tv/wakeLock.ts`), because nobody touches the laptop during the game. This works only on `localhost`, which counts as a secure page; the phones use plain `http` and cannot do it.
- `ADVENTURE_DIR` starts another adventure than the one in `content/`: a folder with `adventure.json` and `rooms/`. It is meant for tests; `tests/adventures/three-rooms` has three small rooms, and `tests/adventures/pressure-plates` two rooms with pressure plates: one to hold them, one to step on them together, and `tests/adventures/carried-items` one room with parcels to carry. The server then prints `Test adventure: …`.
- `WALK_MS` changes the 6 seconds of the walk to the next room, like `LOBBY_SEAT_MS` and `GAME_SEATS_MS` the waiting seats. All three are meant for tests; the TV does not know it, so with a shorter walk the room opens while the elves are still on their way.
- `SAVES_DIR` is the folder of the saved game, by default `saves/` in the repository; a relative one counts from the folder where the server is started. With `ADVENTURE_DIR` or `GAME_SEED` and without `SAVES_DIR` nothing is read or saved, so a test cannot overwrite the game of the family.
- `GAME_SEED` (a whole number from 0 to 4294967295) gives every game the same codes. It is meant for tests. The server then prints `Test codes: GAME_SEED is set…`, without the value. Without it every Start takes a new seed (`src/server/seed.ts`).
- Heartbeat: the server pings every WebSocket client every 5 s and drops clients that stop answering. Their seats wait.

- At every start the server draws a room code from `content/room-codes.json`, or takes the one of the saved game, and chooses the laptop address for the QR
  code: typical home addresses first, known virtual adapters last. `LAN_IP` overrides the choice.

## Saving state

There is one saved game, `saves/game.json`, and it is always a game **between two rooms**. `SavedGame` (`src/shared/game/savedGame.ts`) has the version of the format, the room code, the level, the seed, the id of the last finished room and the seconds of every finished room.
Nothing inside a room is saved, so an unfinished room starts again from its beginning. There are no names, elves or tokens in it: after a restart the players come back through the lobby, also other ones.

**When.** The hub writes it when a room is completed, before any screen gets the result (`saveRoom`), so the TV never promises a save that is not there. After the last room the file is removed. A new game replaces the old save only after its first finished room.

**How.** `src/server/saves.ts` is the only place that touches the disk. It writes `game.json.tmp`, flushes it and renames it, so a power cut leaves the old save or the new one, whole. An antivirus or a backup may hold the file for a moment: the rename and the removal are tried 5 times, with 50 ms between.
When nothing helps, the console gets one line, the TV does not say „Zapisano”, the game goes on and the previous save stays. A server that is given no folder has `NO_SAVES`: nothing is read and nothing is written.

**After a restart.** The server reads the file once, at the start. A file that cannot be used (not JSON, another version, a wrong field, a room that is not in the adventure any more) costs one line in the console, and the lobby opens without it. What is in the file is never printed, because the seed gives away the codes.
With a save the room code is the same, so pages that stayed open on the phones join again by themselves. `LobbyState.savedGame` has only what the lobby shows; the hub keeps the save itself. Start then calls `playOn`, which opens the room after the last finished one in the same way as `openAfterWalk`. When all seats end during a game, the lobby offers the last save, too.

The drawn codes come from `GameState.seed`, so the seed is enough to have them again. They stay the same only while the algorithm in `drawnCodes.ts`, the id of the room and its `drawnCodes` do not change; a test with known codes protects the algorithm.
