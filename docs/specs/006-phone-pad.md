# 006. Phone pad and movement

- Story: S-05
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Date: 2026-12-19

> **Changed later.** [Spec 035](035-phone-controls.md) made a held arrow walk on after 400 ms, so criterion 10 and question 1 no longer hold, and turned the cross into four square arrows in a 2×2 block. The texts here stay as they were.

## Goal (from the player's perspective)

As a **child** I want to press an arrow on my phone and see my elf walk that way on the TV, so that I feel the elf is mine.

As a **grandparent** who does not play games I want one press to be exactly one step, so that I can walk without hurrying or
aiming.

As a **parent** I want the elves not to walk through each other or out of the room, so that everybody can always see where
they are.

## Scope

- **Pad screen on the phone** instead of the temporary „Zaczynamy!” screen: the player's elf, a short instruction and the D-pad rotated by 45°.
- **One press = one tile** in one of four directions along the grid.
- **Collisions**: the edge of the room and the tiles where other elves stand.
- **The TV shows the move**: the elf slides to the next tile.
- **Arrow keys** on the phone page in a computer browser (GDD, section 2), for trying the game without phones.
- The message `move` in the protocol, checked on the server; the rules of movement as pure functions in `src/shared/`.
- `PROTOCOL.md`, `ARCHITECTURE.md` (the directions are confirmed), `GDD.md` (elves block each other) and the README files of changed
  modules updated.

## Out of scope

- The Action button, "Next to you" and messages on the phone (S-07), the Magnifier and private panels (S-08). The buttons
  are not shown yet, not even grayed out.
- Objects that block the way, such as the crate, the table or the safe (S-07). The room is still empty.
- Walking on while an arrow is held down (question 1).
- Turning the elf to face the direction of the walk, walking animation, sounds and vibrations (S-11, S-26).
- Returning to the same elf after a disconnect (S-06).
- Final graphics and fonts of the phone, and the timer in its header (S-11).

## Directions

The arrow points where the elf goes on the TV. As in file 01 of the design:

| Arrow on the phone | `dir` | Tile change | On the TV (96 px tiles) | Key on a computer |
| ------------------ | ----- | ----------- | ----------------------- | ----------------- |
| ↗ upper right      | `ne`  | y − 1       | 48 px right, 24 px up   | Arrow up          |
| ↘ lower right      | `se`  | x + 1       | 48 px right, 24 px down | Arrow right       |
| ↙ lower left       | `sw`  | y + 1       | 48 px left, 24 px down  | Arrow down        |
| ↖ upper left       | `nw`  | x − 1       | 48 px left, 24 px up    | Arrow left        |

## Acceptance criteria

1. **Given** the game has started, **When** I look at my phone, **Then** it shows my elf with its color and skill, the instruction and four
   arrows pointing ↗ ↘ ↙ ↖, and no other game buttons. _(E2E; screenshot)_
2. **Given** an elf with free tiles around it, **When** the player presses an arrow once, **Then** the elf moves by exactly one tile
   according to the table "Directions", and the other elves stay where they are. _(unit test for all four directions)_
3. **Given** the same four directions, **When** the tiles are projected to the screen, **Then** the elf moves on the TV by the
   pixels from the table. _(unit test)_
4. **Given** 1 TV and 2 phones after Start, **When** one player presses an arrow, **Then** within 1 second the TV shows that elf on the
   new tile and the other one on its old tile. _(E2E)_
5. **Given** an elf at the edge of the room, **When** the player presses an arrow pointing out of the room, **Then** the elf stays, and
   nobody gets an error. _(unit test for all four edges; integration test)_
6. **Given** an elf next to another elf, **When** the player presses the arrow towards it, **Then** neither of them moves. _(unit test)_
7. **Given** two elves with one free tile between them, **When** both players press towards it at almost the same moment, **Then** the
   one whose message reached the server first stands on it, and the other stays. _(integration test)_
8. **Given** any sequence of moves of 6 players, **When** it is finished, **Then** every elf is inside the room and no two elves
   share a tile. _(unit test with seeded random moves)_
9. **Given** the pad, **When** I press an arrow 5 times quickly and the way is free, **Then** the elf ends exactly 5 tiles further, and the page
   neither zooms nor scrolls nor selects text. _(E2E for the 5 tiles; playtest on an iPhone and an Android phone)_
10. **Given** an arrow held down, **When** it is released after 3 seconds, **Then** the elf has moved by one tile only. The same is true for
    a held arrow key. _(E2E)_
11. **Given** a phone page in a computer browser after Start, **When** I press the arrow keys, **Then** the elf moves as in the table
    "Directions"; before Start the keys do nothing in the game. _(E2E)_
12. **Given** a phone that lost the connection, **When** I press the arrows, **Then** they are inactive and the status says so, and
    the presses are not sent later. _(unit test of the phone model)_
13. **Given** a `move` from a phone that has not joined or before Start, **When** it reaches the server, **Then** the answer is
    `notAllowed`; **Given** a missing or unknown `dir`, **Then** the answer is `badMessage`. In both cases nothing moves.
    _(integration test)_
