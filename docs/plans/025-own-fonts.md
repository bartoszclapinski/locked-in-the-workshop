# Plan 025. Own fonts

- Spec: `docs/specs/025-own-fonts.md` (story S-49)
- Status: In progress <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Branch: `night/2026-12-20` (night mode, rule 1; otherwise `feat/025-own-fonts`)

## Approach

Two small font files are made once from the original fonts and put into `assets/fonts/`. Vite copies them, and the server already sends `.woff2`, so both pages get them without internet.
On the phone CSS alone does the rest: one file with the two fonts, and every bold text gets Fredoka. On the TV Phaser starts only when the fonts are there, or after 3 seconds with the font of the device.
The text style and the measuring of texts come from one new file, `fonts.ts`, so they can never disagree.

The order is: files, the list of letters, one place for the font of the TV, space for wider letters, the switch on the TV, the switch on the phone, E2E, documents. The layout gets its space **before** the letters get wider, so the game is whole and green after every step.

No change of the protocol, the server, `GameState` or the rooms. No new dependency in `package.json`, no ADR.

_Measured_ means: run on 2026-12-20 in a throwaway copy of the repo outside the repo, with the files described here, in Chromium on the development computer. Safari, a real phone and a TV were not tested. Everything else is read from the code or reasoned.

## The font files

| File                           | From                             | Weights    | Size (_measured_) |
| ------------------------------ | -------------------------------- | ---------- | ----------------- |
| `assets/fonts/fredoka.woff2`   | `Fredoka[wdth,wght].ttf` 2.001   | 600 to 700 | 28 700 bytes      |
| `assets/fonts/rubik.woff2`     | `Rubik[wght].ttf` 2.300          | 400 to 600 | 41 336 bytes      |
| `assets/fonts/OFL-Fredoka.txt` | `OFL.txt` of Fredoka, unchanged  |            |                   |
| `assets/fonts/OFL-Rubik.txt`   | `OFL.txt` of Rubik, unchanged    |            |                   |
| `assets/fonts/make_fonts.py`   | Appendix A                       |            |                   |
| `assets/fonts/README.md`       | how it was made, what is changed |            |                   |

Both pages load both fonts, so one page takes about **70 KB of the allowed 300 KB**.

**Source.** The repository of Google Fonts, always at these commits, so that nobody gets another version:

```
https://raw.githubusercontent.com/google/fonts/9fafeffb0e3eb30a65af162335a04498692279f8/ofl/fredoka/Fredoka%5Bwdth,wght%5D.ttf
https://raw.githubusercontent.com/google/fonts/9fafeffb0e3eb30a65af162335a04498692279f8/ofl/fredoka/OFL.txt
https://raw.githubusercontent.com/google/fonts/e09ebe46ba39be6077deb3fe9a866fce278bb9f8/ofl/rubik/Rubik%5Bwght%5D.ttf
https://raw.githubusercontent.com/google/fonts/e09ebe46ba39be6077deb3fe9a866fce278bb9f8/ofl/rubik/OFL.txt
```

| SHA-256                                                            | File                     |
| ------------------------------------------------------------------ | ------------------------ |
| `2ba02e68b152868aef9ba28e24b3648c7d457fe6f25c761f2c2c53fb61a73fc8` | `Fredoka[wdth,wght].ttf` |
| `1b3a7437ba2af80e465e773ed60c5036d1ba6ace492d89046dbcf18fb31e4e88` | `Rubik[wght].ttf`        |
| `7d53e45fc15d98c83952818c45afb044d059e9d21b0f6443b9303bfb1e8faedf` | the made `fredoka.woff2` |
| `7f51f90bb3ba41e4f39e242448dedcb80418aff94cd7575ab57039f17abf5127` | the made `rubik.woff2`   |

**Tools.** Python 3.12.1 is on this computer (`python`, `py`) and has fonttools 4.63.0, but not `brotli`, which woff2 needs. So both go into a virtual environment outside the repo; the game itself never needs Python:

```bash
python -m venv <temp>/venv
<temp>/venv/Scripts/python -m pip install fonttools==4.63.0 brotli==1.2.1
# The two originals are in <temp>/originals, under their own names, as in the table above.
<temp>/venv/Scripts/python -I <repo>/assets/fonts/make_fonts.py <temp>/originals <repo>/assets/fonts
```

_Measured_: the script gave the same bytes in two runs, so a wrong SHA-256 means another original or another version of a tool. Not `pyftsubset` alone: it cannot limit the weights or add letters.

**What survives the cut.** The Latin letters of Europe (a name may have ö or č), the separate marks, the digits and the signs of texts; the features `ccmp`, `kern`, `liga`, `mark` and `mkmk`; the axis `wght`, limited to the weights above. The width axis of Fredoka is fixed at 100. Hebrew, Cyrillic and Arabic go away.

**Ready Polish letters in Fredoka: yes.** The script adds Ą Ć Ę Ń Ś Ź Ż ą ć ę ń ś ź ż as glyphs made of the letter and the mark, in the place the font itself gives to the mark, for both ends of the weights. _Measured_:

