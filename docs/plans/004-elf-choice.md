# Plan 004. Elf choice and Start

- Spec: `docs/specs/004-elf-choice.md` (story S-03)
- Status: Done <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Branch: `night/2026-12-18` (night mode, rule 1; otherwise `feat/004-elf-choice`)

## Approach

The lobby state grows: every player has an elf and "ready", and the lobby knows whether the game has started. One pure
`reduceLobby` decides about every request, and pure views say what each phone and the TV may show. The hub only maps
sockets to players and sends full snapshots after every change. On the clients, pure functions turn a snapshot into rows and
texts; the DOM and Phaser only draw them. No new dependency and no ADR.

### Key decisions inside the plan

- **Shared types change early, in small steps.** Step 1 changes the player in `lobbyInfo` in every layer at once, step 2 adds
  the error codes together with their phone texts (`Record<ErrorCode, string>` does not compile without them), and step 3 adds
  the messages. The clients ignore unknown message types today, so the server can send `phoneView` before the page uses it.
- **What the server sends, in this order.** After a successful `join`: `welcome` to that phone, then `phoneView` to every
  joined phone, then `lobbyInfo` or `tvView` to every TV. After `chooseElf`, `ready`, `start` and a leave: the same without
  `welcome`. A refused request: one `error` to the sender, nothing to the others. A repeated request that changes nothing returns
  the same state object and sends nothing. A TV gets the current `lobbyInfo` or `tvView` on connect.
- **`joining` lasts until the first `phoneView`,** not until `welcome`. Between the two, and during a rejoin, the old screen stays
  visible and nothing can be tapped, so a phone never acts on the view of its previous player.
- **`gameStarted` has two meanings, told apart by `joining`.** While joining: the refusal, shown on the form (also after an
  automatic rejoin). Otherwise: a late request after Start, ignored, because `phoneView` with `pad` is on its way.
- **The phone does not guess.** No optimistic update: a tap sends a message and the next `phoneView` shows the result. Repeated
  taps are always sent, even on the player's own elf: after quick taps A, B, A the last one must win.
- **A double tap must not press what appears underneath.** "Gotowe" and Start are both at the bottom, so a host who
  double-taps "Gotowe" could start the game. After every change of screen its section is `inert` for 400 ms.
- **Rows are created once and updated in place.** Recreating them on every `phoneView` would lose a tap when somebody else
  chooses an elf between touching and releasing.
- **Elf names are in `src/client/common/strings.ts`,** used by both clients; the translation check finds it by itself. Color
  names and descriptions are only in the phone's `strings.ts`. Tables stay flat (`strongmanColor`), as the check requires.
- **The TV hint does not fit under today's tiles.** They end at y = 584 and the column at 648; two lines of 24 px in a pill
  need about 80 px. Tiles go from 142 to 132 px high, so they end at 554 and the pill has 568–648.
- **Measured in Chromium on this laptop** (system font): the space for a name is 133 px; at 24 px "Złota rączka" is 128,
  "Tłumacz run" 130 and "Rune Reader" 134, so only the last one shrinks to 22 px. The hints are 464–666 px wide, two lines in the
  472 px of the pill. On a 360 px phone the list gets its own scroll and "Gotowe" stays under it.
- **The start screen is its own Phaser scene,** so S-04 can replace it. Each scene checks the current view and switches to the other.
  Going back runs `create()` again: `createCanvas` logs a console error when the texture exists, so it is checked with
  `textures.exists`, and `drawn` must be reset to `null`.

### Rules: order of checks

The first problem is the answer. `badMessage` comes from the parser, the rest from the pure functions.

| Request     | Checks, in order                                                                                                                                  | Otherwise                           |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `join`      | wrong type → `badMessage`; joined already → `alreadyJoined`; `wrongRoom`; started → `gameStarted`; `badName`; `roomFull`                          | player without an elf, not ready    |
| `chooseElf` | unknown or missing elf → `badMessage`; not joined → `notAllowed`; started → `gameStarted`; ready → `notAllowed`; somebody else's elf → `elfTaken` | the elf is theirs, the old one free |
| `ready`     | `ready` not a boolean → `badMessage`; not joined → `notAllowed`; started → `gameStarted`; `true` without an elf → `notAllowed`                    | `ready` is set                      |
| `start`     | not joined → `notAllowed`; started → `gameStarted`; not the host → `notAllowed`; fewer than 2 players or somebody not ready → `cannotStart`       | `started: true`                     |
| leaving     | –                                                                                                                                                 | elf free; nobody left → see below   |

