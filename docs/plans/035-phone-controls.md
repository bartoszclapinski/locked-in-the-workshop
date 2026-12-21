# Plan 035. Bigger controls on the phone

- Spec: `docs/specs/035-phone-controls.md` (story S-51)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-21) – to be confirmed by Bartosz
- Branch: `night/2026-12-21` (night mode, rule 1; otherwise `feat/035-phone-controls`)

No spoilers: nothing here is about a puzzle. The tiles named in the E2E steps are free floor of the Packing Room that the existing tests already walk on.

## Approach

**The walk** is a small timer module, `arrowWalk.ts`, that knows nothing about the DOM or the network: `press(dir, holder)`, `release(holder)`, `end()`. **`phoneSession.ts` owns it**, because the session already sees every model change (connection, screen, seat) and already has timers tested with a fake clock. So almost every "ends the walk" case is one line in one place: after every model change the walk ends when the phone could not step any more (`canWalk`). Only what the session cannot see comes from `main.ts`: the release of a finger or a key, a hidden page and a lost focus.

**The layout** changes only `styles.css` and one line of `dpad.ts` (the icon is turned, not the button). One CSS variable, `--arrow-size`, grows with the width of the phone and is limited by its height. Action and the Magnifier take their sizes from it. The 28 px come from the margins of the page and the gap under the header, never from the card or the message.

**The tests** come first for the logic, then the layout with its E2E measurements, then the wiring together with the two parts of `pad.spec.ts` that the spec allows to change, so no commit leaves a known E2E test red.

_Measured_ means: run on 2026-12-21 in a copy of the repository in the scratchpad, with a draft of the walk and of the layout (all numbers below that say so). _Calculated_ means: added up from the CSS. Everything else is read from the code or expected.

### The walk

```ts
// src/client/phone/arrowWalk.ts (new)
export const WALK_DELAY_MS = 400;
export const WALK_STEP_MS = 250;

export interface ArrowWalk {
  /** One step at once, again after 400 ms and then every 250 ms. Ends the walk of any other holder first. */
  press(dir: Direction, holder: string): void;
  /** Ends the walk only when `holder` started it; any other release does nothing. */
  release(holder: string): void;
  /** Ends whatever walks; does nothing when nothing walks. */
  end(): void;
}

export function createArrowWalk(step: (dir: Direction) => void): ArrowWalk;
```

- **Holder** is a string: `pointer <pointerId>` for a finger or a mouse, `key <KeyboardEvent.code>` for a key. One walk at a time; the newest press wins.
- **Timers**: the global `setTimeout`/`clearTimeout`, chained (one timeout re-arms the next). Tests use `vi.useFakeTimers()`, as `phoneSession.test.ts` does already.
- **Order inside a timer: re-arm first, then step.** `step` goes through the session, which may end the walk at once (e.g. the step is refused because the phone is offline); `end()` then clears the timer that was just armed. The same in `press`: arm, then the first step. A breakage below proves the order matters.
- A walk that has ended keeps no state: there is no "paused" walk, so nothing can go on by itself (spec: "never goes on by itself").

**`phoneSession.ts`** gets three methods and changes three:

```ts
pressArrow(dir: Direction, holder: string): void;  // walk.press
releaseArrow(holder: string): void;                // walk.release
stopWalk(): void;                                  // walk.end
move(dir)            // stays: exactly one step; also ends a walk (a click without a pointer is a press of an arrow)
pressAction()        // ends the walk first, then sends
pressMagnifier()     // ends the walk first, then sends
```

and in `update`: `model = next; if (!canWalk(model)) walk.end(); options.onChange(model);`. `close()` ends it, too. The walk is created before `createConnection`, because the first `update` comes from inside it.

**`phoneModel.ts`**: `canWalk(model) = screenOf(model) === 'pad' && canAct(model)`.

**Who ends the walk, for every case of the spec**

| Case in the spec                                         | Who notices                                                                                         | Calls                                  |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------- |
| release of the arrow, wherever the finger is             | `lostpointercapture` on the arrow (the capture is set at the press), in `pressButton.ts`            | `session.releaseArrow('pointer <id>')` |
| a touch the phone cancels                                | `pointercancel` releases the capture, so the same `lostpointercapture`                              | the same                               |
| a lost connection                                        | status `disconnected` (socket closed, `offline` → `drop`, visible again → `renew`) reaches `update` | `walk.end()` via `canWalk`             |
| pad off the screen: keypad, end of the room, walk, lobby | the next `phoneView` reaches `update`; `screenOf` is not `pad`                                      | `walk.end()` via `canWalk`             |
| another page took the seat                               | `error: replaced` → `cover: 'replaced'` in `update`                                                 | `walk.end()` via `canWalk`             |
| the page is hidden                                       | `visibilitychange` with `hidden`, new `watchLeaving` in `pageEvents.ts`, wired in `main.ts`         | `session.stopWalk()`                   |
| the window loses the focus                               | `blur` on `window`, the same `watchLeaving`                                                         | `session.stopWalk()`                   |
| Action or the Magnifier: touch, Space, Enter             | `pressAction` / `pressMagnifier` of the session, whatever called them                               | `walk.end()` before the message        |
| another arrow (finger, mouse or key)                     | `walk.press` with another holder                                                                    | ends the old walk inside `press`       |
| release of the key                                       | `keyup` on `window` in `main.ts`, for every key, also with a modifier and on any screen             | `session.releaseArrow('key <code>')`   |
| keyboard auto-repeat                                     | `keydown` with `event.repeat` is ignored already (`main.ts`); so repeats never restart the walk     | nothing                                |
| the room changes, `close()`                              | `update` (screen `done` / `onTheWay`), `close()`                                                    | `walk.end()`                           |