- in weight 600 and 700 no pixel of the 14 letters differs visibly from the ones Chromium builds from marks; the file is 44 bytes bigger;
- the new letters have no kerning of their own, so „Zażółć gęślą jaźń” at 24 px is 0.5 px wider, which nobody can see;
- then no browser has to build anything, so the iPhone has the same letters as the rest. Without them Safari might take single letters from Rubik, and nobody could find out here;
- the license allows it: neither `OFL.txt` declares a Reserved Font Name, so the changed files may keep their names. `assets/fonts/README.md` says what was changed, and both licenses stay next to the files.

## Serving

- `assets/` is already the `publicDir` of Vite. So `assets/fonts/*` are at `/fonts/*` in `npm run dev` and in `dist/fonts/`, **with the licenses**, without any change in `vite.config.ts`. The names have no hash. That is fine, because `staticFiles.ts` sends no cache headers, so a changed file is never taken from an old cache. Every loaded page takes 70 KB from the laptop again.
- New file `src/client/common/fonts.css` with two `@font-face` rules: `url('/fonts/…')`, `font-weight: 600 700` and `400 600`, `font-display: block`. Both `index.html` have a `<link rel="stylesheet" href="../common/fonts.css">`. _Measured_: the build and the dev server send `font/woff2`, and both fonts load on both pages.
- **No `<link rel="preload">`.** It looks like an easy win, but _measured_ on the real phone page with a font that takes 8 seconds: with preload Chromium shows no text at all until the font comes, also after 3 seconds, so the phone would be stuck. Without it the text is there after 3.2 to 3.3 s, in every one of 6 runs. The fonts are asked for 30 ms after the page anyway.

## Loading

**The TV** (`main.ts`). The connection, the language and the hidden texts start at once, as today. Only `new Phaser.Game` and the timer that follows the window wait:

```ts
/** Own fonts, or the one of the device when they do not come; never changed later, so that no text jumps. */
if (!(await loadOwnFonts(document.fonts, FONT_WAIT_MS))) useDeviceFont();
startPicture();
```

(in an `async` function; the state of the model is already kept in `main.ts`, so the first frame shows the newest view).

**New file `src/client/tv/fonts.ts`**, without Phaser and without the DOM, so unit tests and E2E tests can use it:

```ts
export interface TextFont {
  readonly family: string;
  readonly weight: string;
}
/** Bold: 600 Fredoka, Rubik, the device. Not bold: 400 Rubik, the device. */
export function textFont(bold: boolean): TextFont;
/** The same for a canvas, e.g. `400 24px Rubik, system-ui, sans-serif`. */
export function canvasFont(size: number, bold: boolean): string;
/** From now on every text has `system-ui`. */
export function useDeviceFont(): void;
/** True when both fonts are there within the limit. */
export function loadOwnFonts(fonts: Pick<FontFaceSet, 'load'>, limitMs: number): Promise<boolean>;
/** Space around a text, so that nothing is cut off, see "Nothing is cut off". */
export function textPadding(content: string, size: number): { top: number; left: number };
```

- `loadOwnFonts` asks for `600 24px Fredoka` and `400 24px Rubik`. False: one of them fails, one list is empty (no such font in the CSS), or the limit is over.
- **All or nothing:** when only one font comes, the TV uses the font of the device for everything. Two fonts and one missing would be a third layout to check.
- **The late case.** After 3 s `textFont` gives a family **without** the names Fredoka and Rubik. So a font that comes later changes nothing: neither new texts, nor `measureText`, nor the sizes Phaser remembers, because its text style contains the family. _Measured_ with a font after 5 s: the first text was drawn at 3.2 s in `system-ui`, and so was every text after a switch of the language at 8 s.
- `measureText` and `addText` both ask `fonts.ts`, so a pill is always as wide as its text. Nothing is measured before the fonts are there, because only the scenes measure, and no scene exists before.

**The phone** has no code for this. `font-display: block` draws nothing for at most 3 s, then the font of the device, and the right font when it comes; a font that fails gives the font of the device at once (_measured_ for 1 and 8 s and for a blocked file). The fields and buttons are there all the time, only without letters.

## Which font where

The rule of the spec, "every text that is bold now", needs no list of texts.

- **TV:** `bold` of `addText` and `measureText` already says it. Bold = 600 Fredoka, not bold = 400 Rubik. No scene changes.
- **Phone** (`styles.css`): two variables, `--text: Rubik, system-ui, sans-serif` for `html, body`, and `--heading: Fredoka, Rubik, system-ui, sans-serif`.
  - In every rule with `font-weight: 600` or `700` there is also `font-family: var(--heading)` and the weight is 600. It is written **after** `font: inherit`, which the buttons have, because that sets the family, too.
  - `.digit` is the only one that stays 700: the big digits of the cards.
  - One new rule `h1 { font-family: var(--heading); font-weight: 600; }`, because headings are bold only by the style of the browser.
  - Everything else inherits Rubik 400. Rubik 600 is there for the case that Fredoka misses a sign or does not come; otherwise the browser would make a false bold.

## The layout, measured

In pixels of the layout, with the new files.

### Three sentences about feedings

Widths of Rubik 400 at 24 px, rounded up:

