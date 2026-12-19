# Plan 012. Sharp picture on the TV

- Spec: `docs/specs/012-sharp-picture.md` (story S-30)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Branch: `night/2026-12-19` (night mode; otherwise `feat/012-sharp-picture`)

## Approach

The game size of Phaser becomes the size of the drawing, and the main camera of each scene is zoomed by `drawing width / 1280` with its origin at 0, 0. So every position in the scenes stays in the
1280×720 layout, and Phaser draws `Graphics` sharp by itself. Texts are textures, so each one gets a `resolution` equal to the same scale; the dashed empty place gets a texture of that size.
Only the TV client changes.

_Measured_ below means: run in a throwaway prototype outside the repo (this computer: desktop i7-7700K, RTX 3080 Ti, Windows, Chromium of Playwright 1.66). Everything else is read in the source of Phaser 4.3.0 or expected, and says so.
The prototype first followed the window with events and then with the check every 200 ms. The existing E2E tests, the windows of size zero and the count of textures were run with the first version, the times and the second lobby with the second one.

### Size of the drawing

```ts
// src/client/tv/pictureSize.ts (new, pure)
export interface Size {
  readonly width: number;
  readonly height: number;
}
export function pictureLimit(search: string): number; // 720, 1080 or 2160 (height)
export function pictureSize(window: Size, pixelRatio: number, limit: number): Size;
/** The size to change to, or null: only when two readings are equal and differ from the current drawing. */
export function settledSize(previous: Size, wanted: Size, current: Size): Size | null;
```

- The height is calculated first: `min(height, width × 9/16) × ratio`, rounded, clamped to 720..limit; the width is `height × 16/9`, rounded. A window of 1366×768 gives 1365×768, so one scale is enough for both axes.
- **Scale Manager:** `FIT` and `CENTER_BOTH` stay. `setGameSize` changes the buffer and the shape, and `FIT` still calculates the CSS place from the window. _Measured:_ all eight rows of the table and the three
  addresses give the exact size and the same place as today, also 1920×1200 (margin 60) and 1000×1000 (1000×562.5 at y = 218).
- The first size goes into the config of the game, so the first picture is already sharp.

### Following the window

- `main.ts` compares the wanted size with the drawing every 200 ms (`setInterval`) and calls `setGameSize` when two readings in a row are the same. This is the debounce as well: while the edge is dragged, Phaser stretches the old drawing.
- **Why not `resize` and `matchMedia`:** _measured_, a change of only `devicePixelRatio` through CDP sends neither `resize` nor `change` of `matchMedia`, in all three modes of Chromium, although `devicePixelRatio` is already new. The test could
  not check the listener, and one reading of two numbers covers F11, window, zoom and another screen without arming anything again.
- _Measured:_ the new size comes 348–412 ms after the change, for the window and for the ratio alone; one WebSocket all the time.
- A window of size zero gives the lower limit. _Measured_ with a frame of 0×0 that grows to 1920×1080, and with a window of 1×1: no errors.

### Scenes

```ts
// src/client/tv/sceneParts.ts
export const pictureScale = (scene: Phaser.Scene): number => scene.scale.width / WIDTH;
export function fitCamera(scene: Phaser.Scene): void; // setOrigin(0).setZoom(pictureScale(scene))
```

- Both scenes keep `drawnScale` next to `drawn`, reset to 0 in `create()`, because `scene.start` makes a new camera. `update()` compares it with `pictureScale(this)`; there is no listener to remove.
- **Lobby:** redraws when the view **or** the scale is different.
- **Room:** for a new scale only `fitCamera` and, when a view was already drawn, `drawTexts`. Room, furniture, elves and slides are not touched.
- **Empty place:** first `changing.removeAll(true)`, then the old texture is removed and one of `ceil(size × scale)` is made, with `ctx.scale(scale, scale)`; the image gets `setScale(1 / scale)`. One key, so nothing is left behind.
  `createTexture` keeps its early return for the glow, which stays 1280×720 and is stretched.
- `addText` passes `resolution: pictureScale(scene)`. Phaser measures and wraps in layout pixels and multiplies only the canvas, so `getWrappedText`, `setFontSize`, `label.width`, letter and line spacing need no change.
- `roundPixels` stays off, as today. Input goes through `getWorldPoint`, so the label needs no change. _Measured_ at 1920×1080 and 3840×2160: a click on it switches, clicks below and to the left do nothing.