When the last player leaves, `started` becomes `false`; elves and "ready" disappear with the players. The room code and
`nextPlayerNumber` stay, so ids are never reused.

### Types and signatures

```ts
// src/shared/lobby/elves.ts
export const ELF_IDS = ['strongman', 'handyman', 'tiny', 'uvTorch', 'runeReader', 'keenEar'] as const; // GDD order
export type ElfId = (typeof ELF_IDS)[number];
export function isElfId(value: unknown): value is ElfId;

// src/shared/lobby/lobby.ts – joinLobby and leaveLobby keep their signatures
export const MIN_PLAYERS = 2;
export interface LobbyPlayer {
  readonly id: PlayerId;
  readonly name: string;
  readonly elf: ElfId | null;
  readonly ready: boolean;
}
// LobbyState gets `readonly started: boolean`; JoinResult gets the code 'gameStarted'
export function hostOf(state: LobbyState): LobbyPlayer | null; // players[0]
export function canStart(state: LobbyState): boolean; // false after Start

// src/shared/lobby/reduceLobby.ts
export type LobbyAction = { t: 'chooseElf'; elf: ElfId } | { t: 'ready'; ready: boolean } | { t: 'start' };
export type LobbyResult =
  | { ok: true; state: LobbyState } // the same object when nothing changed
  | { ok: false; code: 'elfTaken' | 'cannotStart' | 'gameStarted' | 'notAllowed' };
export function reduceLobby(state: LobbyState, id: PlayerId | undefined, action: LobbyAction): LobbyResult;

// src/shared/lobby/views.ts
export interface PhoneView {
  readonly screen: 'chooseElf' | 'lobby' | 'pad';
  readonly elf: ElfId | null;
  readonly takenElves: readonly { readonly elf: ElfId; readonly name: string }[]; // by the others
  readonly isHost: boolean;
  readonly hostName: string;
  readonly canStart: boolean;
  readonly waitingFor: readonly string[]; // not ready, joining order; empty and !canStart = fewer than 2 players
}
export interface TvView {
  readonly scene: 'room';
  readonly players: readonly { readonly id: PlayerId; readonly name: string; readonly elf: ElfId }[];
}
export function viewForPlayer(state: LobbyState, id: PlayerId): PhoneView; // throws for an unknown id
export function viewForTv(state: LobbyState): TvView; // after Start

// src/shared/protocol.ts – `v` stays 0
type PhoneMessage = { v; t: 'join'; room; name } | ({ v } & LobbyAction);
type ServerToPhoneMessage = /* welcome, error */ { v; t: 'phoneView' } & PhoneView;
type ServerToTvMessage =
  /* error */
  | {
      v;
      t: 'lobbyInfo';
      room;
      joinUrl;
      players: readonly LobbyPlayer[];
      hostId: PlayerId | null;
      canStart: boolean;
    }
  | ({ v; t: 'tvView' } & TvView);

// src/client/phone/phoneModel.ts – PhoneModel gets `readonly view: PhoneView | null`
export function screenOf(model: PhoneModel): 'form' | PhoneView['screen']; // 'form' without a name or a view
export function canAct(model: PhoneModel): boolean; // connected, not joining, has a view
export function chooseElf(model: PhoneModel, elf: ElfId): PhoneStep; // these three clear `error`,
export function setReady(model: PhoneModel, ready: boolean): PhoneStep; // and send nothing when !canAct
export function start(model: PhoneModel): PhoneStep;
// PhoneSession gets chooseElf(elf), setReady(ready) and start()

// src/client/phone/phoneScreens.ts
export interface ElfRow {
  readonly elf: ElfId;
  readonly state: 'free' | 'taken' | 'mine';
  readonly owner: string; // „wolny”, the name, or „ty”
}
export function elfRows(view: PhoneView, language: Language): ElfRow[]; // always six, GDD order
export function startBlocker(view: PhoneView, language: Language): string; // '' when Start is possible

// src/client/tv/lobbyView.ts – LobbyView gets `scene: 'lobby'` and `hint: string`; tiles change
export interface LobbyTile {
  readonly name: string;
  readonly elf: ElfId | null;
  readonly ready: boolean;
}
// src/client/tv/startView.ts
export interface StartView {
  scene: 'start';
  language: Language;
  status: string;
  players: TvView['players'];
}
export type TvScreen = LobbyView | StartView;
export function tvScreen(model: TvModel, language: Language): TvScreen; // start when `model.game` is set
// src/client/tv/hintLines.ts – Phaser text has no bold word inside a line
export function hintLines(
  text: string,
  boldWord: string,
  maxWidth: number,
  measure: (text: string, bold: boolean) => number,
): { text: string; bold: boolean; x: number }[][];
```