**Multi-touch.** Every finger has its own `pointerId` and its own capture, so its release reaches `releaseArrow` with its own holder. A second finger on another arrow calls `press` with a new holder: one step at once, the old walk ends, the new one walks after 400 ms; the later release of the first finger does not match the holder and does nothing (criterion 15). A finger that slides onto another arrow stays captured by the first one, so no `pointerdown` reaches the second arrow and the direction stays (criterion 14; _measured_: three `se` steps in 800 ms after the slide to `sw`, and only `se` looks pressed).

**A press on touch and a click without a pointer.** `pressButton.ts` gets `onHold(button, { down(pointerId), up(pointerId), click() })`; `onPress` becomes `onHold` with `down = click = press` and `up` empty, so Action, the Magnifier and „Zamknij” keep exactly today's behaviour.

- `pointerdown` (button 0, not disabled) → **capture first**, then `data-pressed`, then `down`. Today the press comes before the capture; with a walk a press whose capture threw would walk without ever getting a release, so the capture goes first. (For real events it never throws; the synthetic `pointerdown` of `safe.spec.ts` hits nothing, see "Existing tests".)
- `lostpointercapture` → `up(pointerId)`; `data-pressed` is removed only when this pointer is the newest one that pressed this button, so a second finger on the same arrow keeps it coloured.
- `click` with `detail === 0` (Enter, Space, screen readers) → `click()`, which is `session.move(dir)`: one step, never a walk. The click that follows a real tap has `detail` 1 and is ignored, as today (_measured_ in Chromium: `detail` 1, `pointerType` touch, also after a long press), so a touch never gives a second step.
- On the pad Enter is the Magnifier and Space is Action whatever has the focus (window `keydown`, `preventDefault`), so Enter on a focused arrow never reaches its `click` at all (existing E2E).

### The layout

**The CSS** (`styles.css`; the rule for `.phone[data-screen='pad']` only, so the keypad, lobby and end screens keep theirs):

```css
.phone[data-screen='pad'] {
  --tall: 100vh;
  --arrow-size: min(100px + (100vw - 360px) * 0.3, max(100px, (var(--tall) - 500px) / 2), 120px);
  gap: 12px; /* was 16 */
  padding: max(8px, env(safe-area-inset-top)) 16px max(12px, env(safe-area-inset-bottom)); /* was 20 / 24 / 24 */
}
@supports (height: 100svh) {
  .phone[data-screen='pad'] {
    --tall: 100svh;
  }
}
.controls {
  align-items: stretch;
} /* was flex-end; the column is as high as the arrows */
.dpad {
  display: grid;
  grid-template: repeat(2, var(--arrow-size)) / repeat(2, var(--arrow-size));
  gap: 8px;
}
.arrow {
  border-radius: 22px;
} /* no position, no size, no transform */
.arrow[data-dir='nw'] {
  grid-area: 1 / 1;
} /* ne 1 / 2, sw 2 / 1, se 2 / 2 */
.arrow-icon {
  width: 52%;
  height: 52%;
  transform: rotate(var(--turn));
} /* --turn: ne 45°, se 135°, sw 225°, nw 315° */
.buttons {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
}
.magnifier-button {
  width: calc(var(--arrow-size) - 12px);
  height: calc(var(--arrow-size) - 12px);
} /* no position */
.action-button {
  width: calc(var(--arrow-size) + 4px);
  height: calc(var(--arrow-size) + 4px);
} /* no position */
```

`.dpad::before` and `--dpad-middle` go away. The order of the buttons in the DOM stays `ne`, `se`, `sw`, `nw` (focus order and names as before); only the grid places them.

- **Why 500 in the height term**: the fixed parts are 8 + 48 + 12 + 10 + 92 + 10 + 12 = 192 px; the card of today at 701 px (where its bigger letters start) is 301 px; 192 + 300 + 8 (the gap of the arrows) = 500. So from 640 to 700 px of height the arrows stay 100 px and the card has exactly today's height, and above that the card never gets less than 300 px.
- **Why `svh`**: the small viewport does not change when the bars of the browser move, so the arrows do not change their size during a game. Without `svh` (older browsers) `vh` is used; at most the page scrolls, as today.