| Measured in the prototype                                                   | Result                                                                                           |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| old build and prototype at 1280×720, lobby and room                         | 0 changed pixels                                                                                 |
| existing E2E tests, 62                                                      | 60 pass; 1 is the old size in `tv-scale.spec.ts`, 1 only because the prototype used another port |
| texts of lobby (23) and room (5) at 1.5 and 3 times                         | the same box, size, lines and shortened name: difference 0                                       |
| edges of the ink of these texts                                             | ≤ 0.67 px, except letters of the room code: 1.33 px at 1920×1080 (see risks)                     |
| blurred pixels in 4K, normal against `?picture=720`: a code letter / a name | 291 against 1169 (25%) / 1662 against 7202 (23%); the limit is 50%                               |
| 5 changes of size there and back in the room                                | 12 WebGL textures before and after; 0 changed pixels                                             |
| a second lobby after a game at 1920×1080                                    | sharp, no errors                                                                                 |
| QR code, 3 points of every module and of the quiet zone, at all three sizes | 3915 points, 0 wrong                                                                             |

Rounded corners, circles and edges look smooth in the 4K pictures. Phaser draws circles and rounded rectangles as shapes calculated for every pixel, and keeps more points of other curves when the zoom grows. Nothing to do here.

## Files

| File                                                  | Change                                                                   |
| ----------------------------------------------------- | ------------------------------------------------------------------------ |
| `src/client/tv/pictureSize.ts`, `pictureSize.test.ts` | new – size, limit from the address, settled change                       |
| `src/client/tv/main.ts`                               | size of the game, check every 200 ms                                     |
| `src/client/tv/sceneParts.ts`                         | `pictureScale`, `fitCamera`, resolution of texts                         |
| `src/client/tv/LobbyScene.ts`, `RoomScene.ts`         | zoom, drawing again for a new scale, texture of the empty place          |
| `src/client/tv/screen.ts`                             | comment: the size of the layout, not of the picture                      |
| `tests/e2e/tv-scale.spec.ts`                          | sizes from the table, addresses, change of size and ratio                |
| `tests/e2e/sharp-picture.spec.ts`                     | new – sharpness, places, running game, label, QR, second game            |
| `tests/e2e/pages.ts`                                  | `openTv` with viewport, ratio and query (defaults as today); new helpers |
| `ARCHITECTURE.md`, both READMEs, backlog, review      | see step 8                                                               |

## Steps

Each step: test first, then code, `npm run check`, commit `…(012): …`.

- [x] 1. **Pure size.** `pictureSize.ts` — test: `pictureSize.test.ts` checks all rows of the table, 1366×768, 0×0, `?picture=1080`, `720`, `abc`, none and `1080` in a smaller window, and that `settledSize` waits for two equal readings and returns null for the current size.
- [x] 2. **Sharp drawing from the start.** Config of the game, camera, texts, empty place, `drawnScale`. `main.ts` does not follow changes yet — test: `tv-scale.spec.ts` gets the table (size ±1, place, no problems; contexts with `deviceScaleFactor`) and the
      three addresses at 3840×2160. Then the whole `npm run test:e2e`: every other expectation is unchanged (criteria 1, 2, 9).
- [x] 3. **Following the window.** The check every 200 ms — test: `tv-scale.spec.ts` changes the window 1280×720 → 1920×1080 → back with `setViewportSize`, and only the ratio with CDP `Emulation.setDeviceMetricsOverride` (1 → 1.5 → 1); each within 1 s, one socket (criterion 6).
      Also a window of 1×1 and back without problems.
- [x] 4. **E2E: sharpness and places.** In `pages.ts`: `openTv(browser, { viewport, ratio, query })`, `scaledPart(part, scale)` and `blurredPixels` (luminance 10–90% between the darkest and the brightest pixel of the part). `picture` and `countPixels` stay for 1280×720, and their comment says so — test in `sharp-picture.spec.ts`:
  - criterion 3: the inside of a code box and a name in the strip at 3840×2160; normal × 2 < `?picture=720`,
  - criterion 4: three TV pages of one game. Edges of the QR box, a code box, a tile, a pill and an elf, found by color, ±1 layout px; the ink boxes of title, tagline, description, a shortened name and the strip ±1 px. A letter of the room code is compared by its box, not by its ink (see risks).
- [x] 5. **E2E: a running game.** `sharp-picture.spec.ts` — test for criterion 5: elves moved, safe open (the helpers of `safe.spec.ts` that are needed move to `pages.ts`), a napping player in the strip; 1280 → 1920 → 1280. Size within 1 s, `data-tile` unchanged, blurred pixels of a name at 1920×1080 fewer than
      with `?picture=720`, at the end `changedPixels` as in the existing tests, TV socket opened once, phones with the same screen and no new messages. A second test closes the socket of the TV with `routeWebSocket` and checks that the status pill keeps its place and is sharp after the change.
