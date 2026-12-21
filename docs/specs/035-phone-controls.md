# 035. Bigger controls on the phone

- Story: S-51
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-21) – to be confirmed by Bartosz
- Date: 2026-12-21

## Goal (from the player's perspective)

As a **child** I want big arrows that I hit without looking, so that I can watch my elf on the TV and not my thumb.

As a **grandparent** I want a short tap to be exactly one step, as before, so that I never walk too far by accident.

As a **player in a big room** I want to hold an arrow and keep walking, so that I do not have to tap ten times.

## Scope

The three points that Bartosz asked for on 2026-12-21:

1. **Four big square arrows** in a 2×2 block, ↖ ↗ above ↙ ↘, instead of the cross rotated by 45°.
2. **Action and the Magnifier one above the other** on the right, under the thumb, the Magnifier bigger than today.
3. **Holding an arrow walks on**, tile after tile, after a short delay.

The documents that describe this are updated: `GDD.md` section 2, `VISION.md`, `ARCHITECTURE.md`, the README files, the family guide in both languages (one sentence about holding), and a "Changed later" note in specs 006 and 009.

## Out of scope

- The keypad, the elf choice, the lobby and the end screens.
- The texts of the cards and messages, and the sizes of their letters.
- Walking to a tapped place, a joystick, swipes, and a setting for the speed or for left-handed players.
- Turning the elf, a walking animation, sound and vibration (S-26).
- `docs/design/`: it stays as it is, although its pad looks different from now on.

## Holding an arrow

| Moment                            | What happens                                      |
| --------------------------------- | ------------------------------------------------- |
| the finger touches an arrow       | one step at once, as today                        |
| released within 400 ms            | nothing more: a short tap is exactly one step     |
| still held after 400 ms           | the second step                                   |
| then every 250 ms while it's held | one more step, so about four tiles in a second    |
| something ends the walk           | no more steps, until an arrow is pressed **anew** |

What ends the walk:

- the release of the arrow, wherever the finger is then, and a touch that the phone itself cancels,
- a lost connection,
- the pad is not on the screen any more: a keypad, the end of the room, another page has taken the seat,
- the page is hidden, or its window loses the focus,
- a press of Action or the Magnifier: the player means the place where the elf is now,
- a press of another arrow: from then on that one walks.

A walk that has ended never goes on by itself, also when the finger is still on the arrow and the pad or the connection comes back.

## Acceptance criteria

**Arrows**

1. **Given** the pad, **When** I look at it, **Then** there are four square, not rotated fields in a 2×2 block: ↖ `nw` and ↗ `ne` above, ↙ `sw` and ↘ `se` below. The icon in each one points diagonally to its own corner, and the names for screen readers are as before. _(E2E for the places and names; screenshot)_
2. **Given** any arrow, **When** it is tapped, **Then** the elf goes on the TV where the arrow points, by the table "Directions" of spec 006. _(existing unit tests and E2E)_
3. **Given** a phone 360×640, **Then** every arrow is at least 96×96 px. **Given** 390×844, **Then** at least 106×106 px, and **Given** 412×915, **Then** at least 112×112 px. _(E2E)_

**Action and the Magnifier**

4. **Given** the pad, **Then** the Magnifier is straight above Action, with their middles on one vertical line, both to the right of the arrows, and Action is at the bottom, level with the lower arrows. _(E2E)_
5. **Given** 360×640, **Then** Action is at least 100×100 px and the Magnifier at least 84×84 px; on larger phones neither is smaller. _(E2E)_
6. **Given** any name of Action in both languages, **Then** the text stays inside the circle. _(existing E2E)_
7. **Given** any two of the six buttons, **Then** they do not touch: at least 6 px between two arrows, and at least 12 px between the arrows and the round buttons and between the two round buttons. _(E2E)_

**Fit**

8. **Given** 360×640, 390×844 and 412×915, in both languages, with the longest message, **Then** the whole pad fits without scrolling. _(E2E)_
9. **Given** every card, close-up and name of every room on 360×640, **Then** it fits as today: nothing is cut, nothing scrolls inside the card, and no text is smaller. _(existing E2E `card-layout.spec.ts`)_
10. **Given** any card or message that appears, changes or disappears, **Then** no button moves by a single pixel. _(existing E2E)_

**A tap and a held arrow**

11. **Given** a free way, **When** an arrow is pressed and released within 400 ms, **Then** the phone sends exactly one step, at the touch and not at the release. Five quick taps are five steps. _(unit test with a fake clock; E2E for quick taps)_
12. **Given** a held arrow, **Then** the steps are sent after 0, 400, 650, 900 ms and so on every 250 ms, until the release. _(unit test with a fake clock)_
13. **Given** 1 TV and 2 phones, **When** one player holds an arrow, **Then** the TV shows this elf walking tile after tile, the other one stays, and after the release the elf stands still. _(E2E: at least 3 steps in a 2-second hold, and none in the second after it)_
14. **Given** a held arrow, **When** the finger slides off it, also onto another arrow, **Then** the walk goes on in the first direction and ends at the release. _(E2E)_
15. **Given** a held arrow, **When** a second finger presses another arrow, **Then** the elf takes a step in the new direction at once and walks there after the delay, and the first arrow walks no more. The release of the first finger does not stop the second one. _(unit test; E2E)_
16. **Given** a held arrow, **When** the player presses Action or the Magnifier, **Then** it works at once and the walk ends, so the close-up stays open. _(unit test; E2E)_
17. **Given** a held arrow, **When** the connection is lost, the pad leaves the screen, the page is hidden or the browser cancels the touch, **Then** no step is sent any more, and none after the return until an arrow is pressed anew. _(unit test for each; E2E for a lost connection)_
18. **Given** a held arrow and something in the way, **Then** the elf stays, nobody gets an error, and the phone keeps trying: when the other elf goes away, the walk goes on. _(integration test or E2E)_
19. **Given** Action or the Magnifier held for 3 seconds, **Then** it is still one press. _(existing E2E)_
20. **Given** a computer, **When** an arrow key is held, **Then** the same table applies, whatever repeat speed the system has, and the release of the key ends the walk. Enter or a screen reader on an arrow is never a walk. _(unit test; E2E)_
21. **Given** a held finger, **Then** no menu, zoom, selection or scrolling appears. _(E2E for zoom, scroll and selection; playtest on an iPhone and an Android phone)_
22. **Given** every room and level, **When** the existing playthroughs run, **Then** they pass without a change of any room file. _(existing tests)_