**Height at 360×640** (_calculated_ and _measured_):

| Part                         | Today   | New     |
| ---------------------------- | ------- | ------- |
| top padding                  | 20      | 8       |
| header (two lines of status) | 48      | 48      |
| gap under the header         | 16      | 12      |
| card (`min-height`)          | 240     | 240     |
| gap                          | 10      | 10      |
| message place                | 92      | 92      |
| gap                          | 10      | 10      |
| controls                     | 180     | 208     |
| bottom padding               | 24      | 12      |
| **total**                    | **640** | **640** |

**Width at 360** (content 360 − 2 × 16 = 328): arrows 100 + 8 + 100 = 208, gap 16, Action 104 = 328. Today: 312 content, cross 180, buttons 120.

**Sizes** (_measured_ in Chromium; criterion numbers in brackets):

| Window  | Arrow (3)       | Magnifier / Action (5) | Arrows ↔ round (7) | Magnifier ↔ Action (7) | Card height (today) | Page height                      |
| ------- | --------------- | ---------------------- | ------------------ | ---------------------- | ------------------- | -------------------------------- |
| 360×640 | 100 (≥ 96)      | 88 / 104               | 16                 | 16                     | 240 (240)           | 640                              |
| 390×844 | 109 (≥ 106)     | 97 / 113               | 19                 | 16                     | 426 (444)           | 844                              |
| 412×915 | 115.6 (≥ 112)   | 103.6 / 119.6          | 21.2               | 16                     | 483.8 (515)         | 915                              |
| 412×640 | 100             | 88 / 104               | 68                 | 16                     | 240 (240)           | 640                              |
| 600×640 | 100             | 88 / 104               | 92                 | 16                     | 240 (240)           | 640                              |
| 360×600 | 100             | 88 / 104               | 16                 | 16                     | 240 (240)           | 640, scrolls as today            |
| 844×390 | 100 (landscape) | 88 / 104               | 92                 | 16                     | 240 (240)           | 640, scrolls as today            |
| 412×740 | 115.6           | 103.6 / 119.6          | 21.2               | 16                     | 308.8 (340)         | 740                              |
| 320×568 | 88              | 76 / 92                | 12                 | 16                     | 240 (240)           | 616 (today 640, and 324 px wide) |

Arrows are 8 px apart (criterion 7: ≥ 6). The round buttons are centred in one column, so their middles are on one vertical line, and the column is as high as the arrows with `space-between`, so Action ends where the lower arrows end (criterion 4). The gaps of 16 px are between the rectangles; between the circles they are larger.

**Low or wide screens**: the height term wins (412×640, 600×640: 100 px), so nothing needs more height than today's 640 px. Wider than 452 px the screen is 420 px wide as today, and the arrows stop at 120 px.

**What was measured with the draft** over every card of `card-layout.spec.ts` (1440 different views, both languages, the longest message): nothing is cut and nothing scrolls inside the card at 360×640, 375×667, 360×700, 390×664, 390×701, 412×701, 412×740, 412×640, 360×800, 390×844, 412×915, 430×932, 440×956 and 600×640; the six buttons are in the same place for every card in each window (criterion 10); the text of Action reaches at most 0.85 of the radius (criterion 6). The least spare height of the card at 360×640 is 4 px, the same as today, because the card keeps its height; it is 8 px wider than today, which only helps.

## Files

| File                                    | Change                                                                                                                    |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `src/client/phone/arrowWalk.ts`         | new – the timing of a walk                                                                                                |
| `src/client/phone/arrowWalk.test.ts`    | new – fake clock                                                                                                          |
| `src/client/phone/phoneModel.ts`        | change – `canWalk`                                                                                                        |
| `src/client/phone/phoneModel.test.ts`   | change – `canWalk` for every screen and status                                                                            |
| `src/client/phone/phoneSession.ts`      | change – owns the walk; `pressArrow`, `releaseArrow`, `stopWalk`; ends it in `update`, `move`, Action, Magnifier, `close` |
| `src/client/phone/phoneSession.test.ts` | change – a walk over the fake socket, and every way it ends                                                               |
| `src/client/phone/pageEvents.ts`        | new – `watchLeaving({window, document}, left)`: `blur`, and `visibilitychange` to `hidden`                                |
| `src/client/phone/pageEvents.test.ts`   | new – like `networkEvents.test.ts`                                                                                        |
| `src/client/phone/pressButton.ts`       | change – `onHold`; capture before the press; `onPress` on top of it                                                       |
| `src/client/phone/pressButton.test.ts`  | new – a fake button (an `EventTarget` with `disabled`, `dataset`, `setPointerCapture`)                                    |
| `src/client/phone/dpad.ts`              | change – takes `{ press, release, step }`; the comment about the rotated button goes                                      |
| `src/client/phone/main.ts`              | change – wires the arrows, `keyup`, `watchLeaving`; arrow keys call `pressArrow`                                          |
| `src/client/phone/styles.css`           | change – as above                                                                                                         |
| `tests/e2e/pages.ts`                    | change – `fingersOf` also takes `touchMove` and `touchCancel`                                                             |
| `tests/e2e/pad.spec.ts`                 | change – three sizes with the new minimums; the two allowed parts                                                         |
| `tests/e2e/card-layout.spec.ts`         | change – `MIN_MAGNIFIER` 84; one new test for low and wide windows                                                        |
| `tests/e2e/hold.spec.ts`                | new – held arrows on the shared server (1 TV, 2 phones)                                                                   |
| documents                               | see step 8                                                                                                                |