|                  | hay | apples | carrots | acorns | sugar | moss | gingerbread |
| ---------------- | --- | ------ | ------- | ------ | ----- | ---- | ----------- |
| Gwiazda zjadła … | 232 | 238    | 294     | 264    | 241   | 235  | 253         |
| Księżyc zjadł …  | 208 | 214    | 271     | 240    | 217   | 211  | 230         |
| Dzwonek zjadł …  | 226 | 232    | 288     | 258    | 235   | 229  | 248         |
| Rudolf zjadł …   | 198 | 204    | 260     | 230    | 206   | 201  | 219         |
| The Star ate …   | 183 | 216    | 222     | 218    | 206   | 202  | 278         |
| The Moon ate …   | 198 | 230    | 236     | 233    | 220   | 216  | 292         |
| The Bell ate …   | 178 | 210    | 216     | 213    | 200   | 196  | 272         |
| Rudolph ate …    | 182 | 215    | 221     | 217    | 205   | 201  | 277         |

Today the top pill would begin at x = 918 (Polish) and 920 (English) at y = 508, where the floor ends at 924: **it would cover the floor by 6 and 4 px.**

The change, in `PLATE_LINE` of `plateLinesLayout.ts`: **`start` 14 → 12 and `height` 36 → 34.** The text stays 24 px, the right edge stays 1240 and the spaces between pills stay 4 and 8. Lower pills stand lower, where the floor ends further to the left. The tops are then 514, 552 and 590, the floor ends at 912, and the top pill begins at **922 (Polish) and 924 (English): 10 and 12 px of space**, as much as in plan 024. The pill of the value keeps its 28 px.

### Lines about plates

| Not bold                          | Width     | Bold    | Width                  |
| --------------------------------- | --------- | ------- | ---------------------- |
| Płyty / Plates                    | 58 / 70   | `6 / 6` | 49                     |
| Trzymajcie / Hold on              | 120 / 86  | `2 / 2` | 52 (the widest number) |
| Wejdźcie razem / Step on together | 172 / 190 | `10 s`  | 40                     |

With the new `PLATE_LINE` the tops of two groups are 472, 510, 552 and 590. The widest pill begins at 1026, more than 90 px from the floor of a 16×12 room. Nothing else changes. Digits of Fredoka have different widths, so the pill of the seconds may change by a few pixels; the right edge stays, as the spec allows.

### The other places

| Place                                         | Measured                                                                                                                                                                                                   | Change                                                               |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Strip, 6 long names                           | all pills stay in 41 to 1239. „Maksymiliana” and „Aleksandrina” are whole at 22 px. `stripPills` limits every text to 135 px, so six can never be wider                                                    | none                                                                 |
| Tiles of the lobby                            | „Maksymiliana” whole at 20 px; „Złota rączka”, „Tłumacz run” and "Rune Reader" at 22 px, all others 24 px                                                                                                  | none                                                                 |
| Title of the lobby                            | two lines at the full 88 px in both languages („Zamknięci w” / „Warsztacie”, "Locked in the" / "Workshop")                                                                                                 | its `y` 92 → 84, only because of the padding below                   |
| Hint of the lobby                             | at most two lines, also with the longest host name                                                                                                                                                         | none                                                                 |
| Map, ten rooms                                | widest name "Gingerbread Kitchen" 221.9 of 240; widest floor „Pierwsze piętro” **171.9 of 176**; nothing cut                                                                                               | none, but a longer name of a floor would not fit                     |
| Card at the end, with a long host name        | widest line 697, widest title 865 at 60 px, of 1008                                                                                                                                                        | none                                                                 |
| Ending                                        | widest line 697 at 24 px, widest sentence 664 at 28 px, of 1100                                                                                                                                            | none                                                                 |
| Status pill                                   | 591 + 56                                                                                                                                                                                                   | none                                                                 |
| Phone 360×640: form, lobby, pad               | no scrolling, nothing cut; a name of 12 W now takes one line less                                                                                                                                          | none                                                                 |
| Phone 360×640: **choice of the elf**, English | "Every elf can do something the others cannot." is 344 px and takes a second line, "Crawls into ventilation shafts", too. The list gets 368 instead of 390 px, and the sixth elf disappears below the edge | side padding 16 → 12 px, `letter-spacing: -0.02em` for this sentence |

With the last change the screen has exactly the numbers of today: the sentence one line, the list 390 px high with 424 px (English) and 432 px (Polish, today 434) inside, so the sixth elf still looks out from below. The size stays 16 px. The Magnifier button already has the same `letter-spacing`.

### Nothing is cut off

Phaser makes the picture of a text as high as the letters `|MÃ‰qgy` (its own test text), and the Ż of Fredoka is higher: 101% of the size, while Phaser counts 89%. Today's `padding: { top: 4 }` is enough up to 30 px. _Measured_ as missing with it: 3 px of a title of 60 px, and 1 px of the Ż in the code of the room (46 px).