`TvModel` gets `game: TvView | null`: `tvView` sets it, `lobbyInfo` sets the lobby and clears it.

### Texts

| Where and key          | Polish                                                        | English                                                       |
| ---------------------- | ------------------------------------------------------------- | ------------------------------------------------------------- |
| common: elf ids        | Siłacz, Złota rączka, Mały, Latarka UV, Tłumacz run, Słuch    | Strongman, Handyman, Tiny, UV Torch, Rune Reader, Keen Ear    |
| phone: `…Color`        | Czerwony, Pomarańczowy, Żółty, Zielony, Niebieski, Fioletowy  | Red, Orange, Yellow, Green, Blue, Purple                      |
| phone: `…Skill`        | the table in the spec                                         | the table in the spec                                         |
| phone: `chooseTitle`   | Wybierz elfa                                                  | Choose your elf                                               |
| phone: `chooseText`    | Każdy elf umie coś, czego nie umieją inni.                    | Every elf can do something the others cannot.                 |
| phone: `free`, `you`   | wolny, ty                                                     | free, you                                                     |
| phone: `ready`         | Gotowe                                                        | Ready                                                         |
| phone: `changeElf`     | Zmień elfa                                                    | Change elf                                                    |
| phone: `start`         | Start (in `SAME_IN_BOTH`)                                     | Start                                                         |
| phone: `waitingFor`    | Czekamy na: {names}                                           | Waiting for: {names}                                          |
| phone: `tooFewElves`   | Potrzebne są co najmniej 2 elfy                               | At least 2 elves are needed                                   |
| phone: `hostWillStart` | Gdy wszyscy będą gotowi, {host} naciśnie Start.               | When everyone is ready, {host} will press Start.              |
| phone: `started`       | Zaczynamy! Patrz na telewizor.                                | Here we go! Look at the TV.                                   |
| phone: `elfTaken`      | Ktoś był szybszy. Wybierz innego elfa.                        | Somebody was faster. Choose another elf.                      |
| phone: `gameStarted`   | Elfy już grają. Gdy skończą, spróbuj jeszcze raz.             | The elves are already playing. When they finish, try again.   |
| phone: `cannotStart`   | Jeszcze nie wszyscy są gotowi.                                | Not everyone is ready yet.                                    |
| phone: `notAllowed`    | Teraz nie można tego zrobić.                                  | You cannot do that right now.                                 |
| tv: `startHint`        | Gdy wszyscy będą gotowi, gospodarz naciska Start na telefonie | When everyone is ready, the host presses Start on their phone |
| tv: `everyoneReady`    | Wszyscy gotowi! {host} naciska Start                          | Everyone is ready! {host} presses Start                       |
| tv: `started`          | Zaczynamy!                                                    | Here we go!                                                   |

The phone's `waiting` text ("Jesteś w warsztacie…") is removed. `cannotStart` and `notAllowed` are in the table because every
code must have a text, but the page does not show them: the next `phoneView` already shows who is missing (question Q3).

## Files

