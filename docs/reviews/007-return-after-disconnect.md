# Review 007: Returning after a disconnect (S-06)

- Spec: `docs/specs/007-return-after-disconnect.md`
- Plan: `docs/plans/007-return-after-disconnect.md`
- Branch: `night/2026-12-18` (diff `1be049e..bca9c2b`)
- Reviewer: agent `reviewer` (read-only, ran the checks); the main session compared the blocking issues with the code and reproduced B1
- Date: 2026-12-19

## Verdict: ⚠️ fixes needed

Two blocking issues, both small: B1 is a gap in the behavior of criterion 17, B2 a missing assertion for criterion 7 (the code looks
right). No token leak, broken module boundary or seat corruption on the server was found.

## Results

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 60 files / 913 tests passed.
- `npm run test:e2e`: ✅ green – 34 tests passed (Chromium, 5.6 min, one run).

## Acceptance criteria

Short names: **ST** = `src/server/seats.test.ts` (real WebSocket), **RJ** = `tests/integration/rejoin.test.ts`,
**PM** = `src/client/phone/phoneModel.test.ts`, **E2E** = `tests/e2e/return.spec.ts`, **LB** = `src/shared/lobby/lobby.test.ts`,
**RL** = `src/shared/lobby/reduceLobby.test.ts`, **GS** = `src/shared/game/gameState.test.ts`.

| #   | Criterion                       | Test(s)                                                                                                 | Met?                                                                                              |
| --- | ------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| 1   | Return in the lobby             | ST "gets back the name, elf, readiness and place in the order"                                          | Yes                                                                                               |
| 2   | Return in the game              | ST "returns to the pad, and the elf goes on from where it stood", RJ, E2E "a closed page opened again…" | Yes                                                                                               |
| 3   | Reload, close and open again    | E2E: reload in the lobby, close and open after Start                                                    | Yes; a reload after Start uses the same path but is not run; scanning with a real phone: playtest |
| 4   | „Wracamy do gry…”, not the form | PM "shows no form before the first phoneView", E2E                                                      | Yes; no test reads the exact text on the screen                                                   |
| 5   | Loss not noticed by the server  | ST "gets the seat at once in the lobby…", with the later close of the old socket                        | Yes                                                                                               |
| 6   | Tile taken                      | `src/shared/game/floor.test.ts`, GS "returns next to an elf that took the tile…"                        | Yes                                                                                               |
| 7   | Absent in the lobby             | ST "keeps its elf until its time is over…", E2E "the tv shows who is napping in the lobby…"             | **Partly** – text, taken elf and expiry yes; the dimming has no test, see B2                      |
| 8   | Absent in the game              | ST "leaves its tile free, and the others stay", E2E with pixels                                         | Yes – the 1 s limit is checked on the DOM mirror, the canvas with a longer limit                  |
| 9   | The seat waits during the game  | LB "ends no seat after start while one player is connected", ST "can return after any time…"            | Yes                                                                                               |
| 10  | Host handover and return        | LB `hostOf`, RL, ST                                                                                     | Yes                                                                                               |
| 11  | Start with an absent player     | RL, ST "does not stop Start…" and "is waited for by name…"                                              | Yes                                                                                               |
| 12  | All absent, one returns         | GS, ST "the game goes on with the first who returns in time…"                                           | Yes                                                                                               |
| 13  | All absent for too long         | LB, ST "for too long, the lobby opens…"                                                                 | Yes                                                                                               |
| 14  | Seat gone, name known           | RJ "joins as a new player with the typed name…"                                                         | Yes                                                                                               |
| 15  | Seat gone, page just loaded     | PM: `badName`, `wrongRoom`, `gameStarted`                                                               | Yes in the model; forgetting the stored token is not tested end to end, see N1                    |
| 16  | Token of another room           | PM "does not use the token of another room"                                                             | Yes                                                                                               |
| 17  | Two pages                       | ST, PM, E2E "a second tab takes the seat…"                                                              | **No** – only while the first page is online, see B1                                              |
| 18  | Dead connection                 | `connection.test.ts`, `networkEvents.test.ts`, E2E with `offline`                                       | Yes; see N1; real phones: playtest                                                                |
| 19  | Late messages                   | ST "…late moves of the first move nothing"                                                              | Yes                                                                                               |
| 20  | The token stays private         | ST "no token reaches the tv or another phone…"; the log: read by the reviewer                           | Yes; see N3                                                                                       |
| 21  | Wrong token                     | ST, `src/shared/protocol.test.ts`                                                                       | Yes                                                                                               |
| 22  | Browser storage                 | `src/client/phone/seatStorage.test.ts`, E2E checks the exact keys                                       | Yes                                                                                               |

## Blocking issues

### B1. An older page that was offline takes the seat back by itself (criterion 17)

`src/client/phone/phoneModel.ts:72` (`applyStatus`), `src/client/phone/phoneSession.ts:69`, `src/server/hub.ts:140` (`replaceOlderPhone`)