- `textPadding`: **top = max(4, 13% of the size, rounded up)**. Texts up to 30 px stay where they are; centred texts of 44 to 60 px go down by 1 to 2 px. The title of the lobby is the only big text placed by its top, therefore `y` 84.
- **left = 13% of the size when the text begins with `j`**, otherwise 0. The j of Fredoka has a hook of 12% on the left, so „jaś” as a name would lose 3 px of it at 24 px; with the old font it lost 2 px. No other letter needs this.
- Below, Phaser's own space is enough: ą and ę go 13% down, and the q of its test text 23%.
- _Measured_ with both: code „ŻÓŚĆ”, names „Żółtodziób”, „jaś”, „ŚĄĘ ŹŻ” and the title „ŻÓŚĆ Źdźbło ąęgj” are whole on the TV.
- On the phone a text may stick out of its line without being cut off. Only the card scrolls, and `card-layout.spec.ts` already checks that it does not have to.

## Where the spec and the code disagree

| In the spec                                                              | In the code or measured                                                                              | Recommended, and planned here                                                                                         |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| buttons and codes get Fredoka, and so does "every text that is bold now" | some are not bold: „Zmień elfa”, the language button, the levels that are not chosen, the typed code | the second rule, as in the answer to question 2; they get Rubik. The chosen level also stays different by its letters |
| skills get Rubik                                                         | in the tiles of the lobby the skill is bold; in the strip it is not                                  | the same rule: Fredoka in the tiles, Rubik in the strip                                                               |
| Rubik 400 to 600                                                         | no text needs more than 400                                                                          | keep 600 in the file as the substitute in Fredoka texts; it costs 17 KB                                               |
| the only exceptions are ◆ ○ ▲ ▼ ✓                                        | none of them is in `strings.ts` or `content/`; they are in `card.ts` and `styles.css`                | the test also reads the sources of the clients, so that a new sign there is noticed                                   |
| a reloaded page takes the fonts from its cache                           | the server sends no cache headers                                                                    | nothing to do: 70 KB from the laptop, and never an old file                                                           |
| a text has at least 24 px on the TV                                      | skills in the strip and long names have 20 px already today                                          | not changed: nothing gets smaller than today                                                                          |
| criterion 18 is about marks above and below                              | the j of Fredoka would be cut on the left                                                            | also correct this, in the same function                                                                               |

## Files

| File                                                                                                                                                               | Change                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `assets/fonts/` (6 files, see "The font files")                                                                                                                    | **new**                                                                |
| `.gitattributes`                                                                                                                                                   | `*.woff2 binary`                                                       |
| `tests/tooling/fontFiles.test.ts`, `gameLetters.ts`, `gameLetters.test.ts`, `phoneFonts.test.ts`                                                                   | **new**                                                                |
| `tests/tooling/translationCheck.ts`                                                                                                                                | exports the finding of files and of shown texts, without other changes |
| `src/client/common/fonts.css`                                                                                                                                      | **new**                                                                |
| `src/client/tv/fonts.ts`, `fonts.test.ts`                                                                                                                          | **new**                                                                |
| `src/client/tv/sceneParts.ts`                                                                                                                                      | `addText` and `measureText` ask `fonts.ts`                             |
| `src/client/tv/main.ts`, `src/client/tv/index.html`                                                                                                                | Phaser starts after the fonts; the link to `fonts.css`                 |
| `src/client/tv/LobbyScene.ts`                                                                                                                                      | `y` of the title                                                       |
| `src/client/tv/plateLinesLayout.ts`                                                                                                                                | `start` 12, `height` 34                                                |
| `src/client/tv/testFactory.ts`, `plateLinesLayout.test.ts`, `roomPictures.test.ts`, `doneLayout.test.ts`, `endingLayout.test.ts`, `stripLayout.test.ts`            | the widths measured again                                              |
| `src/client/phone/index.html`, `styles.css`                                                                                                                        | the link, the two variables, the choice of the elf                     |
| `tests/e2e/fonts.spec.ts`                                                                                                                                          | **new**, port 3110                                                     |
| `tests/e2e/feeding.spec.ts`, `plates.spec.ts`, `elf-choice.spec.ts`                                                                                                | the font from `canvasFont`; the sixth elf looks out                    |
| `assets/README.md`, `src/client/tv/README.md`, `src/client/phone/README.md`, `tests/e2e/README.md`, `docs/architecture/ARCHITECTURE.md`, `docs/backlog/BACKLOG.md` | documents                                                              |

Not changed: `src/server/`, `src/shared/`, `content/`, `vite.config.ts`, `package.json`, `docs/architecture/PROTOCOL.md`.

## Steps

Each step: test first, then code, `npm run check`, commit. The whole E2E suite takes about 22 minutes, so it runs once, in step 8; the other steps name the files to run.

- [x] 1. **The font files.** Make them as in "The font files", with `make_fonts.py` from Appendix A, the two licenses and the README. Nothing uses them yet.
  - Test `tests/tooling/fontFiles.test.ts`: both files begin with `wOF2`; all `.woff2` files together, which is what one page loads, have at most 300 KB; next to each font is its license with the copyright line and "SIL OPEN FONT LICENSE Version 1.1".
  - Compare the SHA-256 with the table once, by hand.
  - Commit: `feat(025): Fredoka and Rubik as files of the game`