| File                                                                        | Change                                                             |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `src/shared/lobby/elves.ts`, `reduceLobby.ts`, `views.ts` + `.test.ts` each | new – elf ids, rules, views                                        |
| `src/shared/lobby/lobby.ts` + `.test.ts`                                    | change – player shape, `started`, host, `canStart`                 |
| `src/shared/protocol.ts` + `.test.ts`, `src/shared/index.ts`                | change – messages, error codes, exports                            |
| `src/server/hub.ts`, `lobby.test.ts`, `wsTestClient.ts`                     | change – requests and snapshots; helper `until`                    |
| `src/server/elfChoice.test.ts`                                              | new – integration tests of this story                              |
| `src/client/common/strings.ts`, `palette.ts`                                | new / change – elf names, `elfColors: Record<ElfId, { css, hex }>` |
| `src/client/phone/phoneModel.ts`, `phoneSession.ts`, `strings.ts` + tests   | change – view, three requests, texts                               |
| `src/client/phone/phoneScreens.ts` + `.test.ts`                             | new – rows and Start texts                                         |
| `src/client/phone/index.html`, `main.ts`, `styles.css`                      | change – three screens                                             |
| `src/client/tv/tvModel.ts`, `lobbyView.ts` + tests, `strings.ts`            | change – elves, hint, started game                                 |
| `src/client/tv/startView.ts`, `hintLines.ts` + `.test.ts` each              | new – start screen data, hint with a bold word                     |
| `src/client/tv/sceneParts.ts`, `StartScene.ts`                              | new – drawing shared by both scenes, the start screen              |
| `src/client/tv/LobbyScene.ts`, `mirror.ts`, `main.ts`                       | change – tiles, mark, hint, second scene                           |
| `tests/integration/rejoin.test.ts`                                          | change – new player after a rejoin, refused after Start            |
| `tests/tooling/translationCheck.ts`                                         | change – "Start" in `SAME_IN_BOTH`                                 |
| `tests/e2e/elf-choice.spec.ts`                                              | new – scenarios of this story                                      |
| `tests/e2e/pages.ts`, `lobby.spec.ts`, `language.spec.ts`                   | change – helpers; after joining comes the elf choice               |
| `PROTOCOL.md`, `ARCHITECTURE.md`, `GDD.md`, READMEs, `BACKLOG.md`           | change – see step 13                                               |

## Steps

Each step: test first (red), then code (green), `npm run check`, tick the box, commit. `npm run test:e2e` is also green after
steps 4–12. A step that turns out bigger than 60 minutes is split and noted under "Deviations".

### Shared

- [x] 1. **Every player has an elf and "ready"** — tests: `elves.test.ts`: the six ids in GDD order; `isElfId` rejects `''`,
      `'Strongman'`, `'toString'`, `null`, `5`. `lobby.test.ts`: a new player has `elf: null, ready: false`. `protocol.test.ts`:
      `lobbyInfo` keeps both fields; a missing or unknown `elf` and a non-boolean `ready` are rejected.
      Code: `elves.ts`, `LobbyPlayer`, `joinLobby`, `readPlayers`. The wider type breaks the fixtures in `protocol.test.ts`,
      `lobbyView.test.ts` and `tvModel.test.ts`; they are fixed here. The hub passes the players on unchanged.
      Commit `feat(004): players have an elf and a ready state`.
- [x] 2. **Rules** — tests: `lobby.test.ts`: `hostOf` is the first player, the next one after they leave, `null` in an
      empty lobby (criteria 6, 7); `canStart` with 0, 1, 2 and 6 players; after Start a join gives `gameStarted`, also with a bad
      name or 6 players, but a wrong code still gives `wrongRoom`; one of two leaves → still started, the last one →
      `started: false`, same room, and a join works (criterion 14).
      `reduceLobby.test.ts`: every cell of the rules table, including the order; changing the elf frees the old one; the
      loser of a race keeps the elf they had, or none; repeating a valid request returns the same object; a third player joining
      before `start` gives `cannotStart` (criterion 11); a second `start` gives `gameStarted`; frozen input is not changed.
      Code: the functions, `started` in `LobbyState`, the four codes in `ErrorCode` and `ERROR_CODES`, their texts in the phone's
      `strings.ts`, the list in `strings.test.ts`.
      Commit `feat(004): rules for elves, ready, host and start`.
