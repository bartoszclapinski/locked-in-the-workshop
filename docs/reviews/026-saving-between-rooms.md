# Review 026: Saving and resuming between rooms (S-41)

- Spec: `docs/specs/026-saving-between-rooms.md`
- Plan: `docs/plans/026-saving-between-rooms.md`
- Branch: `night/2026-12-20`, diff `8cb39ab..b629354`; S2 and S4 are fixed in the commit of this report
- Reviewer: agent `reviewer` (reading and three E2E files); the main session ran `npm run check` and fixed S2 and S4
- Date: 2026-12-20

## Verdict: ✅ no blocking issues

Criteria 1–29 are met. Criterion 30 is the playtest. S1 is worth a look there.

## Results

- `npm run check`: ✅ green on `b629354` and again with the fixes – lint and typecheck clean, Vitest 149 files / 5969 tests passed.
- `saving.spec.ts`, `card-layout.spec.ts`, `lobby.spec.ts`: ✅ 18 of 18 on `b629354`, no rerun needed.
- `language.spec.ts`, `saving.spec.ts`: ✅ 4 of 4 with the fix of S2.
- The rest of the E2E suite was not repeated. The night log of the implementation reports 133 tests, all green.

Everything ran in Chromium on the development computer.

## Acceptance criteria

**server** = `src/server/savedGame.test.ts`, **shared** = `src/shared/game/savedGame.test.ts`, **E2E** = `tests/e2e/saving.spec.ts`.

| #   | Test(s)                                                                                                          | Met?                                                                      |
| --- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 1   | server "is on the disk before anybody gets the result…"; `main.test.ts` "survives a process that is killed…"     | Yes                                                                       |
| 2   | shared "is what the next room needs, and nothing about the players"; server "has nothing about the players"      | Yes                                                                       |
| 3   | server "is gone after the last room…"                                                                            | Yes                                                                       |
| 4   | server "is never there in an adventure of one room"; shared "is not there after the last room…"                  | Yes                                                                       |
| 5   | server "that cannot be written changes nothing…"; `saves.test.ts` "keeps the save before when it is never free…" | Yes                                                                       |
| 6   | server "after a restart opens the next room on the saved level…"; shared "opens the same room as the walk…"; E2E | Yes                                                                       |
| 7   | shared "adds up the rounded times…"; `doneView.test.ts`                                                          | Yes                                                                       |
| 8   | server "after a restart in the middle of a room starts it anew…"                                                 | Yes                                                                       |
| 9   | server "after a restart during … opens the next room" (result, walk)                                             | Yes                                                                       |
| 10  | server "is offered by the same server when everybody has been away…"                                             | Yes                                                                       |
| 11  | shared "works for … other players…" (2 and 6); server, the test of 10                                            | Yes                                                                       |
| 12  | shared "goes to a room that was added…", "names a room that was added…"                                          | Yes                                                                       |
| 13  | server, the test of 6 (two restarts, three rooms)                                                                | Yes                                                                       |
| 14  | shared "lights all the rooms finished before the break"                                                          | Yes                                                                       |
| 15  | `views.test.ts`; `card-layout.spec.ts` "the host chooses between…"; E2E                                          | Yes                                                                       |
| 16  | `reduceLobby.test.ts`; server "of a new game reaches everybody at once…"; E2E                                    | Yes                                                                       |
| 17  | server, the test of 16                                                                                           | Yes                                                                       |
| 18  | the existing tests; `views.test.ts` "is left out…"; `card-layout.spec.ts` "the lobby fits…"                      | Yes                                                                       |
| 19  | `reduceLobby.test.ts` "the order of checks"; `protocol.test.ts`; server "is not changed by a request…"           | Yes                                                                       |
| 20  | `reduceLobby.test.ts` "leaves no other level…"                                                                   | Yes                                                                       |
| 21  | `lobby.test.ts` "keeps the choice when…"; server "is there for a new tv, for a phone that comes back…"           | Yes                                                                       |
| 22  | `main.test.ts` (the same code in a real process); E2E (without a tap)                                            | Yes                                                                       |
| 23  | `roomCode.test.ts`                                                                                               | Yes                                                                       |
| 24  | shared "reading a save"; `saves.test.ts` "is left where it is…"; `main.test.ts` "that is damaged…"               | Yes                                                                       |
| 25  | `config.test.ts`; `main.test.ts` "of the family is not touched…"                                                 | Yes; a whole game only with `ADVENTURE_DIR`, `GAME_SEED` in the unit test |
| 26  | server "are in nothing that is sent or printed…"; `main.test.ts`; `saves.test.ts`                                | Yes                                                                       |
| 27  | `card-layout.spec.ts`, 360×640 and 360×720                                                                       | Yes                                                                       |
| 28  | the same test: ✓ and `aria-pressed`                                                                              | Yes                                                                       |
| 29  | `doneLayout.test.ts` "fits with everything…"; `lobby.spec.ts` "the level is under the hint…"; E2E                | Yes                                                                       |
| 30  | –                                                                                                                | **Open**, playtest                                                        |

