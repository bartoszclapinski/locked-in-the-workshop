# Locked in the Workshop 🎄

A cooperative Christmas escape room set in Santa's workshop. The TV shows an isometric room,
and 2–6 people control elves from their phones. Every phone sees something different, so you have to talk.

The game itself is in Polish (in-game title: „Zamknięci w Warsztacie”); the code and docs are in English.

> Status: **docs and configuration are ready, there is no game code yet.** The first step is story S-01.

## Getting started

1. Install Node 22.13+ (https://nodejs.org) and Git.
2. Clone the repository and install dependencies:
   ```bash
   npm install
   npm run check                      # should be green (no tests yet is fine)
   npx playwright install chromium    # browser for E2E tests
   ```
3. Start Claude Code in this folder: `claude`
4. First commands in Claude Code:
   ```
   /status
   /spec S-01
   ```
   Then: approve the spec → `/plan 001` → approve the plan → `/implement 001` → `/review 001`.

CI in `.github/workflows/ci.yml` runs `npm run check` on every push.

## How it works (AI SDLC)

```
Backlog ─► /spec ─🚦─► /plan ─🚦─► /implement ─► /review ─🚦─► /playtest ─🚦─► Done
```

🚦 = Bartosz's decision. Details: [docs/sdlc/WORKFLOW.md](docs/sdlc/WORKFLOW.md).

| Claude Code command | What it does                                 |
| ------------------- | -------------------------------------------- |
| `/status`           | backlog state and the next step              |
| `/spec S-NN`        | story specification                          |
| `/plan NNN`         | technical plan (agent `architect`)           |
| `/implement NNN`    | step-by-step implementation with tests       |
| `/review NNN`       | independent review (agent `reviewer`)        |
| `/playtest NNN`     | family playtest scenario / recording results |
| `/adr title`        | new architectural decision                   |

## Repository map

| Path                                                             | What is there                                           |
| ---------------------------------------------------------------- | ------------------------------------------------------- |
| `CLAUDE.md`                                                      | instructions for Claude Code (read automatically)       |
| `.claude/`                                                       | settings, commands (skills), agents, formatting hook    |
| `docs/product/`                                                  | vision and GDD                                          |
| `docs/design/`                                                   | visual design (open `.dc.html` in a browser), read-only |
| `docs/architecture/`                                             | architecture, protocol, ADRs                            |
| `docs/sdlc/`                                                     | workflow, Definition of Done, review checklist          |
| `docs/backlog/`                                                  | backlog with milestones                                 |
| `docs/specs/`, `docs/plans/`, `docs/reviews/`, `docs/playtests/` | artifacts of each phase                                 |
| `src/shared/`                                                    | game logic (pure functions)                             |
| `src/server/`                                                    | Node + WebSocket server                                 |
| `src/client/tv/`, `src/client/phone/`                            | TV (Phaser 4) and phone                                 |
| `content/rooms/`                                                 | rooms as JSON                                           |
| `assets/`                                                        | graphics and sound                                      |
| `tests/e2e/`                                                     | Playwright tests                                        |

## Family night (once the game is ready)

1. Laptop and phones on the same Wi‑Fi (not the guest network). Laptop → HDMI → TV.
2. `npm run start` – open `/tv/` on the TV in full screen (F11).
3. Phones scan the QR code on the screen and pick their elves.