- [x] 3. **Views and messages** — tests: `views.test.ts`: the three values of `screen`; `takenElves` without the player's own elf;
      `isHost` and `hostName` after the host leaves; `waitingFor` in joining order; a lone ready host has `canStart: false` and an
      empty `waitingFor` (criterion 8); `viewForTv` lists players with elves.
      `protocol.test.ts`: each new message is accepted and extra fields are dropped; `chooseElf` without or with an unknown
      elf, `ready` without a boolean, and every wrong `phoneView` / `tvView` / `lobbyInfo` field are rejected.
      Code: `views.ts`, the types and parsers; `hostId` and `canStart` in `lobbyInfo`, sent by the hub at once, plus the
      fixtures in `lobby.test.ts` (server), `lobbyView.test.ts` and `tvModel.test.ts`. `hub.onPhoneMessage` gets a switch on `t`;
      until step 4 the new requests are answered with `notAllowed`.
      Commit `feat(004): protocol for elf choice, ready and start`.

### Server

- [x] 4. **The hub** — tests, real `ws` clients: `wsTestClient.ts` gets `until(predicate)`, which reads messages until one fits.
      `lobby.test.ts`: `joinedPhone` reads `welcome` and then `phoneView`, in this order; the two tests that expect silence or an
      error on a joined phone skip its views.
      New `elfChoice.test.ts`: a choice reaches the other phone and the TV within 1 s (2); changing frees the old elf (3); two
      phones send the same elf at once → one gets it, the other `elfTaken` and the old elf (4); ready and back (5); the host
      leaves → the next one's view has `isHost` and `canStart` (7); Start with 2 and 6 players → `tvView` with all, `pad` with
      their own elf on each phone (9); `start` from another player → `notAllowed`, TV silent (10); a join, and `ready: false`, just
      before `start` → `cannotStart` and the name in the host's `waitingFor` (11); leaving frees the elf on every phone and
      the TV (12); a join after Start → `gameStarted`, TV silent (13); all leave → `lobbyInfo` with the same code, no players,
      and a join works (14); an unknown elf, a missing field, not joined, ready without an elf, requests after Start → the code
      from the table, the same connection still works, TV silent (15); a TV opened in the lobby and after Start (16); a repeated
      request sends nothing.
      Code: `hub.ts`: `reduceLobby(this.lobby, this.players.get(phone), msg)`; `updateLobby` stops when the state is the same
      object, otherwise it sends the views. Names are not logged.
      Commit `feat(004): server handles elves, ready and start`.

### Phone

- [x] 5. **Model and session** — tests: `phoneModel.test.ts`: after `welcome` alone `screenOf` is `form`, `canSubmit` and
      `canAct` are false; `phoneView` ends `joining`; `elfTaken` stays after somebody else's `phoneView` and goes away with
      the next tap; `cannotStart`, `notAllowed` and `gameStarted` after joining change nothing (double Start); `gameStarted`
      while joining → form, name kept, `view: null` (13); no requests while disconnected or rejoining, the old view stays
      visible; own elf again is sent.
      `rejoin.test.ts`: the rejoined phone has a new view with `chooseElf`, no elf. New case: Ola (session, its socket is cut with
      `terminate()`) and Kuba (raw `ws`) started the game → Ola's phone ends on the form with `gameStarted`; Kuba leaves,
      `submit()` gets her in.
      Code: both files. The page still shows the old waiting screen until step 7.
      Commit `feat(004): phone model knows elves, ready and start`.
- [x] 6. **Texts, colors, rows** — tests: `phoneScreens.test.ts`: six rows in order, free / name / "ty" in both languages;
      `startBlocker` lists names, says 2 elves are needed, or is empty (8). `strings.test.ts`: the text of `elfTaken` (4) and
      `gameStarted` (13) in both languages. `translations.test.ts` also finds `common/strings.ts`.
      Code: `common/strings.ts`, phone texts, "Start" in `SAME_IN_BOTH`, `elfColors` converted from `oklch(0.72 0.16 h)`:
      strongman `#f97770`, handyman `#eb881f`, tiny `#c4a200`, uvTorch `#4ac06c`, runeReader `#36acff`, keenEar `#bc88f4`
      (`night` text on them has a contrast of at least 6.8).
      Commit `feat(004): elf names, colors and phone texts`.
