# 011. Safe, door and "Room complete"

- Story: S-10
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Date: 2026-12-19

## Goal (from the player's perspective)

As a **child** I want to type the code we have found together and hear everybody cheer when the door opens, so that all that looking and talking was
worth it.

As a **parent** I want a wrong code to cost nothing, and the TV to show when the safe is open, so that everybody knows what to do next.

As the **host** I want to see our time and start again from my phone, so that we can play once more with other elves without touching the laptop.

## Scope

- **Keypad** of the safe on the phone, with the code 4719. It opens with the Magnifier or with Action.
- **Open safe**: everybody sees it on the TV, together with the open door. The key is already in the door, as in the design.
- **Leaving**: Action at the open door completes the room for everybody.
- **"Room complete"** on the TV with the time and the elves, and „Brawo, elfy!” on the phones.
- **Play again**: the host goes back with everybody to the elf choice.
- **Engine**: a keypad in a close-up, objects that can be open, completing a room, all described in the room file.
- `PROTOCOL.md`, `ARCHITECTURE.md`, `GDD.md` (controls, when a game ends), `content/rooms/README.md` and the README files of changed modules updated.

## Out of scope

- The HUD with the room name, a running timer and „Sejf zamknięty / otwarty” (S-11). Until then the time is seen only at the end.
- Fonts, other final graphics and the golden marker (S-11), sounds and vibration (S-26).
- The route to the sleigh and the next room (S-27). „Następny: Sortownia listów” from the design is left out, because that room does not exist yet.
- Carrying the key (carried items are S-14), difficulty levels (S-18), random codes (in no story yet), hints (S-19), a list of best times, saving (S-25).

## Rules

### The keypad

- It has slots for the digits, the keys 0–9, C (clears all digits) and OK, and „Zamknij”. It fills the whole pad screen; the arrows, Action and the Magnifier are
  not there while it is open.
- Digits are typed on one phone and leave it only with OK. Other phones and the TV never get them. Every phone at the safe has its own digits.
- OK works only when all slots are filled. A wrong code clears the slots and shows a message; it can be tried again at once, as often as they like.
- The code is checked only on the server and is never sent to anybody.

### The open safe

- The right code opens the safe and the door for everybody, until the game ends. It needs no skill, and nothing checks whether the digits were really found.
- While the safe is closed, it comes before the door where both are in reach, at (6, 0). Once it is open, the door comes first there, for Action and the Magnifier. (7, 1)
  still belongs to the safe.

### The end

- One elf that presses Action at the open door completes the room for everybody.
- The time runs from Start to that moment, on the clock of the server. It never stops in between and there is no limit. It is shown as minutes and seconds, rounded
  down: `02:41`, `75:30`.
- After that nothing in the room changes any more, until the host presses „Zagraj jeszcze raz” or nobody has been connected for 10 minutes.

### Play again

- All players go back to the elf choice with their names and their elves chosen, but not ready. They can change elves, and new players can join.
- A player who is napping at this moment has 60 seconds to return, counted from now, as before every Start.

## Acceptance criteria

**Keypad**

1. **Given** an elf next to the closed safe, at (6, 0) or (7, 1), **When** the player presses the Magnifier or Action, **Then** within 1 second this phone shows the keypad with 4 empty
   slots. _(unit test; integration test; E2E)_
2. **Given** the keypad, **When** digits are tapped, **Then** they appear in the slots from the left; a fifth digit changes nothing, and C clears all. _(unit test; E2E)_
3. **Given** fewer than 4 digits, **When** OK is pressed, **Then** nothing is sent; the button looks inactive. _(unit test; E2E)_
4. **Given** a wrong code, **When** OK is pressed, **Then** the slots are empty and red, the phone says „Zły kod. Spróbujcie jeszcze raz.” until the next digit, and the safe stays closed. The
   same happens after the same wrong code a second time. _(unit test; integration test; E2E)_
5. **Given** digits already typed, **When** another player does something or the language is switched, **Then** the digits stay. _(unit test; E2E for the language)_
6. **Given** the keypad, **When** the player presses „Zamknij” or Escape, **Then** the pad is back; when the keypad is opened again, its slots are empty. _(E2E)_
7. **Given** two players at the safe, **When** both type, **Then** each sees only their own digits. _(E2E)_
8. **Given** everything sent to the TV and the phones during the whole game, **When** we search it, **Then** the code is not there, and neither are the digits or the wrong codes typed by
   others. _(integration test)_
