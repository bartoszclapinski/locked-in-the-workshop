# Review 001: Project skeleton and TV↔phone ping (S-01)

- Spec: `docs/specs/001-project-skeleton.md`
- Plan: `docs/plans/001-project-skeleton.md`
- Branch: `feat/001-project-skeleton` (diff `main...HEAD`, 18 commits)
- Reviewer: agent `reviewer`; B1 confirmed by the main session with a probe test
- Date: 2026-12-18

## Verdict: ⚠️ fixes needed

One blocking server bug: any client can crash the whole server with a single oversized (> 4 KiB) or malformed
WebSocket frame. That breaks criterion 8 ("does not crash") and no test covers it. The fix is one line plus a test.
Everything else meets the spec; the remaining findings are suggestions.

## Results

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 20 files / 147 tests passed.
- `npx playwright test`: ✅ green – 6 tests passed (Chromium, `npm run start` on port 3100):
  `ping.spec.ts` (ping with 1 TV + 2 phones; ping button usable with Polish texts; `/` on the laptop → `/tv/`),
  `tv-scale.spec.ts` (1280×720, 1920×1080, 1000×1000).
- B1 probe (main session): a phone sending `'x'.repeat(5000)` produces an unhandled
  `RangeError: Max payload size exceeded` (`WS_ERR_UNSUPPORTED_MESSAGE_LENGTH`) – in production this kills the process.

## Acceptance criteria

| #   | Criterion                                                 | Test(s)                                                                                       | Met?                                                                                               |
| --- | --------------------------------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 1   | `npm run dev`: both pages "connected"                     | E2E on `npm run start` (same client code); dev smoke through the Vite proxy by hand           | Yes – the dev path still needs the manual/playtest check, as planned                               |
| 2   | `npm run start` builds, listens on `0.0.0.0:3000`, banner | `config.test.ts`, `lanAddresses.test.ts`, `main.test.ts`; E2E uses `npm run start`            | Yes – `main.test.ts` covers the dev banner, the prod banner is covered by the `startupBanner` test |
| 3   | `/` → `/tv/` from loopback, `/phone/` otherwise           | `loopback.test.ts`, `http.test.ts` (real request + injected `192.168.1.20`), E2E              | Yes                                                                                                |
| 4   | Ping → TV notice ≤ 1 s, RTT on the phone                  | `ws.test.ts`, `phoneModel.test.ts`, `tvModel.test.ts`, E2E                                    | Yes                                                                                                |
| 5   | Phone 2 unaffected by phone 1's ping                      | `ws.test.ts` (`silence(150)`), E2E (phone 2 text before/after)                                | Yes                                                                                                |
| 6   | TV phone count current ≤ 1 s                              | `ws.test.ts` (connect, disconnect, late TV), E2E (2 → 1)                                      | Yes                                                                                                |
| 7   | "Disconnected" ≤ 3 s, reconnects by itself                | `connection.test.ts` (fake timers), `tests/integration/reconnect.test.ts` (real restart)      | Yes – the Polish text on screen after a restart is left to the playtest                            |
| 8   | Bad messages → `badMessage`, no crash, socket open        | `protocol.test.ts`, `ws.test.ts` (5 kinds + TV)                                               | **Partly** – a frame > 4 KiB or with invalid UTF-8 crashes the server (B1)                         |
| 9   | Missing/unknown `role` → closed with reason               | `ws.test.ts` roles (1008 + reason, then a valid TV)                                           | Yes                                                                                                |
| 10  | Canvas FIT 16:9                                           | `tv-scale.spec.ts` (3 sizes, internal size 1280×720)                                          | Yes – centering tolerance 2 px instead of the plan's 1 px (not recorded, S4)                       |
| 11  | Real laptop + real phone                                  | playtest                                                                                      | Not yet (playtest only)                                                                            |
| 12  | `check` + `test:e2e` green, `src/shared` pure             | `tests/tooling/module-boundaries.test.ts` + ESLint rules                                      | Yes                                                                                                |
| 13  | Player strings in PL + EN, none hardcoded                 | `tv/strings.test.ts`, `phone/strings.test.ts`                                                 | Yes – except the `' · '` separator in `tvTexts.ts:14` (S5)                                         |
| 14  | Heartbeat: silent phone dropped ≤ 10 s, number reused     | `heartbeat.test.ts` (`autoPong: false`, number reused, healthy phone survives, no timer leak) | Yes                                                                                                |

