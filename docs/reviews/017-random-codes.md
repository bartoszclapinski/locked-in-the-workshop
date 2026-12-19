# Review 017: Random codes (S-34)

- Spec: `docs/specs/017-random-codes.md`
- Plan: `docs/plans/017-random-codes.md`
- Branch: `night/2026-12-19`, diff `dc3c84a..3af50c3`
- Reviewer: agent `reviewer` (read-only); the main session read the production code and ran the full checks
- Date: 2026-12-19

## Verdict: ✅ no blocking issues

Ready for the playtest, but not `Done`: criterion 22 needs Bartosz and the family.

## Results

On `3af50c3`, the reviewed code:

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 96 files / 3070 tests passed.
- `npm run test:e2e`: ✅ 102 of 102 passed (Chromium, one full run, 12.6 minutes).

After the small fixes S1–S3 below (`ab4e9d3`, only test files changed):

- `npm run check`: ✅ green, 97 files / 3072 tests.
- The three server test files concerned (`drawnCodes`, `main`, `seed`): 10 more runs, all green.
- E2E: only `close-up` was repeated, 6 of 6 passed.

Everything ran on the desktop. Nothing ran on the laptop, the TV or real phones.

## Acceptance criteria

"Yes" means: the code does it and a test asserts it. Criteria are numbered as in the [spec](../specs/017-random-codes.md).

Short names: **DRAW** = `src/shared/rooms/drawnCodes.test.ts`, **SRV** = `src/server/drawnCodes.test.ts`,
**ROOM** = `content/rooms/packing-room-v1.levels.test.ts`, **MAIN** = `src/server/main.test.ts`.

| #   | Test(s)                                                                                | Met?                                                        |
| --- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| 1   | DRAW, also with known codes                                                            | Yes                                                         |
| 2   | DRAW, ROOM                                                                             | Yes, 10 000 seeds on the real file                          |
| 3   | DRAW                                                                                   | Yes                                                         |
| 4   | SRV                                                                                    | Yes; the real random source only since the fix of S1        |
| 5   | SRV                                                                                    | Yes                                                         |
| 6   | ROOM                                                                                   | Yes, 3 levels × 20 seeds, digits read from the phone views  |
| 7   | ROOM                                                                                   | Yes                                                         |
| 8   | DRAW, `src/client/phone/keypad.test.ts`                                                | Yes                                                         |
| 9   | ROOM                                                                                   | Yes                                                         |
| 10  | SRV                                                                                    | Yes                                                         |
| 11  | `src/shared/game/nextRoom.test.ts`, SRV                                                | Yes                                                         |
| 12  | `src/server/levels.test.ts`, `src/server/skills.test.ts`, `src/server/inspect.test.ts` | Yes, every message to 6 phones and the TV on 3 levels       |
| 13  | MAIN                                                                                   | Yes, the real process and two games                         |
| 14  | DRAW                                                                                   | Yes                                                         |
| 15  | `src/shared/rooms/placedRoom.test.ts`, `src/server/adventure.test.ts`                  | Yes                                                         |
| 16  | DRAW, `src/server/roomFile.test.ts`                                                    | Yes, every mistake                                          |
| 17  | `content/rooms/rooms.test.ts`                                                          | Yes, all choices of elves, seeds 1–3                        |
| 18  | ROOM                                                                                   | Yes; the reviewer also read all texts with numbers          |
| 19  | ROOM                                                                                   | Yes                                                         |
| 20  | `tests/e2e/safe.spec.ts`                                                               | Yes                                                         |
| 21  | `tests/e2e/card-layout.spec.ts`                                                        | Yes, all ten digits on Hard, one on the other levels (plan) |
| 22  | –                                                                                      | **Open**, playtest                                          |
| 23  | MAIN, SRV                                                                              | Yes                                                         |
| 24  | `src/server/config.test.ts`, MAIN                                                      | Yes                                                         |

## Blocking issues

None. The seed is taken only when no game runs and the lobby has started, so a return, a lost seat or a change of the host cannot draw the codes again.

## Suggestions (non-blocking)

- **S1. No test played with the default random seed** – `src/server/seed.ts`. All test servers had a given seed, so a `randomSeed` that always returns the same number would have
  stayed green, and the family would get the same code every evening. The code was correct. **Fixed**: `seed.test.ts`, and a test in SRV that starts 12 servers without a given seed.
  Both fail when `randomSeed` returns a constant (tried and taken back). Still only read, not tested: `main.ts` passes no seed when `GAME_SEED` is missing.
- **S2. The new tests could fail by chance** – SRV (`playAgain`) and MAIN. Kuba said "ready" before the server had surely handled „Zagraj jeszcze raz” of Ola, and it would refuse that.
  Found by reading; it never happened in a run. **Fixed**: the tests wait until the phones are back in the lobby.
- **S3. The search for codes in the public pages is empty now** – `tests/e2e/close-up.spec.ts`. No room has a fixed code any more. Kept for later rooms; **fixed** with a comment that says so.
- **S4. The seed is 0 when a caller forgets it** – `src/shared/game/gameState.ts`, `gameAfterLobbyChange`. Both callers of today pass it and are tested, but the saving of S-41 could forget it
  without an error. **Open**: make the parameter required, at the latest in S-41; it touches many calls in tests.

## Checklist, scope and deviations

- The [checklist](../sdlc/REVIEW_CHECKLIST.md) is met, except what only the playtest can show.
- Nothing outside the scope, no new dependency, no change of the protocol. No test is skipped or deleted.
- One assertion was removed, as the plan and the log say: `close-up.spec.ts` no longer requires a fixed code in some room (S3).
- Expected digits in older tests now come from `codeIn`, which uses the same function as the server. Known codes in DRAW and the tests that read the digits from the phones make up for it.
- Steps 1 and 3 of the plan were not written test first; the night log says so.
- Not checked: the mutation results of the implementation in the night log.
