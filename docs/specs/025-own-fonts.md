# 025. Own fonts

- Story: S-49
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Date: 2026-12-20

## Goal (from the player's perspective)

As a **child** I want round, friendly and clear letters, so that I can read the names and the clues easily, also from the sofa.

As a **parent** I want the same letters on every phone and on the TV, so that no text is cut off on just one device.

As the **host** I want this without internet and without any setting, so that it works on Christmas Eve at home.

## Background

In [playtest 022](../playtests/022-2026-12-20.md), point 4, Bartosz decided that the game brings its own fonts. Today every page uses `system-ui`,
so the letters and their widths depend on the device.

Found while writing this spec (Chromium on the desktop, files of 2026-12-20):

- **Fredoka has no ready Polish letters except Ł, ł, Ó and ó.** The original file has the separate marks (acute, dot, ogonek), and Chromium builds all the other
  letters from them correctly. The ready-made package `@fontsource-variable/fredoka`, cut into parts, loses some of this: there Ą, Ę, Ż, ą, ę and ż came from another font.
- **Rubik has all Polish letters.**
- **Rubik is wider than the font of the desktop**: „Gwiazda zjadła marchewki” at 24 px has 294 px instead of 278 px. The margin to the floor was 10 px, so the three
  sentences of [spec 024](024-clearer-reindeer-stable.md) will not fit without a change. The bold names of rooms are narrower in Fredoka than now.
- Neither font has ◆ ○ ▲ ▼ and ✓, which the phone shows.

Both fonts have the SIL Open Font License 1.1: they may be a part of the game if the license is next to them.

## Scope

- **Fredoka and Rubik are files in the repository**, with their licenses, and the server of the game sends them.
- **The TV and the phones use them** for all texts: Fredoka for what stands out, Rubik for the rest (see "Which font where").
- **All Polish letters**, small and capital, look right in both fonts.
- **No text is shown in another font first** and then changed.
- **The layout still fits** in both languages; where it does not, sizes of boxes, spaces or positions are corrected.
- The measured widths in the tests are measured again with the new fonts.
- Documents: the README files of `assets`, `src/client/tv`, `src/client/phone` and, if needed, `tests/e2e`; `ARCHITECTURE.md`.

## Out of scope

- The rest of the look: colors, tiles, elves, HUD (S-11), new or changed texts.
- Sizes of texts from the design; a size changes only if a text would not fit.
- Pictures for the signs ◆ ○ ▲ ▼ ✓. They stay in the font of the device.
- Other alphabets. A name in such letters is shown in the font of the device.
- A choice of font or size by the player.

## Which font where

| Font              | Where                                                                                                                               |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Fredoka, 600      | headings, names of players and rooms, buttons, codes, digits, values on pills: on the TV and the phone, every text that is bold now |
| Fredoka, 700      | the big digits on the cards of the phone, as in the design                                                                          |
| Rubik, 400 to 600 | all other texts: descriptions, clues, hints, skills, sentences about feedings                                                       |

## Acceptance criteria

**The fonts**

1. **Given** the TV page and the phone page, **When** they are open, **Then** every visible text uses Fredoka or Rubik according to the table above. _(E2E)_
2. **Given** the 18 Polish letters `ĄĆĘŁŃÓŚŹŻąćęłńóśźż`, `„ ” “ – … ·` and all digits, in every weight that is used, **When** they are drawn in Fredoka or in Rubik, **Then** each comes from this font and not from a substitute, on a canvas and in HTML. _(E2E in Chromium: the result does not depend on the substitute font)_
3. **Given** all texts of the game in both languages, **Then** each of their characters is in the list checked by criterion 2 or is a basic Latin letter or sign; the only exceptions are ◆ ○ ▲ ▼ ✓. A new character makes the test red. _(unit test)_
4. **Given** the repository, **Then** the license of each font is next to its file, and it is also in the built game. _(unit test for the files; review)_

**Without internet**

5. **Given** the built game (`npm run start`) and a browser that can reach only the laptop, **When** the TV and a phone open their pages, **Then** both have the new fonts, and no request goes to another address. _(E2E)_
6. **Given** `npm run dev`, **Then** the fonts are there, too. _(checked by hand in the implementation)_
7. **Given** one page, **Then** it downloads at most 300 KB of fonts. _(test of the files)_

**Loading**