- [x] 7. **Page** — tests (E2E, they fail first): `lobby.spec.ts` and `language.spec.ts`: after joining the phone shows the choice
      screen; the greeting is on the waiting screen, after choosing an elf and "Gotowe"; frames sent by Ola are `join`,
      `chooseElf`, `ready`. The check that a phone never shows the other name goes, because the spec now shows it. New helpers in
      `pages.ts`: `takeElf(phone, elf)`, `tapReady(phone)`, an optional viewport in `openPhone`. `elf-choice.spec.ts` starts with two
      tests: at 360×640 in both languages every row and main button is at least 56 px high, "Gotowe" is inside the viewport
      and nothing scrolls sideways (18); two quick `touchscreen.tap` at the place of "Gotowe" on the host's phone, everybody else
      ready, leave the waiting screen open and the game not started.
      Code: `index.html`: one `<symbol>` with the elf from the design, its color from `--elf`; sections `choose`, `waiting`, `started`.
      `main.ts`: six `<button>` rows made once, `disabled` when taken or `!canAct`; `textContent` only; `inert` for 400 ms after a
      change of `screenOf`. `styles.css`: the choice screen is `100dvh` high with the list scrolling inside, names and descriptions
      wrap, texts at least 16 px; the elf card and "Zmień elfa" stay at the top, so they do not move when Start appears.
      `data-testid`: `choose`, `elf-<id>`, `elf-owner`, `choose-error`, `ready-button`, `waiting`, `waiting-name`, `waiting-elf`,
      `change-button`, `start-button`, `start-blocker`, `host-hint`, `started`.
      Commit `feat(004): elf choice and start on the phone`.

### TV

- [x] 8. **Model, views and mirror** — tests: `tvModel.test.ts`: `tvView` sets the game, the next `lobbyInfo` clears it, a disconnect
      keeps it. `lobbyView.test.ts`: tiles with elf and ready; `hint` before and after `canStart`, with the host's name, in both
      languages. `startView.test.ts`: the start screen with players; the status while disconnected.
      Code: the files above, `mirror.ts` per `scene`: `tv-player` keeps only the name as text and gets `data-elf` and `data-ready`;
      `tv-skill`, `tv-hint`; on the start screen `tv-started`, `tv-player`, `tv-skill`, `tv-status` and no address or code.
      `LobbyScene` changes only as much as it must to compile.
      Commit `feat(004): tv model and texts for elves and start`.
- [x] 9. **Lobby drawing** — tests: `hintLines.test.ts` with a fake `measure`: one and two lines, the bold word, x positions, a word
      wider than the line. In `elf-choice.spec.ts`: after Ola takes the Strongman the canvas has the Strongman's red inside her
      tile and did not before (screenshot decoded in the page; review 002, N1).
      Code: `sceneParts.ts` takes the background, text helper, status pill and measuring out of `LobbyScene`. Tiles of 132 px, the
      colored elf, name above skill (24/22/20 px with `fitName`), a gold check mark of 22 px in the top right corner, the hint pill.
      Commit `feat(004): colored elves, ready marks and hint on the tv`.
- [x] 10. **Start screen** — test in `elf-choice.spec.ts`: 1 TV + 2 phones start the game; the TV shows „Zaczynamy!” within 1 s,
      both names and elves, and the canvas changes; both phones close → the lobby with the same code and "0 / 6", and again after a
      second Start, without console errors (9, 14).
      Code: `StartScene.ts`, switching in both scenes, `main.ts` registers both. `create()` can run many times (see above).
      Commit `feat(004): start screen on the tv`.

### E2E, look and documents