- [x] 2. **The letters of the game.** `gameLetters.ts` has `CHECKED_LETTERS` (the 18 Polish letters, `„ ” “ – … ·` and the digits) and `DEVICE_SIGNS` (◆ ○ ▲ ▼ ✓).
  - Test `gameLetters.test.ts`: every character in all values of `strings.ts` files (functions with the samples of `translationCheck.ts`), in all texts of `content/**/*.json` with the room codes, and in the sources of `src/client` without comments and tests, is in one of the two lists or between U+0020 and U+007E. `DEVICE_SIGNS` are allowed only in the sources, not in texts. A made-up text with „é” gives a problem with the name of the file. _Measured_: today exactly the characters of the spec are used, so the test is green at once.
  - Commit: `test(025): every character of the game is in a checked list`
- [x] 3. **One place for the font of the TV**, without any visible change. `fonts.ts` with `textFont` and `canvasFont`, which still give `system-ui`; `addText`, `measureText`, `feeding.spec.ts` and `plates.spec.ts` use them.
  - Test `fonts.test.ts`: the text for a canvas and for Phaser in both weights.
  - E2E: `feeding`, `plates`.
  - Commit: `refactor(025): one place says which font the TV has`
- [x] 4. **Space for wider letters.** `PLATE_LINE.start` 12 and `height` 34. With the old, narrower font there is only more space.
  - Test `plateLinesLayout.test.ts`: the tops 472, 510, 552 and 590, and the new numbers of the boxes, still with the old widths.
  - Test `roomPictures.test.ts`: the widths of the new table, and at least 8 px between the top pill and the floor instead of „right of it”. Before the change of `PLATE_LINE` this test must be red.
  - E2E: `feeding`, `plates`.
  - Commit: `feat(025): the lines above the strip leave space for wider letters`
- [x] 5. **The TV has the new fonts.** `fonts.css`, the link in `tv/index.html`, the rest of `fonts.ts`, `main.ts`, `LobbyScene`, `textPadding` in `addText`.
  - Test `fonts.test.ts`, with a fake `load` and fake timers: true when both are there; false for a failure, for an empty list and after exactly 3000 ms, also when the font comes later; after `useDeviceFont` no family has Fredoka or Rubik (a fresh module for every test, with `vi.resetModules`); `textPadding` for 24, 30, 46, 60 and 88 px, and for „jaś” and „Maja”.
  - The widths of the old tests are measured again: `testFactory.ts` (Appendix B), `plateLinesLayout.test.ts`, the second table of `roomPictures.test.ts`. The limits in these tests do not change. In `doneLayout.test.ts` and `endingLayout.test.ts` 0.6 of the size stays and only the comment changes: the widest real line has now 0.58. In `stripLayout.test.ts` a new case with the real widths: six times „Maksymiliana” (134.4 px at 22 px) is whole and between 40 and 1240.
  - Look at the lobby, a room, the card, the map and the ending in `npm run dev` (criterion 6, by hand).
  - E2E: `feeding`, `plates`, `lobby`, `language`, `ending`, `sharp-picture`, `tv-scale`.
  - Commit: `feat(025): the TV writes in Fredoka and Rubik`
- [ ] 6. **The phone has the new fonts.** The link in `phone/index.html`, `styles.css` as in "Which font where" and "The other places".
  - Test `tests/tooling/phoneFonts.test.ts` reads the CSS files: every rule of `styles.css` with a `font-weight` has `font-family: var(--heading)` after any `font: inherit`, and the other way round; the weight is 600, only `.digit` has 700; there is a rule for `h1`; both `@font-face` have `font-display: block`; no `index.html` has a preload of a font (with the reason in a comment, because somebody will want to add it).
  - E2E `elf-choice.spec.ts`, the test of the small phone: in both languages the sentence under the title has one line, and the top of the sixth elf is inside the list before any scrolling.
  - Look at the phone page in `npm run dev`, too (criterion 6).
  - E2E: `elf-choice`, `card-layout`, `pad`, `language`, `safe`, `return`.
  - Commit: `feat(025): the phones write in Fredoka and Rubik`
- [ ] 7. **E2E: letters and layout** in the new `tests/e2e/fonts.spec.ts`, on its own server: `playOnOwnServer(3110, packingRoomOnly())`.
  - **How it looks at the TV:** an init script keeps every `fillText` with its font and time (`Date.now()`). Phaser draws every new text twice, first without its padding; that does not matter here.
  1. _Letters._ For 600 and 700 Fredoka and 400 and 600 Rubik: every character of `CHECKED_LETTERS` on a canvas has the same pixels with `serif` and with `monospace` as the substitute; in HTML `CSS.getPlatformFontsForNode` (CDP) gives exactly one font, with `isCustomFont`, and as many glyphs as characters.
  2. _Which font where._ A fake server sends the lobby, a room with a plate and a feeding, the card, the map and the ending: every font of `fillText` is one of the two of `canvasFont`; the title, a name, a room and a code have Fredoka, a description, a sentence and a feeding have Rubik. On a phone, on the form, the choice, the waiting screen, the pad, the keypad and the end: every element with its own visible text has Fredoka when its weight is 600 or more, otherwise Rubik with 400.
  3. _Only the laptop._ Every request to another address than `localhost:3110` is stopped and written down: none. The TV and a phone have both fonts, `/fonts/OFL-Fredoka.txt` and `/fonts/OFL-Rubik.txt` answer 200. After another language, another size of the window and a lost connection there are still only two requests for fonts (criterion 11).
  4. _Nothing is cut off._ A fake lobby with the code „ŻÓŚĆ” and the names from "Nothing is cut off", and a card with the title „ŻÓŚĆ Źdźbło ąęgj”: the height of the ink, found with `edgesOf`, is the one of `actualBoundingBoxAscent` and `Descent` within 1 px. The same lobby: the title has two lines (two `fillText` of 88 px), and every name and skill is at most 133 px wide, in both languages.
  - E2E: `fonts`.
  - Commit: `test(025): own fonts on a real TV page and phones`