8. **Given** fonts that come late (1 second), **When** the TV page opens, **Then** it draws no text before they are there, and its first text is in the right font. The page connects to the server in the meantime. _(E2E with a delayed file)_
9. **Given** the same delay, **When** a phone opens its page, **Then** no text is visible in another font before. _(E2E or review of the font rules)_
10. **Given** a font that cannot be loaded, or not within 3 seconds, **When** the TV or a phone opens its page, **Then** the texts appear in the font of the device, and the game can be played to the end. _(E2E with a blocked file)_
11. **Given** a page that is already open, **When** the scene, the language or the size of the picture changes, or the connection is lost and returns, **Then** nothing waits for fonts again. _(existing E2E tests)_

**The layout, in both languages**

12. **Given** the lobby with the longest names, **Then** the title has two lines, and no text leaves its tile or its pill or covers another one. _(E2E or unit test with measured widths)_
13. **Given** the map with the ten rooms of the GDD, **Then** every name of a room and a floor is whole, without „…”. _(unit test with the new widths)_
14. **Given** the stable with the 3 widest sentences about feedings, **Then** they cover neither the floor, nor the stalls, nor the strip, and the text has at least 24 px. _(existing unit and E2E tests, measured again)_
15. **Given** a room with two groups of pressure plates, **Then** their lines cover neither the floor nor the strip. _(existing tests, measured again)_
16. **Given** "Room complete", the end of the adventure and the ending, **Then** all texts are inside the card or the picture. _(unit tests with the new widths)_
17. **Given** a phone 360×640 and every screen and card, **Then** everything fits as before: no scrolling, buttons stay in place, texts have at least 16 px. _(existing E2E tests)_
18. **Given** letters with marks above and below (Ż, Ó, Ś, ą, ę), **Then** nothing is cut off on the TV or on the phone. _(E2E for the TV; playtest)_

**Playtest**

19. **Playtest:** on an Android phone, an iPhone and the TV the letters look the same, also „Zażółć gęślą jaźń” typed as a name in parts of at most 12 characters.
20. **Playtest:** from the sofa all texts on the TV can be read at least as well as before.

## What the TV shows

The same screens with the new letters. Fonts as in `docs/design/` (all three files: Fredoka for headings, Rubik for the text). On the laptop they load from the laptop itself, so the
wait is too short to be seen; until then there is only the dark background.

## What the phone shows

The same screens with the new letters, for every elf. Private information does not change.

## System impact

- **Protocol**: no change.
- **Game state (`GameState`)**: no change.
- **Server**: it already sends `.woff2` files with the right type.
- **Rooms / content**: no change.
- **New ADR needed?** No. Fonts are files, like pictures. No new dependency in `package.json`; a tool used once to prepare the files stays outside the project, and how they were made is written next to them.

## Edge cases

- **2 and 6 players, two phones at once**: no difference, apart from the widest strip with 6 long names (criterion 12 and the existing tests of the strip).
- **A phone disconnects**: the page stays open and has its fonts. A page that is loaded again takes them from its cache or from the laptop.
- **iPhone**: Safari may build the letters of Fredoka from marks in another way than Chromium, and it cannot be tested here. Rubik is therefore the first substitute in Fredoka texts: a missing letter would come from Rubik, never as an empty box. If the plan finds a simple way to put ready letters into the file, this is allowed by the license.
- **A font comes after the 3 seconds**: the TV keeps the font of the device until the page is loaded again, so that texts do not jump; a phone may change to the right font.
- **Digits in Fredoka have different widths** (the 1 is narrow). A pill with a number may change its width by a few pixels when the number changes; it must not move other texts.
- **The substitute font is wider**: criteria 12–18 are for the new fonts. With a substitute the game must work, but a text may be shortened.

## Open questions

Answered by Claude in night mode on 2026-12-20, to be confirmed by Bartosz (details in `docs/night-log/2026-12-20.md`):

- [x] **1. Fredoka has no ready Polish letters. Keep it?** Yes, from the original file with its marks, because the letters look right in Chromium. Rubik is the substitute.
- [x] **2. Which texts get Fredoka?** Those that are bold now. It is close to the design and needs no new decisions about single texts.
- [x] **3. How long does a page wait for the fonts?** At most 3 seconds, then it shows the font of the device. A game with other letters is better than an empty screen.
- [x] **4. What gives way when a text does not fit?** First spaces and positions, then the size, but never below 24 px on the TV and 16 px on the phone. The texts do not change.
- [x] **5. What about ◆ ○ ▲ ▼ ✓?** They stay in the font of the device. They are only decoration or a mark; drawing them belongs to S-11.
