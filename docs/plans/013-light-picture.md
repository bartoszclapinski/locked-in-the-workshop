# Plan 013. Light picture for the Christmas laptop

- Spec: `docs/specs/013-light-picture.md` (story S-47)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Branch: `night/2026-12-19` (night mode; otherwise `feat/013-light-picture`)

## Approach

The code change is two constants in `pictureSize.ts`: the default limit becomes 1080, and 2160 joins the values that the address may ask for. Phaser already handles a drawing smaller than its place
(that is `?picture=720` today), so the scenes, the input and `main.ts` stay as they are. The work is in the tests: the 4K checks ask for 4K in the address, and a 4K window with `/tv/` gets checks of its own.

```ts
/** Full HD, so the laptop with integrated graphics draws a light picture on a 4K screen, too. */
const DEFAULT_LIMIT = 1080;
/** What `?picture=` in the address may ask for: less for a slow computer, 4K for a strong graphics card. */
const LIMITS = [720, 1080, 2160];
```

_Measured_ below means: run in a throwaway copy outside the repo with this change and a draft of all the E2E tests of this plan (desktop with RTX 3080 Ti, headless Chromium). It says nothing about speed on the laptop.

### The trap: tests that stay green but check something else

_Measured:_ with only the code changed, 6 unit tests and 5 E2E tests fail. The layout test and the label and QR test at 3840×2160 **still pass**, but they then check the enlarged Full HD picture, and nobody checks 4K.
So they must get `?picture=2160` although they are green, and every case in a 4K window also checks `drawingSize`, so it cannot quietly test the wrong drawing.

### Helpers when the drawing is smaller than the window

No helper in `pages.ts` changes. `edgesOf`, `blurredPixels` and `colorsAt` read a screenshot of the page, and `windowScale` is window / layout (3 in a 4K window), not drawing / layout (1.5). The mouse uses the same CSS
pixels, and Phaser converts them to the drawing. _Measured_ with `/tv/` at 3840×2160: the label and QR test passes with its limits unchanged (4 runs), and so does the layout test with ±1 px (4 runs).
All contexts of these tests have `devicePixelRatio` 1; the helpers do not support another ratio, and no new test needs it.

### The blur limit of criterion 4

The old way, the inside of the **first** letter of the code, cannot be used here: the code is random, and the results of good and broken pictures overlap. All four letters counted together do not. A "broken" picture has a drawing
of 1920×1080 with texts made for 1280×720 (`resolution: 1` in `addText`), which is exactly "only enlarged". _Measured_ for all 12 codes of `content/room-codes.json`, blurred pixels relative to `?picture=720`:

| Part                          | Right picture | Broken picture | With `?picture=2160` |
| ----------------------------- | ------------- | -------------- | -------------------- |
| first letter of the code      | 0.60–0.91     | 0.82–1.42      | 0.21–0.29            |
| four letters, added           | 0.66–0.82     | 0.95–1.18      | 0.23–0.26            |
| „Ola” in the strip (one name) | 0.72          | 0.97           | 0.27                 |

**Chosen limit: 0.88** for the four letters and for the name (`ENLARGED_FULL_HD_TEXT`). The limits 0.5, 0.73 and 0.58 of spec 012 stay.
A drawing of 1280×720 by mistake gives 1.00, which is also too much.

## Files

| File                                                | Change                                                                           |
| --------------------------------------------------- | -------------------------------------------------------------------------------- |
| `src/client/tv/pictureSize.ts`                      | the two constants above; `MAX_HEIGHT` disappears                                 |
| `src/client/tv/pictureSize.test.ts`                 | the table with both addresses, the wrong values                                  |
| `tests/e2e/tv-scale.spec.ts`                        | the table with both addresses, four addresses in 4K, the window that grows to 4K |
| `tests/e2e/sharp-picture.spec.ts`                   | `?picture=2160` in three tests, then the same checks with `/tv/` in a 4K window  |
| `ARCHITECTURE.md`, two READMEs, spec 012, `BACKLOG` | see step 3                                                                       |

## Steps

Each step: `npm run check`, the named E2E files, commit `…(013): …`.

- [x] 1. **The new default.** Code and all changed expectations in one commit, because otherwise the E2E suite would be red in between. Tests first, and see them fail:
  - `pictureSize.test.ts`: the nine windows of the spec with `''` and with `?picture=2160`, also 1366×768 and 0×0; in a 4K window `''`, `?picture=`, `abc`, `4k` and `1080` give 1920×1080, `720` gives 1280×720, `2160` gives 3840×2160; `?picture=2160` does not enlarge 1600×900.
  - `tv-scale.spec.ts`: `WINDOWS` gets 2560×1440 at 1 and a drawing for each of the two addresses, so 18 cases (criterion 1); `ADDRESSES` gets `?picture=4k`, and `abc` expects 1920×1080 (criterion 2).
  - `tv-scale.spec.ts`, new test in "an open tv page follows" (criterion 7): 1920×1080 → 3840×2160 → 1920×1080. Within 1 s the canvas has the box of the whole window; after 600 ms more, longer than the page needs to follow, the drawing is still 1920×1080. One socket, no problems.
  - `sharp-picture.spec.ts`: only the address changes to `?picture=2160`, with all limits as they are (criterion 6), in these three places: the `tv` page of "in 4K the letters have more pixels…" (not its `?picture=720` page),
    the 3840×2160 page of "every size of the window has the same layout", and the 3840×2160 case of "a click on the label changes the language…". All other tests there use Full HD or smaller and do not change.
  - Commit `feat(013): the tv draws at most full hd by default`.