9. **Given** a keypad on a phone that loses the connection, **When** a key is pressed, **Then** nothing is sent, also later, and the keys look inactive. After the return the keypad is closed.
   _(unit test of the phone model; integration test)_
10. **Given** a finger that taps once more where Action was, **When** the keypad has just opened or closed, **Then** taps and keys are ignored for 400 ms, as on every new screen. _(E2E)_
11. **Given** a computer browser and the keypad, **When** 0–9, Backspace, Enter and Escape are pressed, **Then** they type a digit, clear, press OK and close; arrows and Space do nothing. With the
    focus on the language button or „Zamknij” Enter presses that button. _(unit test; E2E)_
12. **Given** the Keen Ear on the floor, **When** the keypad is open, **Then** only the purple phone shows the sentence about 4 digits; without this elf every phone shows it (spec 010).
    _(unit test)_

**The open safe**

13. **Given** the keypad, **When** 4719 is sent, **Then** this phone says „Klik! Sejf otwarty.” and shows the close-up „Sejf otwarty”, and within 1 second the TV shows the open safe and the open
    door. _(unit test; integration test; E2E that checks pixels of both)_
14. **Given** a keypad open on another phone, **When** the safe is opened, **Then** it changes to the close-up „Sejf otwarty”, and a code sent at that moment changes nothing and causes no error.
    _(unit test; integration test)_
15. **Given** an elf at (6, 0), **When** the safe is closed, **Then** "Next to you", Action and the Magnifier mean the safe; **When** it is open, **Then** they mean the door. _(unit test)_
16. **Given** a closed safe, **When** Action is pressed at the door from (5, 0), **Then** the phone says „Zamknięte na klucz.” and the room is not completed. _(unit test)_
17. **Given** a TV or a phone that was reloaded after the safe was opened, **When** it shows the room, **Then** the safe and the door are open. _(integration test)_

**The end**

18. **Given** the open safe, **When** any elf presses Action at (5, 0) or (6, 0), **Then** within 1 second the TV shows "Room complete" and every phone „Brawo, elfy!”. _(unit test; integration
    test; E2E with 1 TV and 2 phones)_
19. **Given** a game that lasted 161 999 ms, **When** it ends, **Then** the TV shows `02:41`. 0 s is `00:00`, 4530 s is `75:30`. _(unit test with the time passed in)_
20. **Given** 2, 4 or 5 players, **When** the room is complete, **Then** the TV says „2 elfy”, „4 elfy” or „5 elfów” and shows one dot in the color of each elf, also of those who are napping.
    _(unit test; E2E for 2)_
21. **Given** a completed room, **When** a late step, Action, Magnifier or code arrives, **Then** nothing changes and no error is sent. _(unit test)_
22. **Given** a completed room, **When** the TV or a phone is reloaded or returns, **Then** it shows the same end screen with the same time. _(integration test)_

**Play again**

23. **Given** a completed room, **When** the host presses „Zagraj jeszcze raz”, **Then** the TV shows the lobby with the same code and names, and every phone the elf choice with its own elf still
    chosen and nobody ready. _(unit test; integration test; E2E)_
24. **Given** a completed room, **When** a player who is not the host looks at the phone, **Then** there is no button, but a sentence that says who can press it. When the host disappears, the next
    one gets the button. _(unit test; E2E)_
25. **Given** a request to play again from a player who is not the host, from a phone that has not joined, or before the end, **When** it reaches the server, **Then** the answer is `notAllowed`
    and nothing changes. _(integration test)_
26. **Given** a second game, **When** it starts, **Then** the safe and the door are closed, the crate and the elves are on their starting tiles, no close-up and no message is left, and the time runs
    from 0. _(unit test; integration test)_
27. **Given** a player napping when the host presses the button, **When** they return within 60 seconds, **Then** they have the same name and elf; later the seat is free. _(unit test)_
28. **Given** the host tapping Action quickly at the door, **When** the end screen appears, **Then** „Zagraj jeszcze raz” is not where Action was. _(E2E on 360×640)_

**The whole room**

29. **Given** the room from Start, **When** the steps of the design are played in order, with the six elves and again with only the Handyman and the Keen Ear, **Then** the code made of the digits found
    by the players opens the safe, and the room is completed. _(playthrough of the room; it replaces the end at the closed door)_
30. **Given** any choice of 2–6 elves and any tile the crate can be pushed to, **When** nobody stands in the way, **Then** somebody can reach the safe, and after opening it the door. _(unit test,
    extends the one of spec 010)_
