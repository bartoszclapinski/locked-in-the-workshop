# src/client/phone

The phone page (TypeScript + DOM/CSS, no framework): joining, elf choice, pad (45° D-pad, Action, Magnifier),
private panels, keypad, lever. Sends actions, displays the `PhoneView`. After S-41: join form, returning to the seat, elf choice, waiting screen with Start, the choice of the saved game and the level (buttons for the host, a line for the others), and the pad with the four arrows, Action, the Magnifier, the private message and the card with „Obok ciebie”, the open close-up, the item in the hands or under the elf, or the plate under it, the keypad, and the end screen on which the host opens the next room or, after the last one, plays again (two buttons, one visible), and the screen „W drogę!” without a button during the walk to the next room.
`phoneModel.ts` (pure) and `phoneSession.ts` (connection, automatic rejoin) know nothing about the DOM; `phoneScreens.ts` turns the view into rows and texts; `main.ts`, `elfList.ts`, `dpad.ts` and `card.ts` draw them
in the language of this phone (`strings.ts`); the button that switches it is in the header. A new screen ignores taps for 400 ms, so a double tap does not press what appears under the finger.

**Fonts.** `styles.css` has two variables: `--text` (Rubik) for the page and `--heading` (Fredoka) for every rule with a `font-weight`, always after `font: inherit`, which sets the family, too. Weights are 600, only the big `.digit` has 700. `tests/tooling/phoneFonts.test.ts` checks this.
The files are in `../common/fonts.css`. Until they come, for at most 3 seconds, the letters are invisible (`font-display: block`); then the browser takes the font of the device. Do not add a preload: with it Chromium shows no text at all until the font comes.

**The saved game.** When the view has `savedGame`, the host gets „Gramy dalej” and „Od początku” above the level; the levels are there only with „Od początku”. The others get one line, „Dalej: … · Normalny”, made by `levelLine` of `../common/`, which the TV uses, too. The mark moves only when the server answers.
With `data-saved` on the waiting screen, on phones up to 800 px high, the elf is smaller and the line of its skill is gone, so every button stays big at 360×640.

**The level.** On the waiting screen a tap of the host is always sent, also on the marked level, because an earlier tap may still be on its way; the mark moves only when the server answers. Without a connection the buttons are disabled.
The screen is exactly as high as the phone: with long names in „Czekamy na…” the picture of the elf shrinks, never a button.

One press = one step or one Action, however long it lasts. `pressButton.ts` counts `pointerdown`, and a `click` without a pointer (Enter, screen readers); on a computer the arrow keys
Space, Enter and Escape (`padKeys.ts`) work too. On the pad Space is always Action and Enter the Magnifier, whatever has the focus; only buttons with `data-keeps-enter` (language, „Zamknij”) keep Enter for themselves. The phone does not know where its elf is and never guesses whether a move worked: the TV shows it.

**The card** (`card.ts`) is above the buttons: nothing near, „Obok ciebie”, „Stoisz na płycie” with one square for every needed plate (or „Za wcześnie!”), „Niesiesz” with the private label in the colors of a parcel, „Tu leży”, „Ciemno tu!” for an elf in the dark, or a close-up in the colors of its object (`data-look`). `cardKind` in `phoneScreens.ts` chooses: the close-up goes first, then the carried item, the dark, the item on the floor, „Obok ciebie”, and the plate. Both cards about items also have the line „Obok ciebie: …”, so the Magnifier is never a surprise. Someone who finds a digit gets other colors at the present and the shaft (`data-digit`). The color of a digit is `--digit`: gold on the brown cards, at a `toy` and at the `clock`, because the usual red cannot be read there, and ink blue on the cream letter of `drawers`. Its size does not depend on the content, so the buttons never move; a content that is too
long scrolls inside. A press of the Magnifier sends `closePanel` when the view has a close-up, otherwise `inspect`; the phone does not guess what the server will answer.

**The name of Action** comes from the server (`view.action`): „Akcja”, „Podnieś” or „Połóż”. The phone does not know why. It sends every tap; the server ignores a second Action within half a second when there was no step in between, whatever the first one did. The circle never changes, and „Put down” takes two lines.

**The keypad** (`keypad.ts` pure, `keypadScreen.ts` draws it) takes the place of the whole pad while the close-up has a `keypad`; the server still says `screen: "pad"`. The typed digits are only in `model.entry`: OK sends and empties them, another `wrongCodes` makes the slots red, and
closing or losing the connection empties them. The place of the error is always there, so the keys never move. On a computer digits, Backspace (C), Enter (OK) and Escape work; arrows and Space do nothing there.

**Messages.** `view.toast` is the last message the server has, `model.toast` the one on the screen. `phoneSession.ts` hides it after 4 seconds; its `number` tells a new message from one that the phone
already knows. Its place above the buttons is always there, so a message never moves the arrows.

**Returning.** `seatStorage.ts` remembers the token and the room code in `localStorage` (not the name). A page that finds them shows „Wracamy do gry…” instead of the form
until the first `phoneView`. All screens are hidden in `index.html`, so the form never flashes. A page whose seat was taken by a newer one shows „Graj tutaj” and never
takes the seat back without a tap. A page that was offline at that moment finds it out from the storage: the page that took the seat last writes its random id there. `networkEvents.ts` tells the session when the network is gone or back, or the page is visible again.
