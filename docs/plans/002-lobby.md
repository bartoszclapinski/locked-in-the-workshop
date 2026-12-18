# Plan 002. Lobby: room code, QR and list of players

- Spec: `docs/specs/002-lobby.md` (story S-02)
- Status: Done <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Branch: `night/2026-12-18` (night mode, rule 1; otherwise `feat/002-lobby`)

## Approach

The lobby rules (names, room code, joining, leaving) are pure functions in `src/shared/lobby/`. The server only maps
sockets to player ids, calls those functions and sends the result. The protocol changes by expand and contract: new
messages are added first, then the ping goes from every layer in one commit, then the server and each client switch
over, so `npm run check` stays green after every step. On the clients everything except drawing is a pure model or a
DOM-free module, so rejoin and wrong-code behaviour is tested in Vitest against the real server. Phaser and the DOM
only draw the model. No new dependency and no ADR.

### Key decisions inside the plan

- **Who loads the room codes.** `content/room-codes.json` is a JSON array of 12 strings.
  `src/server/roomCodesFile.ts` reads it with `node:fs` from a path relative to the source file
  (`../../content/room-codes.json` from `import.meta.url`) and passes the data to the pure `parseRoomCodes` in
  `src/shared/`. `main.ts` does this once at start, then calls `pickRoomCode(codes, Math.random)`. This is the same in
  `npm run dev` and `npm run start`, because both run `src/server/main.ts` through `tsx`; the list is not in `dist/`
  and clients never see it. An invalid list stops the start with a readable message and exit code 1.
  `content/room-codes.test.ts` validates the real file in `npm run check`.
- **`Ł` needs its own rule.** Unicode NFD splits `Ó` and `Ż` into letter + mark, but **not `Ł`**. Stripping marks alone
  would leave `IGŁA` as `IGŁA`, and both `igla` and the QR address would fail. `normalizeRoomCode` maps `ł`/`Ł` explicitly.
- **Names.** `normalizePlayerName` runs on the server (authoritative) and on the phone (to disable the button), so the
  rule exists once. Order: NFC → reject control characters and lone surrogates → collapse whitespace → trim → reject
  when there is no visible character → reject when longer than 12. The limit applies to the typed name; a number added
  by the server may make the final name longer (question Q2). Control characters are checked first, because `\s`
  also matches tab and newline. The length is counted in code points (question Q3).
- **Order of checks on join:** `alreadyJoined` → `wrongRoom` → `badName` → `roomFull`. A wrong type (e.g. `name: 5`) is
  `badMessage`; a string that breaks the name rules is `badName`.
- **Player ids** are `p1`, `p2`… from a counter in the lobby state, never reused. They are public (the TV gets them);
  the secret for returning to a seat is the `sessionToken` of S-06.
- **The server builds `joinUrl` after `listen`**, because only then is the real port known (`PORT=0` in tests). The hub
  and the `upgrade` handler are created right after `listen` resolves. In dev the port is `DEV_CLIENT_PORT = 5173`,
  exported from `src/server/config.ts` and imported by `vite.config.ts`, so the two cannot drift. Vite gets
  `strictPort: true`: without it Vite silently moves to 5174 and the QR code points nowhere.
- **Rejoin.** The phone keeps the _typed_ name ("Ola"), not the final one ("Ola 2"), in page memory. When the status
  becomes `connected` and the phone had joined, the model returns a `join` to send. The waiting screen stays meanwhile.
- **QR.** `create()` from `qrcode` returns the module matrix synchronously, without canvas, DOM or network. Phaser draws
  it with `Graphics`. At level M a home address gives 29 modules; with the 4-module quiet zone that is 37 × 6 px =
  **222 px**, so modules are whole pixels at 1280×720 (9 px at 1080p).
- **TV texts in the DOM.** Phaser text is not readable by Playwright, so the hidden mirror from S-01 stays. It is now
  updated when the model changes, not in the render loop (review 001, S10), so it also works in a background tab.
- **E2E room code.** Tests read the code from the TV mirror. No test-only setting enters the server.
- **TV while disconnected.** The last lobby stays visible under the status message ("over the lobby" in the spec).

### Message types (`src/shared/protocol.ts`, final state)

