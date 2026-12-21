# Review 035: Bigger controls on the phone (S-51)

- Spec: `docs/specs/035-phone-controls.md`
- Plan: `docs/plans/035-phone-controls.md`
- Branch: `night/2026-12-21`, diff `e2e3352..84ee596`
- Reviewer: agent `reviewer` (read-only). The main session read the core code again, fixed suggestion S1 and wrote this report.
- Date: 2026-12-22 (night run of 2026-12-21)

## Verdict: ✅ done, no blocking issues

The code follows the spec and the plan. All eight plan steps are ticked. The protocol, the server, `src/shared/` and the room files are unchanged, so no ADR is needed. A walk is a series of ordinary `move` messages. Criteria 23–25 can only be checked in the playtest, and so can the real-phone half of criterion 21.

## Results

- **`npm run check` on `84ee596`: ✅** lint, typecheck, Vitest 177 files / 11112 tests.
- **E2E (reviewer): ✅** `hold.spec.ts` and `pad.spec.ts`, 19 of 19. From `card-layout.spec.ts`, the parts "low and wide", "keypad", "end screen", "walk" and "lobby" passed, 5 of 5. The per-room card-layout parts were **not** run in this review. The implementation phase reports the whole suite at 162 of 162 (night log).
- **After the fix of S1:** lint, typecheck and `vitest run src/client/phone` (330 tests) are green.

## Acceptance criteria

| #     | Criterion                                                                     | Test or evidence                                                                                                       | Met?                      |
| ----- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| 1     | 2×2 square, unrotated arrows, icons point diagonally, names unchanged         | `pad.spec.ts` (order, `transform: none`, width = height, icon angle, `expectArrows`)                                   | Yes                       |
| 2     | Each arrow points where the elf goes                                          | `direction.test.ts`; `pad.spec.ts` "a tap on an arrow moves only the own elf"                                          | Yes                       |
| 3     | Arrows ≥ 96 / 106 / 112 px at 360×640 / 390×844 / 412×915                     | `pad.spec.ts`, loop over `PHONES`                                                                                      | Yes                       |
| 4     | Magnifier straight above Action, right of the arrows, Action level with lower | `pad.spec.ts` `padPlaces`                                                                                              | Yes                       |
| 5     | Action ≥ 100, Magnifier ≥ 84, not smaller on larger phones                    | `padPlaces`; `card-layout.spec.ts` `MIN_MAGNIFIER = 84`                                                                | Yes (Magnifier 88 px)     |
| 6     | Action text inside the circle                                                 | `card-layout.spec.ts` (`actionText`)                                                                                   | Yes                       |
| 7     | Gaps ≥ 6 px between arrows, ≥ 12 px otherwise                                 | `padPlaces`, every pair                                                                                                | Yes                       |
| 8     | Fits without scrolling, 3 sizes, both languages, longest message              | `pad.spec.ts`; `card-layout.spec.ts` "low and wide"                                                                    | Yes                       |
| 9     | Every card fits at 360×640                                                    | `card-layout.spec.ts` per room                                                                                         | Yes, per the night log    |
| 10    | Messages move no button                                                       | `pad.spec.ts` (positions before/after)                                                                                 | Yes                       |
| 11    | A tap is one step at the touch; 5 quick taps are 5 steps                      | `arrowWalk.test.ts`, `phoneSession.test.ts`, `pad.spec.ts` "quick taps"                                                | Yes                       |
| 12    | Steps at 0, 400, 650, 900 … ms                                                | `arrowWalk.test.ts` (fake clock)                                                                                       | Yes                       |
| 13    | 1 TV + 2 phones: walks tile after tile, the other elf stays, stops at release | `hold.spec.ts` "walks tile after tile"                                                                                 | Yes                       |
| 14    | Sliding off, also onto another arrow, keeps the direction                     | `hold.spec.ts` "a finger that slides"                                                                                  | Yes                       |
| 15    | A second finger takes over; lifting the first does not stop it                | `arrowWalk.test.ts`; `hold.spec.ts` "a second finger"                                                                  | Yes                       |
| 16    | Action or Magnifier ends the walk; the close-up stays open                    | `phoneSession.test.ts`; `hold.spec.ts`                                                                                 | Yes                       |
| 17    | Lost connection, pad gone, page hidden, touch cancelled end it, no resume     | `phoneSession.test.ts`, `pageEvents.test.ts`, `phoneModel.test.ts` (`canWalk`), `hold.spec.ts` (offline, cancel, blur) | Yes                       |
| 18    | A blocked elf keeps trying, no error, goes on when the way is free            | `phoneSession.test.ts`; `hold.spec.ts` "behind another elf"                                                            | Yes                       |
| 19    | Action or Magnifier held for 3 s is one press                                 | `action.spec.ts`, `close-up.spec.ts`; `onPress` unchanged (`pressButton.test.ts`)                                      | Yes                       |
| 20    | A held key has the same timing; keyup ends it; Enter or screen reader: 1 step | `pad.spec.ts`, `hold.spec.ts`                                                                                          | Yes                       |
| 21    | No zoom, scroll or selection while holding                                    | `hold.spec.ts` first part; real iPhone and Android in the playtest                                                     | E2E yes, playtest pending |
| 22    | Playthroughs pass, no room file changed                                       | no `content/rooms/` in the diff; `npm run check`                                                                       | Yes                       |
| 23–25 | Playtest                                                                      | —                                                                                                                      | Pending                   |

## Logic checked

- **Timers:** `stepAfter` arms the next timer before the step. When the step ends the walk (`take → update → !canWalk → walk.end()`), that timer is cleared. Tests check `vi.getTimerCount() === 0`, also after `close()`.
- **A key held while offline or off the pad:** the first step ends the walk at once. Reconnecting does not start it again, because repeated `keydown` events are ignored.
- **Two fingers:** a release matches only `pointer <id>`, and the newest press wins.
- **Blur:** a non-capturing listener on `window`, so a button losing focus does not end a walk.
- **Server load:** at most 4 `move` messages a second per phone; the server is unchanged.

## Blocking issues

None.

## Suggestions (non-blocking)

- **S1 – fixed with this report.** `src/client/phone/arrowWalk.ts`: `WALK_DELAY_MS` and `WALK_STEP_MS` were exported but nothing imported them. They are now private to the module. The tests keep the literal times (0, 400, 650 …), so a changed constant still turns them red.
- **S2 – for the playtest.** Two fingers on the **same** arrow: when the newer finger lifts, the walk ends although the older one is still down. The spec does not cover it, and it errs toward stopping.
- **S3 – for Bartosz.** On taller phones the card is now a little smaller than before (390×844: 426 instead of 444 px; 412×915: 484 instead of 515 px). The spec asks for this only at 360×640, and plan risk 3 describes it.
- **S4 – optional.** `visibilitychange` is tested only in unit tests. End to end, only `blur` goes through the shared `watchLeaving` call. Both use the same wiring in `main.ts`.
- **S5 – watch.** Some E2E parts depend on real time (`hold.spec.ts`: at least 2 steps in 700 ms and the exact tile list; `pad.spec.ts`: "two fingers on two arrows"). If they ever flake on a busy machine, use the fallback from the plan (send the touches and read `data-pressed` in one `evaluate`), not looser checks.

## Fixed with this report

- S1: the two timing constants of `arrowWalk.ts` are no longer exported.