**Why.** A page learns that it was replaced only from `error: replaced`, sent over a connection that is still joined. If its connection
has already ended, nobody tells it. It keeps `joinedName` and the token, which is still valid, so it joins automatically when the network returns.

**Scenario.** Ola plays in tab A and Wi-Fi drops. The child scans the QR code again and plays in tab B. Then A reconnects in the background: B
loses the pad in the middle of the game and shows „Grasz już w innej karcie.”, although nobody tapped in A. A tap on „Graj tutaj” in B repairs it.

**Reproduced** by the main session with a temporary script outside the repository (two real `PhoneSession`s with a shared fake storage, a real
server, the socket of A terminated, in the lobby): after A reconnected, A had the seat and B had `cover: 'replaced'`.

**How to fix.** Recommended: the page that takes a seat also writes a random page id next to the token. Before an _automatic_ join
the session reads the storage again, and if another page has claimed the same seat, it shows `replaced` and sends nothing. „Graj tutaj”, a
submitted form and a page load claim the seat. With a blocked storage it works as today. Notes:

- criterion 22 and its E2E assertion list the exact content of the storage, so both need the page id; log the spec change,
- `crypto.randomUUID` does not exist on a page served over plain `http://` from a LAN address; use `crypto.getRandomValues`.

The alternative, `BroadcastChannel`, leaves the storage alone, but depends on delivery to a background tab.

**Test first**: page 1 loses its connection, page 2 takes the seat, page 1 reconnects → it sends no `join` and shows `replaced`, page 2
keeps playing; a tap on „Graj tutaj” in page 1 then takes the seat. Also: an ordinary lost connection with no second page still returns.

### B2. No test sees the dimmed tile in the lobby (criterion 7)

`tests/e2e/return.spec.ts` ("the tv shows who is napping in the lobby until the seat ends"), code: `src/client/tv/LobbyScene.ts:169`

**Why.** The criterion asks for an E2E test of the dimming. This test reads only the hidden DOM mirror; pixels are counted only for the strip in
the room. Without `setAlpha` in `LobbyScene` all tests would stay green. Confirmed by reading: `countPixels` is not used in that test.

**How to fix.** In that test count the Strongman's red on the first lobby tile: above 0 before `ola.close()`, 0 after it. `FIRST_TILE` in
`tests/e2e/elf-choice.spec.ts:113` already marks the place and can move to `tests/e2e/pages.ts`.

## Suggestions (non-blocking)

- **N1. Two connections in the session have no test** – `src/client/phone/phoneSession.ts:56` (`seats.forget`) and `:83` (`networkBack`).
  RJ uses an empty storage, and E2E dispatches only `offline`. Fix: a fake storage in the "seat is gone" test, and `visibilitychange` with a new
  socket expected in the `offline` scenario. The fake storage is needed for B1 anyway.
- **N2. Every unlock may make a healthy player nap for a moment** – `src/client/common/connection.ts:101` (`renew`). The old socket is closed
  before the new one opens, so the server normally sees the loss first: „Drzemie…” may flash on the TV, the elf may leave the floor and the host
  role may move for a moment. Found by reading, not reproduced. Fix: look at it in the playtest; if it disturbs, join on the new socket first and
  close the old one after that. The server already handles this order.
- **N3. The privacy test does not read what returning phones get** – `src/server/seats.test.ts:361`. The messages of `newer` and `back` are not
  checked for Kuba's token. The code is safe, because only `welcome` carries a token.

## Checklist

- Not met: "every criterion has a test and is met" (B1, B2); "disconnect and rejoin" (B1).
- Passed: nothing outside the scope (`devClientPort.ts` is needed and logged), plan ticked off with deviations described, purity of `src/shared/`,
  rules only in shared functions, no private data in `TvView`, `PROTOCOL.md` matches the code, `join` validated on the server, no skipped tests, time
  passed in as an argument, `console` only in the server's `main.ts`, texts in both languages and only in `strings.ts`, „Graj tutaj” at least 56 px.
- Does not apply: room files (not changed), the "not for you" message.
- Not verified: real phones, iOS Safari, a real TV, the dimmed text from the sofa.

## To check in the playtest

1. iPhone and Android: lock and unlock, Wi-Fi off and on, close the page and scan again. Is the player back without a tap?
2. Does „Drzemie…” flash on the TV at every unlock, and does the host change for a moment (N2)?
3. Is „Drzemie…” readable from the sofa, and is a napping player clearly different from a playing one?

## Fixes (2026-12-19, round 1)

`npm run check`: 921 tests green. `npm run test:e2e`: 34 scenarios green (one run). Waiting for the next review.