```ts
export type ErrorCode = 'badMessage' | 'wrongRoom' | 'roomFull' | 'badName' | 'alreadyJoined';

/** Phone → server. */
export type PhoneMessage = { v: Version; t: 'join'; room: string; name: string };

type ErrorMessage = { v: Version; t: 'error'; code: ErrorCode; message: string };

export type ServerToPhoneMessage =
  { v: Version; t: 'welcome'; playerId: PlayerId; name: string } | ErrorMessage;

export type ServerToTvMessage =
  | { v: Version; t: 'lobbyInfo'; room: string; joinUrl: string | null; players: readonly LobbyPlayer[] }
  | ErrorMessage;
```

`parsePhoneMessage` and `parseServerMessage` keep their signatures. For `lobbyInfo` the parser checks a non-empty `room`,
`joinUrl` as a string or `null`, and `players` as an array of `{ id, name }` with non-empty strings.

### Pure functions in `src/shared/lobby/`

```ts
// roomCode.ts
export type Rng = () => number; // [0, 1)
export function normalizeRoomCode(input: string): string; // ' mróz ' → 'MROZ', 'igła' → 'IGLA'
export function sameRoomCode(a: string, b: string): boolean;
export function parseRoomCodes(data: unknown): string[]; // throws Error with a readable reason
export function pickRoomCode(codes: readonly string[], rng: Rng): string;

// playerName.ts
export const MAX_NAME_LENGTH = 12;
export function normalizePlayerName(input: string): string | null; // null = badName
export function uniquePlayerName(name: string, taken: readonly string[]): string; // 'ola' → 'ola 2'

// lobby.ts
export type PlayerId = string;
export const MAX_PLAYERS = 6;
export interface LobbyPlayer {
  readonly id: PlayerId;
  readonly name: string;
}
export interface LobbyState {
  readonly room: string;
  readonly players: readonly LobbyPlayer[]; // joining order
  readonly nextPlayerNumber: number;
}
export type JoinResult =
  | { ok: true; state: LobbyState; player: LobbyPlayer }
  | { ok: false; code: 'wrongRoom' | 'badName' | 'roomFull' };
export function createLobby(room: string): LobbyState;
export function joinLobby(state: LobbyState, request: { room: string; name: string }): JoinResult;
export function leaveLobby(state: LobbyState, id: PlayerId): LobbyState; // unknown id → same state
```

### Server and client signatures

```ts
// src/server/config.ts – ServerConfig gets lanIp
export const DEV_CLIENT_PORT = 5173;
lanIp: string | null; // from LAN_IP

// src/server/lanAddresses.ts – replaces lanIPv4
export function rankLanAddresses(interfaces: Interfaces): string[]; // best first
export function foreignLanIpWarning(lanIp: string | null, interfaces: Interfaces): string | null; // question Q4
export function startupBanner(port: number, ips: readonly string[], qrAddress: string | null): string;

// src/server/joinUrl.ts
export function buildJoinUrl(address: string | null, port: number, room: string): string | null;

// src/server/roomCodesFile.ts
export function loadRoomCodes(file?: string): string[];

// src/server/gameServer.ts – new options
room: string;
lanAddress: string | null;
clientPort?: number; // port in joinUrl, default: the port the server listens on

// src/client/phone/phoneModel.ts
export interface PhoneModel {
  readonly status: ConnectionStatus;
  readonly name: string; // as typed, used again for rejoin
  readonly code: string; // from the address or typed
  readonly askCode: boolean;
  readonly joining: boolean; // join sent, no answer yet
  readonly joinedName: string | null; // final name; not null = waiting screen
  readonly error: ErrorCode | null;
}
export interface PhoneStep {
  model: PhoneModel;
  send: PhoneMessage | null;
}
export function initialPhoneModel(search: string): PhoneModel; // location.search
export function applyStatus(model: PhoneModel, status: ConnectionStatus): PhoneStep;
export function applyMessage(model: PhoneModel, msg: ServerMessage): PhoneModel;
export function typeName(model: PhoneModel, name: string): PhoneModel;
export function typeCode(model: PhoneModel, code: string): PhoneModel;
export function canSubmit(model: PhoneModel): boolean;
export function submit(model: PhoneModel): PhoneStep;

// src/client/phone/phoneSession.ts – connection + model, no DOM
export function createPhoneSession(options: {
  url: string;
  createSocket: (url: string) => SocketLike;
  search: string;
  onChange: (model: PhoneModel) => void;
}): {
  typeName(name: string): void;
  typeCode(code: string): void;
  submit(): void;
  close(): void;
};

// src/client/tv/lobbyView.ts – replaces tvTexts.ts
export interface LobbyView {
  readonly status: string; // '' when connected
  readonly joinUrl: string | null;
  readonly address: string; // '192.168.1.20:3000', '' without a network
  readonly notice: string; // the Wi-Fi request, only without a network
  readonly codeLetters: readonly string[]; // [] before the first lobbyInfo
  readonly counter: string; // '2 / 6'
  readonly tiles: readonly (string | null)[]; // always 6; null = empty place
}
export function lobbyView(model: TvModel): LobbyView;

// src/client/tv/qrMatrix.ts
export interface QrMatrix {
  readonly size: number;
  isDark(row: number, col: number): boolean;
}
export function qrMatrix(text: string): QrMatrix;

// src/client/tv/fitName.ts
export function fitName(
  name: string,
  maxWidth: number,
  sizes: readonly number[], // biggest first
  measure: (text: string, size: number) => number,
): { text: string; size: number };
```

