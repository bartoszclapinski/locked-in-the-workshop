# Review 005: Isometric room on the TV (S-04)

- Spec: `docs/specs/005-isometric-room.md`
- Plan: `docs/plans/005-isometric-room.md`
- Branch: `night/2026-12-18` (diff `6adf225..77d2ac8`)
- Reviewer: agent `reviewer` (read-only); the main session ran the checks and looked at the rendered TV
- Date: 2026-12-19

## Verdict: ✅ done, ready for the playtest

No blocking issues. The real TV, the view from the sofa and the children's reactions are left to the playtest.

## Results

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 50 files / 671 tests passed.
- `npm run test:e2e`: ✅ green – 22 tests passed (Chromium, `npm run start` on port 3100).
- Rendered TV (main session, Chromium, production build, 1280×720): 6 players with names of 11–12 letters, in both languages,
  connected and after the server was stopped. No text leaves its pill; the strip, the room, the status and the language label do
  not overlap. Tiny covers the lower part of the Strongman, and both can be recognized.

## Acceptance criteria

Short names: **EC** = `src/server/elfChoice.test.ts` (real WebSocket), **E2E** = `tests/e2e/room.spec.ts`,
**GS** = `src/shared/game/gameState.test.ts`, **RT** = `content/rooms/rooms.test.ts`, **ISO** = `src/shared/iso/iso.test.ts`,
**SL** = `src/client/tv/stripLayout.test.ts`.

| #   | Criterion                          | Test(s)                                                                               | Met?                                                                       |
| --- | ---------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| 1   | Room within 1 s after Start        | EC "opens the game for %i players" (2 and 6), E2E "start opens the room…"             | Yes                                                                        |
| 2   | Starting tiles, any joining order  | RT "has the size and the starting tiles…", GS "does not depend on the joining order"  | Yes                                                                        |
| 3   | Same pixels as in the design       | ISO "is the pixel from the design for %s", `roomShapes.test.ts`                       | Yes                                                                        |
| 4   | Drawing order                      | ISO "is the same for every order of the six elves"                                    | Yes                                                                        |
| 5   | Tiny in front of the Strongman     | E2E "start opens the room…" (pixels of the hat), screenshots                          | Yes; whether children see both: playtest                                   |
| 6   | Player strip                       | E2E "the strip under the room…", SL                                                   | Yes – the texts on the canvas were only checked by eye, see N1             |
| 7   | 6 players with 12-character names  | SL "fits six of the widest pills…", "makes a long name smaller…", screenshots         | Yes on this laptop; very wide names end with "…" (plan Q3); TV: playtest   |
| 8   | `L` changes only the skill names   | E2E, step "L changes the skill names…"                                                | Yes                                                                        |
| 9   | A player leaves                    | GS "removes the elf of a player who leaves…", EC "keeps the tiles…", E2E              | Yes                                                                        |
| 10  | Everybody leaves, then a new start | GS "ends with the last player…", EC "goes back to the lobby…", "puts the elves…", E2E | Yes                                                                        |
| 11  | TV reloaded or opened later        | EC "gets the game after start", `tvView.test.ts`, E2E step "a reloaded tv…"           | Yes                                                                        |
| 12  | Connection lost                    | `roomView.test.ts` "keeps the room under the status message…", screenshots            | Yes                                                                        |
| 13  | Wrong room file                    | `room.test.ts`, `roomFile.test.ts`                                                    | Yes – the exit of the server was confirmed by reading `src/server/main.ts` |
| 14  | All files in `content/rooms/`      | RT "%s is a valid room"                                                               | Yes                                                                        |

## Blocking issues

None.

## Suggestions (non-blocking)

- **N1. No test notices missing texts in the strip on the canvas** – `tests/e2e/room.spec.ts:57`. Names and skills are checked only in
  the hidden DOM mirror, and on the canvas only the circles are counted. If the `addText` calls in `RoomScene.drawStrip` were
  removed, the tests would stay green and the TV would show pills without names. Fix: also count the pixels of `palette.cream`
  (name) and `palette.soft` (skill) in the strip.
- **N2. Text of 20 px on the TV** – `src/client/tv/stripLayout.ts:20`. Skills are always 20 px and long names shrink to 20 px, while
  the checklist asks for at least 24 px. The approved spec allows it, so it is not a defect, but the plan calls 20 px "the smallest size
  readable from the sofa" without mentioning the checklist. Fix: Bartosz decides after looking at the TV from the sofa.
- **N3. A trap for S-06: changes are found by the number of elves** – `src/shared/game/gameState.ts:25`. Correct today, because after
  Start players can only leave. When S-06 lets a player return, their elf has no tile, and `viewForTv` would leave the player out
  without an error. Fix in S-06: compare the elf ids and give a returning elf a defined tile.
- **N4. The same helper three times** – `tests/e2e/elf-choice.spec.ts:140` and `tests/e2e/language.spec.ts:143` keep a local `picture()`
  next to the new shared one in `tests/e2e/pages.ts:146`. Fix: use the shared one.

## Checklist

- Passed: nothing outside the scope, plan ticked off with deviations described, purity of `src/shared/`, no rules in the clients, no
  private data in `tvView` (`startTiles` stays on the server), `PROTOCOL.md` matches the code, room in `content/rooms/`, no new
  dependency, no skipped tests, no hardcoded player-facing text.
- Failed, accepted by the spec: text of at least 24 px on the TV (N2).
- Does not apply: phone buttons, the "not for you" message.
- Not verified: text widths in the system font of another laptop, the exact conversion of the colors from the design, and the exit of the
  server with a broken room file (tried by hand in the implementation, not repeated here).

## To check in the playtest

1. Names and skills in the strip from the sofa (N2).
2. Does every child find their elf by the color, without a name above it? Yellow and orange on the wooden floor especially.
3. Tiny right in front of the Strongman: do the children see both?
