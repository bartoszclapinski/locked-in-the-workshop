# Plan 001. Project skeleton and TV↔phone ping

- Spec: `docs/specs/001-project-skeleton.md` (story S-01)
- Status: Done <!-- Draft → Approved → Done -->
- Branch: `feat/001-project-skeleton`

## Approach

We build the thinnest vertical slice through every layer, bottom-up: the protocol v0 (types + one pure validation
function) in `src/shared/`, then a Node server made of small pure helpers (config, loopback redirect decision,
LAN address banner, lowest-free phone number) wrapped by a thin I/O shell (`node:http` static files + `ws`), then
the two clients sharing one reconnecting-connection module, then Playwright, then docs. Everything non-trivial in the
clients is a pure "model" function (`applyTvMessage`, `applyPhoneMessage`, `backoffDelay`) or takes injected
dependencies (socket factory, timers), so reconnect and display logic are tested in Vitest without a browser;
Phaser and the DOM only render the model. No new dependencies: static file serving uses `node:fs`/`node:http`
(no `express`/`sirv`), validation is hand-written (no `zod`).

### Key decisions inside the plan (no ADR needed)

- **What goes where.** `src/shared/` gets only what both server and clients need: `protocol.ts`. Helpers used by
  only one side stay on that side as pure modules: phone numbering, loopback decision, LAN banner and config in
  `src/server/`; backoff, WebSocket URL and the reconnecting connection in a new folder `src/client/common/`
  (imported by both `tv/` and `phone/`; Vite root is `src/client`, so this needs no config). This keeps
  `src/shared/` = game rules + protocol, as in `ARCHITECTURE.md`. See question Q1.
- **Server API for tests.** `createGameServer({ port, host, distDir?, remoteAddressOf? })` returns
  `Promise<{ port, close() }>`. `port: 0` gives a free port in tests. `distDir` absent = dev mode (WebSocket only).
  `close()` terminates all WebSocket clients and the HTTP server (`wss.close()` alone does not drop clients in `ws` v8).
- **Loopback detection.** `isLoopback(addr)` is true for `127.0.0.0/8`, `::1` and `::ffff:127.x.x.x`;
  `rootRedirectTarget(addr)` returns `'/tv/'` or `'/phone/'`. The HTTP handler reads `req.socket.remoteAddress`
  through the injectable `remoteAddressOf` (default: socket address), so the integration test can simulate a LAN
  device deterministically. `X-Forwarded-For` is ignored on purpose.
- **Dev vs prod.** Criterion 3 (redirect) applies to `npm run start` only: in prod the server on 3000 serves `dist/`
  and handles `/`. In dev the server on 3000 serves only `/ws`; Vite on 5173 serves `/tv/` and `/phone/` and
  proxies `/ws`. `http://localhost:5173/` is not redirected in dev (documented in README). The Vite proxy target is
  changed from `ws://localhost:3000` to `ws://127.0.0.1:3000` because the server listens on `0.0.0.0` (IPv4 only)
  and Node may resolve `localhost` to `::1` first.
- **Bad role.** The upgrade is accepted and the socket is closed immediately with code `1008` and reason
  `"role must be tv or phone"`; an HTTP 400 on upgrade would give the client no close reason (criterion 9).
- **Bad message.** One pure function per direction in `protocol.ts`: `parsePhoneMessage(raw: string)` (phone →
  server) and `parseServerMessage(raw: string)` (server → clients, used defensively by the clients). They return
  `{ ok: true, msg } | { ok: false, reason }`. Any failure (not JSON, not an object, unknown `t`, `v !== 0`, wrong field
  types, binary frame) → server sends `error { v: 0, code: "badMessage", message }` and keeps the socket open. The TV
  has no inbound messages in v0, so anything a TV sends is `badMessage`. `ws` `maxPayload` is set to 4 KiB.