## Files

| File                                                                 | Change                                                                          |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `content/room-codes.json`, `content/room-codes.test.ts`              | new – the 12 codes; the test validates the real file                            |
| `src/shared/lobby/roomCode.ts` + `.test.ts`                          | new – normalizing, comparing, list validation, choosing                         |
| `src/shared/lobby/playerName.ts` + `.test.ts`                        | new – name rules, numbering of equal names                                      |
| `src/shared/lobby/lobby.ts` + `.test.ts`                             | new – lobby state, join, leave                                                  |
| `src/shared/protocol.ts` + `.test.ts`                                | change – new messages and error codes, ping messages removed                    |
| `src/shared/index.ts`                                                | change – re-export the lobby modules                                            |
| `src/server/config.ts` + `.test.ts`                                  | change – `LAN_IP`, `DEV_CLIENT_PORT`                                            |
| `src/server/lanAddresses.ts` + `.test.ts`                            | change – ranking, banner marks the QR address                                   |
| `src/server/joinUrl.ts` + `.test.ts`                                 | new                                                                             |
| `src/server/roomCodesFile.ts` + `.test.ts`                           | new – reads the content file                                                    |
| `src/server/hub.ts`                                                  | change – holds `LobbyState`, join, leave, `lobbyInfo` broadcast                 |
| `src/server/gameServer.ts`                                           | change – options `room`, `lanAddress`, `clientPort`; hub created after `listen` |
| `src/server/main.ts` + `.test.ts`                                    | change – loads and picks the code, chooses the address                          |
| `src/server/testServer.ts`                                           | change – defaults `room: 'MRÓZ'`, `lanAddress: '192.168.1.20'`                  |
| `src/server/ws.test.ts`, `heartbeat.test.ts`                         | change – ping cases out, lobby cases in                                         |
| `src/server/lobby.test.ts`                                           | new – lobby integration tests with real `ws` clients                            |
| `src/server/phoneNumbers.ts` + `.test.ts`                            | **delete**                                                                      |
| `vite.config.ts`                                                     | change – port from `DEV_CLIENT_PORT`, `strictPort: true`                        |
| `src/client/common/connection.test.ts`                               | change – fixtures use `join` / `welcome`                                        |
| `src/client/common/stringsTesting.ts`                                | change – accepts functions with a text argument too                             |
| `src/client/common/palette.ts`                                       | change – lobby colors                                                           |
| `src/client/phone/phoneModel.ts` + `.test.ts`                        | change – rewritten for join and rejoin                                          |
| `src/client/phone/phoneSession.ts`                                   | new – DOM-free wiring, tested in `tests/integration/`                           |
| `src/client/phone/main.ts`, `index.html`, `styles.css`               | change – form and waiting screen                                                |
| `src/client/phone/strings.ts`, `src/client/tv/strings.ts`            | change – new PL/EN texts, ping texts out                                        |
| `src/client/tv/tvModel.ts` + `.test.ts`                              | change – status + last `lobbyInfo`                                              |
| `src/client/tv/lobbyView.ts` + `.test.ts`                            | new – replaces `tvTexts.ts` + `.test.ts` (**delete**)                           |
| `src/client/tv/qrMatrix.ts`, `fitName.ts` + `.test.ts` each          | new                                                                             |
| `src/client/tv/LobbyScene.ts`, `drawElf.ts`                          | new – replaces `ConnectionTestScene.ts` (**delete**)                            |
| `src/client/tv/mirror.ts`, `main.ts`, `index.html`                   | new / change – hidden DOM mirror, wiring                                        |
| `tests/integration/reconnect.test.ts`                                | change – uses a TV connection                                                   |
| `tests/integration/rejoin.test.ts`                                   | new – phone session against the real server                                     |
| `tests/e2e/ping.spec.ts`                                             | **delete** – the `/` redirect case moves to `tests/e2e/redirect.spec.ts` (new)  |
| `tests/e2e/lobby.spec.ts`, `tests/e2e/pages.ts`                      | new – lobby scenarios and page helpers                                          |
| `tests/e2e/tv-scale.spec.ts`, `playwright.config.ts`                 | change – no "connected" text to wait for; fixed `LAN_IP`                        |
| `PROTOCOL.md`, `ARCHITECTURE.md`, `README.md`, READMEs, `BACKLOG.md` | change – see step 14                                                            |