- [x] 11. **E2E: 1 TV + 2 phones** — test: `elf-choice.spec.ts`, full scenarios: (a) six rows in order with name, description and
      "wolny", "Gotowe" disabled (1); (b) Ola takes the Strongman: "ty" on her phone, "Ola" and a disabled row on Kuba's, elf
      and skill on the TV, each within 1 s (2); ready, mark on the TV, "Zmień elfa", the row is still "ty", the mark is gone (5);
      (c) Ola alone and ready: 2 elves are needed; Kuba joins: "Czekamy na: Kuba", Start disabled; Kuba ready: he sees only
      the name of the host and no Start button; Ola starts, both phones show their own elf (8, 9, 10); (d) the language button
      on the choice, waiting and start screens and `L` on the TV start screen change all texts; elf, ready and the socket stay the
      same, no frame is sent (17).
      Commit `test(004): e2e elf choice and start`.
- [x] 12. **Look at the screenshots** (criteria 18, 19) — a throwaway Playwright script outside the repository with made-up messages
      (`page.routeWebSocket`), both languages. TV 1280×720: 0 players; 6 ready with 12-character names, also 12 × "W"; the longest
      hint; the start screen with 6; no connection. Phone 360×640: choice with long names and with `elfTaken`; waiting as host with
      five names; waiting as another player; started; form with `gameStarted`. Compare with the design by eye.
      Test: `npm run check` and `npm run test:e2e` after the fixes.
      Commit `fix(004): …` if anything changed, otherwise `docs(004): look checked in both languages`.
- [x] 13. **Documents** — test: `npm run check`, `npm run test:e2e`, `prettier --check` on the changed files.
      `PROTOCOL.md`: the implemented part describes S-03 (messages, who gets what and when, table of checks), the draft tables match
      (`ready { ready }`, no `isHost` in `welcome`). `ARCHITECTURE.md`: `lobby` has elves and views; `protocol` also uses
      `isElfId`, not only types; `common` has elf names. `GDD.md`: color names in the glossary, how the host is chosen and the
      question in section 9 reduced to the difficulty. `README.md`, module READMEs, `BACKLOG.md`, plan status `Done`.
      Commit `docs(004): elf choice, host and start`.

## Traceability

| Criterion                             | Step      | Test                                                                                |
| ------------------------------------- | --------- | ----------------------------------------------------------------------------------- |
| 1. Six elves after joining            | 6, 11     | `phoneScreens.test.ts`; E2E (a)                                                     |
| 2. The choice is visible to everybody | 4, 9, 11  | `elfChoice.test.ts`; canvas color; E2E (b)                                          |
| 3. Changing the elf                   | 2, 4      | `reduceLobby.test.ts`, `elfChoice.test.ts`                                          |
| 4. Two phones, one elf                | 2, 4–6    | `reduceLobby.test.ts`, `elfChoice.test.ts`, `phoneModel.test.ts`, `strings.test.ts` |
| 5. Ready and back                     | 4, 11     | `elfChoice.test.ts`; E2E (b)                                                        |
| 6. Who the host is                    | 2, 3      | `lobby.test.ts` (shared), `views.test.ts`                                           |
| 7. The host leaves                    | 2, 4      | `lobby.test.ts` (shared), `elfChoice.test.ts`                                       |
| 8. Why Start is disabled              | 3, 6, 11  | `views.test.ts`, `phoneScreens.test.ts`; E2E (c)                                    |
| 9. Start                              | 4, 10, 11 | `elfChoice.test.ts` with 2 and 6; E2E (c)                                           |
| 10. Not the host                      | 4, 11     | `elfChoice.test.ts`; E2E (c)                                                        |
| 11. Start comes too late              | 2, 4      | `reduceLobby.test.ts`, `elfChoice.test.ts`                                          |
| 12. Leaving frees the elf             | 4         | `elfChoice.test.ts`                                                                 |
| 13. Joining after Start               | 4–6       | `elfChoice.test.ts`, `phoneModel.test.ts`, `strings.test.ts`                        |
| 14. Everybody left                    | 2, 4, 10  | `lobby.test.ts` (shared), `elfChoice.test.ts`; E2E                                  |
| 15. Wrong requests                    | 2–4       | `protocol.test.ts`, `reduceLobby.test.ts`, `elfChoice.test.ts`                      |
| 16. TV reloaded or second TV          | 4         | `elfChoice.test.ts`                                                                 |
| 17. Language on the new screens       | 11        | E2E (d)                                                                             |
| 18. Phone 360×640                     | 7, 12     | E2E sizes; screenshots; playtest                                                    |
| 19. TV with 6 long names              | 12        | screenshots; playtest                                                               |