## Blocking issues

None.

## Suggestions (non-blocking)

- **S1. A quick double tap on „Od początku” may also choose a level – open.** When the answer comes, the levels take the place of one line, and the two buttons of the game move up (`src/client/phone/index.html:88-106`, `src/client/phone/main.ts:296-301`). By calculation it is about 57 px on a small phone, so the second tap near the lower edge can hit „Normalny” or „Trudny”. The pause of 400 ms (`NEW_SCREEN_PAUSE_MS`) works only for a new screen. The wrong level is visible and can be changed before Start. Found by reading and calculation, **not reproduced**. Fix, if wanted: the same pause for the levels when they appear, with an E2E double tap.
- **S2. The E2E tests could use a real save – fixed with this report.** Their shared server inherited `SAVES_DIR` from the terminal, and the README tells people to set it for a rehearsal. The tests would then read that save and could overwrite or remove it. Confirmed: with a damaged save in such a folder the server of the tests complained about it. `playwright.config.ts` now removes the variable; the same run is silent and the file is unchanged.
- **S3. A forgotten `SAVES_DIR` is silent – open.** `src/server/main.ts:59-63` prints a line for `ADVENTURE_DIR` and `GAME_SEED`, but not for this one. An evening started in the window of a rehearsal is saved in the folder of the rehearsal, and a new window after a restart offers nothing. Fix, if wanted: print the folder when the variable is set.
- **S4. The README did not mention a changed address – fixed with this report.** Open pages come back by themselves only when the laptop keeps its address; otherwise everybody scans the new QR code.

## Edge cases that were checked

By reading, together with the tests above:

- **The save and the messages:** a room can be completed only through `changeGame` in the hub, which saves before any `send`. No other way was found.
- **A failed write** keeps the old save and the old offer, and the TV does not say „Zapisano”. A leftover `.tmp` is never read.
- **The last seat ends** before or after Start, also after „Od początku”: the lobby offers „Gramy dalej” on the saved level again.
- **Two phones at once:** only the host can choose, and a choice after Start is refused. A new host, a returning phone and a new TV get the choice made before.
- **2 and 6 players** play on; an absent one is handled as at Start.
- **Privacy:** the seed stays in the hub and in the file. The views get only the name of the room and the level.

## Checklist, scope and deviations

- The [checklist](../sdlc/REVIEW_CHECKLIST.md) is met. Nothing outside the scope was found. No new dependency, no ADR needed.
- The deviations in the night log are accepted. The changed lines of the old tests were read: no expectation was weakened.

## Not checked

- The deliberate breakages of the implementation were not repeated.
- Nobody judged the pictures of the lobby and the card by eye in this review.
- Safari, real phones, the TV, the Christmas laptop with its antivirus, and a real power cut.
