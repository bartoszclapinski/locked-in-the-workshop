# src/client/phone

The phone page (TypeScript + DOM/CSS, no framework): joining, elf choice, pad (45° D-pad, Action, Magnifier),
private panels, keypad, lever. Sends actions, displays the `PhoneView`. After S-07: join form, returning to the seat, elf choice, waiting screen with Start, and the pad with the four arrows, Action and the private message (the Magnifier comes with S-08).
`phoneModel.ts` (pure) and `phoneSession.ts` (connection, automatic rejoin) know nothing about the DOM; `phoneScreens.ts` turns the view into rows and texts; `main.ts`, `elfList.ts` and `dpad.ts` draw them
in the language of this phone (`strings.ts`); the button that switches it is in the header. A new screen ignores taps for 400 ms, so a double tap does not press what appears under the finger.

One press = one step or one Action, however long it lasts. `pressButton.ts` counts `pointerdown`, and a `click` without a pointer (Enter, screen readers); on a computer the arrow keys
and Space (`padKeys.ts`) work too. On the pad Space is always Action, whatever has the focus. The phone does not know where its elf is and never guesses whether a move worked: the TV shows it.

**Messages.** `view.toast` is the last message the server has, `model.toast` the one on the screen. `phoneSession.ts` hides it after 4 seconds; its `number` tells a new message from one that the phone
already knows. Its place above the buttons is always there, so a message never moves the arrows.

**Returning.** `seatStorage.ts` remembers the token and the room code in `localStorage` (not the name). A page that finds them shows „Wracamy do gry…” instead of the form
until the first `phoneView`. All screens are hidden in `index.html`, so the form never flashes. A page whose seat was taken by a newer one shows „Graj tutaj” and never
takes the seat back without a tap. A page that was offline at that moment finds it out from the storage: the page that took the seat last writes its random id there. `networkEvents.ts` tells the session when the network is gone or back, or the page is visible again.