- [ ] 8. **E2E: fonts that are late or do not come**, in the same file.
  - **How it holds a font:** a route for `**/*.woff2` waits for a promise of the test. `page.goto` waits for the event `load`, and that one waits for the fonts (_measured_: 5.1 s with a font of 5 s). So the test takes the page from the `prepare` function of `openTvPage` or `openPhone`, and waits for the opening only after it has let the fonts go. A picture of a page that waits for its fonts must come from CDP (`Page.captureScreenshot`), because `page.screenshot` waits for fonts, too.
  5. _Late._ The fonts are held for 1 second. Meanwhile the hidden `tv-counter` says „0 / 6”, no `fillText` has happened, and on the phone the form is there and its title has no bright pixel. Then the first `fillText` has Fredoka, and the title can be seen.
  6. _Too late._ Held for 5 seconds: after about 3 the TV draws in `system-ui`, and the phone shows its title. After the fonts come and the language changes, every new text of the TV still has `system-ui`.
  7. _Blocked._ `abort()` on the TV and two phones: no text has the new fonts, and the pair plays the Packing Room to the end (`finish`). `expectNoProblems` is not used here, because the browser reports the missing files.
  - Then the **whole E2E suite** once.
  - Commit: `test(025): the game works when the fonts are late or blocked`
- [ ] 9. **Documents.**
  - `assets/README.md`: the fonts. `src/client/tv/README.md`: `fonts.ts`, the start of Phaser after the fonts, 3 seconds, and that widths in tests come from these fonts. `src/client/phone/README.md`: the two variables and no preload. `tests/e2e/README.md`: the new file, port 3110, how to hold a font. `ARCHITECTURE.md`: one sentence, the fonts are files in `assets/fonts` and nothing comes from the internet.
  - The backlog: S-49 to `Review`, with the link to this plan.
  - Commit: `docs(025): own fonts in the guides`

## Where each criterion is checked

| Criterion | Test                                                                                   | Step    |
| --------- | -------------------------------------------------------------------------------------- | ------- |
| 1         | `fonts.spec.ts` 2; `phoneFonts.test.ts`                                                | 6, 7    |
| 2         | `fonts.spec.ts` 1                                                                      | 7       |
| 3         | `gameLetters.test.ts`                                                                  | 2       |
| 4         | `fontFiles.test.ts`; in the built game `fonts.spec.ts` 3                               | 1, 7    |
| 5         | `fonts.spec.ts` 3                                                                      | 7       |
| 6         | by hand in `npm run dev`                                                               | 5, 6    |
| 7         | `fontFiles.test.ts`                                                                    | 1       |
| 8         | `fonts.test.ts`; `fonts.spec.ts` 5                                                     | 5, 8    |
| 9         | `phoneFonts.test.ts` (`font-display`); `fonts.spec.ts` 5                               | 6, 8    |
| 10        | `fonts.test.ts`; `fonts.spec.ts` 6 and 7                                               | 5, 8    |
| 11        | `fonts.spec.ts` 3; `language.spec.ts`, `tv-scale.spec.ts`, `return.spec.ts`, unchanged | 5, 6, 7 |
| 12        | `fonts.spec.ts` 4; `stripLayout.test.ts`; `lobby.spec.ts`, unchanged                   | 5, 7    |
| 13        | `factoryLayout.test.ts` with the new widths                                            | 5       |
| 14        | `roomPictures.test.ts`; `feeding.spec.ts`                                              | 4, 5    |
| 15        | `plateLinesLayout.test.ts`, `roomPictures.test.ts`; `plates.spec.ts`                   | 4, 5    |
| 16        | `doneLayout.test.ts`, `endingLayout.test.ts`                                           | 5       |
| 17        | `card-layout.spec.ts`, `pad.spec.ts`, `safe.spec.ts`, unchanged; `elf-choice.spec.ts`  | 6       |
| 18        | `fonts.test.ts` (`textPadding`); `fonts.spec.ts` 4; the phone: **playtest**            | 5, 7    |
| 19, 20    | **playtest, left for Bartosz**                                                         | –       |

## Breakages

Each is made by hand once, must turn a test red, and is taken back. None was tried while planning, except the preload and the old `PLATE_LINE` numbers (by calculation).

