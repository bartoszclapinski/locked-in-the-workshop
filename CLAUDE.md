# CLAUDE.md – Locked in the Workshop

Instructions for Claude Code in this repository. Read them at the start of every session.

## Language

- **Everything in the repository is in English**: code, comments, identifiers, docs, specs, plans, reviews,
  commit messages, README files, skills and agent definitions.
- **Conversation with Bartosz is in Polish.** Reply in Polish in chat, but write files in English.
- **Exception – the game itself is bilingual: Polish and English.** Everything a player sees or hears
  (UI strings, room texts, hints) exists in both languages, and neither may be missing. Player-facing text
  lives only in `content/` and `src/client/**/strings.ts`, never hardcoded in logic or rendering code.
  Polish is the primary language (the first players are a Polish family); in-game names are in the GDD glossary.
- `docs/design/` is a read-only copy of the visual design and stays as it is (Polish).

## What the project is

A cooperative, family escape room game for Christmas. The TV shows Santa's workshop in isometric view,
and 2–6 players control elves with their phones (D-pad, Action, Magnifier).
Every phone shows private information, so players have to talk to each other.
The players are a family with children; the game runs at home on a laptop connected to the TV.

- Vision and rules: `docs/product/VISION.md`, `docs/product/GDD.md`
- Visual design (source of truth for the look): `docs/design/` – see `docs/design/README.md`
- Architecture: `docs/architecture/ARCHITECTURE.md`, protocol: `docs/architecture/PROTOCOL.md`
- Decisions: `docs/architecture/adr/`
- Backlog: `docs/backlog/BACKLOG.md`

## Workflow (AI SDLC) – MANDATORY

Full description: `docs/sdlc/WORKFLOW.md`. Summary:

1. **Spec** (`/spec`) → `docs/specs/NNN-name.md`. Bartosz approves it (status `Approved`).
2. **Plan** (`/plan`) → `docs/plans/NNN-name.md`. Bartosz approves it.
3. **Implementation** (`/implement`) – only according to the approved plan, on branch `feat/NNN-name`, test first.
4. **Review** (`/review`) → `docs/reviews/NNN-name.md` (agent `reviewer`).
5. **Playtest** (`/playtest`) → `docs/playtests/` – playing on a real TV with real phones.
6. **Done** – the Definition of Done from `docs/sdlc/WORKFLOW.md` is met and the backlog entry is updated.

Hard rules:

- **Do not write game code without an approved spec and plan.** If a request has no spec,
  suggest `/spec` instead of guessing.
- Do not change scope silently. If the plan turns out to be wrong, stop, update the plan and ask.
- An architectural decision (new library, protocol change, structural change) = a new ADR (`/adr`).
- Do not push, merge or publish anything without an explicit request from Bartosz.
- After each plan step: tick it off in the plan file and make a small commit.
- **Exception: night mode.** When the prompt starts with `NIGHT MODE` (sent by `scripts/night-run.ps1`), follow the
  "Night mode" section of `docs/sdlc/WORKFLOW.md`: you approve your own gates and log every decision for Bartosz.
  Without that prompt, night mode does not exist.

## Stack

- TypeScript (strict), Node 22+, npm
- TV: Phaser 4 (isometric rendering), built with Vite
- Phone: plain TypeScript + DOM/CSS (no framework), built with Vite
- Server: Node + `ws` (WebSocket), run with `tsx`, holds the game state
- Tests: Vitest (logic), Playwright (E2E: TV + several phones)
- Lint/format: ESLint (typescript-eslint) + Prettier

## Commands

```bash
npm install          # install
npm run dev          # server + Vite in dev mode (TV: /tv/, phone: /phone/)
npm run test         # unit tests (Vitest)
npm run test:e2e     # E2E tests (Playwright)
npm run typecheck    # tsc --noEmit
npm run lint         # ESLint
npm run check        # lint + typecheck + test – run before every commit
npm run release      # packages for players in release/
npm run start        # "family night" mode: build + server on the home network
```

## Architecture in three sentences

The server is the single source of truth: it holds the `GameState` and accepts actions from phones.
All game logic is pure functions in `src/shared/` (`reduce(state, action)` and `viewFor(state, playerId)`),
so it is tested without the network and without Phaser. The TV and phones only display the views they get from the server.

```
src/shared/        pure logic: grid, isometry, rooms, puzzles, protocol (types)   ← no I/O
src/server/        HTTP + WebSocket, sessions, lobby, state saving                ← uses shared
src/client/tv/     Phaser 4: Lobby, Room, Route, Finale scenes                    ← render only
src/client/phone/  phone screens: join, elf choice, pad, magnifier, keypad, lever
content/rooms/     rooms as JSON (tiles, objects, conditions, effects)
assets/            graphics and sound
tests/e2e/         Playwright
```

## Code conventions

- Code, identifiers and comments in English; player-facing text in Polish and English (in `content/` files and `src/client/**/strings.ts`).
- `src/shared/` imports nothing from `server/`, `client/`, Node APIs or Phaser. Enforce this.
- State is immutable: `reduce` returns a new object. Randomness only through a passed-in seed (testability).
- Every network message has a type in `src/shared/protocol.ts` and is validated on the server.
- A new puzzle = data in JSON + possibly a new effect/condition type in `src/shared/rooms/`. Do not hardcode rooms in code.
- Small files with a single responsibility. No dead code and no commented-out blocks.
- Commits: Conventional Commits in English (`feat:`, `fix:`, `test:`, `docs:`, `refactor:`, `chore:`),
  with the spec number, e.g. `feat(007): magnifier shows the note`.

## Tests

- Logic in `src/shared/` – unit tests next to the file (`*.test.ts`), written before the code.
- Every puzzle has a "playthrough" test: a sequence of actions from room start to room completion.
- Protocol or server change – an integration test with a real WebSocket.
- Player-visible feature – a Playwright scenario (1 TV + at least 2 phones).
- Never disable or skip a test to make the build green.

## Look

Take the look from `docs/design/` (open the `.dc.html` files in a browser). Colors, fonts (Fredoka, Rubik),
phone and TV screen layouts are there. The TV is designed at 1280×720 and scaled to 1080p.
Tiles are 72 px in small rooms and 44 px on the large 30×20 map.

## Don'ts

- Do not add frameworks (React, Vue etc.) or a physics engine – movement is tile-based.
- Do not assume internet access during play – everything works on the home Wi‑Fi.
- Do not store personal data; player names live only in server memory and in `saves/`.