## Blocking issues

### B1. Server-side WebSocket has no `'error'` listener – one bad frame crashes the server

`src/server/gameServer.ts:55-68` (`onConnection`).

In `ws` v8, `receiverOnError` (`node_modules/ws/lib/websocket.js:1270-1288`) calls `websocket.emit('error', err)`
when the receiver rejects a frame: larger than `maxPayload` (4 KiB, `gameServer.ts:41`), invalid UTF-8 in a text
frame, reserved opcode, unmasked frame. No `'error'` listener is attached to the server-side socket, so the emit
throws and becomes an uncaught exception – the game server goes down for everyone. A single 5 KB `send()` from any
device on the Wi‑Fi is enough.

**Fix:**

- In `onConnection`, before the role branch: `ws.on('error', () => {})` with a comment – `ws` closes the socket
  itself (1009 / 1007) and the normal `close` handler frees the phone.
- Test in `ws.test.ts`: a phone sends `'x'.repeat(5000)` → its socket closes with code 1009, the TV receives
  `status {phones:0}`, a new phone still gets `welcome`.
- `PROTOCOL.md`: document close code 1009 for oversized messages next to "at most 4 KiB".

## Suggestions (non-blocking)

1. **`new URL()` can throw in the `'upgrade'` handler** – `src/server/gameServer.ts:44`. An absolute-form target
   such as `GET http://[/ws` makes it throw synchronously → uncaught exception. Only a deliberate attacker on the home
   network can trigger it. Fix: `try { … } catch { socket.destroy(); return; }`.
2. **Open redirect via the trailing-slash redirect** – `src/server/staticFiles.ts:29-30`. `GET //tv` answers
   `301 Location: //tv/` (protocol-relative → host `tv`); a non-ASCII pathname makes `writeHead` throw (500).
   Fix: build the location from the normalised `relative(root, target)`, e.g. `'/' + rel.split(sep).join('/') + '/'`.
3. **Traversal tests do not prove the guard** – `src/server/http.test.ts:66-72`. The cases would 404 even without
   `isInside()`. Fix: create a parent temp folder with `secret.txt` and `dist/` inside; request `/..%2fsecret.txt`
   and `/..%5csecret.txt` and expect 404. (The guard logic itself was checked by hand and is correct.)
4. **Plan deviations not recorded** – `docs/plans/001-project-skeleton.md`: new `tvTexts.ts`, shared
   `stringsTesting.ts`, `connection.ts` uses `vi.useFakeTimers()` instead of injected timers, centering tolerance
   2 px, step 10 test written after the step 9 code. Add a "Deviations" note. Prettier also stripped the indentation
   of the second line of step 13 (line 246).
5. **Separator composed outside `strings.ts`** – `src/client/tv/tvTexts.ts:14` builds
   `` `${t.disconnected} · ${t.reconnecting}` ``. Add a single `disconnectedReconnecting` string instead.
6. **Test-only helpers in production folders** – `src/client/common/stringsTesting.ts` (imports `vitest`),
   `src/server/testServer.ts`, `src/server/wsTestClient.ts`. Not bundled, but `src/client/**` now allows `vitest` in
   non-test files. Fix: a `*.testkit.ts` pattern limited in ESLint, or move them to `tests/helpers/`.
7. **`SocketLike` bivariant method-signature trick** – `src/client/common/connection.ts:6-8`. Works and is commented,
   but disables parameter checking. Alternative: `(event: never) => void` for `onopen`/`onclose`. Optional.
8. **Phone keeps its old label while disconnected** – `src/client/phone/phoneModel.ts:23-25`. "Telefon 2" stays
   although the number may change after reconnect (allowed until S-06). Consider clearing `phoneNumber` on
   `disconnected`, as the TV clears its count.
9. **ARCHITECTURE.md import column** – `docs/architecture/ARCHITECTURE.md:42`: the `src/client/tv` row does not list
   `common` although `tv/main.ts` imports it.
10. **TV text mirror depends on Phaser's render loop** – `src/client/tv/main.ts:18-25`. In a background tab rAF pauses
    and the mirror goes stale. Harmless today; worth knowing for multi-tab E2E.

## Checklist (`docs/sdlc/REVIEW_CHECKLIST.md`)

