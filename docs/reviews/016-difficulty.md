# Review 016: Difficulty – Easy, Normal, Hard (S-33)

- Spec: `docs/specs/016-difficulty.md`
- Plan: `docs/plans/016-difficulty.md`
- Branch: `night/2026-12-19`, diff `e0a5bf4..531fbfa`
- Reviewer: agent `reviewer` (read-only); the main session ran the full checks
- Date: 2026-12-19

## Verdict: ✅ no blocking issues

Ready for the playtest, but not `Done`: criterion 29 needs Bartosz and the family.

## Results

On `531fbfa`, the reviewed code:

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 94 files / 2469 tests passed.
- `npm run test:e2e`: ✅ 102 of 102 passed (Chromium, one full run, 12 minutes).

After the small fixes N1–N4 below:

- `npm run check`: ✅ green, 2470 tests.
- E2E: only `difficulty`, `card-layout` and `lobby` were repeated, 15 of 15 passed. The full suite was not repeated; the only game code that changed is one line of the phone lobby.

Everything ran on the desktop. Nothing ran on the laptop, the TV or real phones.

## Acceptance criteria

"Yes" means: the code does it and a test asserts it, unless the note says otherwise. Criteria are numbered as in the [spec](../specs/016-difficulty.md).

Short names: **SRV** = `src/server/levels.test.ts`, **ROOM** = `content/rooms/packing-room-v1.levels.test.ts`, **ENG** = `src/shared/rooms/levels.test.ts`,
**FILE** = `src/server/adventureFile.test.ts`, **RED** = `src/shared/lobby/reduceLobby.test.ts`, **LOB** = `src/shared/lobby/lobby.test.ts`,
**CARD** = `tests/e2e/card-layout.spec.ts`, **E2E** = `tests/e2e/difficulty.spec.ts`.

| #   | Test(s)                                                      | Met?                                                                      |
| --- | ------------------------------------------------------------ | ------------------------------------------------------------------------- |
| 1   | `src/shared/lobby/views.test.ts`, CARD, E2E                  | Yes                                                                       |
| 2   | RED, SRV, E2E                                                | Yes                                                                       |
| 3   | RED, SRV                                                     | Yes                                                                       |
| 4   | RED, `src/shared/protocol.test.ts`, SRV                      | Yes                                                                       |
| 5   | LOB, RED, E2E                                                | Yes                                                                       |
| 6   | SRV                                                          | Yes                                                                       |
| 7   | LOB, SRV, E2E                                                | Yes (see N4)                                                              |
| 8   | LOB, SRV                                                     | Yes, from the lobby and from the game                                     |
| 9   | SRV                                                          | Yes, on each level                                                        |
| 10  | SRV, E2E                                                     | Yes                                                                       |
| 11  | FILE, SRV                                                    | Yes                                                                       |
| 12  | SRV                                                          | Yes                                                                       |
| 13  | SRV                                                          | Yes; `welcome` is left out of the search                                  |
| 14  | `content/rooms/packing-room-v1.test.ts`                      | Yes; only helpers moved, the expected texts, digits and code are the same |
| 15  | ROOM                                                         | Yes, three levels with 6 and with 2 players                               |
| 16  | ROOM                                                         | Yes                                                                       |
| 17  | ROOM                                                         | Yes, with the logged reading that „Latarka UV” stays for Green            |
| 18  | ROOM                                                         | Yes                                                                       |
| 19  | ROOM                                                         | Yes                                                                       |
| 20  | `content/rooms/rooms.test.ts`                                | Yes, every room on every level with all 57 choices of elves               |
| 21  | ROOM                                                         | Yes                                                                       |
| 22  | ENG                                                          | Yes                                                                       |
| 23  | ENG, `src/server/roomFile.test.ts`, FILE                     | Yes; that the process stops is checked by reading (see N5)                |
| 24  | ENG                                                          | Yes                                                                       |
| 25  | CARD                                                         | Yes, at 360×640                                                           |
| 26  | CARD                                                         | Yes: ✓, not only the color                                                |
| 27  | CARD                                                         | Yes                                                                       |
| 28  | `src/client/tv/lobbyView.test.ts`, `tests/e2e/lobby.spec.ts` | Yes; reading it from the sofa is for the playtest                         |
| 29  | –                                                            | **Open**, playtest                                                        |

## Blocking issues

None. The reviewer also checked the authority of the host, the end of the last seat during a game, what is sent to the TV and the phones,
and the clues against the codes 719, 4719 and 47196 in both languages, and found no bug.

## Suggestions (non-blocking)

- **N1. A copied text was not compared** – `content/rooms/packing-room-v1.json`, `levels.hard.crate`. The rule of the Strongman is a copy of Normal, but the text for
  "no room to push it" was asserted only on Normal, while `content/rooms/README.md` promises that a test finds a forgotten copy. **Fixed** after this review: ROOM compares the rule with Normal.
- **N2. The mark of the chosen level needed a newer browser** – `src/client/phone/main.ts`. The whole mark hangs on the attribute `aria-pressed`, which was set through the
  property `ariaPressed`. Older Firefox (before 119, from memory, not tested) does not copy it to the attribute, so the host would see no mark. **Fixed**: the attribute is set directly.
- **N3. `docs/architecture/ARCHITECTURE.md` was outdated**: `common` has the names of the levels, too. **Fixed**.
- **N4. The second game after a change of the level was not started in a test** – SRV, "is kept for the next game". The code was correct. **Fixed**: the test now starts the next game on Easy and counts the 3 digits of the safe.
- **N5. No test starts the real server with a mistake in `levels`** – `src/server/main.test.ts`. The errors are tested in the loader, and `main.ts` loads the adventures inside the
  `try` that stops the server. **Open**, small.

## Checklist, scope and deviations

- The [checklist](../sdlc/REVIEW_CHECKLIST.md) is met, except what only the playtest can show.
- `src/shared/` imports nothing from the server, the client, Node or Phaser. No test is skipped. Nothing outside the scope, and no deviation that the night log does not name.
- Saving does not exist yet (S-41), so a restart of the server gives Normal, as the spec says. S-41 has to save the level together with the game.
- Not checked: phones with less than 640 px of visible height (e.g. 360×640 with a browser bar), other fonts, the bottom edge of the real TV, and the mutation results in the night log.