No change of `src/shared/`, `src/server/`, `protocol.ts`, any room file, `docs/design/` or `.claude/`. No new dependency.

## Steps

Each step: tests first and see them fail, then code, `npm run check`, tick, commit. The minutes are the size of a step.

- [x] 1. **The timing** (30) — criteria 11, 12, 15 (unit). Commit `feat(035): the timing of a held arrow`.
  - `arrowWalk.test.ts` with `vi.useFakeTimers()`, recording `Date.now()` at every step:
    - a press and a release after 399 ms: one step, at 0; nothing more in the next 5 s;
    - five presses and releases 100 ms apart: five steps;
    - held: steps at exactly 0, 400, 650, 900, 1150, 1400; released at 651: three steps, then nothing for 5 s;
    - another holder at 500: a step at 500 in the new direction, then 900, 1150 in it, none in the old one; the release of the first holder at 600 changes nothing; the release of the second ends it;
    - `release` of an unknown holder and `end()` without a walk do nothing; after `end()` the same holder's release does nothing and nothing starts again;
    - a `step` that calls `end()` itself: no step after it (the order rule).
  - Not used by anything yet.
- [x] 2. **The session walks** (45) — criteria 11, 12, 15–18, 20 (unit). Commit `feat(035): the phone session walks while an arrow is held`.
  - `phoneModel.test.ts`: `canWalk` is true only on the pad, connected and joined; false on the keypad, `done`, `onTheWay`, `lobby`, `chooseElf`, `returning`, `replaced`, the form, `disconnected`, `connecting` and while `joining`.
  - `phoneSession.test.ts` (fake socket, fake timers): `pressArrow('ne', 'pointer 1')` sends `move ne` at once and again at 400 and 650 ms; `releaseArrow('pointer 1')` stops it; `releaseArrow('pointer 2')` does not.
  - The same file, one test for each end, each also checking that nothing is sent for 5 s after the return (a new socket opened and a new `phoneView` of the pad): the socket closes; `networkGone()`; `networkBack()` (renews the socket); a view with a keypad; a view with `screen: 'done'`; an `error` with `replaced`; `stopWalk()`; `pressAction()` and `pressMagnifier()` (each sends its own message once, after the last step); `move()` (one step, then nothing); `close()`.
  - A blocked step: the server answers nothing new and the steps go on every 250 ms (criterion 18 on the phone side).
- [ ] 3. **A hidden page and a lost focus** (15) — criterion 17 (unit). Commit `feat(035): the phone knows when the page is left`.
  - `pageEvents.test.ts`: `blur` on the window and `visibilitychange` to `hidden` call `left` once each; `visible`, `focus` and `online` do not.
  - Not wired yet.
- [ ] 4. **The layout** (60) — criteria 1, 3–10. Commit `feat(035): four big arrows, the magnifier above action`.
  - `pad.spec.ts`, "on a small phone the whole pad fits…": becomes a loop over 360×640, 390×844 and 412×915 (`phone.setViewportSize` before joining). `padPlaces` takes the window size; `buttonPlace` checks the minimums of the spec per window (arrow 96 / 106 / 112; Action 100 and the Magnifier 84 at all three) instead of 56, and that `offsetWidth` equals `offsetHeight` for an arrow (square) and its `transform` is `none` (not rotated). New checks in `padPlaces`: `nw` left of `ne` and above `sw`, `se` right of `sw` (criterion 1); the middles of the Magnifier and Action differ by less than 1 px in x, the Magnifier above Action, both right of the arrows, and the bottom of Action within 1 px of the bottom of `sw` (criterion 4); for every pair of the six rectangles the distance is at least 6 px between two arrows and at least 12 px otherwise (criterion 7). The message, both languages and "the places do not move" stay as they are (criteria 8, 10).
  - `pad.spec.ts`, first test: the icon of each arrow is turned by its own angle (`getComputedStyle(svg).transform` is the matrix of 45°, 135°, 225°, 315°), and a screenshot of the pad at 360×640 is attached to the report (`testInfo.attach`) for the review; no pixel comparison.
  - `card-layout.spec.ts`: `MIN_MAGNIFIER` becomes 84 (stronger, criterion 5). New test "on low and wide screens the height decides": with the fake server, at 412×640, 600×640 and 844×390 the arrows are 100 px and `scrollHeight` is at most 640; at 360×600 it is exactly 640 (as today); at 360×701 and 412×701 the card is at least 300 px high.
  - The existing tests of `card-layout.spec.ts` (every card of every room at 360×640, the keypad, the end screen with "its button is not where Action was", the walk, the lobby) run unchanged and must stay green (criteria 6, 9, 10).
  - Test: `npm run check`; then `npx playwright test pad card-layout return close-up action`.
