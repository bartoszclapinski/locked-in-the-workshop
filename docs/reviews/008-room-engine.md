# Review 008: Room engine: objects, conditions, effects (S-07)

- Spec: `docs/specs/008-room-engine.md`
- Plan: `docs/plans/008-room-engine.md`
- Branch: `night/2026-12-18` (diff `b917bec..b243712`)
- Reviewer: agent `reviewer` (read-only); the main session ran the checks and compared the suggestions with the code
- Date: 2026-12-19

## Verdict: ✅ done, ready for the playtest

No blocking issues. Recognizing the furniture from the sofa and real phones are left to the playtest.

## Results

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 67 files / 1122 tests passed.
- `npm run test:e2e`: ✅ green – 39 tests passed (Chromium).

## Acceptance criteria

Short names: **RS** = `content/rooms/rooms.test.ts`, **PR** = `content/rooms/packing-room-v1.test.ts`,
**GS** = `src/shared/game/gameState.test.ts`, **RG** = `src/shared/game/reduceGame.test.ts`,
**AC** = `src/server/action.test.ts` (real WebSocket), **PS** = `src/client/phone/phoneSession.test.ts`,
**ACT** = `tests/e2e/action.spec.ts`, **PAD** = `tests/e2e/pad.spec.ts`.

| #   | Criterion                         | Test(s)                                                                                                          | Met?                                                                            |
| --- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| 1   | Objects and starting tiles        | RS "has the furniture on the tiles from the design…", GS "puts only the chosen elves on their starting tiles"    | Yes                                                                             |
| 2   | Objects block the way             | RS "no elf can enter … from any side", `src/server/move.test.ts` "into the crate sends nothing to anybody"       | Yes                                                                             |
| 3   | Tiles of the rune board and door  | RS "an elf can enter the tile in front of the …"                                                                 | Yes                                                                             |
| 4   | Everything reachable, no cut      | RS "lets every elf walk…to every object", "is not cut in two by one elf standing still"                          | Yes, for every room file                                                        |
| 5   | Return never on an object         | `src/shared/game/floor.test.ts` "is never under a blocking object", GS "returns past an object…"                 | Yes                                                                             |
| 6   | Crate, not the Strongman          | PR "sends … at the crate to the Strongman", AC "at the crate answers only the phone that pressed…", ACT          | Yes                                                                             |
| 7   | Safe and door                     | PR "has a locked door, and next to it a locked safe, which is first"                                             | Yes                                                                             |
| 8   | Nothing to use                    | RG "… says that there is nothing to do", PR "has nothing to do in the middle of the floor"                       | Yes                                                                             |
| 9   | Text only on one phone            | AC "never shows its text to the tv or to another phone…"                                                         | Yes                                                                             |
| 10  | 4 seconds, the same text again    | PS "disappears after 4 seconds", "that comes again at 3 seconds…also with the same text"                         | Yes                                                                             |
| 11  | Language of a message             | ACT "only the player who pressed Action reads…"                                                                  | Yes                                                                             |
| 12  | No old message after a return     | AC "a player who returns has no old message"                                                                     | Yes                                                                             |
| 13  | Held for 3 s = one press          | ACT "a finger held on Action for 3 seconds is one press", PAD "Space is Action wherever the focus is…"           | Yes in Chromium                                                                 |
| 14  | Space                             | PAD "Space is Action…", "before Start Space types…", "keys do nothing in the game before the pad is ready"       | Yes in Chromium; Firefox and Safari not tested                                  |
| 15  | `notAllowed`                      | AC "a refused action", RG                                                                                        | Yes                                                                             |
| 16  | No connection                     | `src/client/phone/phoneModel.test.ts` "is not sent …", PS "pressed without a connection is not sent…"            | Yes in the model, as the spec asks; the button itself has no DOM test, see N1   |
| 17  | First rule, all effects in order  | `src/shared/rooms/rules.test.ts` "is the first one of several that are met", RG "applies all effects in order…"  | Yes                                                                             |
| 18  | Lever and gate                    | RG "of one player can change what another one finds"                                                             | Yes                                                                             |
| 19  | No flags in a new game            | GS "start empty in a new game"                                                                                   | Yes                                                                             |
| 20  | Mistakes in a room file           | `src/shared/rooms/room.test.ts`, `rules.test.ts`, `src/server/roomFile.test.ts`                                  | Yes; that the server does not start was only read in `src/server/main.ts`       |
| 21  | Only drawing fields in `tvView`   | `src/shared/game/tvView.test.ts` "has only the id, the look and the tiles…", AC "gets no rules, flags or texts…" | Yes                                                                             |
| 22  | Recognizable, right drawing order | `src/client/tv/objectShapes.test.ts` "covers what is behind it…", `tests/e2e/room.spec.ts` "the furniture…"      | Order: yes. Recognizable: playtest; this review did not look at the screenshots |
| 23  | 360×640                           | PAD "on a small phone the whole pad fits in both languages, also with the longest messages"                      | Yes in Chromium; real phones: playtest                                          |

## Blocking issues

None.

## Suggestions (non-blocking)

All three come from reading the code; none was reproduced.

- **N1. An inactive Action button is not tested in the DOM** – `src/client/phone/main.ts` (`setEnabled(actionButton, enabled)`). The
  offline test in `tests/e2e/return.spec.ts` looks only at `[data-testid="dpad"] button`. If that line were lost, nothing would be
  sent, but the button would look active without a connection. Fix: select `#controls button` and expect five disabled buttons.
- **N2. Nothing guards the length of a room message** – `src/client/phone/styles.css` (`.toast-place`, fixed 92 px). The limit of about 70
  characters is only advice in `content/rooms/README.md`, and the E2E test covers only today's messages at the crate. A longer text
  from S-08 to S-10 would cover its neighbours on a small phone. Fix: a check of the length in both languages in `rooms.test.ts`.
- **N3. For S-09: the canvas does not redraw moved furniture** – `src/client/tv/RoomScene.ts` (`show`, `drawRoom`). Furniture is drawn only
  when `room.id` changes. Correct now, because nothing moves, but in S-09 a pushed crate would stay in its old place on the canvas
  while the hidden mirror shows the new one. The risk for S-09 in the plan does not mention this. Fix: in S-09, with a test of pixels.

## Checklist

- Passed: nothing outside the scope, plan ticked off with deviations described, purity of `src/shared/`, rules only in the engine and
  `reduceGame`, no private data in `TvView`, `action` validated and described in `PROTOCOL.md`, the room only in `content/`, no skipped
  tests, texts in both languages, the message at the crate says who can help.
- Lowered limit: visible red pixels of the Strongman, 400 → 300 in `room.spec.ts` (2 places) and `elf-choice.spec.ts`, because the
  crate now covers a part of him. Approved in the plan; the measured 359 was not repeated here.
- Not verified: real phones, Firefox, Safari, a real TV, which tests were seen red first.

## To check in the playtest

1. Does everybody recognize the furniture from the sofa?
2. Are 4 seconds enough for a child to look down and read the message?
3. iPhone and Android: one tap on Action = one message; a held Action opens no menu.
4. Does the right thumb reach Action without touching the arrows?
5. Do the children tell each other what their phone says?
