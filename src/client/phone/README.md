# src/client/phone

The phone page (TypeScript + DOM/CSS, no framework): joining, elf choice, pad (45° D-pad, Action, Magnifier),
private panels, keypad, lever. Sends actions, displays the `PhoneView`. After S-05: join form, elf choice, waiting screen with Start, and the pad with the four arrows (Action and Magnifier come with S-07 and S-08).
`phoneModel.ts` (pure) and `phoneSession.ts` (connection, automatic rejoin) know nothing about the DOM; `phoneScreens.ts` turns the view into rows and texts; `main.ts`, `elfList.ts` and `dpad.ts` draw them
in the language of this phone (`strings.ts`); the button that switches it is in the header. A new screen ignores taps for 400 ms, so a double tap does not press what appears under the finger.

One press = one step. `dpad.ts` counts `pointerdown`, and a `click` without a pointer (Enter, Space, screen readers); on a computer the arrow keys
(`arrowKeys.ts`) work too. The phone does not know where its elf is and never guesses whether a move worked: the TV shows it.