- [ ] 5. **Holding walks** (60) — criteria 2, 11, 14–17, 19–21. Commit `feat(035): holding an arrow keeps walking`.
  - `pressButton.test.ts` with a fake button: `pointerdown` → capture, then `down(id)`; a disabled button or `button: 1` → nothing; a capture that throws → no `down`; `lostpointercapture` → `up(id)`, and `data-pressed` goes only with the newest pointer; `click` with `detail` 0 → `click()`, with `detail` 1 → nothing.
  - Code: `onHold`, `dpad.ts`, `main.ts` (`createDpad` with `pressArrow`/`releaseArrow`/`move`; arrow keys `pressArrow(dir, 'key ' + event.code)`; `keyup` → `releaseArrow`; `watchLeaving(…, () => session.stopWalk())`).
  - `pad.spec.ts`, "one press is exactly one step", **the two parts the spec allows**:
    - "a finger held for 3 seconds" becomes "a finger held toward the wall walks and stops at the release": held for 3 s toward a wall, at least 10 steps sent, all in its direction, the elf stays, and none in the second after the release;
    - "arrow keys, also held": five `keyboard.down` within a few ms are still one step (shorter than 400 ms); then a key held for 1 s toward a wall of furniture gives at least 4 steps and stops at `keyup`. The single presses of the four keys stay. The expected tiles of the following parts are recalculated; what they check does not change.
  - `pages.ts`: `fingersOf` takes `touchMove` and `touchCancel`. Note (_measured_): with CDP a `touchEnd` that lists a point lifts **that** point and keeps the others; `touchEnd` with `[]` lifts all.
  - Test: `npm run check`; then `npx playwright test pad action close-up return safe double-tap room skills`.
- [ ] 6. **E2E of held arrows** (60) — criteria 13–18, 20, 21. Commit `test(035): held arrows on a real phone`.
  - `hold.spec.ts`, shared server, `startedPair` (Ola Strongman at (4, 4), Kuba Tiny at (5, 5)), each test with `expectNoProblems`:
    - **walks and stops** (13, 21): Ola taps `ne` to (4, 3); holds `nw` for 2 s: the TV shows (3, 3), (2, 3), (1, 3) and (0, 3) one after another (a `MutationObserver` on `data-tile` of the TV records them), at least 3 steps are sent, Kuba stays at (5, 5); after the release no step is sent and the tile stays for 1 s; then zoom 1, no scroll, no selection. _Measured_: 8 steps sent at 0, 417, 668, 933, 1196, 1456, 1721, 1986 ms.
    - **a finger that slides** (14): hold `se`, `touchMove` onto the middle of `sw`, then off the pad: only `se` is sent and only `se` looks pressed; after `touchEnd` nothing more.
    - **a second finger** (15): finger 1 on `nw`, finger 2 on `se`: the next step is `se` at once; `touchEnd([finger 1])`; 700 ms later only `se` steps came after it and `se` still looks pressed; `touchEnd([])` ends it.
    - **Action and the Magnifier end the walk** (16): Ola walks `ne`, `ne` to (4, 2) beside the table and holds `se`, which the table blocks; finger 2 on the Magnifier: the close-up opens and is still open 1 s later, and no step is sent after `inspect`. The same with Action and `actionsSent`.
    - **a lost connection** (17): hold `nw`, then `window.dispatchEvent(new Event('offline'))`; after the arrows are enabled again, with the finger still down, nothing is sent for 1 s; after the release a tap is one step. _Measured_: 0 steps after the return.
    - **a cancelled touch and a lost focus** (17): `touchCancel` while held → no more steps; a held key and `window.dispatchEvent(new Event('blur'))` → no more steps (proves the wiring of `watchLeaving`).
    - **behind another elf** (18): Ola taps `ne`, `se` to (5, 3) and holds `sw`: she reaches (5, 4) and stays for 1 s, because Kuba is at (5, 5), without an error on any page; Kuba taps `se`; Ola goes on to (5, 6). _Measured_: as described.
    - **keys and clicks** (20): `keyboard.down('ArrowLeft')` repeated every 30 ms for 1 s and, separately, held once without repeats for 1 s: both give the same number of steps (± 1) and stop at `keyup`; `arrow.evaluate(el => el.click())` (a click without a pointer, as a screen reader does) is exactly one step and nothing in the next second. _Measured_: one step.
  - Then **all** E2E files, with nothing else running; write down the times.