- **Heartbeat (added at Bartosz's request, spec criterion 14).** The server pings every client socket
  (`ws` protocol-level ping, not a JSON message) every `heartbeatMs` (option of `createGameServer`, default 5000 ms).
  A socket that has not answered with a pong since the previous round is `terminate()`d, which runs the normal
  disconnect path (TV `status`, phone number freed). A silently lost phone therefore disappears from the TV count
  within at most 2 × `heartbeatMs` (≤ 10 s). Browsers answer protocol pings automatically, so the clients need no code.
  The interval is cleared in `close()`. Tests use `heartbeatMs: 100` and a `ws` client with `autoPong: false` to
  simulate a silently dropped phone.
- **Status model on clients.** `connecting` (first attempt only) → `connected` → `disconnected`. While retrying after
  a drop the status stays `disconnected` (the UI adds "reconnecting…") until the socket opens, so it does not flicker
  and criterion 7 is observable. Backoff: `min(500 × 2^attempt, 3000)` ms, reset on open, retried forever.
- **E2E observability of the TV.** Phaser draws text into a canvas, which Playwright cannot read. The TV page also
  mirrors the model into a visually hidden `aria-live` element with `data-testid` attributes (`tv-status`,
  `tv-phones`, `tv-notice`). It is rendered from the same `strings.ts` values, so no extra text is introduced.
- **Module boundaries.** `eslint.config.js` already restricts `src/shared/**` (`node:*`, `ws`, `phaser`, `qrcode`,
  `**/server/**`, `**/client/**`). Gaps: bare Node built-ins (`fs`, `path`, `os` without `node:`) and tooling packages
  are not blocked, and nothing stops `client` ↔ `server` imports. Step 1 closes these gaps and adds a test that
  proves the rule fires.
- **Strings.** `strings.ts` exports `strings = { pl, en }` where `en` is typed as `typeof pl`
  (compile-time key parity) and `t = strings.pl` is what the UI uses. Parametrised strings are functions
  (`phonePinged: (n: number) => string`). The `<title>` of both pages is set from `strings.ts` at runtime;
  `index.html` contains no player-facing text. Format may be reshaped by S-29.
- **Colors.** Phaser does not parse `oklch()`. `src/client/common/palette.ts` holds the three design colors
  (night, cream, gold) as hex numbers and CSS strings converted once from `docs/design/README.md`, with the source
  `oklch` value in a comment. The phone CSS uses the same hex values (older iOS Safari lacks `oklch`).

## Files

| File                                             | Change                                                                                                       |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `eslint.config.js`                               | change – block bare Node built-ins and tooling in `src/shared`; block `client`↔`server` imports              |
| `vitest.config.ts`                               | change – also include `tests/integration/**/*.test.ts` and `tests/tooling/**/*.test.ts`                      |
| `vite.config.ts`                                 | change – proxy target `ws://127.0.0.1:3000`; verify `rollupOptions` vs Vite 8 naming                         |
| `playwright.config.ts`                           | change – dedicated E2E port via `PORT` (see Q3), `reuseExistingServer: !process.env.CI`                      |
| `tests/tooling/module-boundaries.test.ts`        | new – lints probe snippets with the ESLint API, asserts forbidden imports are errors                         |
| `src/shared/protocol.ts`                         | new – `PROTOCOL_VERSION = 0`, message types, `parsePhoneMessage`, `parseServerMessage`, `ErrorCode`          |
| `src/shared/protocol.test.ts`                    | new – validation table tests                                                                                 |
| `src/shared/index.ts`                            | change – re-export protocol                                                                                  |
| `src/server/config.ts` + `.test.ts`              | new – `parseConfig(argv, env)` → `{ prod, port, host }` (default 3000, `0.0.0.0`, `PORT` env, validation)    |
| `src/server/loopback.ts` + `.test.ts`            | new – `isLoopback`, `rootRedirectTarget`                                                                     |
| `src/server/lanAddresses.ts` + `.test.ts`        | new – `lanIPv4(interfaces)`, `startupBanner(port, ips)`                                                      |
| `src/server/phoneNumbers.ts` + `.test.ts`        | new – `lowestFreeNumber(used)`                                                                               |
| `src/server/listenError.ts` + `.test.ts`         | new – `describeListenError(err, port)` → readable text for `EADDRINUSE` / `EACCES`                           |
| `src/server/staticFiles.ts`                      | new – serve files from `distDir` (MIME map, traversal guard, `/tv` → `/tv/`), 404                            |
| `src/server/hub.ts`                              | new – connection bookkeeping: TVs, phones + numbers, broadcast `status`/`pinged`, `pong`, `error`            |
| `src/server/gameServer.ts`                       | new – `createGameServer(options)`: HTTP + upgrade on `/ws`, role check, wires `staticFiles` and `hub`        |
| `src/server/http.test.ts`                        | new – integration: static files, redirect loopback vs non-loopback, 404, traversal                           |
| `src/server/ws.test.ts`                          | new – integration with real `ws` clients: roles, numbering, status, ping, errors, 6 phones                   |
| `src/server/heartbeat.ts`                        | new – `startHeartbeat(wss, intervalMs)` → `stop()`; marks sockets alive on pong, terminates silent ones      |
| `src/server/heartbeat.test.ts`                   | new – integration: silent phone (`autoPong: false`) dropped from TV count, healthy phone stays               |
| `src/server/main.ts`                             | new – entry: config → server → banner / readable listen error, exit code 1                                   |
| `src/server/main.test.ts`                        | new – spawns `main.ts` via `tsx`: busy port → exit 1 + message; free port → listening line                   |
| `src/client/common/backoff.ts` + `.test.ts`      | new – `backoffDelay(attempt)`                                                                                |
| `src/client/common/wsUrl.ts` + `.test.ts`        | new – `wsUrl(location, role)` (`ws:`/`wss:`, host incl. port)                                                |
| `src/client/common/connection.ts` + `.test.ts`   | new – `createConnection({ url, createSocket, timers, onStatus, onMessage })`, `send`, `close`                |
| `src/client/common/palette.ts`                   | new – design colors as hex                                                                                   |
| `tests/integration/reconnect.test.ts`            | new – real server + `connection.ts` with `ws` socket factory: stop → disconnected ≤ 3 s, restart → connected |
| `src/client/tv/strings.ts` + `.test.ts`          | new – PL/EN TV strings, parity + non-empty test                                                              |
| `src/client/phone/strings.ts` + `.test.ts`       | new – PL/EN phone strings, parity + non-empty test                                                           |
| `src/client/phone/index.html`, `styles.css`      | new – portrait layout, night background, button ≥ 64 px                                                      |
| `src/client/phone/phoneModel.ts` + `.test.ts`    | new – pure model: status, `phoneNumber`, pending ping send times, last RTT                                   |
| `src/client/phone/main.ts`                       | new – wires connection + model + DOM render (`data-testid`)                                                  |
| `src/client/tv/index.html`                       | new – full-window container, hidden `aria-live` mirror                                                       |
| `src/client/tv/tvModel.ts` + `.test.ts`          | new – pure model: status, phone count, notice with expiry (~2 s, latest replaces)                            |
| `src/client/tv/ConnectionTestScene.ts`           | new – Phaser scene rendering the model                                                                       |
| `src/client/tv/main.ts`                          | new – `Phaser.Game` 1280×720, `Scale.FIT` + `CENTER_BOTH`, connection, DOM mirror                            |
| `tests/e2e/ping.spec.ts`                         | new – 1 TV + 2 phones: connected, numbering, ping, isolation, phone count, redirect                          |
| `tests/e2e/tv-scale.spec.ts`                     | new – canvas size at 1280×720, 1920×1080 and a non-16:9 window                                               |
| `docs/architecture/PROTOCOL.md`                  | change – v0 skeleton messages, error code, close code                                                        |
| `docs/architecture/ARCHITECTURE.md`              | change – `src/client/common`, `npm run start` does not open the browser until S-12                           |
| `README.md`                                      | change – "How to run" incl. Windows firewall prompt and guest Wi‑Fi isolation                                |
| `src/server/README.md`, `src/client/*/README.md` | change – one line each about what exists after S-01                                                          |
| `docs/backlog/BACKLOG.md`                        | change – S-01 status and link to this plan                                                                   |

## Steps

Each step: test first (red), then code (green), `npm run check` green, tick the box here, commit.
Steps 14–15 additionally require a green `npm run test:e2e`.

### Tooling

- [x] 1. **Module boundaries and test discovery** (30 min) — test: `tests/tooling/module-boundaries.test.ts`
      uses `new ESLint()` + `lintText(code, { filePath: 'src/shared/__probe__.ts' })` and asserts
      `no-restricted-imports` errors for `import 'node:fs'`, `import 'fs'`, `import 'path'`, `import 'phaser'`,
      `import 'ws'`, `import '../server/main'`, `import '../client/tv/main'`, and no error for `import './protocol'`;
      plus `src/client/phone/__probe__.ts` importing `../../server/hub` and `ws` → error, and
      `src/server/__probe__.ts` importing `../client/tv/main` or `phaser` → error.
      Code: extend `vitest.config.ts` include; in `eslint.config.js` add `paths` built from
      `builtinModules` (`node:module`) and patterns `vite`, `vitest`, `@playwright/*`, `eslint` for `src/shared`;
      add blocks for `src/client/**` (no `**/server/**`, `node:*`, built-ins, `ws`) and `src/server/**`
      (no `**/client/**`, `phaser`). Test files under `src/server/` stay allowed to use Node.
      Commit `chore(001): enforce module boundaries with a tested lint rule`.

### Shared

- [x] 2. **Protocol v0** (45 min) — test: `src/shared/protocol.test.ts` table-driven:
      `parsePhoneMessage` accepts `{"v":0,"t":"ping","id":1}`; rejects non-JSON, `null`, arrays, numbers,
      unknown `t`, missing `v`, `v: 1`, `v: "0"`, `id: "1"`, `id: 1.5`, `id: -1`, `id: NaN`-like (`1e400` → Infinity),
      missing `id`; extra fields are ignored. `parseServerMessage` accepts `welcome {phoneNumber}`, `pong {id}`,
      `error {code:"badMessage", message}`, `status {phones}`, `pinged {phoneNumber}` and rejects wrong types.
      Type-level: every message type has `v: typeof PROTOCOL_VERSION`.
      Code: `src/shared/protocol.ts`, re-export from `src/shared/index.ts`.
      Commit `feat(001): protocol v0 types and validation`.

### Server

- [x] 3. **Pure server helpers** (45 min) — tests beside each file:
      `config.test.ts` (no args → `{prod:false, port:3000, host:'0.0.0.0'}`; `--prod`; `PORT=3100`; invalid `PORT`
      (`abc`, `70000`) → throws readable error; `PORT=0` allowed);
      `loopback.test.ts` (`127.0.0.1`, `127.5.5.5`, `::1`, `::ffff:127.0.0.1` → loopback/`/tv/`;
      `192.168.1.20`, `::ffff:192.168.1.20`, `fe80::1`, `undefined` → `/phone/`);
      `lanAddresses.test.ts` (fixture shaped like `os.networkInterfaces()`: keeps non-internal IPv4, drops internal
      and IPv6, accepts `family` as `'IPv4'` or `4`; banner contains `http://localhost:<port>/tv/` and one
      `http://<ip>:<port>/phone/` per IP, plus a hint line when there is no LAN IP);
      `phoneNumbers.test.ts` (`{}` → 1, `{1,2}` → 3, `{1,3}` → 2, `{2}` → 1);
      `listenError.test.ts` (`EADDRINUSE` text names the port and suggests `PORT=`; other errors pass through).
      Commit `feat(001): pure server helpers (config, loopback, LAN banner, numbering)`.
- [x] 4. **HTTP server: static files and `/` redirect** (60 min) — test: `src/server/http.test.ts` creates a temp
      `distDir` (`fs.mkdtemp`, files `tv/index.html`, `phone/index.html`, `assets/a.js`), starts
      `createGameServer({ port: 0, host: '127.0.0.1', distDir })` and uses `fetch` with `redirect: 'manual'`:
      `GET /` from loopback → `302 Location: /tv/`; with `remoteAddressOf: () => '192.168.1.20'` → `302 /phone/`;
      `GET /tv/` → 200 `text/html`; `GET /tv` → redirect to `/tv/`; `GET /assets/a.js` → 200
      `text/javascript`; `GET /nope` → 404; `GET /..%2f..%2fpackage.json` → 404 (traversal guard, Windows separators);
      without `distDir` (dev) `GET /` → 404. `close()` resolves and frees the port.
      Code: `staticFiles.ts`, first version of `gameServer.ts`.
      Commit `feat(001): http server serves dist and redirects / by remote address`.
- [x] 5. **WebSocket roles, numbering and TV status** (60 min) — test: `src/server/ws.test.ts` with real `ws`
      clients on the server's free port (small helper `nextMessage(socket)` with timeout):
      `/ws` without `role` and with `role=admin` → close code 1008, reason `role must be tv or phone`, and a following
      valid connection still works (criterion 9); a TV gets `status {phones:0}` on connect; phone 1 gets
      `welcome {phoneNumber:1}`, the TV gets `status {phones:1}`; phone 2 → number 2; phone 1 disconnects → TV gets
      `status {phones:1}`; the next phone gets number 1 (lowest free); two TVs both receive `status`;
      messages arrive within 1 s (test timeout per wait).
      Code: `hub.ts`, upgrade handling in `gameServer.ts`, `close()` terminates clients.
      Commit `feat(001): websocket roles, phone numbering and tv status broadcast`.
- [x] 6. **Ping and bad messages** (45 min) — test: extend `src/server/ws.test.ts`:
      phone sends `ping {id:7}` → gets `pong {v:0,id:7}`, every TV gets `pinged {phoneNumber}` of that phone, the other
      phone receives nothing (asserted by a short silence window); no TV connected → phone still gets `pong`;
      6 phones ping concurrently → 6 `pong`s (each to its sender) and 6 `pinged` on the TV;
      a phone sends `"not json"`, `{"t":"dance","v":0}`, `{"t":"ping"}`, `{"t":"ping","v":0,"id":"x"}` and a binary
      frame → each answered with `error {code:"badMessage"}`, the socket stays open (a following valid `ping` gets
      `pong`), the server still accepts new clients; a TV sending anything → `badMessage`.
      Commit `feat(001): ping/pong/pinged and badMessage handling`.
- [x] 7. **Server heartbeat** (45 min) — test: `src/server/heartbeat.test.ts` with
      `createGameServer({ port: 0, host: '127.0.0.1', heartbeatMs: 100 })` and real `ws` clients:
      a TV and two phones connect; phone 1 is created with `autoPong: false` (stops answering protocol pings, socket
      not closed – simulates a locked phone / lost Wi‑Fi); within 500 ms the TV receives `status {phones:1}` and
      phone 1's socket is closed by the server; the next phone that connects gets number 1 (freed); phone 2 (normal
      client) stays connected across at least 5 heartbeat rounds and the TV count does not drop; `close()` stops the
      interval (no timer leak: Vitest exits, test asserts `close()` resolves and no further pings arrive).
      Code: `heartbeat.ts`, wired into `gameServer.ts` (`heartbeatMs` option, default 5000).
      Commit `feat(001): server heartbeat drops silently disconnected clients`.
