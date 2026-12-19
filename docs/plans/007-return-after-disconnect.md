# Plan 007. Returning after a disconnect

- Spec: `docs/specs/007-return-after-disconnect.md` (story S-06)
- Status: Done <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Branch: `night/2026-12-18` (night mode, rule 1; otherwise `feat/007-return-after-disconnect`)

## Approach

A player in `LobbyState` becomes a **seat** that outlives its connection. Pure functions in `src/shared` decide who is absent, who returns, when a
seat ends and where an elf stands again. The hub only maps connections and secret tokens to player ids and passes in the time. The phone
remembers its token, sends it in every `join`, and gets two new screens. The TV draws `connected: false` as a napping elf.
No new dependency, no ADR, `v` stays `0`.

### Shared

- **`LobbyPlayer.absentSince: number | null`** (connected = `null`). Time is always an argument, in milliseconds of any steady clock.
- **`joinLobby` gets an optional `seat`** (a player id), checked right after the room code, so the order of checks stays in one pure function.
  A return clears `absentSince`. If the server had not noticed the loss, the result is the same state object. An unknown id is ignored.
- **`leaveLobby` stays** as "this seat ends", with its tests. `dropExpiredSeats` applies it: before Start to every seat absent for 60 s, after
  Start to all seats at once when nobody is connected and the **last** loss is 10 minutes old. The lobby then opens by itself, as today.
- **`hostOf` = the first connected player**, so the role comes back to the first host without a rule of its own. `canStart` does not change: it
  already counts every ready player.
- **`GameState.tiles` keeps only elves on the floor; `absentTiles` remembers the others.** Collisions and `notAllowed` need no new rule.
- **`gameAfterLobbyChange` compares elf by elf with the lobby**, not the number of elves (review 005, N3): connected and on the floor → stays;
  connected and not on the floor → returns to its remembered tile or the nearest free one; absent → its tile is remembered; no seat → gone.
  Elves that stay are placed first, so nobody else moves. Start with an absent ready player remembers their start tile.
- **Nearest free tile**: the smallest `|dx| + |dy|`, then the smallest `y`, then the smallest `x`. There always is one, because a room has at
  least six tiles (its start tiles are different). `isFree` moves next to it, so S-07 adds its objects in one place.

### Server and protocol

- **The TV gets its own types**, `TvLobbyPlayer` and `TvPlayer`, picked field by field (review 004, N1). `absentSince` never leaves the server.
  The parser accepts `tile: null` exactly when `connected` is `false`.
- **The token lives only in the hub**, in `Map<token, PlayerId>`: 16 bytes of `randomBytes`, as `base64url` (`randomUUID` has only 122 random
  bits). A returning seat keeps its token, so a `welcome` lost during a return does no harm. Tokens of ended seats are deleted.
- **`join` in the hub**: `alreadyJoined`, then `joinLobby`. An older connection of the same player leaves the `players` map and gets `replaced`.
  Therefore its later `close` does nothing and its late `move` gets `notAllowed` (5, 19). It may send `join` again: that is „Graj tutaj”.
- **Trap**: when the loss was not noticed, the state object is the same and `updateLobby` sends nothing. The new phone must get its `phoneView`
  explicitly, or it would wait for ever.
- **`tick()` every 250 ms**, started and stopped in `gameServer.ts` like the heartbeat. The hub reads `performance.now()`, which does not jump
  when the laptop corrects its clock.
- **Limits**: `SEAT_LIMITS` in `lobby.ts`, `seatLimits` in `GameServerOptions`, env `LOBBY_SEAT_MS` and `GAME_SEATS_MS`, meant for tests.

### Phone

The model gets `token` and `cover: 'returning' | 'replaced' | null`, which says what is shown instead of the form (one field, because the two
exclude each other).