- [ ] 7. **Breakages** (30) — no commit; results go into the night log. See the table below.
- [ ] 8. **Documents** (30). Test: `npm run check` (`tests/tooling/familyGuide.test.ts` counts the points of both guides). Commit `docs(035): big arrows and holding in the guides`.
  - `GDD.md` section 2: "D-pad rotated by 45°" becomes four square arrows in a 2×2 block, ↖ ↗ over ↙ ↘; one press = one step; holding walks on after 400 ms, a step every 250 ms; Action and the Magnifier one above the other on the right.
  - `VISION.md`: "a D-pad rotated by 45°" → "four big diagonal arrows; a tap is one step, holding walks on".
  - `ARCHITECTURE.md` line 138: "The four diagonal arrows map 1:1…"; one line on the walk: a series of ordinary `move` messages, timed on the phone (`arrowWalk.ts`).
  - `README.md` (root, line 65), `src/client/phone/README.md` (lines 3 and 17, and a paragraph on `arrowWalk.ts`, `canWalk`, `pageEvents.ts` and `onHold`), `tests/e2e/README.md` (`hold.spec.ts`, the `touchEnd` note of `fingersOf`).
  - Family guide: `pl.md` line 21 → „Jedno naciśnięcie strzałki to jeden krok. Przytrzymaj, żeby iść dalej.”; `en.md` → "One press of an arrow is one step. Hold it to keep walking." (one point each, so the count of points stays equal).
  - "Changed later" under the header of spec 006 (holding walks on, so criterion 10 and question 1 no longer hold; the cross is now four square arrows) and spec 009 (the Magnifier is straight above Action and bigger). The texts there stay.
  - `PROTOCOL.md` does not change: "one message = one tile" is still true.

### Breakages

Each is made by hand once, must turn a test red, and is taken back.

| Breakage                                            | Must be noticed by                                                    |
| --------------------------------------------------- | --------------------------------------------------------------------- |
| 300 ms delay, or 200 ms between steps               | `arrowWalk.test.ts`                                                   |
| the timer re-armed after the step instead of before | `arrowWalk.test.ts` ("a step that ends the walk")                     |
| `release` ends the walk whoever releases            | `arrowWalk.test.ts`; `hold.spec.ts` "a second finger"                 |
| `update` does not end the walk                      | `phoneSession.test.ts` (every end through the model)                  |
| `pressMagnifier` does not end the walk              | `phoneSession.test.ts`; `hold.spec.ts`                                |
| `click` with `detail` 0 calls `pressArrow`          | `pressButton.test.ts` cannot see it; `hold.spec.ts` "keys and clicks" |
| `lostpointercapture` replaced by `pointerup`        | `hold.spec.ts` "a cancelled touch"                                    |
| `event.repeat` not ignored for arrows               | `pad.spec.ts` (five fast `down` give one step); `hold.spec.ts`        |
| `blur` not wired                                    | `hold.spec.ts` "a lost focus"                                         |
| arrows of 96 px, or a gap of 4 px                   | `pad.spec.ts` (390×844 needs 106; gap 6)                              |
| `align-items: flex-end` back on `.controls`         | `pad.spec.ts` (Action level with the lower arrows)                    |
| the bottom padding of 24 px back                    | `pad.spec.ts` and `card-layout.spec.ts` (page higher than 640)        |

### Criteria

| Criterion | Step    | Test                                                                                                  |
| --------- | ------- | ----------------------------------------------------------------------------------------------------- |
| 1         | 4       | `pad.spec.ts` places, names (`expectArrows`), icon angles, attached screenshot                        |
| 2         | 4, 5    | existing `direction.test.ts`, "a tap on an arrow moves only the own elf"                              |
| 3         | 4       | `pad.spec.ts`, three windows                                                                          |
| 4, 5, 7   | 4       | `pad.spec.ts`, three windows; `card-layout.spec.ts` (`MIN_MAGNIFIER`)                                 |
| 6         | 4       | existing `card-layout.spec.ts` (`actionText`)                                                         |
| 8         | 4       | `pad.spec.ts` three windows, both languages, the longest message; `card-layout.spec.ts` low and wide  |
| 9, 10     | 4       | existing `card-layout.spec.ts`; `pad.spec.ts` "places do not move"                                    |
| 11        | 1, 2, 5 | `arrowWalk.test.ts`, `phoneSession.test.ts`; quick taps in `pad.spec.ts`                              |
| 12        | 1, 2    | `arrowWalk.test.ts`, `phoneSession.test.ts`                                                           |
| 13        | 6       | `hold.spec.ts` "walks and stops"                                                                      |
| 14        | 5, 6    | `pressButton.test.ts`; `hold.spec.ts` "a finger that slides"                                          |
| 15        | 1, 6    | `arrowWalk.test.ts`; `hold.spec.ts` "a second finger"                                                 |
| 16        | 2, 6    | `phoneSession.test.ts`; `hold.spec.ts`                                                                |
| 17        | 2, 3, 6 | `phoneSession.test.ts` (each end), `pageEvents.test.ts`; `hold.spec.ts` lost connection, cancel, blur |
| 18        | 2, 6    | `phoneSession.test.ts`; `hold.spec.ts` "behind another elf"                                           |
| 19        | –       | existing `action.spec.ts`, `close-up.spec.ts` (held 3 s)                                              |
| 20        | 2, 5, 6 | `phoneSession.test.ts` (`move` is one step); `pad.spec.ts` keys; `hold.spec.ts` keys and clicks       |
| 21        | 5, 6    | `hold.spec.ts` (zoom, scroll, selection); **playtest** on an iPhone and an Android phone              |
| 22        | all     | existing playthroughs; no room file changes                                                           |
| 23–25     | –       | **playtest**                                                                                          |

