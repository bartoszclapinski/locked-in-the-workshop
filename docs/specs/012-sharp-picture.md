# 012. Sharp picture on the TV

- Story: S-30
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Date: 2026-12-19

> **Changed by [spec 013](013-light-picture.md) (S-47):** the drawing is at most 1920×1080 by default and 3840×2160 only with `?picture=2160`,
> a wrong value of `?picture=` gives 1920×1080, and criterion 11 is replaced by criterion 8 of spec 013.
> In criterion 12, `/tv/` on a 4K screen is now a Full HD drawing, so the difference is smaller; criterion 9 of spec 013 decides whether it is sharp enough.

## Goal (from the player's perspective)

As a **child** I want the letters and the elves on the TV to be sharp, so that I can read the names and the room code from the sofa.

As a **parent** I want to read everything on the TV without getting up, so that I can help the others.

As the **host** I want the sharp picture without any setting, on the laptop and on the TV, so that I only open the page and press F11.

## Background

In [playtest 011](../playtests/011-2026-12-19.md) the texts in the browser of the TV looked very poor. The game is drawn on a canvas of 1280×720, which the
browser stretches to the screen: 1.5 times on Full HD and 3 times on 4K. This was found by reading the code. It has not been compared on the TV yet, and
this story gives a way to do it (see "Picture size in the address").

## Scope

- **The picture is drawn at the resolution of the screen**: texts, tiles, objects, elves, QR code, card at the end. Nothing with an edge is drawn small and
  enlarged.
- **The layout stays 1280×720.** Every position and size in the code and in `docs/design/` keeps its meaning; only the number of pixels grows.
- **Changing size while the game runs**: F11, another window size, another screen, zoom of the browser.
- **Picture size in the address**, a rescue for a slow computer and a comparison for the playtest.
- **A measurement of smoothness** on the laptop at Full HD and 4K, written in the review.
- `ARCHITECTURE.md`, `src/client/tv/README.md` and `tests/e2e/README.md` updated.

## Out of scope

- New graphics, the fonts Fredoka and Rubik, bigger texts, the HUD (S-11). Curves that are drawn with few corners stay as they are.
- The phone: it is HTML and already sharp.
- Lowering the resolution automatically on a slow computer, and a setting for it on the screen.
- Opening the browser in full screen and checking the graphics card (S-12).
- Screens other than 16:9: the picture keeps its shape and the margins, as today.

## Rules

### Size of the drawing

- The place of the picture is the biggest 16:9 rectangle in the window, centered, as today.
- The size of the drawing is this place in **physical** pixels: CSS pixels × `devicePixelRatio`. So 125% in the Windows display settings changes nothing.
- It is at least 1280×720 and at most 3840×2160. Beyond these limits the browser scales the picture.

| Window (CSS px) | `devicePixelRatio` | Drawing                     |
| --------------- | ------------------ | --------------------------- |
| 1280×720        | 1                  | 1280×720, as today          |
| 1920×1080       | 1                  | 1920×1080                   |
| 1536×864        | 1.25               | 1920×1080                   |
| 1920×1080       | 2                  | 3840×2160                   |
| 3840×2160       | 1                  | 3840×2160                   |
| 1920×1200       | 1                  | 1920×1080, margins as today |
| 2560×1440       | 2                  | 3840×2160, the upper limit  |
| 1000×1000       | 1                  | 1280×720, the lower limit   |

### Picture size in the address

- `/tv/?picture=1080` limits the drawing to 1920×1080, and `/tv/?picture=720` to 1280×720, which is the picture of today.
- Any other value, or none, means the normal rules. It works until the page is opened with another address; nothing is remembered.

## Acceptance criteria

1. **Given** each window from the table, **When** the TV page opens, **Then** the canvas has the size from the column "Drawing" (±1 px), and its place on the page is
   the biggest centered 16:9 rectangle, as before.
2. **Given** a window of 1280×720 with `devicePixelRatio` 1, **When** the lobby, the room and the end screen are shown, **Then** they look as before this story: the
   existing E2E tests of the picture pass with their expectations unchanged.
3. **Given** a window of 3840×2160, **When** the lobby with the room code is shown, **Then** its letters are really drawn with more pixels: the number of blurred pixels (between
   the color of a letter and of its box) is less than half of that in the picture of `?picture=720` in the same window. The same holds for a name in the strip of the room.
4. **Given** the same state of the game in windows of 1280×720, 1920×1080 and 3840×2160, **When** the pictures are compared, **Then** every element is in the same place of the layout (±1 px of
   1280×720), and texts have the same size, line breaks and shortened names.
