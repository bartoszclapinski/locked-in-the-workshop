# 013. Light picture for the Christmas laptop

- Story: S-47
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Date: 2026-12-19

## Goal (from the player's perspective)

As a **child** I want the elves to walk smoothly on the big TV, so that I see at once what my phone does.

As the **host** I want the right picture without any setting on Christmas Eve, so that I only open `/tv/` and press F11.

## Background

On Christmas Eve the game runs on a Dell XPS laptop with integrated Intel graphics, connected to a 4K TV. [Spec 012](012-sharp-picture.md) draws in 4K there, which
is four times as many pixels as Full HD. Bartosz decided on 2026-12-19 (GDD section 10, "Hardware"): at most Full HD by default, 4K only on request.

## Scope

- **The default upper limit** of the drawing is 1920×1080 instead of 3840×2160.
- **`/tv/?picture=2160`** allows up to 3840×2160, for a computer with a strong graphics card.
- **Tests:** those that check the 4K drawing ask for it in the address. The situation of Christmas Eve, a 4K window with the normal address, gets tests of its own.
- `ARCHITECTURE.md`, `src/client/tv/README.md` and `tests/e2e/README.md` updated, and a note in spec 012 that its limit and its value for a wrong `?picture=` changed here.

## Out of scope

- Other work on speed. The TV has no filters, shaders or particles today, and the furniture is not drawn again in every frame. New graphics must follow the same rule in S-11.
- Lowering the resolution automatically, a setting on the screen, or remembering the choice.
- Checking that the browser uses the graphics card, and opening it in full screen (S-12).
- Suggestions N1–N4 of [review 012](../reviews/012-sharp-picture.md).
- The phone.

## Rules

Everything in spec 012 stays, except the upper limit: the place of the picture, the physical pixels, the lower limit of 1280×720, and following a changed window.

| `?picture=`                               | Biggest drawing |
| ----------------------------------------- | --------------- |
| none, or any other value (`abc`, `4k`, …) | 1920×1080       |
| `2160`                                    | 3840×2160       |
| `1080`                                    | 1920×1080       |
| `720`                                     | 1280×720        |

It is only a limit: it never makes the drawing bigger than the place on the screen. When the place is bigger than the drawing, the browser enlarges the picture.

| Window (CSS px) | `devicePixelRatio` | Drawing with `/tv/` | Drawing with `?picture=2160` |
| --------------- | ------------------ | ------------------- | ---------------------------- |
| 1280×720        | 1                  | 1280×720            | 1280×720                     |
| 1920×1080       | 1                  | 1920×1080           | 1920×1080                    |
| 1536×864        | 1.25               | 1920×1080           | 1920×1080                    |
| 1920×1080       | 2                  | **1920×1080**       | 3840×2160                    |
| 2560×1440       | 1                  | **1920×1080**       | 2560×1440                    |
| 3840×2160       | 1                  | **1920×1080**       | 3840×2160                    |
| 2560×1440       | 2                  | **1920×1080**       | 3840×2160                    |
| 1920×1200       | 1                  | 1920×1080           | 1920×1080                    |
| 1000×1000       | 1                  | 1280×720            | 1280×720                     |

Bold: different from spec 012.

## Acceptance criteria

1. **Given** each window from the table, **When** `/tv/` or `/tv/?picture=2160` opens, **Then** the canvas has the size from the table (±1 px), and its place on the page is the biggest
   centered 16:9 rectangle, as before.
2. **Given** a window of 3840×2160, **When** the address has `?picture=1080`, `?picture=720`, `?picture=abc` or `?picture=4k`, **Then** the drawing is 1920×1080, 1280×720, 1920×1080 or 1920×1080.
3. **Given** a window of 3840×2160 and the address `/tv/`, **When** the lobby and the room are shown, **Then** every element that the layout test of spec 012 compares is in the same place
   as at 1280×720 (±1 px of the layout).
4. **Given** the same window and address, **When** the room code and a name in the strip are compared with `?picture=720`, **Then** they have clearly fewer blurred pixels. The exact limit
   is measured in the implementation, and the test must fail when the texts are only enlarged from 1280×720.
5. **Given** the same window and address, **When** somebody clicks the language label, **Then** the language changes, and a click next to it does nothing. The QR code on the screen has every module right.
6. **Given** a window of 3840×2160 and `?picture=2160`, **When** the 4K tests of spec 012 run (letters, layout, language label, QR code), **Then** they pass with their limits unchanged.
7. **Given** an open `/tv/` with a drawing of 1920×1080, **When** the window grows from 1920×1080 to 3840×2160 and back, **Then** the drawing stays 1920×1080, the picture fills the window,
   the connection is not opened again and the console has no errors.
8. **Playtest:** **Given** the Dell XPS laptop connected to the 4K TV and a game with at least two elves walking, **When** `/tv/` is played in full screen, **Then** the elves walk without visible jerks, and the
   frame rate shown by Chrome (DevTools → Rendering → Frame Rendering Stats) is mostly 50 or more. This replaces criterion 11 of spec 012, which can be measured only on this laptop.
9. **Playtest:** **Given** the same TV, **When** `/tv/` and `/tv/?picture=2160` are compared from the sofa, **Then** the names and the room code are easy to read with `/tv/`.

## What the TV shows

The same screens with the same layout, colors and texts. On a 4K screen the edges are a little softer than in spec 012 and still sharper than the old picture of 1280×720. There are no new
texts, so there is nothing to translate. The look comes from `docs/design/` (TV 1280×720), as before.

## What the phone shows

No change, for any elf.

## System impact

- **Protocol:** none.
- **Game state (`GameState`):** none.
- **Rooms / content:** none.
- **TV client:** only the limits in `src/client/tv/pictureSize.ts`.
- **Existing tests:** `pictureSize.test.ts`, `tv-scale.spec.ts` and `sharp-picture.spec.ts` expect 4K by default. This is exactly what the story changes: expectations for `/tv/` follow the table above, and the
  4K checks stay with `?picture=2160`.
- **New ADR needed?** No. No new dependency, protocol rule or structure.

## Edge cases

- **2 vs 6 players, a disconnect, two phones at once**: no influence; the size belongs only to the page of the TV.
- **The window moves from the screen of the laptop to the TV**: if both need a drawing of 1920×1080, nothing is drawn again and the browser only enlarges the picture.
- **Windows display settings (e.g. 300% on the TV)**: the same limit, because it counts physical pixels.
- **Two TV pages**: each follows its own address.
- **`?picture=2160` on a screen that is not 4K**: the drawing has the size of the screen, as with the normal address up to Full HD.
- **Full HD is still too slow on the laptop**: `?picture=720`, as before.

## Open questions

Answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz (details in `docs/night-log/2026-12-19.md`). The limit itself was decided by Bartosz.

- [x] **1. What does a wrong value such as `?picture=4k` give?** The default, Full HD. A typing mistake must never give the heavy picture.
- [x] **2. Is a 4K window with the normal address tested too, or only `?picture=2160`?** Both. The first one is what the family will see, and there the browser enlarges the picture, also under the mouse.
- [x] **3. Who checks the smoothness?** Bartosz, in the playtest on the laptop. A measurement on the desktop proves nothing (GDD section 10).
- [x] **4. Other work on speed, or the suggestions of review 012, in this story too?** No. Nothing heavy is known, and without the laptop it would be guessing.