| Breakage                                      | Must be noticed by                         |
| --------------------------------------------- | ------------------------------------------ |
| `main.ts` starts Phaser without waiting       | `fonts.spec.ts` 5                          |
| no `useDeviceFont` after 3 seconds            | `fonts.spec.ts` 6                          |
| a preload of the fonts in `phone/index.html`  | `phoneFonts.test.ts` and `fonts.spec.ts` 6 |
| `font-display: swap`                          | `phoneFonts.test.ts` and `fonts.spec.ts` 5 |
| the family before `font: inherit` in `.key`   | `phoneFonts.test.ts` and `fonts.spec.ts` 2 |
| `rubik.woff2` in the place of `fredoka.woff2` | `fonts.spec.ts` 4, the height of the Ż     |
| `PLATE_LINE.start` 14 and `height` 36 again   | `roomPictures.test.ts`                     |
| padding of 4 px for every size                | `fonts.test.ts` and `fonts.spec.ts` 4      |

## Choices

Bartosz can change each of them later. None is hard to reverse, so there is no ⚠️.

| Question                                        | Options                                                                           | Chosen | Why                                                                     | Cost to change later  |
| ----------------------------------------------- | --------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------- | --------------------- |
| 1. Ready Polish letters in Fredoka?             | a) yes, b) only the marks                                                         | a      | the same pixels in Chromium, 44 bytes, and nothing depends on Safari    | one run of the script |
| 2. Where are the fonts?                         | a) `assets/fonts/`, fixed names, b) in `src/client`, names with a hash            | a      | no change in Vite, the licenses get into the game by themselves         | small                 |
| 3. Ask for the fonts early with a preload?      | a) no, b) yes                                                                     | a      | with it the phone stays without letters when a font is late             | two lines             |
| 4. Only one of the two fonts comes to the TV    | a) the font of the device for all, b) mix them                                    | a      | one substitute layout, not three                                        | small                 |
| 5. Space for the three sentences                | a) `start` 12 and `height` 34, b) 16 px further to the right, c) smaller letters  | a      | the letters stay 24 px, and the pills still end where a full strip ends | two numbers           |
| 6. Buttons and skills, where the spec says both | a) Fredoka for what is bold now, b) also for all buttons                          | a      | one rule, and the answer to question 2 of the spec                      | a few lines of CSS    |
| 7. The sixth elf on a small phone in English    | a) less side padding and closer letters in one sentence, b) leave the second line | a      | today the sixth elf looks out and shows that the list goes on           | two lines             |
| 8. The cut hook of the j                        | a) space only for texts that begin with j, b) for all texts, c) leave it          | a      | moves no other text                                                     | one line              |

## Risks

- **Safari and real phones were not tested here.** The file has ready letters and the CSS is plain, but the 3 seconds of `font-display: block` were measured only in Chromium. To check in the morning on an iPhone: the letters ą, ę, ż and ś in a heading, and that the form is readable at once.
- **Wait of at most 3 seconds without a picture on the TV.** Only when a font does not come. Until then there is the dark background, as the spec says.
- **The floor „Pierwsze piętro” has 4 px of space on the map.** A future floor with a longer name gets „…”; `factoryLayout.test.ts` will show it, when its width is added.
- **The pills about feedings are 2 px lower and closer to their text.** Whether they are still easy to read from the sofa, only the playtest can tell.
- **With the font of the device** texts can be cut or shortened, as today on another laptop. The wait makes this rare; the spec accepts it.
- **E2E tests that compare pixels** see other letters. _Measured_: the whole suite was run in the throwaway copy with both pages changed, before the change of the elf choice: 120 of 121 tests passed. The last one failed only because a second run of Playwright, started too early, deleted its files; it passed alone afterwards. `elf-choice` and `card-layout` also pass with the last change. Only the font in `feeding.spec.ts` and `plates.spec.ts` had to be changed.
- **Python** is needed only to make the files again. When the versions in "Tools" cannot be installed any more, the made files stay valid.

No open questions that would stop the work.

## ADR

Needed? No, as the spec says: files like pictures, no new library, no change of the structure or the protocol.

## Appendix A. `assets/fonts/make_fonts.py`