### Existing tests

- **Change on purpose** (allowed by the spec): in `pad.spec.ts` "one press is exactly one step", the parts "a finger held for 3 seconds" and "arrow keys, also held" (step 5). The tiles expected by the following parts of the same test change, because the elf ends elsewhere; their checks do not.
- **Made stronger**: `pad.spec.ts` `buttonPlace` (56 px → the spec's minimums, three windows instead of one) and the comment about the rotated rectangle; `card-layout.spec.ts` `MIN_MAGNIFIER` 56 → 84.
- **Helpers that rely on a tap of an arrow being one step**: `walk` in `pages.ts` (used by `replay.ts`, `walkOlaToTheSafe` and many files), `walkToTheTable` in `close-up.spec.ts`, `skills.spec.ts` line 73, `room.spec.ts`, `return.spec.ts`, `action.spec.ts`, and `touchscreen.tap` in `pad.spec.ts`. `locator.tap()` and `touchscreen.tap()` send `touchStart` and `touchEnd` together, so the page sees a press of a few milliseconds; only a page stalled for 400 ms between the two would take a second step. `keyboard.press` waits for the answer between down and up; also milliseconds.
- **Tests that hold a finger on an arrow on purpose**: `pad.spec.ts` "two fingers on two arrows" and "an arrow pressed at the wall" keep both fingers down only for one `expect` of `data-pressed` (a few ms when it passes at once). If that ever lasts 400 ms, a third step comes and the test fails; see "Risks". They do not change (_measured_: both passed with the draft).
- **Synthetic events**: `safe.spec.ts` `pressAtOnce` dispatches a `pointerdown` without a real pointer and expects that it hits `nothing`; with the capture first a hit would now throw before the press, but the test already requires that nothing is hit. `pad.spec.ts` "keys do nothing before the pad" dispatches a `keydown` of `ArrowUp` without a `keyup` while the pad is `inert`: it is swallowed before `pressArrow`, so no walk starts.
- **Counted buttons**: `return.spec.ts` (6 and 7 buttons when offline) and `expectArrows` (4 and 6) do not change.

## Risks and questions

### Where the spec looks wrong or cannot be met as written

The spec is not changed.

1. **"A pressed arrow has the colour of the elf as long as the finger is on it, also after the walk has ended for another reason"** conflicts with "a disabled button does not look pressed" (spec 006, `setEnabled`) when the walk ends because the connection is lost: the arrows are disabled then, at 40 % opacity. This plan keeps the old rule for a disabled pad and keeps the colour in every other case (Action, the Magnifier, another finger, a hidden page). See decision 8.
2. **"About 28 px"** matches arrows of 100 px with a gap of 8 px; the criterion asks only for 96 px. The plan uses 100 px, so the 28 px are needed.
3. **"The card keeps its height"** holds at 360×640 and up to 700 px of height. On taller phones the card is smaller than today (390×844: 426 instead of 444 px; 412×915: 483.8 instead of 515 px), because the larger arrows take it. Every card still fits with at least 136 px to spare (_measured_). Criterion 9 asks only for 360×640.
4. **Found, not caused**: today, on phones 701 to about 712 px high and 360 or 390 px wide, some close-ups on Hard scroll inside the card (_measured_ in today's code: 110 of 2880 views at 360×701; with the draft 53). This plan does not fix it, because the card is out of scope; it is worth a story.
5. **320 px wide phones** (not in the spec): the arrows are 88 px and Action 92 px, smaller than today's 100, but today the pad is 4 px wider than such a screen and scrolls sideways; the new one fits.
6. **Criterion 12 in a browser**: real timers are late by a few ms each, and a chain of timeouts adds them up (_measured_: the 8th step at 1986 ms instead of 1900). The exact table is checked with the fake clock only, as the spec says.

### Choices

| #   | Question                                       | Options                                                                                                | Chosen | Why                                                                                                                                                   | Cost to change later |
| --- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| 1   | Who owns the walk?                             | a) `phoneSession`, b) `main.ts` ending it in `render`, c) `dpad.ts`                                    | a      | the session sees every model change and is tested with a fake socket and clock; b and c would leave most ends to E2E                                  | small                |
| 2   | The clock                                      | a) global timers with `vi.useFakeTimers`, b) an injected clock                                         | a      | the session already works this way                                                                                                                    | small                |
| 3   | The timer                                      | a) chained `setTimeout`, b) `setInterval` after the first, c) times computed from the press            | a      | simplest; a late phone never sends two steps at once; drift is a few ms a step                                                                        | one function         |
| 4   | Where the 28 px come from                      | a) page margins 20/24 → 8/12 and the gap under the header 16 → 12, b) the gaps of the pad, c) the card | a      | the spec says margins and gaps; the gaps of 10 px around the message keep it apart from the card and the arrows                                       | CSS                  |
| 5   | How the size follows the phone                 | a) one CSS `min()` of width and height, b) steps in media queries, c) measured in JS                   | a      | continuous, no code, the height decides on low screens                                                                                                | CSS                  |
| 6   | Sizes of Action and the Magnifier              | a) from the arrow (+4 / −12 px), b) fixed 104 / 88 px                                                  | a      | they grow with the arrows and fill the column exactly; at 360 the result is the same                                                                  | CSS                  |
| 7   | Padding of the keypad screen                   | a) only the pad changes, b) the keypad gets the same padding                                           | a      | the keypad is out of scope and its test needs exactly 640 px; the header moves 12 px up and 8 px sideways when the keypad opens or closes             | CSS                  |
| 8   | A pressed arrow on a disabled pad              | a) not coloured, as today, b) coloured while the finger is down                                        | a      | one rule for all disabled buttons; the status line tells why                                                                                          | small                |
| 9   | Capture before or after the press              | a) before, b) after, as today                                                                          | a      | a walk must never start without a release that will come                                                                                              | one line             |
| 10  | The holder of a key                            | a) `event.code`, b) `event.key`                                                                        | a      | a modifier pressed during the hold does not change the code, so the `keyup` still matches                                                             | one line             |
| 11  | More against the iOS loupe and long-press menu | a) nothing more until the playtest, b) `preventDefault` on `touchstart` of the arrows                  | a      | `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none` and the `contextmenu` guard exist; b also stops the clicks of screen readers | small                |
| 12  | Two fingers on the same arrow                  | a) coloured while the newest finger is down, b) count all fingers                                      | a      | one variable; a count could stay wrong after a disabled phase without `lostpointercapture`                                                            | small                |
| 13  | The E2E file                                   | a) new `hold.spec.ts` on the shared server, b) more parts in `pad.spec.ts`                             | a      | `pad.spec.ts` is already long; no own server is needed                                                                                                | none                 |