**Playtest**

23. **Playtest:** everybody hits the arrows while looking at the TV, with small and with big hands.
24. **Playtest:** nobody walks past a plate or an item by accident more than once or twice; the grandparents never walk by accident at all.
25. **Playtest:** Action and the Magnifier are not mixed up, and the thumb reaches both.

## What the TV shows

Nothing new. An elf slides from tile to tile as today: a slide takes 130 ms, so with a step every 250 ms it stops for a moment on every tile, and one can see where to let go.

## What the phone shows

The same for every elf, except for its own color. There is no such layout in `docs/design/`; the colors, the fonts and the round buttons still come from file 01.

- **The arrows** fill the left side of the pad: dark fields with rounded corners and a light arrow, larger than today. There is no cross and no empty middle.
- **On the right** is the cream Magnifier with its icon and name, and under it the bigger Action in the color of the elf.
- **A pressed arrow** has the color of the elf as long as the finger is on it, also after the walk has ended for another reason.
- **The larger the phone, the larger the arrows.** On a wide but low screen the height decides: fitting without scrolling is more important than size.
- **Place on 360×640.** Today everything is full to the last pixel, and the block of arrows needs about 28 px more in height. They come from the empty margins of the page and the gaps of the pad, not from the card or the place of the message.
- No new text on the phone. Private information does not change.

In the family guide (final wording in the implementation):

| Polish                                                                 | English                                                     |
| ---------------------------------------------------------------------- | ----------------------------------------------------------- |
| Jedno naciśnięcie strzałki to jeden krok. Przytrzymaj, żeby iść dalej. | One press of an arrow is one step. Hold it to keep walking. |

## System impact

- **Protocol**: no change. A walk is a series of ordinary `move` messages, and the server cannot tell it from quick taps.
- **Game state (`GameState`)**: no change.
- **Rooms / content**: no change of any room. Only the family guide.
- **Client**: only the phone. The timing of a walk is separate from the DOM, so that it is tested with a fake clock.
- **Tests that change on purpose**: in `pad.spec.ts` the parts where an arrow held for 3 seconds and a held arrow key give one step (criterion 10 of spec 006). They now check the walk. No other test may become weaker.
- **New ADR needed?** No. No new dependency and no change of the structure or the protocol.

## Edge cases

- **2 vs 6 players**: six walking elves are at most 24 small messages a second, less than six children who tap quickly.
- **Two elves walk towards each other**: they meet and stand. Nobody pushes anybody.
- **The room changes during a walk**: the end screen ends it, and the finger still on the arrow does nothing in the next room.
- **Slow Wi‑Fi**: steps sent before the release may arrive after it, so the elf can go a little further. The same is true for quick taps today. The phone never sends steps later that it could not send at once.
- **A walk over plates and items**: it only passes them. Nothing is picked up without Action, and a held plate needs the elf to stand on it.
- **The dark room**: a walk can leave the light behind, as quick taps can. Walking works in the dark, so nobody gets stuck.
- **An open close-up**: the first step closes it, as today.
- **The language is switched during a walk**: it goes on.
- **A phone lower than 640 px**, e.g. with the bars of the browser: the page scrolls, as today, and it must not need more height than today.
- **Landscape**: may need scrolling, as before.

## Open questions

Answered by Claude in night mode on 2026-12-21, to be confirmed by Bartosz (details in `docs/night-log/2026-12-21.md`):

- [x] **1. Does holding spoil a puzzle, so that point 3 has to be left out?** No, it stays. A walk is a series of the same steps that quick taps already give, only slower than a fast thumb, so nothing new can be reached. Steps alone matter only for pressure plates, and there a walk is never an advantage. A short tap still stops exactly on a tile.
- [x] **2. How long is the delay, and how fast is the walk?** 400 ms and a step every 250 ms. Slow thumbs often press for 200–300 ms, and that must stay one step. At four tiles a second a room of 14 tiles takes under 4 seconds, and a child can still stop where it wants.
- [x] **3. Do Action and the Magnifier end the walk?** Yes. Otherwise the next step would close the close-up a moment after it opened, or the elf would leave the object that the player has just used.
- [x] **4. Does sliding the finger to another arrow change the direction?** No. The arrow that was touched counts until the release. Bigger fields lie close together, and a thumb that drifts over the edge would turn the elf by accident.
- [x] **5. What gives place for the bigger arrows on 360×640?** The margins and gaps. The card and the message keep their height, because the longest clues only just fit.
