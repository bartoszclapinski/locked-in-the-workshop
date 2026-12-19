# Review 006: Phone pad and movement (S-05)

- Spec: `docs/specs/006-phone-pad.md`
- Plan: `docs/plans/006-phone-pad.md`
- Branch: `night/2026-12-18` (diff `8ff444a..bcafe8e`)
- Reviewer: agent `reviewer` (read-only); the main session ran the checks and compared the suggestions with the code
- Date: 2026-12-19

## Verdict: ✅ done, ready for the playtest

No blocking issues. Real phones, the real TV and the left thumb are left to the playtest.

## Results

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 55 files / 766 tests passed.
- `npm run test:e2e`: ✅ green – 27 tests passed (Chromium).

## Acceptance criteria

Short names: **RG** = `src/shared/game/reduceGame.test.ts`, **MV** = `src/server/move.test.ts` (real WebSocket),
**PM** = `src/client/phone/phoneModel.test.ts`, **SL** = `src/client/tv/slide.test.ts`, **PAD** = `tests/e2e/pad.spec.ts`,
**ROOM** = `tests/e2e/room.spec.ts`.

| #   | Criterion                        | Test(s)                                                                                      | Met?                                                                                                 |
| --- | -------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 1   | Pad after Start                  | PAD "after start the pad shows the own elf…"                                                 | Yes – the rotation of the arrows and the color of the elf only on screenshots of the implementation  |
| 2   | One tile in four directions      | `src/shared/grid/direction.test.ts`, RG "… takes the elf of the player one tile further…"    | Yes                                                                                                  |
| 3   | Pixels on the TV                 | `src/shared/iso/iso.test.ts` "moves with a step … by the pixels of the arrow"                | Yes                                                                                                  |
| 4   | On the TV within 1 s             | PAD "a tap on an arrow moves only the own elf on the tv", MV "is shown on every tv…"         | Yes – the 1 s limit is checked on the DOM mirror, the canvas with a longer limit                     |
| 5   | Edge of the room                 | RG "… out of the room changes nothing", MV "into the wall sends nothing to anybody"          | Yes                                                                                                  |
| 6   | Another elf in the way           | RG "into another elf changes nothing…", MV "into another elf sends nothing to anybody"       | Yes                                                                                                  |
| 7   | Two elves, one free tile         | MV "of two players to the same free tile…", RG "to the only free tile between two elves…"    | Yes, in two halves: the socket test proves "exactly one", the unit test "the first"                  |
| 8   | Random moves of 6 players        | RG "2000 random moves of 6 players"                                                          | Yes                                                                                                  |
| 9   | 5 quick presses                  | PAD "one press is exactly one step…", step "quick taps"                                      | Yes in Chromium; zoom and selection on an iPhone and Android: playtest                               |
| 10  | Held arrow, held key             | the same test, steps "a finger held for 3 seconds" and "arrow keys, also held"               | Yes                                                                                                  |
| 11  | Arrow keys                       | `src/client/phone/arrowKeys.test.ts`, PM, PAD "arrow keys do nothing in the game before…"    | Yes                                                                                                  |
| 12  | No connection                    | PM "is not sent while disconnected", "made without a connection is not sent later"           | Yes, from the moment the browser reports the loss, see N1; disabled buttons have no DOM test, see N3 |
| 13  | Refused and wrong messages       | MV "a refused move", RG, `src/shared/protocol.test.ts`                                       | Yes                                                                                                  |
| 14  | Slide of about 150 ms            | SL                                                                                           | Yes for the calculation; what the canvas shows during a slide: screenshots and playtest, see N2      |
| 15  | TV reloaded, language switched   | ROOM "elves stay where they walked…", SL "does not begin for an elf seen for the first time" | Yes – the E2E test proves the tiles, the unit tests that nothing slides                              |
| 16  | A player leaves                  | RG "can enter the tile of a player who left…", MV "does not move the others…", ROOM          | Yes                                                                                                  |
| 17  | 360×640, arrows of at least 56px | PAD "on a small phone the whole pad fits and every arrow is big enough"                      | Yes; the left thumb: playtest                                                                        |

## Blocking issues

None.

## Suggestions (non-blocking)

- **N1. Presses during a silent Wi-Fi loss may arrive later all at once** – `src/client/common/connection.ts` (`send`),
  `src/client/phone/phoneModel.ts` (`canAct`). When Wi-Fi drops without closing the socket, the browser still says `OPEN`, so the
  arrows stay active. If Wi-Fi returns before the server drops the phone, the presses made meanwhile should all be delivered, and
  the elf runs several tiles. Derived from the code, **not reproduced**. The plan's "nothing is sent later" holds only after `onclose`.
  The gap is older than this story, but `move` is the first message where it shows. Fix: try it in the playtest; a real fix (the phone
  notices the silence itself) may need a protocol change and fits S-06.
- **N2. No automated test sees the slide on the canvas** – `src/client/tv/RoomScene.ts` (`placeElves`). If it used the final tile instead
  of `positionAt`, the elves would jump and all tests would stay green. Already admitted in the night log. Fix: an E2E test that looks at a
  frame between two tiles, if it can be stable; otherwise the playtest.
- **N3. Inactive arrows are not tested in the DOM** – `src/client/phone/dpad.ts` (`button.disabled`). If `enabled` stopped reaching the
  D-pad, nothing would be sent, but the arrows would look active without a connection. The spec asks only for a model test. Fix: an E2E
  test that cuts the connection and expects four disabled arrows.
- **N4. One tap = one step depends on `detail` of the click** – `src/client/phone/dpad.ts` (`click` listener). If iOS Safari gave 0 after an
  ordinary tap, every tap would make two steps. Proved only in Chromium. Fix: check it first in the playtest on an iPhone.
- **N5. Every step rebuilds the hidden mirror of the TV** – `src/client/tv/mirror.ts` (`renderMirror`). It changes with every step now, so a
  screen reader on the laptop could read the player list again and again. Fix: for a new tile update only `data-tile`.

## Checklist

- Passed: nothing outside the scope, plan ticked off with deviations described, purity of `src/shared/`, rules only in `reduceGame`,
  `move` validated on the server, `PROTOCOL.md` matches the code, no private data on the TV, no new dependency, no skipped tests,
  texts in both languages, arrows of 60 px.
- Does not apply: the "not for you" message, room files (not changed).
- Not verified: real phones, iOS Safari, screen readers, a real TV, a visual comparison with `docs/design/`.

## To check in the playtest

1. iPhone and Android: one tap = exactly one step (N4); quick taps do not zoom, a held arrow opens no menu and selects nothing.
2. The left thumb reaches all four arrows.
3. Wi-Fi of a phone off for about 5 seconds, a few taps, Wi-Fi on: does the elf run on its own (N1)?
4. Is the slide smooth and easy to follow from the sofa with several elves (N2)?
5. Do the children hold the arrow and expect the elf to keep walking?