| Event                                 | Effect                                                                                      |
| ------------------------------------- | ------------------------------------------------------------------------------------------- |
| page opened, seat remembered and fits | `cover: 'returning'`, code from the address or the remembered one; `join` once connected    |
| connection back                       | `join` if joined or `returning`; never when `replaced` or when another page took the seat   |
| `welcome`                             | new `token`; the cover stays until the first `phoneView`, so the form does not flash        |
| `phoneView`                           | `cover: null`                                                                               |
| `join` refused                        | the form, `token: null`; `badName` and `wrongRoom` without an error text if `name` is empty |
| `replaced`                            | `cover: 'replaced'`, `joinedName` and `view` are `null`, the token stays                    |
| „Graj tutaj”, only when connected     | `cover: 'returning'` and `join` with the token                                              |

- **An empty `name` means an automatic attempt after a page load**, because the form does not send an empty name.
- **Address and memory** (3, 16): no `?room=` → the remembered code is used; the same code after `normalizeRoomCode` → the token is used;
  another code → the token is not used, and stays in the storage until the next `welcome`.
- **`seatStorage.ts`**: one key `seat` with `{ token, room, page }` (`page` added after the review, B1), the pattern of `languageSetting.ts` (`() => Storage`, errors are ignored, a damaged
  value = nothing). The session writes when the token of the model changes. `forget(token)` removes the entry only if it still holds **this**
  token, so an old tab cannot delete the seat of a newer one.
- **First screen**: in `index.html` every section, also the form, is `hidden`. The first `showScreen` shows its section at once, without the
  400 ms pause that protects from double taps; later changes keep the pause.
- **`connection.ts` gets `drop()` and `renew()`.** Both detach the handlers of the old socket first, so nothing late from it matters, then close
  it, cancel the timer, reset the backoff and set `disconnected` (`setStatus` ignores equal values, so otherwise the model would not join again).
  `renew` opens a new socket at once, `drop` after the usual 500 ms. It keeps trying, because the report of the browser may be wrong.
- **`networkEvents.ts`**, used only by the phone: `offline` → `drop`; `online` and `visibilitychange` to visible → `renew`. The TV runs on
  loopback, and losing Wi-Fi must not disconnect it.

### TV

- **An elf without a tile is skipped by `slidesAfter`**, so its picture disappears, and on return it stands on its tile at once, like a new elf.
- **`secondLine(language, player)`** gives the skill, or „Drzemie…” for an absent player, also one without an elf. The lobby, the strip and the
  mirror use it.
- **Dimming** = alpha 0.45 for the tile or the pill with its texts. `lobbyView` sets `ready: false` for an absent player, so no mark is drawn.
- `sameTexts` compares `connected`. The mirror gets `data-connected`; `data-tile` is empty for an absent elf.

### Types and signatures

```ts
// src/shared/lobby/lobby.ts – the last two return the same state when nothing changes
export const SEAT_LIMITS: SeatLimits = { lobbyMs: 60_000, gameMs: 600_000 };
export function joinLobby(
  state: LobbyState,
  request: { room; name; seat?: PlayerId | undefined },
): JoinResult;
export function markAbsent(state: LobbyState, id: PlayerId, now: number): LobbyState;
export function dropExpiredSeats(state: LobbyState, now: number, limits: SeatLimits): LobbyState;
// src/shared/lobby/views.ts – TvLobbyPlayer { id, name, elf, ready, connected }
export function lobbyForTv(state: LobbyState): TvLobby; // { room, players, hostId, canStart }
// src/shared/game/floor.ts
export function isFree(tiles: GameState['tiles'], room: Room, tile: Tile): boolean;
export function nearestFreeTile(tiles: GameState['tiles'], room: Room, wanted: Tile): Tile;
// src/client/phone – Seat { token, room }; SeatStorage { read(), save(seat), forget(token) }
export function initialPhoneModel(search: string, seat: Seat | null): PhoneModel;
export function playHere(model: PhoneModel): PhoneStep;
export function watchNetwork(page: { window; document }, on: { gone(): void; back(): void }): void;
```

