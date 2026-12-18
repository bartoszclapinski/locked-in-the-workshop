# src/client/phone

The phone page (TypeScript + DOM/CSS, no framework): joining, elf choice, pad (45° D-pad, Action, Magnifier),
private panels, keypad, lever. Sends actions, displays the `PhoneView`. After S-02: join form and waiting screen.
`phoneModel.ts` (pure) and `phoneSession.ts` (connection, automatic rejoin) know nothing about the DOM; `main.ts` draws them
in the language of this phone (`strings.ts`); the button that switches it is in the header.