14. **Given** an elf moved to the next tile, **When** I look at the TV, **Then** it slides there in about 150 ms without a jump, and it is
    covered by elves closer to the viewer and covers those behind. After quick presses it stands on its final tile at most
    150 ms after the last view. _(unit test of the position in time, if it is computed by our own function; screenshots; playtest)_
15. **Given** some elves have moved, **When** the TV page is reloaded or the language is switched with `L`, **Then** the elves stand on
    their current tiles and do not slide from the starting ones. _(E2E)_
16. **Given** some elves have moved, **When** a player leaves, **Then** the others stay where they are, and the tile of the missing
    elf is free to enter. _(unit test + integration test)_
17. **Given** a phone 360×640 in portrait, **When** the pad is open in either language, **Then** everything fits without scrolling, every
    arrow is at least 56×56 px, and the pad can be used with the left thumb. _(E2E for the sizes; playtest)_

## What the TV shows

Reference: `docs/design/01-zamknieci-w-warsztacie-pokoj-1.dc.html`, screen „TV · widok wspólny · 1280×720”.

- The room, the elves and the player strip as in spec 005. The only new thing is that an elf slides from tile to tile.
- A blocked move shows nothing, as in the design.
- The positions are public. Nothing private appears on the TV.

## What the phone shows

Reference: the same file, the phone next to the TV. The same for every elf, except for its own color, name and skill:

- **Header**: connection status and the language button, as on the other screens.
- **Middle**: the picture of the elf, its color and skill name, what it can do (e.g. „Przesuwa ciężkie skrzynie”), and the
  instruction.
- **D-pad**: at the bottom left, where the design puts it, so it does not move when Action and Magnifier appear on the right. A cross
  rotated by 45°. The buttons in the design are 46 px; here they are at least 56 px, as the review checklist asks.
- **A pressed arrow** changes its look at once, also when the way is blocked, so the child knows that the press was felt.

New text in place of „Zaczynamy! Patrz na telewizor.”:

| Polish                                 | English                                  |
| -------------------------------------- | ---------------------------------------- |
| Chodź strzałkami i patrz na telewizor. | Walk with the arrows and look at the TV. |

The arrows also need names for screen readers, in both languages: „w prawo w górę” / "up right" and so on.

Private information: none in this story. The design text „Ten ekran widzisz tylko ty” comes with the Magnifier (S-08),
because until then there is nothing to discover.

## System impact

- **Protocol** (`src/shared/protocol.ts`, `PROTOCOL.md`), as in the draft; `v` stays `0`:
  - new message phone → server: `move { dir: "ne" | "se" | "sw" | "nw" }`,
  - checks: wrong `dir` → `badMessage`; not joined or before Start → `notAllowed`,
  - a move into a blocked tile changes nothing, so it gets no answer, like every request without an effect,
  - after a successful move the TVs get a new `tvView`. The phones get nothing, because their view does not contain positions.
- **Game state (`GameState`)**: no new fields. `tiles` from spec 005 changes with every move.
- **Where the rules are**: the server decides about every move. The phone does not know the position and does not guess it.
- **Rooms / content**: no change to the room file. Blocking objects come in S-07, and the collision rule has to be easy to extend
  with them.
- **New ADR needed?** No. ADR 0003 already decides that the server computes the moves; no new dependency and no protocol rule changes.

## Edge cases

- **2 vs 6 players**: the same rules. With 6 players in 56 tiles there is always a way around.
- **An elf surrounded in a corner** cannot leave until somebody moves away. The players sit next to each other and can ask.
- **Two elves next to each other that want to swap places**: they have to walk around; they cannot pass through each other.
- **Presses from many phones at once**: the server handles them one by one, in the order they arrive.
- **Two fingers on two arrows**: two presses, two steps, in the order of the presses.
- **A player disconnects**: until the server notices (up to 10 s) the elf stands still and blocks its tile, then it disappears.
- **The first moment after Start**: as on every new screen, taps are ignored for 400 ms, so a double tap on Start does not move the elf.
- **The last player leaves and a new game starts**: the elves stand on their starting tiles again.
- **The phone in landscape**: the pad may need scrolling there; the game is designed for portrait, as in the design.

## Open questions

Answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz (details in `docs/night-log/2026-12-18.md`):

- [x] **1. Does the elf keep walking while an arrow is held?** No, one press = one step, as in the design and the GDD. Nobody
      walks too far by accident, and the prototype room is only 8×7. Holding can be added on the phone alone, at the latest for the
      30×20 map (S-20).
- [x] **2. Can elves walk through each other?** No, as in the design. Otherwise they would cover each other on one tile. In S-07 the
      room with furniture has to be checked for narrow places where one elf could lock others in.
- [x] **3. Does the elf jump or slide to the next tile?** It slides for about 150 ms. The design jumps, but with 6 elves moving at once
      a slide is easier to follow from the sofa.
- [x] **4. Are Action and Magnifier already visible?** No. Buttons that do nothing would teach the children that they are not needed.
- [x] **5. Does the phone say that the way is blocked?** No, as in the design; the pressed arrow reacts, and the TV shows what is in the
      way. If the children are confused in the playtest, a message can use the place planned for messages in S-07.