### Risks

- **iOS Safari** may still show the text loupe on a double tap and hold, or vibrate on a long press on Android; only the playtest shows it (criterion 21). If it does, decision 11 b is the fallback, tested again with VoiceOver.
- **A stalled phone** (main thread blocked for over 400 ms between a touch and its release) takes one extra step, because the timer can run before the queued release. The same stall today delays the tap itself. Not testable without a slow device.
- **Two E2E parts that hold two fingers for one `expect`** (above) could get a third step on a very busy machine. If that happens, send the touches and read `data-pressed` inside one `evaluate`, instead of changing what is expected.
- **macOS**: a `keyup` of an arrow does not come while Cmd is held, so a key walk would go on until the next key or the end of the screen. The laptop of the family runs Windows; not handled.
- **The E2E suite was not run in full with the draft.** _Measured_ with the draft (layout and walk, without the test changes of this plan): all of `action`, `close-up`, `double-tap`, `elf-choice`, `return`, `room`, `skills` and `pad.spec.ts`, and the non-room tests of `card-layout.spec.ts` (keypad, end screen, walk, lobby, plates and items) passed, except the expected part "a finger held for 3 seconds" of `pad.spec.ts`; the room tests of `card-layout.spec.ts` ran for 5 of 11 rooms (all green) before I stopped them, and the measurement above covered every room. The drafts of all cases of step 6 passed. The full run is step 6.
- **`svh` and `env(safe-area-inset-*)`** were measured only in Chromium; on a real iPhone the bottom inset can be larger than 12 px (with `viewport-fit=cover`), which then moves the pad up and makes the page scroll a little on 640 px, as today with 24 px.

### Open questions

None for the spec. Decisions 7, 8 and 11 are the ones Bartosz may want to see; all are cheap to change. Every choice above was taken by Claude in night mode on 2026-12-21 with the recommended option, to be confirmed by Bartosz (see `docs/night-log/2026-12-21.md`).

## ADR

Needed? **No.** No new dependency, no change of the protocol, the server, the structure or the rooms. The walk is a client-side timing of existing `move` messages.