- **Compliance:** every criterion tested and met – no (8 partly, B1; 11 playtest only). Nothing outside scope
  (`chunkSizeWarningLimit` and `import.meta.dirname` are build hygiene). Plan ticked off, deviations not described (S4).
- **Architecture:** `src/shared` pure and enforced by a tested lint rule ✅. Clients only render ✅. No private
  information on the TV (n/a – count and numbers only). New messages in `PROTOCOL.md` and validated ✅ (1009 missing, B1).
- **Quality:** behaviour tests, none skipped ✅ (traversal test weak, S3). Determinism ✅ (fake timers, generous
  server timeouts). Disconnect/rejoin covered ✅. No dead code; `console` only in `main.ts` ✅. English in code/docs ✅.
- **Player:** PL + EN, short and clear ✅. Phone button 96 px ✅. TV text 36–72 px ✅.
- **Process:** Conventional Commits with the spec number ✅. Step 10 not test-first (S4).

---

# Second review (after fixes, steps 17–21)

- Scope: `git diff ba92973..HEAD` (d6c5414, 1b58c68, bd21320, e8aee00, 9c4c2ee) plus a pass over `main...HEAD`
- Date: 2026-12-18

## Verdict: ✅ done

All agreed fixes are in place, correct and tested; no regressions that block. Criterion 11 still needs the playtest.

## Results

- `npm run check`: ✅ green – Vitest 20 files / 151 tests passed (+4: oversized frame, malformed upgrade, 2 redirects).
- `npx playwright test`: ✅ green – 6/6 passed.

## Status of first-review findings

| #   | Status                 | Evidence                                                                                                                                                                     |
| --- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1  | Fixed                  | `gameServer.ts:57-60` error listener; `ws.test.ts` "closes a phone that sends more than 4 KiB and keeps running" (1009, TV count 0, new phone welcomed); `PROTOCOL.md:13-14` |
| S1  | Fixed                  | `parseRequestUrl` (`gameServer.ts:110-117`) + `socket.destroy()`; `ws.test.ts` "refuses an upgrade request with a malformed target and keeps running"                        |
| S2  | Fixed                  | `staticFiles.ts:30,48-54` location from the normalised relative path, encoded; `http.test.ts` `//tv` → `/tv/`, `/żółw` → `/%C5%BC%C3%B3%C5%82w/`                             |
| S3  | Fixed                  | `secret.txt` next to `dist/`; `..%2f` and `..%5c` would return 200 without the guard (`%5c` proves it on Windows only)                                                       |
| S4  | Fixed                  | plan steps 17–21 + "Deviations from the plan"; steps 19–20 landed in one commit (e8aee00) – cosmetic                                                                         |
| S5  | Fixed (agreed part)    | one combined `disconnected` string in TV `strings.ts` (PL/EN), `tvTexts.ts:14` is `t[model.status]`                                                                          |
| S6  | Not fixed by agreement | test helpers stay in `src/`                                                                                                                                                  |
| S7  | Accepted as is         | –                                                                                                                                                                            |
| S8  | Not fixed by agreement | moved to S-06                                                                                                                                                                |
| S9  | Fixed                  | `ARCHITECTURE.md:42` TV row lists `common`                                                                                                                                   |
| S10 | Accepted as is         | –                                                                                                                                                                            |

## Acceptance criteria

Criteria 1–7, 9, 10, 12–14: met (as in the first review). **Criterion 8: met now** – an oversized or invalid frame
closes only that socket (1009/1007) and the server keeps running. Criterion 11: playtest only.

## New blocking issues

None.

## New suggestions

- **N1. Redirect for a path that resolves to the dist root gives `Location: //`** – `staticFiles.ts:49-53`. A raw
  target like `/tv%2f..` resolves to `root`; `relative(root, root)` is `''`, so the location becomes `//`. Not an open
  redirect (no host), browsers treat it as invalid. Introduced by the S2 fix (before: `/tv/../`). Fix: return `'/'`
  for an empty segment list; add a test case.
- **N2. `/%2e%2e/secret.txt` never reaches the guard** – `http.test.ts:87`. `fetch` normalises `%2e%2e` before
  sending, so the case 404s even without the guard. Misleading only; drop it or send it raw via `node:http`.

Follow-up: N1 and N2 fixed in `fb14125` (`/tv%2f..` → 301 `Location: /`, the `%2e%2e` case dropped).
