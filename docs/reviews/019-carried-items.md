# Review 019: Carried items (S-36)

- Spec: `docs/specs/019-carried-items.md`
- Plan: `docs/plans/019-carried-items.md`
- Branch: `night/2026-12-19`, diff `c8154ed..1e2b4bb`
- Reviewer: agent `reviewer` (read-only); the main session ran the full checks, read `items.ts`, `deeds.ts` and the changes of `reduceGame.ts`, `gameState.ts` and `hub.ts`, and fixed small suggestions
- Date: 2026-12-20

## Verdict: ✅ no blocking issues

Ready for the playtest, but not `Done`: criterion 30 and the look in criterion 19 need Bartosz and the family.

## Results

On `1e2b4bb`, the reviewed code:

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 112 files / 3613 tests passed.
- `npm run test:e2e`: ✅ 106 of 106 passed (Chromium, one full run, 13.4 minutes).

After the small fixes S1, S2, S3 and S5 below (`0468e5a`; no game code changed):

- `npm run check`: ✅ green, 112 files / 3613 tests.
- E2E: only `items.spec.ts` was repeated, 1 of 1 passed.

Everything ran on the desktop. Nothing ran on the laptop, the TV or real phones.

## Acceptance criteria

Criteria are numbered as in the [spec](../specs/019-carried-items.md).

Short names: **GAME** = `src/shared/game/items.test.ts`, **DEEDS** = `src/shared/game/deeds.test.ts`, **VIEW** = `src/shared/game/phoneView.test.ts`,
**FILE** = `src/shared/rooms/items.test.ts`, **SRV** = `src/server/items.test.ts`, **ROOMS** = `src/server/itemRooms.test.ts`, **E2E** = `tests/e2e/items.spec.ts`.

| #     | Test(s)                                                                 | Met?                                                                                                  |
| ----- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 1     | GAME, DEEDS                                                             | Yes                                                                                                   |
| 2–3   | GAME                                                                    | Yes                                                                                                   |
| 4     | DEEDS, VIEW                                                             | Yes, the button is compared with the deed on every tile                                               |
| 5–6   | GAME                                                                    | Yes, 499.9 and 500 ms                                                                                 |
| 7     | GAME                                                                    | Yes, both orders, two players                                                                         |
| 8     | GAME, ROOMS                                                             | Yes                                                                                                   |
| 9     | DEEDS                                                                   | Yes                                                                                                   |
| 10    | GAME, DEEDS                                                             | Yes                                                                                                   |
| 11    | GAME, SRV                                                               | Yes, also when the loss of the connection was not noticed                                             |
| 12    | GAME                                                                    | Yes, except behind a crate, where an elf may have to move it first (choice 6 of the plan, in the log) |
| 13    | GAME                                                                    | Yes, 4 directions                                                                                     |
| 14    | `src/shared/game/nextRoom.test.ts`, `src/shared/game/playAgain.test.ts` | Yes                                                                                                   |
| 15    | GAME                                                                    | Yes                                                                                                   |
| 16    | the playthroughs from before, `content/rooms/rooms.test.ts`             | Yes                                                                                                   |
| 17    | FILE, `src/server/roomFile.test.ts`                                     | Yes                                                                                                   |
| 18    | FILE, ROOMS                                                             | Yes                                                                                                   |
| 19    | `src/client/tv/itemShapes.test.ts`, E2E                                 | Yes for shapes, places and order; **look open**, playtest                                             |
| 20    | `src/client/tv/itemShapes.test.ts`                                      | Yes, shapes only, see S4                                                                              |
| 21    | VIEW, E2E                                                               | Yes                                                                                                   |
| 22    | VIEW, `src/client/phone/phoneScreens.test.ts`, E2E                      | Yes                                                                                                   |
| 23    | VIEW                                                                    | Yes                                                                                                   |
| 24    | `tests/e2e/card-layout.spec.ts`                                         | Yes, both languages                                                                                   |
| 25–26 | SRV                                                                     | Yes; 25 reads every message on 3 levels                                                               |
| 27    | E2E                                                                     | Yes                                                                                                   |
| 28    | ROOMS                                                                   | Yes, 2 to 6 players on every level                                                                    |
| 29    | the existing test of the adventure                                      | Yes, no JSON file in `content/` changed                                                               |
| 30    | –                                                                       | **Open**, playtest                                                                                    |

## Blocking issues

None. Traced by reading without finding a bug: a carrier who disappears (noticed, not noticed, the seat ends, two at once, after the end of the room), two phones at one place at once,
the half second of the double tap, crates next to items, the levels, and what the TV and the other phones are told about an item.

## Suggestions (non-blocking)

All were found by reading.

- **S1. On Hard the table asked to read a label that does not exist** – `tests/adventures/carried-items/rooms/test-parcels.json`. The green present has no label on Hard, but the table said „To nie na stół. Przeczytaj nalepkę.” Only the conveyor had another message there. **Fixed**: on Hard the table says only „To nie na stół.”
- **S2. The glossary differed from the spec** – `docs/product/GDD.md:57` had „niesiony przedmiot”, the approved spec „przenoszony przedmiot”. **Fixed** in the GDD.
- **S3. A place and a group of pressure plates may have the same flag** – `src/shared/rooms/objects.ts`. One would then silently finish the other. The spec asks for no check, and no room does it. **Fixed** with a warning in `content/rooms/README.md`; the server still accepts such a file.
- **S4. No test that the scene really moves the magnifier beside the item** – `updatePictures` in `src/client/tv/RoomScene.ts`. The unit test proves only the calculated shift. **Open**: count the pixels of the parcel above an elf with an open close-up in `items.spec.ts`.
- **S5. At a door that is a place itself, a double tap with the last item also leaves the room** – `use` in `src/shared/game/reduceGame.ts`. Nobody would read its `completeMessage`. This follows the spec, and no room does it. **Fixed** with a warning in `content/rooms/README.md`.

## Checklist, scope and deviations

- The [checklist](../sdlc/REVIEW_CHECKLIST.md) is met, except what only the playtest can show.
- Nothing outside the scope and no new dependency. The protocol got only the fields and the two codes named in the spec. The reviewer saw no skipped test.
- The deviations from the plan are in the night log, and none changes what the player gets.
- For S-41 (saving): the places of items belong in a save. `handsUsedAt` does not, because its times come from a clock that starts again with the server.
- Not checked: the mutation results of the implementation in the night log, and the sizes and contrasts measured in the plan.