- [x] 6. **E2E: label, QR, second game.** `sharp-picture.spec.ts` — tests: the click of criterion 7 at both sizes; criterion 8 reads 3 points in every module and the quiet zone and compares them with `qrMatrix(tv-join-url)`; criterion 10 plays to the end at 1920×1080, plays again, starts, and checks blur in both scenes and `expectNoProblems`.
- [x] 7. **Smoothness, once.** A script in the scratchpad, not in the repo (criterion 11):
  - `npm run start` on a free port, headed Chromium with `--enable-gpu`; first write down the graphics card (`UNMASKED_RENDERER_WEBGL`) and the refresh rate. A software renderer (SwiftShader) or a hidden window makes the result invalid.
  - 6 phones in **another** browser process, two of them walking back and forth on a path without obstacles; check with `data-tile` that both keep changing tiles.
  - 10 s of `requestAnimationFrame` intervals at 1920×1080 and 3840×2160, one TV page at a time: average, share over 34 ms, longest, time of the game step.
  - Results with the name of the computer go to `docs/reviews/012-sharp-picture.md`, in the section "Smoothness"; if the review does not exist yet, to the night log, and the reviewer copies them.
  - In the same script, count the WebGL textures before and after 5 changes of size there and back, in the lobby and in the room: the number must not grow (the prototype counted them only in its first version).
  - If the target is missed: measure with `?picture=1080` and `?picture=720`. A long game step means our drawing (fix it here if it is small); a short one means the graphics card. Do not change the limit or the spec: write it down for Bartosz, with `?picture=1080` as the way to play.
- [ ] 8. **Documents.** `ARCHITECTURE.md` (a short section on layout and drawing), `src/client/tv/README.md` (scale, `drawnScale`, `?picture=`), `tests/e2e/README.md` (sizes other than 1280×720, the new helpers), backlog — test: the whole `npm run check` and `npm run test:e2e`.

### Criteria

| Criterion | Step | Criterion | Step                  |
| --------- | ---- | --------- | --------------------- |
| 1, 9      | 1, 2 | 6         | 1, 3                  |
| 2         | 2, 8 | 7, 8, 10  | 6                     |
| 3, 4      | 4    | 11        | 7                     |
| 5         | 3, 5 | 12        | playtest with Bartosz |

## Risks and questions

Decided in night mode, to be confirmed by Bartosz:

- **Criterion 4 cannot be met to the letter for single glyphs.** At 1280×720 Windows fits letters to whole pixels, so the edge of a letter 46 px high is up to 1.67 px and its middle up to 1.27 px from the one at 1920×1080 (_measured_ for the Polish alphabet). The text boxes are equal. Options: accept and test boxes for the room code /
  switch the fitting off (`textRendering`), which would change the picture at 1280×720 and break criterion 2. **Chosen: accept**; a later change is small.
- **Criterion 8 is checked without a QR reader.** `BarcodeDetector` is absent in this Chromium (_measured_, headless and headed), and a library would be a new dependency. The test proves that the pixels on the screen are exactly the code that encodes the shown address, with its quiet zone.
  It does not prove that a camera reads it from the sofa; the playtest does. Cost of a reader later: small.
- **"A status on the TV" in criterion 5.** The status pill is shown only without a connection, when the page reconnects anyway. So "the connection is not opened again" is tested with a napping player, and the pill in a test of its own.
- **The computer of criterion 11.** This one is a desktop with a strong graphics card, not a laptop. A first, invalid run of the prototype (the walkers stopped at obstacles) gave 60 fps headless, 144 fps headed (the limit of the monitor), no frame over 34 ms and a game step below 0.8 ms at both sizes. It says nothing about a laptop
  with integrated graphics. Unless step 7 runs on the laptop, criterion 11 stays open for Bartosz.
- **A check every 200 ms** instead of events: the cost is two numbers five times a second. A hidden page is slowed down by the browser and follows when it is shown again. Changing to events later concerns only `main.ts`.
- **A real change of zoom or of the screen** was not tried, only CDP and the size of the window; the playtest includes Ctrl and +, and F11.
- **4K pictures make the E2E slower** (the suite takes 8.6 minutes now, _measured_). So 4K is used only where a criterion names it, and parts of the screen are taken instead of the whole.
- **Windows with odd sizes** (e.g. 1366×768): a margin may fall between physical pixels, and the browser then blurs slightly. Full screen on a 16:9 screen has no margins.

No questions block the start.

## ADR

Needed? No. No new dependency, protocol rule or structure; the scale lives in one file and two helpers.