31. **Given** all close-ups of the packing room, **When** we put their digits in order, **Then** they are the code of the safe. _(unit test)_

**Room file and look**

32. **Given** a room file with one of the mistakes from the list "Checks of the room file", **When** it is loaded, **Then** the server does not start, and the error names the file, the place and the
    problem. _(unit test for every mistake)_
33. **Given** a room defined in the test with a keypad of 3 digits on another object, **When** it is played, **Then** it works, and the engine names neither the safe nor the door. _(unit test)_
34. **Given** a phone 360×640 in portrait, **When** the keypad or the end screen is shown in either language, also with the error, the longest name of a host and the sentence for the Keen Ear, **Then**
    everything fits without scrolling and nothing overlaps; texts are at least 16 px, and all keys, „Zamknij” and „Zagraj jeszcze raz” are at least 56 px high. _(E2E)_
35. **Given** the end screen on the TV in either language, **When** there are 2 or 6 elves, **Then** all texts fit in the card and are at least 24 px at 1280×720. _(unit test or E2E; playtest)_

### Checks of the room file

- a code that is not a text of 1 to 6 digits (a text, so that it can start with 0),
- a keypad together with a digit or a helper in one close-up,
- a keypad without the flag it sets, or without its message in both languages,
- an object that opens with a flag nothing in the room sets; a flag set by a keypad counts as set, also for conditions,
- an object that can be open but has a look without an open shape (today only `safe` and `door` have one),
- a room that can be completed without a title for the end screen in both languages,
- an unknown field, as in spec 008.

## Texts

Polish texts are from file 01 of the design, except those marked \*; the English ones are translations.

### In the room file

| Where                         | Polish                                                       | English                                                         |
| ----------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------- |
| keypad, title                 | Sejf                                                         | Safe                                                            |
| keypad, for everybody         | Wpisz 4 cyfry i naciśnij OK.                                 | Type 4 digits and press OK.                                     |
| keypad, added for Purple      | Słyszysz cichy trzask zapadek. Ten sejf ma 4 cyfry.          | You hear a quiet click inside. This safe has 4 digits.          |
| message after the right code  | Klik! Sejf otwarty.                                          | Click! The safe is open.                                        |
| open safe, title              | Sejf otwarty                                                 | The safe is open                                                |
| open safe, text               | Klucz już tkwi w drzwiach. Podejdź do nich i naciśnij Akcję. | The key is already in the door. Walk up to it and press Action. |
| open door, title              | Drzwi otwarte                                                | The door is open                                                |
| open door, text               | Naciśnij Akcję, żeby wyjść z pakowalni.                      | Press Action to leave the Packing Room.                         |
| closed door, message and text | as before                                                    | as before                                                       |
| end screen on the TV, title   | Pakowalnia otwarta!                                          | The Packing Room is open!                                       |

The texts „Sejf jest zamknięty. Potrzebny kod.” and „Zamknięty. Otworzy go tylko kod.” disappear.

### In `strings.ts`

| Where                     | Polish                                      | English                             |
| ------------------------- | ------------------------------------------- | ----------------------------------- |
| phone, wrong code         | Zły kod. Spróbujcie jeszcze raz.            | Wrong code. Try again.              |
| phone, end                | Brawo, elfy! · Spójrz na telewizor.         | Well done, elves! · Look at the TV. |
| phone, button of the host | Zagraj jeszcze raz                          | Play again                          |
| phone, the others \*      | Jeszcze raz? Grę zacznie Ola.               | Once more? Ola can start the game.  |
| TV, above the title       | Pokój ukończony                             | Room complete                       |
| TV, below the title       | Czas 02:41 · 6 elfów (2, 3 and 4: „elfy”)   | Time 02:41 · 6 elves                |
| TV, at the bottom \*      | Jeszcze raz? Ola naciska Zagraj jeszcze raz | Once more? Ola presses Play again   |

C and OK are the same in both languages.

## What the TV shows

Reference: `docs/design/01-zamknieci-w-warsztacie-pokoj-1.dc.html`, screen „TV · widok wspólny · 1280×720”, function `scene()` (branches with `s.sejfOpen`) and the block `done`.

- **Open safe**: dark inside, with a golden dot instead of the dial. **Open door**: golden light in the doorway and on the floor in front of it, and the lamp above it turns from red to green.
- **While somebody types**: only the small magnifier above the elf, as with every close-up. Wrong codes are not shown.
- **Room complete**: the room stays in the background under a dark layer; in the middle a cream card with „Pokój ukończony”, the big title, the time with the number of elves and the colored dots. The button
  of the design becomes a sentence that names the host, because the TV has no buttons. Small texts are enlarged to 24 px.