- [x] 8. **Entry point `main.ts`** (45 min) — test: `src/server/main.test.ts` spawns
      `process.execPath` with `['--import', 'tsx', 'src/server/main.ts']` (cross-platform, no shell):
      (a) with a port occupied by a `net` server in the test and `PORT=<that port>` → exit code 1 within 10 s and
      stderr contains the busy-port message; (b) with a free `PORT` in dev mode → stdout contains a "listening" line
      with the port, then the process is killed. Code: `main.ts` (`parseConfig(process.argv, process.env)`,
      `distDir` resolved with `fileURLToPath(new URL('../../dist', import.meta.url))` in `--prod`, readable error when
      `dist/` is missing, banner from `os.networkInterfaces()` in `--prod`), `vite.config.ts` proxy target
      `ws://127.0.0.1:3000`. Manual check: `npm run start` prints the addresses (criterion 2).
      Commit `feat(001): server entry point with port config and readable startup errors`.

### Clients

- [x] 9. **Shared client connection with reconnect** (60 min) — tests in `src/client/common/`:
      `backoff.test.ts` (0 → 500, 1 → 1000, 2 → 2000, 3 → 3000, 10 → 3000);
      `wsUrl.test.ts` (`http://192.168.1.5:5173` + `phone` → `ws://192.168.1.5:5173/ws?role=phone`; `https:` → `wss:`);
      `connection.test.ts` with a fake socket factory (records created sockets, test triggers open/close/message) and
      `vi.useFakeTimers()`: initial status `connecting`; open → `connected`; close → `disconnected` immediately;
      retries after 500, 1000, 2000, 3000, 3000 ms; status stays `disconnected` during retries; open after retry →
      `connected` and backoff resets; valid messages go to `onMessage` via `parseServerMessage`, invalid ones are
      dropped; `send()` while disconnected returns `false`; `close()` stops retrying.
      Code: `backoff.ts`, `wsUrl.ts`, `connection.ts` (depends only on a minimal `SocketLike` interface, timers
      injected, default `globalThis.setTimeout`).
      Commit `feat(001): reconnecting client connection with backoff`.