New texts, as in the table of the spec: `napping` (TV); `returning`, `replaced` (also the text of the error code) and `playHere` (phone).
New test ids: `returning`, `replaced`, `play-here-button`.

## Files

| File                                                                                                                  | Change                                                    |
| --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `src/shared/lobby/lobby.ts`, `views.ts`; `game/gameState.ts`, `reduceGame.ts`, `tvView.ts`; `protocol.ts`, `index.ts` | change – seats, tiles of absent elves, fields             |
| `src/shared/game/floor.ts`                                                                                            | new – `isFree` (moved), `nearestFreeTile`                 |
| `src/server/hub.ts`, `gameServer.ts`, `config.ts`, `main.ts`, `testPlayers.ts`                                        | change – tokens, absence, tick, limits                    |
| `src/server/seats.test.ts`, `tests/e2e/return.spec.ts`                                                                | new – this story over a real WebSocket and in the browser |
| `src/client/common/connection.ts`                                                                                     | change – `drop`, `renew`                                  |
| `src/client/phone/seatStorage.ts`, `networkEvents.ts`                                                                 | new                                                       |
| `src/client/phone/phoneModel.ts`, `phoneSession.ts`, `strings.ts`, `main.ts`, `index.html`, `styles.css`              | change – token, cover, two screens                        |
| `src/client/tv/secondLine.ts`                                                                                         | new                                                       |
| `src/client/tv/slide.ts`, `lobbyView.ts`, `roomView.ts`, `mirror.ts`, `LobbyScene.ts`, `RoomScene.ts`, `strings.ts`   | change – napping look                                     |
| `playwright.config.ts`, `tests/e2e/pages.ts`                                                                          | change – short limits, longer wait, second tab            |
| `PROTOCOL.md`, `ARCHITECTURE.md`, `GDD.md`, READMEs                                                                   | change – see step 14                                      |

The pure modules and `connection.ts` have their `*.test.ts` next to them. The hub, the session, the scenes and the pages are covered by
`seats.test.ts`, `rejoin.test.ts` and E2E.

### Existing tests whose expectation changes

Nothing is skipped or weakened: the old expectation contradicts the spec or lacks a new field.

| Test                                                                                            | New expectation                                                 | Step |
| ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ---- |
| shared `lobby.test.ts` "keeps the joining order"; literals in the tests of `views` and `game/*` | `absentSince: null`; `absentTiles: {}` in `GameState`           | 2, 3 |
| `protocol`, `tvView`, `lobbyView`, `roomView`, `slide`, `tvModel`; exact lists in `elfChoice`   | players have `connected: true`                                  | 4    |
| `welcome` in the tests of `protocol`, `connection`, `phoneModel` and the server lobby           | has `sessionToken`; the parser refuses one without it           | 5    |
| phone `strings.test.ts`                                                                         | the list of codes has `replaced`                                | 5    |
| `phoneModel.test.ts`: the initial model; the two checks of the exact repeated `join`            | `token` and `cover`; the `join` has `sessionToken`              | 6, 9 |
| `config.test.ts` defaults                                                                       | both limits                                                     | 7    |
| server `lobby.test.ts` "a full lobby", "leaving"                                                | absent first; the place is free after a short limit             | 8    |
| `heartbeat.test.ts` "takes a joined phone…"; `ws.test.ts` "more than 4 KiB"                     | still listed, `connected: false`                                | 8    |
| `elfChoice.test.ts` "frees the elf of a player who leaves"                                      | still taken, free after a short limit                           | 8    |
| `elfChoice.test.ts` "goes back to the lobby…", "puts the elves of the next game…"               | the lobby opens after a short limit, not at once                | 8    |
| `elfChoice.test.ts` "keeps the tiles of the others…"; `move.test.ts` "a player who leaves…"     | the absent one is listed with `tile: null`; its tile is free    | 8    |
| `rejoin.test.ts` "lands on the form and gets in…"                                               | back on the pad with the same elf; its ending moves to (14)     | 8    |
| `lobby.spec.ts` "two phones join…"                                                              | Ola absent within 1 s, gone after the limit                     | 8    |
| `room.spec.ts` "elves stay…", `elf-choice.spec.ts` "start opens…"                               | Kuba stays in the strip, his elf leaves the floor; longer waits | 8    |

