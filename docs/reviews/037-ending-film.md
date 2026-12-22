# Review 037: The ending film (S-52)

- Spec: `docs/specs/037-ending-film.md`
- Plan: `docs/plans/037-ending-film.md`, no ADR
- Branch: `night/2026-12-22`, diff `f02195c..12ec687`
- Reviewer: agent `reviewer` (read-only). The main session ran the checks, fixed the four suggestions and wrote this report.
- Date: 2026-12-22 (night run)

## Verdict: ✅ done, no blocking issues

Criteria 1–25 are met. Criteria 26–28, and the look and the sound of 5, 16 and 18, can only be checked in the playtest.

## Results

- **`npm run check` on `12ec687`: ✅** 202 files, 11506 tests.
- **E2E on `12ec687`, by the reviewer: ✅** `ending.spec.ts` and `sound-allowed.spec.ts` (9 scenarios), `adventure-end.spec.ts` (3.0 minutes), the film scenario of `card-layout.spec.ts`.
- **After the fixes (`abacc87`): ✅** `npm run check` 202 files, 11508 tests; `ending.spec.ts` and `sound-allowed.spec.ts` 9 of 9; the two changed scenarios, 6 repeats each: 12 of 12.
- The full E2E suite was **not** repeated in this phase. The night log reports 175 of 175 from the implementation; since then only tests and one sentence of a document have changed.

## Acceptance criteria

| #     | Test or evidence                                                                                        | Met?                         |
| ----- | ------------------------------------------------------------------------------------------------------- | ---------------------------- |
| 1     | `tvModel.test.ts`, `roomView.test.ts`; `ending.spec.ts`, `adventure-end.spec.ts` (within 1 s)           | Yes                          |
| 2     | `filmTimes.test.ts` (every millisecond)                                                                 | Yes                          |
| 3     | `yard.test.ts` (2–6 players), `filmView.test.ts` (napping); colors: `ending.spec.ts` (F2)               | Yes                          |
| 4     | `yard.test.ts`                                                                                          | Yes                          |
| 5     | `takeOff.test.ts`                                                                                       | Yes; look in playtest        |
| 6     | `roofs.test.ts`                                                                                         | Yes                          |
| 7     | `farewell.test.ts`, `filmView.test.ts` (both languages; 110 px, 4 s)                                    | Yes                          |
| 8     | `filmFrame.test.ts`, `filmShapes.test.ts`; reading of `FilmScene.update`: it clears and draws no shapes | Yes                          |
| 9     | `filmFrame.test.ts`, `filmPlayer.test.ts`, `ending.spec.ts` (the moon after a jump)                     | Yes                          |
| 10    | `endingView.test.ts`, `endingLayout.test.ts`, `ending.spec.ts` (equal pictures)                         | Yes                          |
| 11    | `farewell.test.ts`                                                                                      | Yes                          |
| 12    | `tvModel.test.ts`, `soundState.test.ts`, `ending.spec.ts` (reload)                                      | Yes                          |
| 13    | `tvModel.test.ts`, the existing tests of the card                                                       | Yes                          |
| 14    | `ending.spec.ts`                                                                                        | Yes                          |
| 15    | `tvModel.test.ts`, `ending.spec.ts`                                                                     | Yes                          |
| 16    | `ending.spec.ts` (720, the default, 2160, another window size)                                          | Yes; sharpness in playtest   |
| 17    | `tvModel.test.ts`, `filmPlayer.test.ts`, `ending.spec.ts`                                               | Yes; sound by unit test only |
| 18    | `filmPlayer.test.ts` (within 0.2 s), `sound-allowed.spec.ts` (F1)                                       | Yes; by ear in playtest      |
| 19    | `soundState.test.ts`                                                                                    | Yes, see "Logic checked"     |
| 20    | `filmSounds.test.ts`, `filmPlayer.test.ts`                                                              | Yes                          |
| 21    | `phoneModel.test.ts`, `adventure-end.spec.ts`, `card-layout.spec.ts`                                    | Yes                          |
| 22    | `phoneSession.test.ts`, the same two E2E files                                                          | Yes                          |
| 23    | `phoneModel.test.ts`                                                                                    | Yes                          |
| 24    | `phoneView.test.ts`, `adventure.test.ts`, `card-layout.spec.ts`                                         | Yes                          |
| 25    | `santasBedroom.test.ts` (real WebSocket, all phones and the TV)                                         | Yes                          |
| 26–28 | Playtest                                                                                                | Pending                      |

## Blocking issues

None.

## Fixed with this report

No game code changed, only tests and one sentence.

- **F1. Nothing noticed a film without sound.** The unit tests call the film player directly, so the line in `src/client/tv/main.ts` that connects it could have gone away unseen. `sound-allowed.spec.ts` now counts the notes of the fanfare: none after the take-off, 6 with the wishes.
- **F2. Nothing noticed wrong colors of the elves in the picture.** `ending.spec.ts` now looks for the color of each of the 4 elves at its place.
- **F3. An assertion that could not fail** in `filmFrame.test.ts` is gone; the limit of 40 things stays and covers the moving ones, too. The limit of 150 shapes now also covers the sky of shot 5.
- **F4. An imprecise sentence** in `ARCHITECTURE.md`: the film needs a view of the same open **room** before the end, not only of the same game.

F1 and F2 were proven by breaking the code once by hand (the player not connected; the colors in reverse order): both scenarios failed, and the code was restored.

## Suggestions (non-blocking)

None left open.

## Logic checked

- **Lost connection:** the hub sends a returning TV one view of the game and never the lobby first, so the film goes on with the real server, too.
- **The elves:** seats of a started game end only all together and nobody can join, so the elves drawn at the start stay right.
- **Timers:** the lobby clears the timer of the film. The timer of the phone does not start again with every view, and is cleared by the lobby, a replaced page and a refused return.
- **Locked sound:** the player waits with the next sound and skips only what is over; an early end also stops notes already given to the browser.
- **Criterion 19** is met in the logged reading: the carol starts to fade at the take-off and is silent 1.5 s later.
- **Existing tests:** none weakened. The tests of the old flight and the old finale sounds have equivalents.
- **Rules of the project:** `src/shared/` stays pure, `film` is validated and described in `PROTOCOL.md`, no new dependency, `docs/design/` untouched, the new text in Polish and English. The night log admits that some tests were written together with the code and not before it.

## Not verified

- Smoothness on the Christmas laptop, the look of the shots, and the sound by ear with the delay of the TV speakers.
- The breakages listed in the night log were not repeated.