- [x] 10. **Reconnect against the real server** (30 min) — test: `tests/integration/reconnect.test.ts` starts
      `createGameServer({ port: 0 })`, creates a connection with `createSocket: (url) => new WebSocket(url)` from `ws`
      (real timers): `connected`; `server.close()` → `disconnected` within 3 s; `createGameServer({ port: samePort })`
      → `connected` again within 5 s without creating a new connection object; a phone connection receives a new
      `welcome` after reconnect (criterion 7).
      Commit `test(001): client reconnects after a server restart`.
- [x] 11. **Strings and palette** (30 min) — tests: `src/client/tv/strings.test.ts` and
      `src/client/phone/strings.test.ts` assert both languages have the same keys (runtime, in addition to the type),
      every string value is non-empty after trim, every function returns a non-empty string containing its numeric
      argument, and PL ≠ EN for at least the title (guards against copy-paste). Strings: title, connecting,
      connected, disconnected, reconnecting, phones counter, ping notice (TV); status texts, phone label, Ping button,
      RTT line, page title (phone). Code: both `strings.ts`, `src/client/common/palette.ts`.
      Commit `feat(001): pl/en strings for tv and phone`.
- [x] 12. **Phone page** (60 min) — test: `src/client/phone/phoneModel.test.ts`: initial model `connecting`, no number,
      button disabled; status `connected` enables, `disconnected` disables and keeps the last RTT;
      `welcome {phoneNumber:2}` sets the label number; `recordPing(model, id, sentAt)` then `pong {id}` at `now`
      → `lastRttMs = round(now − sentAt)` and the pending entry is removed; unknown `pong` id is ignored;
      reconnect clears pending pings. Code: `phoneModel.ts`, `index.html`, `styles.css`, `main.ts` (render model to DOM
      with `data-testid="phone-status" | "phone-label" | "ping-button" | "phone-rtt"`, ids increment, RTT via
      `performance.now()`). Manual: `npm run dev`, open `/phone/` on the laptop and on a real phone.
      Commit `feat(001): phone page with ping and round-trip time`.