Unchanged on purpose: `rejoin.test.ts` "joins the same room again" (a restarted server knows no tokens; only its comment changes) and
`elfChoice.test.ts` "is replaced by the next player, who can start at once", which proves a part of (10).

### Changes during the implementation

- `DEV_CLIENT_PORT` moved to `src/server/devClientPort.ts`, because `config.ts` now imports the lobby rules and the Vite config must not.
- The dimming is alpha 0.6, not 0.45: on the screenshots „Drzemie…” in the strip was too pale (step 13).

## Steps

Each step: test first (red), then code (green), `npm run check`, tick the box, commit. From step 4 on `npm run test:e2e` is green after every
step too. The phone sends its token (6) before seats outlive connections (8); otherwise returning phones would become "Ola 2" in between.

### Shared

- [x] 1. **A view of the lobby for the TV** — test: `views.test.ts`: the players of `lobbyForTv` have exactly `id`, `name`, `elf` and `ready`, also
      when the state has an extra field; `hostId` is `null` in an empty lobby.
      Code: `lobbyForTv`, its types in `protocol.ts` and in the TV tests, the hub uses it. No behavior changes.
      Commit `refactor(007): the tv gets chosen fields of a player`.
- [x] 2. **Seats** — tests: `lobby.test.ts`: `markAbsent` changes nothing else and keeps the first time of the loss; a return gives the same id, name,
      elf, `ready` and place, also after Start, in a full lobby and with an empty name, and the same object if nobody was absent; a wrong room is
      refused before the seat; an unknown `seat` gets the ordinary checks. `dropExpiredSeats`: a lobby seat ends at 60 s, not 1 ms earlier; after
      Start nobody leaves in an hour while one is connected (9); all leave 10 min after the last loss, not the first (13). Host: the next
      connected one, the first again after a return, `null` when all are absent (10). `reduceLobby.test.ts`, `views.test.ts`: an absent ready
      player does not stop Start, one not ready is in `waitingFor` (11); their elf is `elfTaken` (7).
      Code: `lobby.ts`. The hub still calls `leaveLobby`.
      Commit `feat(007): seats that outlive a connection`.
- [x] 3. **Tiles of absent elves** — tests: `floor.test.ts`: the own tile if free, else the nearest: with a tie, in a corner, among five elves; the same
      result every time (6). `gameState.test.ts`: absent → off the floor and remembered; return → same tile, or the nearest, and the others do not
      move (6); one leaves while another returns in one change (N3); two returning elves get different tiles; Start with an absent player (11); all
      absent and one returns (12); same object when nothing changed; frozen input. `reduceGame.test.ts`: the tile of an absent elf can be
      entered (8); the random walk also loses and returns players, and no two elves share a tile.
      Code: `floor.ts`, `gameState.ts`, `reduceGame.ts`.
      Commit `feat(007): elves of absent players leave the floor`.

### Server, protocol and the token on the phone

- [x] 4. **`connected` for the TV** — tests: `protocol.test.ts`: `connected` is a boolean in both messages; `tile: null` only with `false`, a tile only
      with `true`. `tvView.test.ts`, `views.test.ts`: an absent player. `slide.test.ts`: no tile, no slide; after a return on another tile the elf
      stands at once. `roomView.test.ts`: `sameTexts` is false for another `connected`.
      Code: types, parser, `viewForTv`, `lobbyForTv`, `slide.ts`, `sameTexts`, `mirror.ts`; one step, because the type reaches the TV. Nobody is
      absent yet.
      Commit `feat(007): the tv knows who is connected`.