```python
"""Makes fredoka.woff2 and rubik.woff2 from the original files; see README.md.

Usage: python -I make_fonts.py <folder with the originals> <output folder>
"""
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphComponent
from fontTools.ttLib.tables.TupleVariation import TupleVariation
from fontTools.varLib.instancer import instantiateVariableFont

# Latin letters and digits, the separate marks, and the signs of texts.
KEPT = [
    *range(0x20, 0x7F), *range(0xA0, 0x180), *range(0x218, 0x21C), *range(0x2BB, 0x2BD), *range(0x300, 0x329),
    *range(0x2010, 0x2027), 0x2032, 0x2033, 0x2039, 0x203A, 0x2044, 0x20AC, 0x2116, 0x2122, 0x2212,
]
ACUTE, DOT, OGONEK = 0x301, 0x307, 0x328
# Fredoka has no ready letters for these, only the letter and the mark.
READY = {
    **{letter: (base, ACUTE) for letter, base in zip("ĆŃŚŹćńśź", "CNSZcnsz")},
    **{"Ż": ("Z", DOT), "ż": ("z", DOT)},
    **{letter: (base, OGONEK) for letter, base in zip("ĄĘąę", "AEae")},
}


def cut(path, **axes):
    """Only the kept letters, and only these weights. The default features stay: ccmp, kern, liga, mark, mkmk."""
    font = TTFont(path, recalcTimestamp=False)
    options = subset.Options()
    options.name_IDs = ["*"]
    options.notdef_outline = True
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=KEPT)
    subsetter.subset(font)
    return instantiateVariableFont(font, axes)


def mark_place(font, base, mark):
    """Where the font itself puts this mark on this letter."""
    for lookup in font["GPOS"].table.LookupList.Lookup:
        for table in lookup.SubTable:
            if lookup.LookupType != 4 or base not in table.BaseCoverage.glyphs or mark not in table.MarkCoverage.glyphs:
                continue
            record = table.MarkArray.MarkRecord[table.MarkCoverage.glyphs.index(mark)]
            anchor = table.BaseArray.BaseRecord[table.BaseCoverage.glyphs.index(base)].BaseAnchor[record.Class]
            if anchor is not None:
                own = record.MarkAnchor
                return round(anchor.XCoordinate - own.XCoordinate), round(anchor.YCoordinate - own.YCoordinate)
    raise ValueError(f"no place for {mark} on {base}")


def component(name, x, y):
    part = GlyphComponent()
    part.glyphName, part.x, part.y, part.flags = name, x, y, 0x0004  # ROUND_XY_TO_GRID
    return part


def add_ready_letters(font, light, heavy):
    """`light` and `heavy` are the same font at both ends of its weights."""
    cmap, glyf, widths = font.getBestCmap(), font["glyf"], font["hmtx"]
    order = font.getGlyphOrder()
    for letter, (base_letter, mark_code) in READY.items():
        name, base, mark = f"uni{ord(letter):04X}", cmap[ord(base_letter)], cmap[mark_code]
        (x, y), (x2, y2) = mark_place(light, base, mark), mark_place(heavy, base, mark)
        glyph = Glyph()
        glyph.numberOfContours = -1
        glyph.components = [component(base, 0, 0), component(mark, x, y)]
        glyph.components[0].flags |= 0x0200  # USE_MY_METRICS
        order.append(name)
        glyf.glyphs[name] = glyph
        width = light["hmtx"][base][0]
        wider = heavy["hmtx"][base][0] - width
        # The two parts, then the left, right, top and bottom edge.
        moves = [(0, 0), (x2 - x, y2 - y), (0, 0), (wider, 0), (0, 0), (0, 0)]
        font["gvar"].variations[name] = [TupleVariation({"wght": (0, 1, 1)}, moves)]
        widths[name] = (width, 0)
        font["GDEF"].table.GlyphClassDef.classDefs[name] = 1
        for table in font["cmap"].tables:
            if table.isUnicode():
                table.cmap[ord(letter)] = name
    font.setGlyphOrder(order)
    glyf.glyphOrder = order
    for letter in READY:
        name = f"uni{ord(letter):04X}"
        glyf[name].recalcBounds(glyf)
        widths[name] = (widths[name][0], glyf[name].xMin)
    del font["HVAR"]  # It does not know the new letters; the widths are in gvar, too.


def save(font, path):
    font.flavor = "woff2"
    font.save(path)
    print(path.name, path.stat().st_size)


source, target = Path(sys.argv[1]), Path(sys.argv[2])
fredoka = source / "Fredoka[wdth,wght].ttf"
game_fredoka = cut(fredoka, wdth=100, wght=(600, 700))
add_ready_letters(game_fredoka, cut(fredoka, wdth=100, wght=600), cut(fredoka, wdth=100, wght=700))
save(game_fredoka, target / "fredoka.woff2")
save(cut(source / "Rubik[wght].ttf", wght=(400, 600)), target / "rubik.woff2")
```

## Appendix B. Widths for `testFactory.ts`

At 24 px, with Fredoka 600 for rooms, the title and the sentence, and Rubik 400 for the floors:

```ts
...{ Pakowalnia: 122.9, 'Magazyn paczek': 181.3, 'Stajnia reniferów': 184.3, Kotłownia: 109.5 },
...{ 'Sortownia listów': 180.1, 'Warsztat zabawek': 202.7, 'Piernikowa kuchnia': 205.7 },
...{ 'Biblioteka run': 150.7, 'Wieża zegarowa': 178.9, 'Sypialnia Mikołaja': 196.3 },
...{ 'Packing Room': 150.6, 'Parcel Warehouse': 195.8, 'Reindeer Stable': 171.3, 'Boiler Room': 130.3 },
...{ 'Letter Sorting Room': 217.1, 'Toy Workshop': 152.2, 'Gingerbread Kitchen': 221.9 },
...{ 'Rune Library': 139.1, 'Clock Tower': 132.1, "Santa's Bedroom": 180.7 },
...{ 'Fabryka Mikołaja': 186.2, "Santa's Factory": 168.3 },
...{ 'Następny pokój: ': 176.8, 'Next room: ': 124.2 },
...{ Parter: 69.5, 'Pierwsze piętro': 171.9, 'Drugie piętro': 145.1, Strych: 74.1 },
...{ 'Ground floor': 139.2, 'First floor': 107.5, 'Second floor': 141.2, Attic: 53.3 },
```