- [x] 13. **TV page (Phaser 4)** (60 min) — test: `src/client/tv/tvModel.test.ts`: initial `connecting`, 0 phones;
      `status {phones:3}` → 3; `pinged {phoneNumber:2}` at `t` → notice for phone 2 visible until `t + 2000`;
      a later `pinged {phoneNumber:1}` replaces it and restarts the timer; `visibleNotice(model, now)` returns
      `null` after expiry; `disconnected` keeps the last phone count but the UI shows it as stale (or hides it – decide
      in code, covered by the test). Code: `tvModel.ts`, `index.html` (body margin 0, full-window container, hidden
      `aria-live` mirror with `data-testid="tv-status" | "tv-phones" | "tv-notice"`), `ConnectionTestScene.ts`
      (title, status, counter, gold notice), `main.ts` (`width: 1280, height: 720, scale: { mode: Phaser.Scale.FIT,
  autoCenter: Phaser.Scale.CENTER_BOTH }`, background from palette). Manual: `npm run dev`, TV and phone at
      `localhost:5173` both show connected, ping works (criterion 1); `npm run start` and `http://localhost:3000/`
      lands on `/tv/` (criterion 3, browser side).
      Commit `feat(001): tv connection-test scene in phaser 4`.

### E2E

- [x] 14. **Ping scenario: 1 TV + 2 phones** (60 min) — test: `tests/e2e/ping.spec.ts` (one browser, three contexts:
      TV 1280×720, two phones with `devices['Pixel 7']`): TV `tv-status` shows the Polish "connected" text; phones show
      "Telefon 1" and "Telefon 2"; TV `tv-phones` shows 2; phone 1 taps Ping → within 1 s `tv-notice` contains
      phone 1's notice and `phone-rtt` on phone 1 matches `/\d+ ms/`; phone 2's `phone-rtt` and label are unchanged
      (snapshot of `textContent` before/after); phone 2's context closes → TV shows 1 within 1 s;
      `page.goto('/')` from the TV context ends on `/tv/`. Code: `playwright.config.ts` (E2E port via
      `webServer.env.PORT`, matching `baseURL`, `reuseExistingServer: !process.env.CI`).
      Commit `test(001): e2e ping with one tv and two phones`.