- [x] 5. **Token, one phone per seat** — tests: `protocol.test.ts`: `join` with and without a token, one that is not a string is refused (21); `welcome`;
      `replaced`. `seats.test.ts` (real WebSocket): tokens differ and have at least 22 characters; a second connection with the token gets `welcome`
      with the same id and token and a `phoneView` at once, before and after Start, and there is no "Ola 2" (5); the first gets `replaced`, its
      `move` then gets `notAllowed` and the TV is silent (19), its close changes nothing (5), or it takes the seat back with `join` (17); a made-up
      token and a `playerId` as a token take no seat, a number is `badMessage` (21); a token with a wrong room gets `wrongRoom`.
      Code: `protocol.ts`, `hub.ts`, the text `replaced` in `strings.ts` (every code needs one). A closed phone still leaves.
      Commit `feat(007): session token gives the seat to the newest phone`.
- [x] 6. **The open page sends its token** — test: `phoneModel.test.ts`: the automatic `join` has the token from `welcome`, the first `join` has no such
      field; every refused join forgets it.
      Code: `token` in `phoneModel.ts`.
      Commit `feat(007): phone shows its token when it joins again`.
- [x] 7. **Limits and the tick** — test: `config.test.ts`: defaults, both variables, a readable error for `abc`, `0`, `-1`, `1.5` and an empty value.
      Code: `config.ts`, `main.ts`, `seatLimits`, `Hub.tick()`, the timer and its stop in `close()`. `playwright.config.ts`: both limits 4000 ms;
      `openTv` waits up to 10 s for `0 / 6`, because all scenarios share one server. Nobody is absent yet.
      Commit `feat(007): server counts how long a seat waits`.
- [x] 8. **Seats outlive connections** — tests: `seats.test.ts`, with limits of about 300 ms where time matters: return in the lobby (1) and to the same
      tile, from which the next move goes (2); `connected: false` within 1 s, later gone and the elf free (7); in the game `tile: null`, the others
      stay and can enter the tile (8); absent longer than both limits while Kuba is connected, then back (9); the host role goes and returns (10);
      Start with an absent ready player (11); all absent, one returns, then the other (12); all absent too long → empty lobby, same code, the old
      token gets no seat (13); all raw messages of one long course to the TV and to the other phones contain no token (20).
      `rejoin.test.ts`, with the real phone session: back on the pad (2); seat gone, lobby open → a new player with the typed name (14).
      The existing unit, integration and E2E tests change as in the table above.
      Code: `removePhone` uses `markAbsent`; `tick` deletes tokens of ended seats.
      Commit `feat(007): a lost phone keeps its seat`.

### Phone

- [x] 9. **Return after a page load** — tests: `seatStorage.test.ts`: only token and room are written (22), damaged values, blocked storage, `forget` of
      another token. `phoneModel.test.ts`: no form before the first `phoneView` (4), also after a drop while returning; seat gone → form without an
      error, `gameStarted` with its text, the token forgotten (15); no code in the address, the same code in another form, another code (3, 16).
      `return.spec.ts`: Ola reloads in the lobby → waiting screen with her elf, nothing typed; after Start she closes the page and opens the QR
      address in the same context → pad, same tile, the next arrow moves from it (2, 3); a phone that typed the code reloads `/phone/` (3); a
      `MutationObserver` added before the page loads never sees the form (4); the storage has no name (22).
      Code: `seatStorage.ts`, model, session (a storage option, also in `rejoin.test.ts`), `strings.ts`, `index.html`, `styles.css`, `main.ts`;
      `openTab(phone, path)` in `pages.ts`, a page in the same context.
      Commit `feat(007): a reloaded phone returns to its elf`.