- [ ] 2. **A 4K window with the normal address.** `sharp-picture.spec.ts`; the code is there already, so the proof is to break it (below).
  - Letters (criterion 4): the test gets a third page with `/tv/` in the same game. `expectSharper` takes one part or a list and adds the numbers; `CODE_LETTERS` are the four boxes, 70 px apart. Limit 0.88, with a comment that has the measured ranges. The page with `?picture=2160` keeps its first letter and 0.5.
  - Layout (criterion 3): a fourth page, 3840×2160 with `/tv/`. The message of a failure also names the address. `test.setTimeout(60_000)`, because the test took 20 s instead of 13 s (_measured_) and the limit is 30 s.
  - Label and QR code (criterion 5): a third case, 3840×2160 with `/tv/`.
  - Each of the three checks with `drawingSize` that `/tv/` draws 1920×1080 and `?picture=2160` draws 3840×2160.
  - **Proof, not committed:** with `resolution: 1` in `addText` the new letters check must fail; with `DEFAULT_LIMIT = 2160` all three tests must fail on `drawingSize`. Write the results in the night log, then restore the code.
  - Commit `test(013): a 4k window with the normal address`.
- [ ] 3. **Documents.** Test: the whole `npm run check` and `npm run test:e2e` (79 tests before, 92 expected).
  - `ARCHITECTURE.md`, "Size of the TV picture": the drawing goes up to 1920×1080, `?picture=2160` allows 4K and `?picture=720` helps a slow computer; above the limit the browser enlarges it. Why: the hardware in GDD section 10.
  - `src/client/tv/README.md`: "follows the screen up to 4K" and the list of addresses.
  - `tests/e2e/README.md`: a 4K window draws Full HD unless the address has `?picture=2160`; the helpers count from the window, not from the drawing; blur of the code is compared on all four letters.
  - `docs/specs/012-sharp-picture.md`: a note under the header that spec 013 changed the upper limit, the result of a wrong `?picture=` and criterion 11. Nothing else there changes.
  - `docs/backlog/BACKLOG.md`: status of S-47 and the link to this plan.
  - Commit `docs(013): …`.

### Criteria

| Criterion                              | Step | Test                                                            |
| -------------------------------------- | ---- | --------------------------------------------------------------- |
| 1. Table                               | 1    | `pictureSize.test.ts`, `tv-scale.spec.ts`                       |
| 2. Addresses                           | 1    | `pictureSize.test.ts`, `tv-scale.spec.ts`                       |
| 3. Same layout with `/tv/` in 4K       | 2    | `sharp-picture.spec.ts`, layout                                 |
| 4. Sharper than `?picture=720`         | 2    | `sharp-picture.spec.ts`, letters                                |
| 5. Label and QR code with `/tv/` in 4K | 2    | `sharp-picture.spec.ts`, label and QR code                      |
| 6. 4K tests with their old limits      | 1    | `sharp-picture.spec.ts`, the three tests above                  |
| 7. Window grows and shrinks            | 1    | `tv-scale.spec.ts`, "an open tv page follows"                   |
| 8. Smooth on the laptop                | –    | **Bartosz**, playtest: Dell XPS, 4K TV, full screen, frame rate |
| 9. Easy to read from the sofa          | –    | **Bartosz**, playtest: `/tv/` against `/tv/?picture=2160`       |

## Risks and questions

- **The gain is modest for the eye.** In a 4K window `/tv/` has about 18–34% fewer blurred pixels in the code than the old 1280×720 picture, against about 75% with 4K. That is the price of the decision; criterion 9 says whether it is enough.
- **Blur depends on how the browser enlarges and on the fonts.** The limit was measured only on this computer and in headless Chromium. If it fails elsewhere, measure both columns again instead of only raising the limit. A new room code can also move the ranges.
- **The margin is smallest for the code:** 0.82 (ELFY) against a limit of 0.88, and 0.95 (PIEC) for a broken picture. The numbers for the name were the same in 3 readings, and the code gave 0.66–0.68 in 4 runs of the real test.
- **Time of the E2E tests:** `tv-scale` and `sharp-picture` together took 1.5 minutes instead of 1.3 (_measured_).
- **Not measured:** the whole E2E suite with this change (only these two files ran), the `drawingSize` checks in the letters and layout tests (the draft had them only in the label test; there they failed with the old default, as they should), and anything on the laptop or the TV.

No questions block the start.

## ADR

Needed? No. No new dependency, protocol rule or structure; the limit was decided by Bartosz in GDD section 10.