- [x] 15. **TV scaling** (30 min) — test: `tests/e2e/tv-scale.spec.ts`: at viewport 1280×720 the canvas bounding box is
      1280×720; at 1920×1080 it is 1920×1080; at 1000×1000 it is 1000×562.5 (±1 px) and vertically centered; the
      canvas internal size stays 1280×720 (`canvas.width/height`) in all cases.
      Commit `test(001): e2e tv canvas scales to fit at 16:9`.

### Documents

- [x] 16. **Docs** (45 min) — test: `npm run check` + `npm run test:e2e` green; `prettier --check` on changed docs.
      `PROTOCOL.md`: section "v0 skeleton (S-01)" with `ping`, `welcome {phoneNumber}`, `pong`, `error`
      (`code: "badMessage"`), `status`, `pinged`, the `v: 0` rule, close code 1008 for a bad role, 4 KiB max payload,
      the heartbeat (protocol-level `ws` ping every 5 s, silent sockets terminated), and a note that `status`/`pinged` are replaced in S-02. `README.md`: replace the status line and add
      "How to run" (dev vs `npm run start`, which URL on the TV and on phones, `/` redirect, Windows firewall dialog –
      allow on private networks, guest Wi‑Fi client isolation, what to do when port 3000 is busy, `PORT`).
      `ARCHITECTURE.md`: `src/client/common` row; "Running" no longer claims the browser opens (S-12).
      Module READMEs and backlog entry (S-01 → In progress, link to the plan).
      Commit `docs(001): protocol v0 skeleton and how to run`.

Total estimate: about 12.5 hours.

### Review fixes (after `docs/reviews/001-project-skeleton.md`, scope agreed with Bartosz on 2026-12-18)

- [x] 17. **B1: oversized or malformed frame must not crash the server** (20 min) — test in `src/server/ws.test.ts`:
      a phone sends `'x'.repeat(5000)` → its socket is closed with code 1009, the TV gets `status {phones:0}`, a new
      phone still gets `welcome`. Code: `ws.on('error', …)` in `onConnection`; `PROTOCOL.md` documents 1009.
      Commit `fix(001): websocket frame errors no longer crash the server`.