- [x] 10. **A second page** — tests: `phoneModel.test.ts`: after `replaced` a new connection sends nothing; `playHere` joins with the token, and does nothing
      without a connection (17). `return.spec.ts`: a second tab takes the seat, the first shows the text and the button and stays so for 1 s; after
      „Graj tutaj” the roles change; the TV has one Ola all the time (17). At 360×640 the button is at least 56 px high and inside the screen.
      Code: `cover: 'replaced'`, `playHere`, the screen.
      Commit `feat(007): an older page steps back and can take over again`.
- [x] 11. **A dead connection** — tests: `connection.test.ts`: `renew` opens a socket at once and goes through `disconnected`, also during the backoff;
      messages and the close of the old socket are ignored; `drop` reports at once, retries after 500 ms and then with the usual backoff; nothing
      happens after `close()`. `networkEvents.test.ts` with plain `EventTarget`s: the three events; becoming hidden does nothing (18).
      `return.spec.ts`: a dispatched `offline` disables all four arrows (review 006, N3), and the phone returns without a tap (2, 18).
      Code: `connection.ts`, `networkEvents.ts`, the session, `main.ts`.
      Commit `feat(007): phone notices a dead connection sooner`.

### TV, E2E, documents

- [x] 12. **Napping elves** — tests: `secondLine.test.ts`: skill, napping, no elf, both languages. `lobbyView.test.ts`: an absent player has no ready mark; the
      hint names the connected host, and without one it is the general hint. `return.spec.ts`: in the lobby „Drzemie…” within 1 s (7); in the room
      the strip says it, the color of the elf is gone from the floor and its full color from the strip, the other elf stays; after the
      return both are back (8).
      Code: `secondLine.ts`, `lobbyView.ts`, `mirror.ts`, both scenes, `strings.ts`.
      Commit `feat(007): the tv shows who is napping`.
- [x] 13. **The whole story and the look** — test: all of `npm run test:e2e`, twice in a row. Screenshots, not committed: lobby and room with a napping player in
      both languages, six pills with two napping, both phone screens at 360×640. Only alpha and sizes may change here.
      Commit `fix(007): …`, only if something had to change.
- [x] 14. **Documents** — check: `npm run check`; every field and code in `PROTOCOL.md` agrees with `protocol.ts`.
      `PROTOCOL.md`: fields, checks of `join`, `replaced`, "Who gets what", limits; "Until S-06" goes. `ARCHITECTURE.md`: seats, the token, the tick,
      phone events. `GDD.md`: host, napping, when a game ends. `README.md`: **two tabs of one browser share a seat**, so use a private window or a
      second browser; the two variables. READMEs of `server`, `common`, `phone`, `tv` and `tests/e2e` (why the limits are short).
      Commit `docs(007): returning after a disconnect`.

## Criteria → steps and tests

