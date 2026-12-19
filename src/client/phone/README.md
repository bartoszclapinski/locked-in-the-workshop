# src/client/phone

The phone page (TypeScript + DOM/CSS, no framework): joining, elf choice, pad (45° D-pad, Action, Magnifier),
private panels, keypad, lever. Sends actions, displays the `PhoneView`. After S-03: join form, elf choice, waiting screen with Start, and a temporary screen after Start (S-05 brings the pad).
`phoneModel.ts` (pure) and `phoneSession.ts` (connection, automatic rejoin) know nothing about the DOM; `phoneScreens.ts` turns the view into rows and texts; `main.ts` and `elfList.ts` draw them
in the language of this phone (`strings.ts`); the button that switches it is in the header. A new screen ignores taps for 400 ms, so a double tap does not press what appears under the finger.