- [x] 18. **Malformed upgrade URL** (15 min, review S1) — test in `ws.test.ts`: a raw TCP upgrade request with target
      `http://[/ws` is refused and the server still accepts a valid TV. Code: `try/catch` around `new URL` in the
      `upgrade` handler. Commit `fix(001): malformed upgrade request is refused instead of crashing`.
- [x] 19. **Trailing-slash redirect stays on this host** (20 min, review S2) — tests in `http.test.ts`: `GET //tv` →
      `301 Location: /tv/`; a non-ASCII directory path does not answer 500. Code: location built from the normalised
      path relative to `distDir`. Commit `fix(001): trailing-slash redirect cannot point to another host`.
- [x] 20. **Traversal test proves the guard** (15 min, review S3) — `http.test.ts` puts `secret.txt` next to `dist/`
      and requests it through `..%2f`, `..%5c` and `%2e%2e/` → 404. Commit `test(001): traversal test reaches a real file`.
- [x] 21. **Separator in strings, docs** (15 min, review S5 part, S9) — `tvTexts.test.ts` expects one combined
      "disconnected – reconnecting…" text; the TV `strings.ts` (PL/EN) holds it as `disconnected` and the separate
      `reconnecting` key is removed; `ARCHITECTURE.md` TV row lists `common`.
      Commit `fix(001): reconnecting text comes from strings.ts`.
- [x] 22. **Second review N1, N2** (10 min) — `http.test.ts`: `GET /tv%2f..` (resolves to the `dist` root) → 301
      `Location: /`, not `//`; the `%2e%2e/` case is dropped because `fetch` normalizes it before sending, so it never
      reached the guard. Commit `fix(001): redirect to the dist root is /, not //`.

Not done on purpose (Bartosz): test helpers stay where they are (S6); the phone keeps its last number while
disconnected until S-06 (S8). S7 and S10 are accepted as they are.

## Deviations from the plan

- `src/client/tv/tvTexts.ts` (+ test) added: the TV texts are computed once and used by both the Phaser scene and
  the DOM mirror.
- `src/client/common/stringsTesting.ts` added: shared completeness check for both `strings.ts` files.
- `connection.ts` uses the global timers and its tests use `vi.useFakeTimers()` instead of injected timers – same
  coverage, less wiring.
- `tv-scale.spec.ts` allows 2 px (not 1 px) difference between the top and bottom gaps: Phaser rounds the margin.
- Step 10 (`reconnect.test.ts`) passed on first run because step 9 had already implemented the logic; it is a
  confirmation test, not test-first.
- Build hygiene outside the plan: `chunkSizeWarningLimit: 2000` and `import.meta.dirname` in `vite.config.ts`.

## Traceability

| Criterion                                       | Covered by                                                                                                                             |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 1. `npm run dev`, both pages "connected"        | step 13 manual check; step 14 E2E smoke (runs on `npm run start`, same client code); playtest                                          |
| 2. `npm run start` builds, 0.0.0.0:3000, banner | step 3 `config.test.ts` (defaults), `lanAddresses.test.ts` (banner); step 8 `main.test.ts`; step 14 E2E uses `npm run start`; playtest |
| 3. `/` → `/tv/` loopback, `/phone/` otherwise   | step 3 `loopback.test.ts`; step 4 `http.test.ts` (real request + injected non-loopback address); step 14 E2E redirect                  |
| 4. Ping → TV notice ≤ 1 s, RTT on phone         | step 6 `ws.test.ts`; steps 12–13 model tests; step 14 E2E                                                                              |
| 5. Phone 2 unaffected by phone 1's ping         | step 6 `ws.test.ts` (silence window); step 14 E2E                                                                                      |
| 6. TV phone count ≤ 1 s                         | step 5 `ws.test.ts`; step 13 `tvModel.test.ts`; step 14 E2E                                                                            |
| 7. Disconnected ≤ 3 s, auto reconnect           | step 9 `connection.test.ts`; step 10 `reconnect.test.ts`; playtest (Wi‑Fi off/on, server restart)                                      |
| 8. Bad messages → `badMessage`, socket open     | step 2 `protocol.test.ts`; step 6 `ws.test.ts`                                                                                         |
| 9. Missing/unknown role → closed with reason    | step 5 `ws.test.ts`                                                                                                                    |
| 10. Canvas FIT 16:9                             | step 15 `tv-scale.spec.ts`; playtest on the TV                                                                                         |
| 11. Real laptop + real phone                    | playtest only (`/playtest 001`)                                                                                                        |
| 12. `check` + `test:e2e` green, shared purity   | step 1 `module-boundaries.test.ts` + lint rule; every step ends green; step 16 runs both                                               |
| 13. Strings PL + EN, none hardcoded             | step 11 `strings.test.ts` (both clients); `<title>` from strings (steps 12–13); review                                                 |
| 14. Silent drop → removed from count ≤ 10 s     | step 7 `heartbeat.test.ts`; playtest (lock a phone / turn Wi‑Fi off, watch the TV count)                                               |

