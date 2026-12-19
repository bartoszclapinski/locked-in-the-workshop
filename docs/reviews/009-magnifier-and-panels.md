# Review 009: Magnifier and private panels (S-08)

- Spec: `docs/specs/009-magnifier-and-panels.md`
- Plan: `docs/plans/009-magnifier-and-panels.md`
- Branch: `night/2026-12-18` (diff `4386d08..eb1ebc3`)
- Reviewer: agent `reviewer` (read-only); the main session ran the checks and measured suggestions N1 and N2
- Date: 2026-12-19

## Verdict: ✅ done, ready for the playtest

No blocking issues. Real phones, other browsers and the view from the sofa are left to the playtest.

## Results

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 70 files / 1315 tests passed.
- `npm run test:e2e`: ✅ green – 49 tests passed (Chromium).

## Acceptance criteria

Short names: **RS** = `content/rooms/rooms.test.ts`, **PR** = `content/rooms/packing-room-v1.test.ts`,
**IN** = `src/server/inspect.test.ts` (real WebSocket), **RG** = `src/shared/game/reduceGame.test.ts`,
**PV** = `src/shared/game/phoneView.test.ts`, **TV** = `src/shared/game/tvView.test.ts`,
**PM** = `src/client/phone/phoneModel.test.ts`, **CU** = `tests/e2e/close-up.spec.ts`,
**CL** = `tests/e2e/card-layout.spec.ts`, **PAD** = `tests/e2e/pad.spec.ts`, **RET** = `tests/e2e/return.spec.ts`.
Numbers are lines.

| #   | Criterion                             | Test(s)                                                                    | Met?                                                   |
| --- | ------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------ |
| 1   | Right object on every tile            | RS 149 (all tiles), PV "names only the object next to the own elf"         | Yes                                                    |
| 2   | Name appears and disappears           | IN 37, CU 30                                                               | Yes                                                    |
| 3   | Only the moving phone gets a view     | IN 37 and 50, `src/server/move.test.ts`                                    | Yes                                                    |
| 4   | Note with the digit 4                 | IN 98, CU 78                                                               | Yes                                                    |
| 5   | Nothing on the TV and other phones    | IN 106 (raw messages), TV 96, CU 193                                       | Yes                                                    |
| 6   | Nothing before the press              | IN 106, PV "names only the object…", "has nothing private before Start"    | Yes                                                    |
| 7   | Magnifier away from everything        | RG 368, IN 147, CU 30                                                      | Yes                                                    |
| 8   | Two elves at one object               | RG 373                                                                     | Yes                                                    |
| 9   | "Not for you" names the helper        | PR 232 (every object and elf), CU 133                                      | Yes                                                    |
| 10  | The helper is another elf             | RS 88 (every room, flag set and elf)                                       | Yes                                                    |
| 11  | Keen Ear at the safe                  | PR 232                                                                     | Yes                                                    |
| 12  | Three ways to close                   | CU 78 („Zamknij”, Magnifier), PAD 307 (Escape)                             | Yes                                                    |
| 13  | A step closes, a blocked way does not | RG 385 and 392, IN 161                                                     | Yes                                                    |
| 14  | Closed after a return                 | IN 180, 194 and 208, CU 78, RET 162                                        | Yes                                                    |
| 15  | Two quick presses                     | RG 360, IN 134, PM "pressed twice before the answer…"                      | Yes                                                    |
| 16  | Held for 3 s = one press              | CU 59 (finger), PAD 307 (Enter)                                            | Yes in Chromium                                        |
| 17  | Enter                                 | PAD 307, 369 and 413, `src/client/phone/padKeys.test.ts`                   | Yes in Chromium; Firefox and Safari not tested, see N2 |
| 18  | No connection                         | PM "sends nothing…", `phoneSession.test.ts`, RET 162 and 179               | Yes                                                    |
| 19  | `notAllowed`                          | IN 224, RG 406                                                             | Yes                                                    |
| 20  | „Spróbuj Lupy.”                       | RG 292 and the `nothingHere` cases, `src/client/phone/strings.test.ts`     | Yes; one related case has no test, see N3              |
| 21  | First close-up that fits, live flag   | `src/shared/rooms/conditions.test.ts`, PV 112, IN 275                      | Yes                                                    |
| 22  | Mistakes in a room file               | `closeUps.test.ts`, `room.test.ts`, `src/server/roomFile.test.ts`          | Yes, every mistake on the list                         |
| 23  | 360×640                               | CL 178 (every close-up and name, both languages, with the longest message) | Yes in Chromium; real phones: playtest                 |
| 24  | Buttons stay in place                 | CL 178                                                                     | Yes                                                    |
| 25  | Language switch                       | CU 78                                                                      | Yes                                                    |
| 26  | Magnifier above the elf               | TV 96 and the test of an absent player, CU 160 (pixels)                    | Yes; whether it can be seen from the sofa: playtest    |

## Blocking issues

None.

## Suggestions (non-blocking)

- **N1. The larger layout is not covered by a permanent test** – `src/client/phone/styles.css` (`min-height: 701px`), `card-layout.spec.ts`
  (only 360×640). Fonts grow at once at 701 px of height. A temporary copy of the test at 360×701 passed in this review, so nothing is
  wrong today, but longer texts from S-09 or S-10 could stop fitting unnoticed. Fix: run the same cases at both heights.
- **N2. Enter after „Zamknij” is not covered by a permanent test** – `src/client/phone/main.ts` (`keepsEnter`). If a browser kept the focus
  on the hidden button, Enter would stop being the Magnifier. In Chromium a temporary test passed: the focus goes back to the page and
  Enter opens the close-up again. Firefox and Safari were not checked. Fix: one more Enter at the end of PAD 307, and ignore a hidden
  or inactive button in `keepsEnter`.
- **N3. A rule from the plan has no test** – `src/shared/game/reduceGame.ts` (`use`). „Spróbuj Lupy.” should also appear next to an object
  that has rules, none of which fits (plan, question 4). The code does it, but only an object without rules is tested. Fix: one more case.
- **N4. For Bartosz: the checklist and the spec disagree** – `docs/sdlc/REVIEW_CHECKLIST.md` asks for phone buttons of at least 56 px, and
  criterion 23 allows 44 px for „Zamknij”. The code follows the spec. The large Magnifier button closes the close-up too.
- **N5. For S-09, already in the night log:** with fewer than 6 players a close-up can send the children to an elf that nobody has chosen.

## Checklist

- Passed: nothing undeclared outside the scope, plan ticked off with deviations described, purity of `src/shared/`, rules only in the
  engine and `reduceGame`, no private data in `TvView`, new messages validated and described in `PROTOCOL.md`, close-ups only in
  `content/`, no skipped tests, texts in both languages, "not for you" names and shows the helper.
- Older tests: none weakened beyond the spec and the plan. "Enter on an arrow is a step" was reversed because criterion 17 requires it.
- Exception: the size of „Zamknij”, see N4.
- Not verified: real phones, Firefox, Safari, a real TV, the look compared with `docs/design/`, which tests were seen red first (the plan
  says that some were not).

## To check in the playtest

1. Can everybody see the magnifier above the elf from the sofa, and do the others ask "What do you see?"
2. Does a child who cannot read understand the picture of the helper?
3. Does everything on the card fit on real phones, also with the browser bar, and does “Magnifier” stay inside its button?
4. iPhone and Android: a held Magnifier opens no menu and counts as one press.
5. Can a child hit „Zamknij” easily?
6. If somebody plays on a computer: Enter and Escape in Firefox and Safari, also right after „Zamknij”.