## What the phone shows

Reference: the same file, the phone next to the TV (`vSejf`, `vSejfOpen`, `vDoorOpen`, `done`).

- **Keypad**: colors of the design – gray card, dark slots with golden digits, a golden frame around the next slot, red frames after a wrong code. Different from the design: it fills the pad screen instead of
  the card above the arrows. On a 360×640 phone this card has only 240 px, and 5 rows of keys and slots do not fit there.
- **Open safe**: gray card; **open door**: golden card. Both keep „Zamknij”.
- **End**: golden card; the host also has the button.
- **Private**: the typed digits and the message about a wrong code. All elves get the same keypad; only the sentence of the Keen Ear differs.

## System impact

- **Protocol** (`src/shared/protocol.ts`, `PROTOCOL.md`); `v` stays `0`:
  - phone → server `keypad` with `digits`, as in the draft: a text of 1 to 6 digits, anything else is `badMessage`. Not joined or before Start → `notAllowed`. Without an open keypad it changes nothing,
  - phone → server **`playAgain`**, new, without fields; checks as in criterion 25,
  - `phoneView`: the close-up says whether it has a keypad, how many digits it takes and whether this player's code was wrong, in such a way that a second wrong code is noticed, too. The screen `done` from the draft,
  - `tvView`: every object says whether it is open. The scene `roomDone` from the draft, with the title and the time.
- **Game state (`GameState`)**: when the game started, how long it took once it is over, and the wrong codes of each player as far as the view needs them. Rules get the time as an argument, as in the lobby.
- **Lobby state**: from a finished game back to the elf choice.
- **Where the rules are**: checking the code, opening, the order of safe and door, the time and the end in `src/shared`. The phone only collects digits.
- **Rooms / content**: a keypad in a close-up (code, flag, message), a flag that opens an object, a way to put an object after the others once a flag is set, Action that opens the close-up, an effect that
  completes the room, and the title of the end screen. The names of the fields are decided in the plan. The room file now holds the code, so `tvView` and `phoneView` must keep picking their fields one by one.
- **Existing tests**: those that expect the closed safe's texts, or that the arrows stay in place with a close-up open, are narrowed for the keypad only. The playthrough goes on to the end. No expectation gets
  weaker.
- **New ADR needed?** No. ADR 0003 and 0004 cover this: the server checks the code, and new block types come with a spec and a test. `playAgain` is a new message, but changes no rule of the protocol.

## Edge cases

- **2 vs 6 players**: the same. Two elves can stand at the safe, at (6, 0) and (7, 1); the others dictate.
- **The crate at (7, 1)**: the safe can be used only from (6, 0), therefore it must come first there while it is closed.
- **Somebody stands in front of the door or the safe and does not move**: the door has two tiles and the safe two places. A napping elf is not on the floor.
- **The right code by guessing, or known from the last game**: it works. The code is the same in every game and random codes are in no story yet.
- **The last player at the door presses Action twice**: the second press comes after the end and is ignored.
- **The host presses „Zagraj jeszcze raz” twice**: after the first press the phone shows another screen and ignores taps for 400 ms.
- **Phones that fell asleep while everybody looked at the TV**: they return to the end screen, or to the elf choice with the same elf if the host was quick.
- **Everybody's phones are gone during the game**: the time goes on. After 10 minutes the game ends without a result, as before.
- **Somebody who wants to join at the end screen**: is still refused with „Elfy już grają. Gdy skończą, spróbuj jeszcze raz.” until the host goes on.
- **Two languages at one table**: the code is made of digits, and the time too.

## Open questions

Answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz (details in `docs/night-log/2026-12-18.md`):

- [x] **1. How do you play again?** The host presses a button on the phone and everybody goes back to the elf choice. The design has a button on the TV, but the TV sends nothing; without any button a second game
      needs a restart of the server or 10 minutes of waiting.
- [x] **2. Does the time count up or down from 10 minutes, as in the design?** Up, without a limit. The vision says "there are no losers, only time", and nothing is planned for the moment when the 10 minutes are over.
- [x] **3. Must all elves walk to the door?** No, one is enough, as in the design.
- [x] **4. Does a wrong code cost anything?** No, as in the design. Typing all 10 000 codes is no fun anyway.
- [x] **5. The keypad in the card above the arrows, as in the design, or on the whole screen?** On the whole screen. In the card its keys would be too small for a child on a small phone.