## Steps

Each step: test first (red), then code (green), `npm run check`, tick the box, commit. Steps are sized to the workflow's
15–60 minute granularity; a step that turns out bigger is split and noted under "Deviations".

### Shared

- [x] 1. **Room codes and names** — tests:
      `roomCode.test.ts`: `mroz`, `MROZ`, `Mróz`, `" mróz "` and decomposed `MRO\u0301Z` equal `MRÓZ`; `igla` equals
      `IGŁA`; `zubr` equals `ŻUBR`; `''` and `MROZY` do not match; `parseRoomCodes` rejects a non-array, an empty list, a
      non-string, 3 and 5 letters, lower case, a digit, and `MRÓZ` + `MROZ` together; `pickRoomCode` returns the first
      code for rng 0, the last for 0.999, the same code for the same rng.
      `playerName.test.ts`: `"  Ola  "` → `Ola`; `"Ola   B"` → `Ola B`; 12 characters pass, 13 fail; 12 + surrounding
      spaces pass; `''`, spaces, `"\u200b"` fail; `"Ola\n"`, `"O\u0000la"`, a lone surrogate fail; `Żółć` and an emoji
      pass; `uniquePlayerName`: `ola` with `Ola` → `ola 2`, then `ola 3`; a freed number is used again; `Ola` with only
      `Ola 2` taken → `Ola`.
      `content/room-codes.test.ts`: the real file passes `parseRoomCodes` and holds the 12 words from the spec.
      Commit `feat(002): room code and player name rules`.
- [x] 2. **Lobby state** — test: `lobby.test.ts`: an empty lobby; two joins keep the order and get `p1`, `p2`; each error
      code; order of checks (wrong room + bad name → `wrongRoom`; full + bad name → `badName`); the seventh gets
      `roomFull` and gets in after one leaves; leaving keeps the order of the rest; ids are not reused; an unknown id
      returns the same state; the input state is not mutated (frozen input).
      Commit `feat(002): lobby state with join and leave`.

### Protocol and removal of the ping

- [x] 3. **Protocol: add the lobby messages** — test: `protocol.test.ts`: `join` accepted, extra fields dropped; missing
      or non-string `room` / `name` rejected; an empty `name` **accepted** here (it is `badName`, not `badMessage`);
      `lobbyInfo` with 0 and 2 players and with `joinUrl: null`; wrong `players` shapes rejected; every error code
      accepted, an unknown one rejected.
      Code: purely additive; the old messages and the old `welcome` stay. `hub.ts` needs one narrowing branch: until
      step 6 a `join` is answered with `badMessage`.
      Commit `feat(002): lobby messages in the protocol`.
- [x] 4. **Remove the ping everywhere** — one commit across layers, because the message types are shared. Tests first:
      `protocol.test.ts`: `ping`, `pong` and `pinged` are now rejected; `welcome` needs `playerId` and `name`.
      `ws.test.ts`: "ping" block deleted; a `ping` joins the list of bad messages; "still connected" is proved by a second
      answered message; numbering cases become `status` counts. `heartbeat.test.ts`: same cases, observed through
      `status`. `connection.test.ts`: fixtures `welcome` and `join`. `reconnect.test.ts`: uses `role=tv` and counts
      `status` messages. `phoneModel`, `tvModel`, `tvTexts` and `strings` tests: ping cases removed.
      Code: remove `ping`, `pong`, `pinged`, the Ping button, RTT, phone numbers, `phoneNumbers.ts`; `welcome` gets its
      new shape (nobody sends it until step 6). **`status { phones }` stays until step 11**, so the TV and the heartbeat
      tests still have something to observe. The phone page shows only the connection status for now.
      E2E: delete `ping.spec.ts`, add `redirect.spec.ts`.
      Commit `refactor(002): remove the s-01 ping`.