| Criterion                       | Steps       | Automatic test                                                  | Only in the playtest                  |
| ------------------------------- | ----------- | --------------------------------------------------------------- | ------------------------------------- |
| 1. Return in the lobby          | 2, 8        | `lobby.test.ts`, `seats.test.ts`                                | –                                     |
| 2. Return in the game           | 3, 8, 9, 11 | `seats.test.ts`, `rejoin.test.ts`, `return.spec.ts`             | –                                     |
| 3. Reload, close and open       | 9           | `phoneModel.test.ts`, `return.spec.ts`                          | scanning the QR code again on a phone |
| 4. „Wracamy do gry…”            | 9           | `phoneModel.test.ts`, `return.spec.ts`                          | –                                     |
| 5. Loss not noticed             | 5           | `seats.test.ts`                                                 | –                                     |
| 6. Tile taken                   | 3           | `floor.test.ts`, `gameState.test.ts`                            | –                                     |
| 7. Absent in the lobby          | 2, 8, 12    | `seats.test.ts`, `return.spec.ts`                               | is it readable from the sofa          |
| 8. Absent in the game           | 3, 8, 12    | `seats.test.ts`, `return.spec.ts`                               | the same                              |
| 9. Seat waits during the game   | 2, 8        | `lobby.test.ts`, `seats.test.ts`                                | –                                     |
| 10. Host                        | 2, 8        | `lobby.test.ts`, `seats.test.ts`                                | –                                     |
| 11. Start with an absent player | 2, 3, 8     | `reduceLobby.test.ts`, `gameState.test.ts`, `seats.test.ts`     | –                                     |
| 12. All absent, one returns     | 3, 8        | `gameState.test.ts`, `seats.test.ts`                            | –                                     |
| 13. All absent for too long     | 2, 8        | `lobby.test.ts`, `seats.test.ts`                                | –                                     |
| 14. Seat gone, name known       | 8           | `rejoin.test.ts`                                                | –                                     |
| 15. Seat gone, page just loaded | 9           | `phoneModel.test.ts`                                            | –                                     |
| 16. Token of another room       | 9           | `phoneModel.test.ts`                                            | –                                     |
| 17. Two pages                   | 5, 10       | `seats.test.ts`, `phoneModel.test.ts`, `return.spec.ts`         | –                                     |
| 18. Dead connection             | 11          | `connection.test.ts`, `networkEvents.test.ts`, `return.spec.ts` | do real phones send these events      |
| 19. Late messages               | 5           | `seats.test.ts`                                                 | –                                     |
| 20. Token stays private         | 8           | `seats.test.ts`; the server log: review                         | –                                     |
| 21. Wrong token                 | 5           | `protocol.test.ts`, `seats.test.ts`                             | –                                     |
| 22. Browser storage             | 9           | `seatStorage.test.ts`, `return.spec.ts`                         | –                                     |

## Risks and questions

### Risks

- **A locked phone and lost Wi-Fi** cannot be tested at night; E2E uses a dispatched event. Try an iPhone and an Android first in the playtest.
- **E2E gets slower**, by up to about 4 s per scenario that follows one with joined players. A very slow machine could lose a lobby seat during
  a reload; after Start the seat is safe, so longer scenarios play there. An old server left on port 3100 would not have the short limits.
- **The very first `welcome` is lost** (Wi-Fi drops in the second of joining): the phone has no token, so the seat naps for 60 s and the next join
  may be "Ola 2". Rare, and the seat ends by itself before Start; not solved.
- **Every unlock opens a new connection**, so „Brak połączenia” may flash. The spec asks for this; the playtest shows whether it disturbs.
- **Nearest by distance, not by walking**: the same in the empty room. S-07 adds furniture and should check this.

### Questions

Answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz (details in `docs/night-log/2026-12-18.md`):

- [x] **Q1. The address has no code and the seat is gone?** The form opens with the remembered code filled in. Cost: one line.
- [x] **Q2. `wrongRoom` after a page load?** The form asks for the code, without an error text (15). Cost: one condition.
- [x] **Q3. A token of another room (16)?** Not used and not deleted, so an old address opened by mistake does not lose the seat. Cost: one line.
- [x] **Q4. An absent player without an elf?** „Drzemie…” stands where the skill would be. Cost: `secondLine.ts`.
- [x] **Q5. „Graj tutaj” without a connection?** Inactive, like all other buttons, until the connection is back. Cost: one condition.
- [x] **Q6. How strong is the dimming?** Alpha 0.45, corrected on the screenshots; the design has no example. Cost: one constant.
- [x] **Q7. An injected clock in the server?** No: the rules take `now` and are tested to the millisecond, the integration tests use short limits.
      Cost: small.

## ADR

Needed? **No**, as the spec says. `sessionToken` and the 250 ms `tick` are already in `ARCHITECTURE.md`, and the token is in the draft of
`PROTOCOL.md`. There is no new dependency, no module boundary changes, and the rules stay pure functions on the server (ADR 0003).
