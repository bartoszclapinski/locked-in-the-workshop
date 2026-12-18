# Review checklist

## Compliance

- [ ] Every acceptance criterion from the spec has a test and is met
- [ ] Nothing outside the spec's scope (no "while I was at it")
- [ ] Plan ticked off, deviations described

## Architecture

- [ ] `src/shared/` has no imports from `server/`, `client/`, Node APIs, Phaser
- [ ] Game rules only in `reduce`/`viewFor*`, clients do not compute rules
- [ ] `TvView` contains no private information
- [ ] New messages described in `PROTOCOL.md` and validated on the server
- [ ] Rooms in `content/rooms/`, not in code

## Quality

- [ ] Tests check behavior, not implementation; no test is skipped
- [ ] Randomness through a seed, time through `tick` (deterministic tests)
- [ ] Handling of a phone disconnect and rejoin
- [ ] No dead code, `console.log` only in the server logger
- [ ] Code, comments and docs in English

## Player

- [ ] Player-facing texts exist in Polish and English, short, understandable for a 7-year-old
- [ ] No player-facing text hardcoded outside `content/` and `src/client/**/strings.ts`
- [ ] Phone buttons at least 56 px, usable with one thumb
- [ ] TV elements readable from the sofa (text at least 24 px at 1280×720)
- [ ] The "not for you" message says who can help
