# Review 002: Lobby – room code, QR and list of players (S-02)

- Spec: `docs/specs/002-lobby.md`
- Plan: `docs/plans/002-lobby.md`
- Branch: `night/2026-12-18` (diff `281fbd8..626618b`; commit `1f2e6ad`, the night script, is not part of the story)
- Reviewer: agent `reviewer` (read-only); the main session ran the checks and looked at the rendered pages
- Date: 2026-12-19

## Verdict: ✅ done, ready for the playtest

No blocking issues. Scanning from the sofa, real phones and Wi-Fi off and on are left to the playtest.

## Results

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 29 files / 292 tests passed.
- `npm run test:e2e`: ✅ green – 8 tests passed (Chromium, `npm run start` on port 3100).
- Rendered pages (main session, Chromium, 1280×720 TV and an emulated Pixel 7): the empty lobby and a lobby with 6
  players are drawn as the spec describes. The QR code in both TV screenshots was decoded by OpenCV to exactly the
  `joinUrl`. "Maksymiliana" twice is shown as "Maksymiliana" and "Maksymili… 2", so the number stays visible.

## Acceptance criteria

| #   | Criterion                              | Test(s)                                                                             | Met?                                                                      |
| --- | -------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 1   | Empty lobby on the TV                  | E2E "an empty lobby shows how to join", `lobbyView.test.ts`                         | Yes – the E2E reads the DOM mirror; the drawing was checked by hand (N1)  |
| 2   | Code drawn from a valid list           | `roomCode.test.ts`, `content/room-codes.test.ts`, `main.test.ts`                    | Yes                                                                       |
| 3   | QR encodes exactly `joinUrl`           | `joinUrl.test.ts`, `qrMatrix.test.ts`, `src/server/lobby.test.ts`, `config.test.ts` | Yes – scanning with a phone: playtest                                     |
| 4   | From the QR only the name is asked     | `phoneModel.test.ts`, E2E "two phones join…"                                        | Yes                                                                       |
| 5   | Typed code, case and diacritics        | `roomCode.test.ts`, `phoneModel.test.ts`, E2E "a typed code…"                       | Yes                                                                       |
| 6   | Two phones on the TV within 1 s        | `src/server/lobby.test.ts`, E2E "two phones join…"                                  | Yes                                                                       |
| 7   | Wrong code                             | `src/server/lobby.test.ts`, `phoneModel.test.ts`, E2E "a typed code…"               | Yes                                                                       |
| 8   | Seventh phone                          | `src/server/lobby.test.ts` (also two phones racing for the last place)              | Yes                                                                       |
| 9   | Name rules                             | `playerName.test.ts`, `src/server/lobby.test.ts`, E2E "the button waits for a name" | Yes                                                                       |
| 10  | Equal names get a number               | `playerName.test.ts`, `src/server/lobby.test.ts`, `phoneModel.test.ts`              | Yes                                                                       |
| 11  | Leaving: 1 s closed, 10 s silent       | `src/server/lobby.test.ts`, `heartbeat.test.ts`                                     | Yes – tested with a 100 ms heartbeat; 10 s follows from the 5 s default   |
| 12  | Rejoin without a tap                   | `rejoin.test.ts`, `phoneModel.test.ts`                                              | Yes when the phone notices the drop (N2, N3) – Wi-Fi off and on: playtest |
| 13  | Restarted server with another code     | `rejoin.test.ts`                                                                    | Yes                                                                       |
| 14  | Laptop address, `LAN_IP`               | `lanAddresses.test.ts`, `config.test.ts`, `main.test.ts`                            | Yes                                                                       |
| 15  | No network                             | `lobbyView.test.ts`, `src/server/lobby.test.ts`                                     | Yes                                                                       |
| 16  | Malformed or second `join`, old `ping` | `protocol.test.ts`, `src/server/lobby.test.ts`, `ws.test.ts`                        | Yes                                                                       |
| 17  | Reloaded or second TV                  | `src/server/lobby.test.ts`                                                          | Yes                                                                       |
| 18  | Texts in Polish and English            | phone and TV `strings.test.ts`, types                                               | Yes                                                                       |
| 19  | Real TV, scanning from 2 m             | playtest                                                                            | Not yet (playtest only)                                                   |

## Blocking issues

None.

## Suggestions (non-blocking)

- **N1. No automated test sees the TV drawing** – `src/client/tv/mirror.ts:11`, `tests/e2e/lobby.spec.ts:13`.
  If `LobbyScene` stopped drawing the QR code without throwing, every test would still pass, because the E2E reads the
  hidden DOM mirror. Fix: take a canvas screenshot in the E2E and check that the QR area has light and dark pixels and
  that a tile changes after a join.
- **N2. A phone may not notice a dead connection** – `src/client/common/connection.ts:60`. If the phone loses Wi-Fi
  and the browser does not close the socket, the server drops the player within 10 s, but the phone can keep showing
  "Połączono" and does not rejoin until the browser notices. Found by reading, not reproduced; the S-01 connection has
  the same gap. Fix if the playtest shows it: reconnect on `online`/`visibilitychange` or an application heartbeat
  (a protocol change), best together with S-06.
- **N3. Rejoin while the old seat is still held is not tested over a real connection** –
  `tests/integration/rejoin.test.ts:41`. Add a case with a silent first socket: the second gets "Ola 2", and after the
  heartbeat only "Ola 2" stays on the TV.
- **N4. Invisible characters get around the name numbering** – `src/shared/lobby/playerName.ts:4`. "Ola" followed by
  U+200B counts as a different name, so the TV shows two identical ones. Fix: strip `\p{Cf}` except U+200D (emoji).
- **N5. The first QR test checks the library, not our code** – `src/client/tv/qrMatrix.test.ts:19`. It proves something
  only together with the next test; merge the two.

## Checklist

- Passed by reading: scope, plan ticked off with deviations described, purity of `src/shared/`, rules only in
  `src/shared/lobby`, validation of messages on the server, no names in logs or browser storage, no skipped tests, docs
  match the code.
- Known exception, already in the night log: long player names on the TV may shrink to 20 px (the checklist asks for 24).
- Not verified: iOS and Android phones, the on-screen keyboard covering the Join button, readability from the sofa,
  a pixel comparison with the design file, `npm run dev`.

## To check in the playtest

1. Scan the QR code from about 2 m with Android and iPhone; names readable from the sofa (criteria 3 and 19).
2. Turn Wi-Fi off and on on a joined phone, lock it for over 30 s, walk out of range (criterion 12, N2).
3. The Join button stays reachable with the keyboard open.