### Server

- [x] 5. **Address and code helpers** — tests:
      `config.test.ts`: `LAN_IP` missing → `null`; `192.168.1.20` accepted; `abc`, `''`, `192.168.1`, `fe80::1`,
      `127.0.0.1`, `0.0.0.0` throw an error naming `LAN_IP`.
      `lanAddresses.test.ts`: `192.168.1.20` on "Wi-Fi" wins over "vEthernet (WSL)", "VirtualBox Host-Only Network",
      "VMware Network Adapter VMnet8" and `docker0`, whatever the input order; a VirtualBox adapter named "Ethernet 3" is
      recognised by its MAC prefix `0a:00:27`; `192.168.*` before `10.*` before `172.16–31.*` before others;
      `169.254.*`, internal and IPv6 left out; equal rank keeps the system order; a virtual adapter is still returned when
      it is the only one; the banner lists all addresses, marks the QR one and mentions `LAN_IP`;
      `foreignLanIpWarning` names the address when `LAN_IP` is not on any interface, and is `null` when it is or is not set.
      `joinUrl.test.ts`: `http://192.168.1.20:3000/phone/?room=MROZ` for `MRÓZ`; `IGLA` for `IGŁA`; `null` without an
      address. `roomCodesFile.test.ts`: the default path loads the 12 codes; a missing file, broken JSON and a bad list
      give an error naming the file.
      Commit `feat(002): laptop address choice, join url and room code file`.
- [x] 6. **Lobby in the hub** — test: new `lobby.test.ts` in `src/server/` with real `ws` clients:
      a TV gets `lobbyInfo` with 0 players on connect; joining "Ola" and "Kuba" gives each a `welcome` with their name and
      the TV both in order, each within 1 s; two TVs and a TV opened later see the same; a phone that has not joined is not
      listed; wrong room, bad names (`''`, `'   '`, 13 letters) → the right `error`, no `lobbyInfo`, and a following
      valid `join` works; "ola" → "ola 2" in both messages; the seventh → `roomFull`, TV silent, after one leaves the
      same socket joins; with one free place two simultaneous joins give exactly one `welcome`; a second `join` →
      `alreadyJoined`, TV silent; `ping` → `badMessage`; closing a joined phone updates the TV within 1 s;
      `joinUrl` uses the LAN address and the real port, or `clientPort` when given, or is `null`.
      `heartbeat.test.ts`: a silent joined phone leaves the list, the healthy one stays. `ws.test.ts` and
      `reconnect.test.ts`: `status` → `lobbyInfo`.
      Code: `hub.ts`, `gameServer.ts`, `testServer.ts`, and the minimum in `main.ts` so it compiles and runs. The server
      stops sending `status`; the type stays for the TV client until step 11. Names are never logged.
      Commit `feat(002): server holds the lobby and tells the tv`.
- [x] 7. **Start-up** — test: `main.test.ts`: `LAN_IP=abc` → exit code 1 and a readable message; in dev with
      `PORT=0 LAN_IP=192.168.1.20` a TV socket on the printed port gets a `room` from the content list and
      `joinUrl` `http://192.168.1.20:5173/phone/?room=…` with the matching code; with `LAN_IP=203.0.113.7`
      (a documentation address, on no laptop) the output has the warning and the server still starts.
      Code: `main.ts` picks `config.lanIp ?? rankLanAddresses(...)[0] ?? null`, prints the room code and the addresses in
      both modes; `vite.config.ts` uses `DEV_CLIENT_PORT` and `strictPort`. Manual: `npm run dev` and `npm run start` run.
      Commit `feat(002): pick the room code and address at start`.

### Phone

- [x] 8. **Phone model and session** — tests:
      `phoneModel.test.ts`: `?room=MROZ` → no code field; no, empty or blank `room` → code field; `canSubmit` is false while
      disconnected, joining, with an invalid name or an empty code; `submit` returns the `join` and blocks a second one;
      `welcome` → waiting with the final name, typed name kept; `wrongRoom` → code field, name kept, code cleared;
      `roomFull` → form with the button active; `badMessage` while joining also unblocks the form; `alreadyJoined`
      changes nothing on the waiting screen; a drop while joining unblocks the form; `connected` after a join returns a
      `join` with the typed name, not the numbered one; `connected` before any join sends nothing; typing clears the error.
      `tests/integration/rejoin.test.ts` (real server, `ws` sockets, `createPhoneSession`): the server stops and
      returns on the same port with the **same** code → "Ola" is on the TV again without any call on the session
      (criterion 12); it returns with **another** code → the model shows the code field, `wrongRoom` and the name
      "Ola" (criterion 13).
      Code: both files, and `main.ts` moved to the session with only the status on screen (it must compile before step 9).
      Commit `feat(002): phone joins and rejoins by itself`.