## Risks and questions

### Risks

- **A lost phone holds its seat for up to 10 s.** After a short disconnect Ola is "Ola 2", her elf is "taken by Ola" and Start waits
  for a player who is not there. Accepted in the spec until S-06.
- **The mirror can differ from the canvas.** Step 9 checks one color and step 10 that the picture changes; the rest is seen
  only in the screenshots.
- **`inert` needs iOS 15.5.** Older phones ignore it and lose only the double-tap protection.
- **Playwright and `inert`.** A tap waits until the element can receive it, so tests should only get slower by 400 ms. To be
  confirmed in step 7; if not, use `disabled` for the same time.
- **The E2E server keeps a started game** until every phone is closed. `afterEach` closes them and `openTv` waits for "0 / 6".
- **Two elf colors are slightly outside sRGB** (yellow and blue) and are clipped. To be seen on a real TV in the playtest.

### Questions

Answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz (also in `docs/night-log/2026-12-18.md`):

- [x] **Q1. All phones lose Wi-Fi for a moment after Start.** The spec says the lobby opens again and the phones join by themselves.
      This is true only after the server has dropped all of them (up to 10 s). A phone that is back sooner gets `gameStarted` and
      stays on the form. (a) Accept: one tap on "Dołącz", name and code are still there; (b) the phone repeats the join every few
      seconds. **Answer: (a)**: rare, and S-06 replaces it. Cost of changing later: small, phone model only.
- [x] **Q2. Where does `gameStarted` stand in the checks of `join`?** (a) After `wrongRoom`, before the name and the number of
      players; (b) last. **Answer: (a)**: no point in correcting a name for a game that is running. Cost: one line.
- [x] **Q3. Should the phone show `notAllowed` and `cannotStart`?** The spec calls `notAllowed` something our page never sends, but a
      quick tap before the new view arrives can cause it. (a) Ignore both, the new view explains the situation; (b) show the
      text. **Answer: (a)**: a child should not see an error for a fast finger. Cost: small.
- [x] **Q4. Protection against double taps?** (a) A new screen ignores taps for 400 ms; (b) move Start away from the place of "Gotowe";
      (c) nothing. **Answer: (a)**: works for every pair of screens and keeps the design. Cost: small.
- [x] **Q5. Room for the hint on the TV?** (a) Tiles 10 px lower than in the design; (b) the hint goes into the bottom margin; (c) a
      smaller font. **Answer: (a)**: hardly visible, keeps 24 px and the margins. Cost: one constant.
- [x] **Q6. "Start" in bold inside the hint, as in the design?** (a) Yes, with a small tested function; (b) the whole hint in one
      weight. **Answer: (a)**: it is the word to look for on the phone. Cost: small.

## ADR

Needed? **No.** No new dependency and no new module. The messages come from the draft in `PROTOCOL.md`, with the differences
the spec already decided. `src/shared/protocol.ts` may already import from `lobby`; now it also imports one function, not only
types.

## Deviations

Small ones, made during the implementation; none changes the scope.

- Step 5: `PhoneModel.view` keeps the whole `phoneView` message, as `TvModel` does with `lobbyInfo`, instead of a copy without
  `v` and `t`.
- Step 7: the rows are in a new file, `src/client/phone/elfList.ts`, so `main.ts` stays readable. The `inert` pause covers all sections
  with one timer, otherwise two quick changes of screen would shorten it. Playwright waits for the end of the pause by itself,
  and the double-tap test fails without `inert`.
- Step 8: the TV's `strings.ts` has one more key, `start`: the word that is bold in the hint.
- Step 10: the start screen also shows the skill names and the language label. Its E2E test has a limit of 60 s instead of 30 s, because
  it takes many screenshots of the canvas (about 22 s here).
- Step 12: three fixes on the phone: more room for the owner's name (12 letters in one line), a smaller elf on the waiting screen (with
  five long names the page was 7 px too high at 360×640) and the bobble of the hat is no longer cut.