5. **Given** a running game with elves that have moved, an open safe and a status on the TV, **When** the window changes from 1280×720 to 1920×1080 and back, **Then** within 1 second the drawing has
   the new size and is sharp, with the same elves, objects and texts in the same places. The connection is not opened again and the players notice nothing on the phones.
6. **Given** an open TV page, **When** only `devicePixelRatio` changes (zoom, or the window moved to another screen), **Then** within 1 second the drawing follows the rules.
7. **Given** a window of 1920×1080 or 3840×2160, **When** somebody clicks the language label, **Then** the language changes; a click next to the label does nothing.
8. **Given** a window of 1920×1080 or 3840×2160, **When** the QR code is read from a picture of the screen, **Then** it gives the address shown in the lobby.
9. **Given** a window of 3840×2160, **When** the address has `?picture=1080`, `?picture=720` or `?picture=abc`, **Then** the drawing is 1920×1080, 1280×720 or 3840×2160.
10. **Given** the end of a game at 1920×1080, **When** the host plays again and a second game starts, **Then** the lobby and the room are sharp again and the console has no errors.
11. **Given** Bartosz's laptop, the graphics card in use and 6 elves of which at least two walk all the time, **When** 10 seconds are measured at 1920×1080 and at 3840×2160, **Then** the average is at least
    50 frames per second and at most 5% of the frames take longer than 34 ms. Measured once during the implementation and written in the review; it is not a permanent test.
12. **Playtest:** **Given** the TV of Bartosz, **When** `/tv/` and `/tv/?picture=720` are compared in the browser of the TV and through HDMI, **Then** the normal picture is clearly sharper, the room code, names and
    the strip can be read from the sofa, and the elves walk smoothly.

## What the TV shows

The same screens as today – lobby, room, "Room complete" – with the same layout, colors and texts, but sharp. There are no new texts, so there is nothing to translate. The look
comes from `docs/design/` (TV 1280×720), as before.

## What the phone shows

No change, for any elf.

## System impact

- **Protocol:** none.
- **Game state (`GameState`):** none. The server does not know the size of the picture.
- **Rooms / content:** none. `tileWidth` stays in pixels of the 1280×720 layout.
- **TV client:** the size of the drawing is a pure function (window, `devicePixelRatio`, limit from the address) with unit tests for the table. The scenes keep the coordinates of the layout; how they are
  enlarged is decided in the plan. Phaser draws a text into a texture of its own, so a bigger canvas alone is not enough. The texture of the empty place in the lobby has a dashed line and must
  follow the size too. The background glow has no edges and may be stretched.
- **Existing tests:** `tests/e2e/tv-scale.spec.ts` expects a canvas of 1280×720 in every window. This is exactly what the story changes, so the expectation becomes the table above.
- **New ADR needed?** No. No new dependency, protocol rule or structure.

## Edge cases

- **2 vs 6 players**: the same rules. Six is the case for measuring, because it has the most texts and elves.
- **The size changes while an elf walks or the crate slides**: it ends on the right tile; one jerk at that moment is fine.
- **Many changes one after another** (dragging the edge of the window): the drawing may follow when the window stops, within 1 second. Until then the picture is stretched.
- **The TV loses the connection or a phone disconnects during a change of size**: the next picture shows the newest state, as always.
- **Two phones act at once**: no influence; the size belongs only to the page of the TV.
- **Two TV pages, e.g. the laptop and the browser of the TV**: each has its own size.
- **The browser of the TV says it has only 1920×1080, although the panel is 4K**: the drawing is 1920×1080 and the TV enlarges it. The page cannot do more, but it is still better than 1280×720.
- **No graphics card for the browser**: the picture is sharp but may be slow; `?picture=720` gives the speed of today.
- **A window hidden or made smaller to zero**: the drawing stays at the lower limit, without errors.

## Open questions

Answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz (details in `docs/night-log/2026-12-19.md`):

- [x] **1. Exactly the pixels of the screen, or a few fixed sizes?** Exactly, up to 3840×2160. With a fixed size the browser would stretch the picture again on every other screen.
- [x] **2. What if 4K is too slow?** A limit in the address (`?picture=1080`). Lowering it automatically could change the picture in the middle of a game and is harder to test.
- [x] **3. Smaller drawings for windows below 1280×720?** No, the lower limit stays 1280×720 as today. Nobody plays in such a window.
- [x] **4. Is smoothness checked by a permanent test?** No, it is measured once on the laptop. A test of speed would fail whenever the laptop is busy.
- [x] **5. Better fonts in this story too?** No, they are part of S-11. Here the layout must not move, so that a difference in the picture means a bug.
