# Review 004: Elf choice and Start (S-03)

- Spec: `docs/specs/004-elf-choice.md`
- Plan: `docs/plans/004-elf-choice.md`
- Branch: `night/2026-12-18` (diff `c229d06..a8617a5`)
- Reviewer: agent `reviewer` (read-only); the main session ran the checks and looked at the rendered pages
- Date: 2026-12-19

## Verdict: ✅ done, ready for the playtest

No blocking issues. Real phones, the real TV and the wording of the texts are left to the playtest.

## Results

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 41 files / 551 tests passed.
- `npm run test:e2e`: ✅ green – 19 tests passed (Chromium, `npm run start` on port 3100).
- Rendered pages (main session, Chromium, production build), each in both languages, with 6 players and 12-character names:
  the TV at 1280×720 with one player ready, all ready, and after Start; the phone at 360×640 with the choice (top and
  bottom of the list), the host waiting for five players, the host who can start, another player, and after Start. Nothing
  overlaps or leaves its tile.

## Acceptance criteria

Short names: **EC** = `src/server/elfChoice.test.ts` (real WebSocket), **E2E** = `tests/e2e/elf-choice.spec.ts`,
**RL** = `reduceLobby.test.ts`, **LT** = `lobby.test.ts`, **VT** = `views.test.ts` (all in `src/shared/lobby/`),
**PM** = `src/client/phone/phoneModel.test.ts`.

| #   | Criterion                              | Test(s)                                                                          | Met?                                                                     |
| --- | -------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 1   | Six elves, „Gotowe” disabled           | E2E "the choice shows six elves…", `phoneScreens.test.ts`                        | Yes – the colors of the rows were only checked by eye                    |
| 2   | A taken elf is seen by everybody       | EC "shows the choice on the own phone…", E2E "an elf taken by…", "the tv draws…" | Yes                                                                      |
| 3   | Changing the elf frees the old one     | RL, EC "frees the old elf…", E2E "an elf taken by…"                              | Yes                                                                      |
| 4   | Two phones take the same elf           | RL, EC "gives an elf to exactly one…", PM, `strings.test.ts`                     | Yes – the message can be missed in a rare case, see N2                   |
| 5   | „Gotowe” and „Zmień elfa”              | EC "opens the waiting screen…", E2E "an elf taken by…"                           | Yes                                                                      |
| 6   | Who the host is                        | LT `hostOf`, VT "moves the host role…"                                           | Yes                                                                      |
| 7   | The next host                          | LT, RL, EC "is replaced by the next player…"                                     | Yes – the button itself is not in an E2E test                            |
| 8   | Disabled Start says why                | VT, `phoneScreens.test.ts`, E2E "only the host starts…"                          | Yes                                                                      |
| 9   | Start with 2 and 6 players             | EC "opens the game for %i players", E2E "start opens the game…"                  | Yes                                                                      |
| 10  | Only the host can start                | EC "is refused for a player who is not the host", E2E "only the host…"           | Yes                                                                      |
| 11  | Start that comes too late              | RL, EC "comes too late when somebody…"                                           | Yes                                                                      |
| 12  | Leaving frees the elf                  | EC "frees the elf of a player who leaves…"                                       | Yes                                                                      |
| 13  | Joining after Start                    | EC "refuses a new phone…", PM, `strings.test.ts`, `rejoin.test.ts`               | Yes                                                                      |
| 14  | The lobby opens again                  | LT, EC "goes back to the lobby with the same code…", E2E "start opens…"          | Yes                                                                      |
| 15  | Wrong requests                         | `protocol.test.ts`, RL, EC "a wrong request"                                     | Yes                                                                      |
| 16  | A TV opened later                      | EC "a tv opened later"                                                           | Yes                                                                      |
| 17  | Language on every new screen           | E2E "every new screen switches its language…"                                    | Yes                                                                      |
| 18  | Phone 360×640                          | E2E "on a small phone…" (sizes), screenshots (nothing cut)                       | Yes on this laptop; real phones: playtest                                |
| 19  | TV with 6 ready players and long names | screenshots, no automated test                                                   | Yes on this laptop; a name of 12 "W" is shortened with "…"; TV: playtest |

## Blocking issues

None.

## Suggestions (non-blocking)

- **N1. The raw player state goes to the TV** – `src/server/hub.ts:117`, type in `src/shared/protocol.ts:40`. `lobbyInfo`
  sends the `LobbyPlayer` objects as they are. Nothing private is in them today, but a `sessionToken` added to
  `LobbyPlayer` in S-06 would be sent to every TV without a type error. Fix: a pure view in `src/shared/lobby/views.ts` that
  picks `id`, `name`, `elf` and `ready`, in S-06 at the latest.
- **N2. The "somebody was faster" message can be missed** – `src/client/phone/main.ts:116`. Found by reading, not reproduced.
  Ola has Tiny, taps the Strongman and then „Gotowe” before the answer arrives, while Kuba gets the Strongman. She becomes ready as
  Tiny, and the message is drawn only on the choice screen, which is already hidden. The waiting screen shows her elf, so
  she can change it. Fix: block „Gotowe” while a choice has no answer, or show the message on the waiting screen too.
- **N3. The double-tap test depends on the speed of the machine** – `tests/e2e/elf-choice.spec.ts:78`. The second tap must land
  within 400 ms. It passed here, but on a busy laptop it could fail for no real reason. Fix: control the clock of the page, or send both taps
  from inside the page.
- **N4. The spec promises more than the plan** – `docs/specs/004-elf-choice.md:166`. "The phones join it by themselves" after a
  Wi-Fi loss is true only once the server has dropped all of them (plan Q1, already in the night log). Fix: one sentence in
  the spec when Bartosz confirms the decision.
- **N5. `canStart` in `docs/architecture/PROTOCOL.md`** (`phoneView` table) is also `false` after Start. Fix: add "before Start".

## Checklist

- Passed: plan ticked off with deviations described, purity of `src/shared/`, rules only in pure functions, messages
  validated and documented, no private data on the TV, no new dependency, no skipped tests, texts only in `strings.ts`.
- Failed, accepted earlier or by the spec: the language button is 48 px high (003, N1); long names and skills on the TV may shrink
  to 20 px.
- Outside the story: `src/server/http.test.ts:95` is only reformatted.
- Not verified: iOS and Android phones (`inert`, `100dvh`, scrolling the list), readability from the sofa, whether a child
  understands the texts.

## To check in the playtest

1. Yellow against orange, and the ready mark (22 px), from the sofa.
2. On a small phone the sixth elf is below the edge of the list: do the children find it?
3. Taken elves are strongly dimmed: can the name of the owner still be read on a real phone?
4. Two children tapping the same elf at once, and then „Gotowe” quickly (N2).