- [x] 9. **Phone page** — tests: `strings.test.ts` (PL/EN complete, including a text for each `ErrorCode`, also enforced by
      the type); `stringsTesting.ts` accepts functions with a text argument.
      Code: a `<form>` (Enter works) with name, code, error texts next to the fields and the pill button (at least
      58 px), the waiting screen, the status on both; `textContent` only. Details that are easy to miss:
      `body` has `user-select: none`, which blocks typing in iOS Safari, so inputs need `user-select: text`
      (and `-webkit-`); input font at least 16 px, otherwise iOS zooms in; `autocomplete="off"`, `autocorrect="off"`,
      `spellcheck="false"` (the name must not land in the browser's form history); `maxlength="12"` on the name only, the
      code field accepts surrounding spaces; the input value is written only when it differs from the model, so the
      cursor does not jump; labels tied to inputs.
      `data-testid`: `phone-status`, `join-form`, `name-input`, `code-input`, `name-error`, `code-error`, `form-error`,
      `join-button`, `waiting`, `waiting-name`.
      Manual: join from a phone-sized window in `npm run dev`.
      Commit `feat(002): join form and waiting screen on the phone`.

### TV

- [x] 10. **QR matrix and name fitting** — tests:
      `qrMatrix.test.ts`: `create(text).segments` joined back give exactly the `joinUrl`; 29 modules for
      `http://192.168.100.200:5173/phone/?room=MROZ`; finder patterns in three corners and not in the fourth; the module
      at row `size - 8`, column 8 is dark (proves rows and columns are not swapped).
      `fitName.test.ts` with a fake `measure`: a short name keeps the biggest size; a long one shrinks; one too long at
      the smallest size gets "…"; a trailing number survives (`Maksymil… 2`); an emoji is not cut in half.
      Commit `feat(002): qr matrix and name fitting for the tv`.
- [x] 11. **TV model, texts and mirror** — tests: `tvModel.test.ts`: `lobbyInfo` replaces the previous one; `disconnected`
      keeps the last lobby. `lobbyView.test.ts`: before the first message no code and status "connecting"; connected → empty
      status; 0 players → "0 / 6" and 6 `null` tiles; 2 players → names first, 4 `null`; the code letters keep `Ó`;
      address `192.168.1.20:3000`; `joinUrl: null` → the Wi‑Fi request, no address (criterion 15); disconnected → status
      text and the old list. `protocol.test.ts`: `status` is rejected. `strings.test.ts` as before.
      Code: the files above, `mirror.ts` (`tv-status`, `tv-join-url`, `tv-address`, `tv-notice`, `tv-room-code`,
      `tv-counter`, `tv-player` per player, `tv-empty` per empty place), `status` removed from the protocol, a first
      plain `LobbyScene` with texts only; `tv-scale.spec.ts` waits for `tv-room-code`.
      Commit `feat(002): tv shows the lobby state`.
- [x] 12. **Lobby look** — test: `tv-scale.spec.ts` also fails on any `pageerror` or console error while the lobby is drawn
      (step 13 checks the same with two players); `npm run test:e2e` green. The look itself is checked by eye: a
      screenshot at 1280×720 and 1920×1080 with 0, 2 and 6 players, 12-character names and no network, compared by eye with
      the design. The screenshots are not committed.
      Code: `LobbyScene.ts` redraws only when the view object changes. Layout from the design: padding 72, left column
      560, gap 64, tiles 249×142, gap 14, radius 22.
      Background and dashed tiles: canvas textures (`createRadialGradient`, `setLineDash`), since Phaser `Graphics` has no
      dashes. QR: `module = floor(222 / (size + 8))`, whole coordinates, `night` on `cream`, radius 16 (inside the quiet
      zone). `drawElf.ts`: the SVG silhouette from the design in gray. The address line is three `Text` objects ("Wejdź
      na" / bold address / "i wpisz kod"), because Phaser text has no mixed styles; the longest address must fit in the
      314 px next to the QR code. Text gets top padding, so accents on `Ż`, `Ó`, `Ś` are not cut.
      New palette colors, already converted from oklch: tile `#141a29`, tile border `#353d4d`, muted `#958e82`, soft
      `#cac3b6`, glow `#462312`, edge `#080f1f`, skin `#eacab1`.
      Commit `feat(002): lobby screen on the tv`.

### E2E and documents

- [x] 13. **E2E: 1 TV + 2 phones** — test: `tests/e2e/lobby.spec.ts`, with helpers in `pages.ts`:
      (a) empty lobby: QR address, code, "0 / 6", six empty places, canvas visible; the code is in the content list;
      (b) both phones open the path and query of the TV's `joinUrl`, see no code field, join as "Ola" and "Kuba"; within
      1 s the TV lists both in order, "2 / 6", four empty, with no page or console error; each phone shows its own name and not the other's; one
      context closes → "1 / 6" within 1 s;
      (c) `/phone/` without a code shows both fields; a wrong code → the message, name kept, TV still "0 / 6"; then
      `" <code without diacritics, lower case> "` gets in;
      (d) the button is disabled for an empty and a blank name.
      `playwright.config.ts`: `LAN_IP: '192.168.1.20'` in `webServer.env`, so the tests do not depend on the machine's
      network; phones open the path on `baseURL`, not on that address. **Isolation:** the server is shared by all tests
      (one worker), so `afterEach` closes every context and `openTv` first waits for "0 / 6".
      Commit `test(002): e2e lobby with one tv and two phones`.
- [x] 14. **Documents** — test: `npm run check`, `npm run test:e2e`, `prettier --check` on the changed files.
      `PROTOCOL.md`: the implemented section describes S-02 (`join`, `welcome`, `lobbyInfo`, error codes, order of checks,
      ping messages gone); the target tables match it; `error.message` is technical English, the phone picks the text by
      `code`. `ARCHITECTURE.md`: `/ws?role=tv|phone` without `room`, a `src/shared/lobby` row, clients may import it.
      `README.md`: status, lobby instead of ping, `LAN_IP` for bash and PowerShell, the wrong-address hint. Module READMEs,
      `content/` list, backlog status and link.
      Commit `docs(002): lobby protocol, architecture and how to join`.

## Traceability

| Criterion                            | Step and test                                                                                    |
| ------------------------------------ | ------------------------------------------------------------------------------------------------ |
| 1. Empty lobby on the TV             | 11 `lobbyView.test.ts`; 13 `lobby.spec.ts` (a)                                                   |
| 2. Code from the list, random source | 1 `roomCode.test.ts`, `content/room-codes.test.ts`; 7 `main.test.ts`                             |
| 3. QR = `joinUrl`, LAN address       | 5 `joinUrl.test.ts`, `config.test.ts`; 6 `lobby.test.ts`; 10 `qrMatrix.test.ts`; playtest (scan) |
| 4. QR address asks only for a name   | 8 `phoneModel.test.ts`; 13 (b)                                                                   |
| 5. Code typed in any form            | 1 `roomCode.test.ts`; 8 `phoneModel.test.ts`; 13 (c)                                             |
| 6. Two phones join within 1 s        | 6 `lobby.test.ts`; 13 (b)                                                                        |
| 7. Wrong code                        | 6 `lobby.test.ts`; 8 `phoneModel.test.ts`; 13 (c)                                                |
| 8. Seventh phone                     | 2 `lobby.test.ts` (shared); 6 `lobby.test.ts` (server); 8 `phoneModel.test.ts`                   |
| 9. Name rules                        | 1 `playerName.test.ts`; 6 `lobby.test.ts`; 8 `phoneModel.test.ts`; 13 (d)                        |
| 10. Same name gets a number          | 1 `playerName.test.ts`; 6 `lobby.test.ts`; 8 `phoneModel.test.ts` (phone shows the final name)   |
| 11. Leaving: 1 s / 10 s              | 6 `lobby.test.ts`, `heartbeat.test.ts`; 13 (b)                                                   |
| 12. Rejoin after a lost connection   | 8 `phoneModel.test.ts`, `rejoin.test.ts`; playtest (Wi‑Fi off and on)                            |
| 13. Server restart, another code     | 8 `rejoin.test.ts`                                                                               |
| 14. Address choice, `LAN_IP`         | 5 `lanAddresses.test.ts`, `config.test.ts`; 7 `main.test.ts`                                     |
| 15. No network                       | 5 `joinUrl.test.ts`; 11 `lobbyView.test.ts`                                                      |
| 16. Malformed, second or old message | 3 and 4 `protocol.test.ts`; 6 `lobby.test.ts`                                                    |
| 17. TV reload or second TV           | 6 `lobby.test.ts`                                                                                |
| 18. Texts in PL and EN               | 9 and 11 `strings.test.ts`                                                                       |
| 19. Real TV and phone                | playtest only (`/playtest 002`)                                                                  |

## Risks

- **Nothing automated scans the QR code.** A decoder would be a new dependency. The tests check the encoded text, the
  orientation and the size; contrast and sharpness on a real TV stay for the playtest.
- **The QR code may carry the wrong address.** Ranking knows adapter names and MAC prefixes, not the network. If the
  laptop has only a virtual adapter (Wi‑Fi off, WSL installed), the TV shows a QR code that does not work instead of the
  Wi‑Fi request. Leaving virtual adapters out is worse: with a Hyper-V external switch the real home address sits on
  one. Mitigation: the console lists all addresses, `LAN_IP` overrides.
- **Typed address in dev.** `192.168.1.20:5173` without `/phone/` does not redirect in dev (known since S-01). The QR code
  works in both modes, the short address only with `npm run start`. Documented in `README.md`.
- **`strictPort`.** A second `npm run dev` now stops with an error instead of moving to 5174. Intended.
- **Every save in dev restarts the server** (`tsx watch`) and draws a new code, so joined phones show the wrong-code
  message. Expected, not a bug.
- **System fonts differ between laptops**, so the 88 px title could wrap into three lines. Check the screenshot in step 12
  on the real laptop; fixed by S-11 (bundled fonts).
- **Shared E2E state.** A test that leaves a phone open breaks the next one; hence the "0 / 6" wait. A server left over on
  port 3100 is reused locally and could be an old build: stop it first.
- **Short disconnect.** "Ola 2", or "full" with 6 players, for up to 10 s: accepted in the spec until S-06.

## Open questions

Answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz (details in `docs/night-log/2026-12-18.md`).

- [x] **Q1. Smallest text on the TV.** The review checklist asks for at least 24 px at 1280×720; the design's lobby uses
      15–22 px in places. (a) Raise the small texts to 24 px and tighten the left column gaps to 16 px;
      (b) keep the design's sizes. **Answer: (a)**, since the sofa decides and the estimated height still fits 576 px.
      Exception: a long player name may shrink from 26 to 20 px before it is shortened, as the tile leaves about
      133 px for it and a whole name helps more than "Aleksand…".
- [x] **Q2. May the final name be longer than 12 characters?** A 12-letter name plus " 2" has 14. (a) Yes, the limit applies
      to what the player types; (b) cut the typed part so the total is 12. **Answer: (a)**: simpler, nobody's name is
      changed, and the TV fits the text anyway.
- [x] **Q3. What is one character?** (a) A Unicode code point on the server, plus `maxlength="12"` on the phone, where most
      emoji count as 2, so the phone is never more generous than the server; (b) what a person sees
      (`Intl.Segmenter`) on both sides. **Answer: (a)**: it only affects names made mostly of emoji.
- [x] **Q4. `LAN_IP` that is valid but not an address of this laptop.** (a) Accept it and print a warning; (b) stop the
      start; (c) accept silently. **Answer: (a)**: the spec stops only on an invalid value, and a typo is
      still visible to the host.

## ADR

Needed? **No.** `qrcode` (1.5.4 installed) is in `dependencies` and `@types/qrcode` (1.5.6) in `devDependencies`; both are in
`node_modules`, with `create()` available as a named import. The messages follow the `PROTOCOL.md` draft and ADR 0002/0003.
`content/room-codes.json` follows the idea of ADR 0004 (content is data).

## Deviations

Small ones, made during the implementation; none changes the scope.

- Step 7: `vite.config.ts` imports `./src/server/config.ts` with the extension, so `tsconfig.json` got
  `allowImportingTsExtensions`. Without the extension Vite 8 prints a warning at every start.
- Step 8: `waitFor` moved from `reconnect.test.ts` to `tests/integration/waitFor.ts`, because two tests use it.
- Step 11: before the first `lobbyInfo` the counter is empty, not "0 / 6"; the number is not known yet. The hidden mirror
  element is created by `main.ts`, not written in `index.html`.
- Step 12: without a network the TV hides the code together with the address, because nobody could use it. A gray for the
  elves (`#8b909b`) was added to the palette; the design shows only colored elves.