## Risks and questions

### Risks

- **Phaser 4 API novelty.** Import style (`import * as Phaser from 'phaser'` vs default), `Scale.FIT` /
  `CENTER_BOTH` names and Text API may differ from Phaser 3 examples. Mitigation: step 13 starts by rendering one text
  in a bare scene and checking the Phaser 4 docs/types in `node_modules/phaser/types`; scaling is proved by step 15.
- **Vite 8 (Rolldown) config.** `build.rollupOptions` may be deprecated in favor of `rolldownOptions`, and
  `__dirname` in an ESM config relies on Vite's config bundling. Mitigation: step 8/13 runs `npm run build` and
  fixes warnings; if a config key must change, it is a small edit in `vite.config.ts`, not a structural change.
- **Vitest 5 / TypeScript 6.** Possible config or type changes (`vi.useFakeTimers` options, `exactOptionalPropertyTypes`
  with `ws` types, `setTimeout` return type DOM vs Node). Mitigation: type timers as `ReturnType<typeof setTimeout>`
  and keep the timer interface injected.
- **Windows paths.** Static serving must normalize `\` and `/`, decode URLs once and check the resolved path stays
  inside `distDir` (`path.relative` not starting with `..`); `main.test.ts` must spawn `process.execPath` (no `npx`,
  no shell) so it works on Windows and Linux CI.
- **Port 3000 occupied during E2E.** A running `npm run dev` holds 3000 (WebSocket only, `/tv/` is 404), so
  `reuseExistingServer` would not reuse it and `npm run start` would fail with the busy-port message. Mitigation:
  E2E on its own port (Q3).
- **`localhost` → `::1`.** The server listens on IPv4 `0.0.0.0`; Vite proxy is pointed at `127.0.0.1`; browsers fall
  back to IPv4 automatically. Tests use `127.0.0.1` explicitly.
- **Restarting on the same port in `reconnect.test.ts`.** Usually fine (listening sockets are released on close),
  but may be flaky on some systems. Mitigation: `close()` awaits full shutdown; retry `listen` once on `EADDRINUSE`
  inside the test helper only.
- **Silent drops (Wi‑Fi loss, locked iPhone).** Solved on the server by the heartbeat (step 7). Remaining risk: the
  phone itself may not notice the drop for a while (browsers do not expose protocol pings); it reconnects as soon as
  the browser reports the close. A locked phone that comes back gets a new number until S-06.
- **Heartbeat test timing.** 100 ms intervals on a loaded CI machine could be flaky. Mitigation: assertions use
  generous timeouts (≤ 1 s) rather than exact timings.
- **Virtual network adapters** (Hyper-V, WSL, VirtualBox, VPN) will appear in the banner as extra LAN IPs. Acceptable
  for S-01; S-12 can filter or rank them.
- **Spawned-process tests are slower** (~1–2 s each with `tsx`). Kept to two cases.

### Questions for Bartosz

Resolved on 2026-12-18:

- [x] **Q1.** `src/client/common/` for code shared by the TV and the phone, recorded in `ARCHITECTURE.md`, no ADR.
- [x] **Q2.** Console output, `error.message` and close reasons in English (not player-facing).
- [x] **Q3.** E2E runs `npm run start` on a dedicated port (e.g. 3100) via `PORT`.
- [x] **Q4.** Heartbeat **added in S-01**: server-side `ws` ping/terminate, integration test that a silently dropped
      phone disappears from the count (step 7, spec criterion 14).
- [x] **Q5.** E2E stays local; CI runs `npm run check` only.
- [x] **Q6.** `ARCHITECTURE.md` updated in step 16 to match the spec (no auto-open until S-12).

## ADR

Needed? **No.** No new dependencies (everything used is already in `package.json`: `phaser`, `ws`, `vite`, `vitest`,
`@playwright/test`, `tsx`, `concurrently`; `qrcode` is not used until S-02). The protocol messages follow the existing
rules of `PROTOCOL.md` (ADR 0002/0003). The only structural addition is `src/client/common/` (Q1) – if Bartosz
considers it a structural change, an ADR step "0005. Shared client code in `src/client/common`" is inserted before
step 1.