- **B1 – fixed** (`773b258`). A page writes its random id next to the token when it takes the seat: on a page load, „Graj tutaj” or a new token.
  Before an automatic `join` the session checks the storage; if another page was the last one there, it shows `replaced` and sends nothing. Tests:
  `rejoin.test.ts` "two pages of one browser" (real server, real sessions, both red before the fix), `phoneModel.test.ts`, `seatStorage.test.ts`.
  - Wider than recommended: it also applies when the newer page has a **different** seat in the same room. Otherwise the old page would join as
    "Ola 2" after its seat had ended. „Graj tutaj” then takes the seat that the browser remembers now.
  - With a blocked storage the old behavior stays, because the pages cannot learn about each other.
  - Criteria 17 and 22 of the spec, the plan and `ARCHITECTURE.md` mention the page id.
- **B2 – fixed** (`ee71f39`). The lobby scenario counts the Strongman's red on the first tile: above 700 before the page is closed, 0 while the tile
  still says „Drzemie…”. Checked by removing the dimming from `LobbyScene`: the test fails.
- **N1 – fixed**. The "another room code" test checks that the token is forgotten (`773b258`); the `offline` scenario also sends `visibilitychange`
  and expects a new socket (`ee71f39`).
- **N2 – not changed**: to be looked at in the playtest, as recommended.
- **N3 – fixed** (`cfaad49`). The privacy test also reads what both returning phones get.

## Second review (2026-12-19, after fixes round 1)

- Range: the whole story `1be049e..4d680a2`, with a closer look at the fixes `1433030..4d680a2`
- Reviewer: agent `reviewer` (read-only); the main session ran the checks

### Verdict: ✅ done – no blocking issues

This verdict replaces the one at the top. `npm run check`: ✅ green, 921 tests. `npm run test:e2e`: ✅ green, 34 scenarios (Chromium, 5.8 min, one run).

### Earlier findings

| Finding | Status        | Evidence                                                                                                                                             |
| ------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1      | Fixed         | In a copy outside the repository, removing the storage check, or the claim on page load, or the claim in „Graj tutaj”, makes `rejoin.test.ts` fail   |
| B2      | Fixed         | By reading: without the dimming the red pixels stay until the seat ends. The fix phase reports a failing test without the dimming; not repeated here |
| N1      | Fixed         | By reading: the token is gone after `wrongRoom`; `visibilitychange` gives a new socket in E2E                                                        |
| N2      | Open, planned | For the playtest                                                                                                                                     |
| N3      | Fixed         | By reading: the messages of both returning phones are checked for the other player's token                                                           |

### Acceptance criteria

All 22 are met. The table above stays valid, with these changes:

| #   | Test                                                                                            | Met?                              |
| --- | ----------------------------------------------------------------------------------------------- | --------------------------------- |
| 7   | ST "keeps its elf until its time is over…", E2E "the tv shows who is napping…", now with pixels | Yes                               |
| 15  | PM; RJ also checks that the stored token is forgotten                                           | Yes                               |
| 17  | ST, PM, RJ "two pages of one browser", E2E "a second tab takes the seat…"                       | Yes, also when page 1 was offline |
| 22  | `seatStorage.test.ts`, E2E checks the exact content, with the page id                           | Yes                               |

### Suggestions (non-blocking)

- **S1. Two seats in one browser: the first page can lose its own elf and take the other player's** – `src/client/phone/phoneSession.ts:78`
  and `:87`, `src/client/phone/phoneModel.ts:178`. New with the fix of B1. **Reproduced** by the reviewer with a temporary test: two tabs both show the form, Ola joins in A,
  Kuba in B, the game starts, A reconnects. A shows „Grasz już w innej karcie.” although its seat is valid, and „Graj tutaj” gives it Kuba's
  elf. Ola's token is overwritten, so nobody can return to her elf in that game. Not blocking: it needs two open forms in one browser, and the
  README warns that two tabs share a seat. Fix: in `submit`, when another page of this browser has a seat in this room, show `replaced`
  instead of creating a second seat; add the case to `rejoin.test.ts`.
- **S2. Storage that can be read but not written asks for a tap at every reconnect** – `src/client/phone/seatStorage.ts:63`. Reproduced with a fake
  storage, very unlikely in a real browser. Fix: after a failed `save`, `isWithAnotherPage` returns `false`.
- **S3. The dimming check in E2E has little time to spare** – `tests/e2e/return.spec.ts:201`. It must finish within the 4 s of the seat. Inferred; green
  in this run. Fix, if it ever flakes: a longer `LOBBY_SEAT_MS` in `playwright.config.ts`, with `SEAT_ENDS` to match.
- **S4. A lost first `welcome` leaves a ghost for 60 s** – `src/server/hub.ts` (`join`). Inferred. The child joins again as "Ola 2", and the unready "Ola"
  blocks Start until her seat ends. Already in the night log (plan); rare and clears itself.

### Checklist

- Passed: everything listed in the first review, and now also "every criterion has a test and is met" and "disconnect and rejoin".
- Not verified: real phones, iOS Safari (also its back/forward cache), a real TV, the dimmed text from the sofa. The playtest list above stays valid.
