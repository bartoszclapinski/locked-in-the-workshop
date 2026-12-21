# 009. Magnifier and private panels

- Story: S-08
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Date: 2026-12-19

> **Changed later.** [Spec 035](035-phone-controls.md) put the Magnifier straight above Action and made it bigger. The texts here stay as they were.

## Goal (from the player's perspective)

As a **child** I want to walk up to something, press the Magnifier and see a big picture that only I can see, so that I have a secret to tell the
others.

As a **parent** I want the phone to say who can help when something is not for me, so that we call the right elf instead of getting stuck.

As the **author of rooms** (Bartosz) I want to write close-ups in the JSON file of the room, so that a new secret needs no new code.

## Scope

- **"Next to you"** on the phone: the name of the object that the Magnifier would show.
- **Magnifier button** (Enter on a computer) that opens the close-up of this object only on this phone.
- **Close-up** (private panel): title, lines of text, and optionally a digit of the code with its place ("digit 1 of 4").
- **"Not for you" close-up**: says in words and with a picture of the elf who can help.
- **Closing**: „Zamknij”, the Magnifier again, Escape, or walking away.
- **Close-ups in the room file**, chosen by the same conditions as the rules of Action (`skill`, `flag`), with strict checks.
- **Close-ups of the Packing Room** for the table, rune board, large present, safe, door and crate. The note on the table shows the first digit.
- **A magnifier above the elf on the TV** while its player is looking at a close-up.
- A hint to try the Magnifier when Action does nothing next to such an object.
- `PROTOCOL.md`, `ARCHITECTURE.md`, `GDD.md` ("Next to you" is one object, not a list), `content/rooms/README.md` and the README files of changed
  modules updated.

## Out of scope

- Using skills (S-09): the translated runes, the mark in ultraviolet, the shaft and pushing the crate, with the digits 7, 1 and 9. Until then the
  Rune Reader, the UV Torch and the Strongman get temporary texts.
- The shaft has no name and no close-up yet: the crate covers it until S-09.
- What happens to skills nobody has chosen (S-09).
- Keypad, entering the code, the open safe and the open door (S-10).
- The golden marker above objects and final graphics (S-11). Phone vibration (S-26).
- Close-ups of the tree and the conveyor. The design has none.

## Acceptance criteria

**Next to you**

1. **Given** the packing room, **When** an elf stands on any tile, **Then** "Next to you" on its phone is the object from the table "Close-ups of the
   Packing Room" that can be used from this tile, the first one in the order of the room file, or nothing. _(unit test over all tiles)_
2. **Given** an elf that walks up to the table, **When** it arrives, **Then** its phone shows „Stół z kartką” within 1 second, and when it walks away
   the name disappears. _(integration test; E2E)_
3. **Given** a move of one elf, **When** we look at the messages to the phones, **Then** only the phone of this player gets a `phoneView`, and only if
   something on it has changed. _(integration test)_

**Magnifier**

4. **Given** an elf next to the table, **When** its player presses the Magnifier, **Then** within 1 second this phone shows the note with the digit 4 and
   "digit 1 of 4". _(integration test; E2E)_
5. **Given** an open close-up, **When** we look at everything sent to the TV and to the other phones, **Then** its texts and its digit are not there,
   and neither is which object it shows; the TV only learns that this player is looking. _(integration test)_
6. **Given** an elf next to the table whose player has not pressed the Magnifier, **When** we look at everything sent to this phone, **Then** the digit
   and the texts of the note are not there. _(integration test)_
7. **Given** an elf with nothing next to it, **When** the player presses the Magnifier, **Then** the phone shows the message „Podejdź bliżej czegoś.” and
   no close-up. _(unit test)_
8. **Given** two elves next to the table, **When** both players press the Magnifier, **Then** each sees the note, and closing it on one phone does not
   close it on the other. _(unit test)_

**Not for you**

9. **Given** an elf next to the rune board, the present or the crate that does not have the needed skill, **When** the player presses the Magnifier,
   **Then** the close-up names the elf who can help, in words and with a picture in the color of that elf. _(unit test for all elves; E2E for one)_
10. **Given** any elf and any close-up it can get in any room file, **When** the close-up points to a helper, **Then** the helper is another elf.
    _(unit test over all rooms)_
11. **Given** the Keen Ear next to the safe, **When** the player presses the Magnifier, **Then** this phone also says that the safe has 4 digits; the
    phones of other elves do not. _(unit test)_

**Closing**

12. **Given** an open close-up, **When** the player presses „Zamknij”, the Magnifier or Escape, **Then** it closes and "Next to you" is back. _(E2E)_
13. **Given** an open close-up, **When** the elf takes a step, **Then** it closes; **When** the way is blocked, **Then** it stays. _(unit test)_
14. **Given** an open close-up, **When** the player reloads the page or returns after a disconnect, **Then** no close-up is open, and "Next to you" is
    right for the tile where the elf now stands. _(integration test)_
15. **Given** two very quick presses of the Magnifier, both before the answer of the server, **When** the answer comes, **Then** the close-up is open.
    _(unit test)_

**Buttons and keys**

16. **Given** the Magnifier held down for 3 seconds (finger or Enter), **When** it is released, **Then** it counted as one press. _(E2E)_
17. **Given** the pad in a computer browser, **When** Enter is pressed, **Then** it is the Magnifier, also when an arrow or Action has the focus; on the
    language button and on „Zamknij” it presses that button. Before Start Enter works as usual. _(E2E)_
18. **Given** a phone without a connection, **When** the Magnifier or „Zamknij” is pressed, **Then** nothing is sent, also later, and both buttons look
    inactive like the arrows and Action. _(unit test of the phone model; E2E for the look of all buttons of the pad)_
19. **Given** `inspect` or `closePanel` from a phone that has not joined, or before Start, **When** it reaches the server, **Then** the answer is
    `notAllowed` and nothing changes. _(integration test)_
20. **Given** an elf next to an object that has a close-up but no rules, **When** the player presses Action, **Then** the message is „Tu nic nie da się
    zrobić. Spróbuj Lupy.”; with nothing next to the elf it stays „Tu nic nie da się zrobić.” _(unit test)_

**Room file**

21. **Given** an object with several close-ups, **When** the Magnifier is used, **Then** the first one whose conditions are all met is shown. If a flag
    changes while it is open, the phone shows the one that fits now. _(unit test with a room defined in the test)_
22. **Given** a room file with one of the mistakes from the list "Checks of the room file", **When** it is loaded, **Then** the server does not start, and
    the error names the file, the place and the problem. _(unit test for every mistake)_

**Look**

23. **Given** a phone 360×640 in portrait, **When** any close-up of the Packing Room or any name in "Next to you" is shown in either language, also together
    with the longest message, **Then** everything fits without scrolling and nothing overlaps; texts are at least 16 px, the digit at least 64 px,
    „Zamknij” at least 44 px high and the Magnifier at least 56×56 px. _(E2E over all close-ups)_
24. **Given** the pad, **When** "Next to you" changes or a close-up opens or closes, **Then** the arrows, Action and the Magnifier stay exactly where they
    were. _(E2E)_
25. **Given** an open close-up, **When** the language is switched, **Then** it stays open in the other language. _(E2E)_
26. **Given** a player looking at a close-up, **When** I look at the TV, **Then** a small magnifier is above this elf, and it disappears when the close-up
    closes or the player loses the connection. _(unit test of the view; E2E; playtest)_

### Checks of the room file

- an object with a name but no close-ups, or the other way round; an empty list of close-ups,
- the last close-up of an object has conditions (then some elf could see nothing),
- a close-up without a title or without any line of text; a text without Polish or English,
- a digit that is not a whole number from 0 to 9, or a place outside the code ("digit 5 of 4"),
- an unknown helper elf, an unknown condition, a condition on a flag that no effect in the room sets,
- an unknown field at any level, as in spec 008.

## Close-ups of the Packing Room

Names and most texts come from file 01 of the design. The order is that of the room file. An object is "next to" an elf on the same tiles from which it
can be used (spec 008).

| Object        | Name (pl / en)                    | Who       | Title (pl / en)                                                                     | Text (pl)                                                                                                                     | Text (en)                                                                                                                      | Extra          |
| ------------- | --------------------------------- | --------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------- |
| table         | Stół z kartką / Table with a note | everybody | Lista na dziś / To do today                                                         | ~~1. Zapakować 300 kolejek~~ · 2. Klucz od drzwi schować do sejfu · 3. Kod sejfu zaczyna się od:                              | ~~1. Wrap 300 toy trains~~ · 2. Hide the door key in the safe · 3. The safe code starts with:                                  | digit 4, 1 / 4 |
| rune board    | Ściana z runami / Wall with runes | Blue \*   | Runy elfów / Elf runes                                                              | Znasz te znaki, ale jeszcze nie teraz je przeczytasz.                                                                         | You know these signs, but you cannot read them just yet.                                                                       |                |
|               |                                   | others    | Dziwne znaki. Nic z tego nie rozumiesz. / Strange signs. They make no sense to you. | Runy przeczyta tylko Niebieski, czyli Tłumacz run.                                                                            | Only Blue, the Rune Reader, can read the runes.                                                                                | helper: Blue   |
| large present | Duży prezent / Large present      | Green \*  | Duży prezent / Large present                                                        | Na kokardzie coś jest. Twoja latarka to pokaże, ale jeszcze nie teraz.                                                        | There is something on the bow. Your torch will show it, but not just yet.                                                      |                |
|               |                                   | others    | Duży prezent / Large present                                                        | „Nie otwierać przed Wigilią” · Na kokardzie coś jest, ale gołym okiem tego nie widać. Pomoże tylko Zielony, czyli Latarka UV. | “Do not open before Christmas Eve” · There is something on the bow, but you cannot see it. Only Green, the UV Torch, can help. | helper: Green  |
| safe \*       | Sejf / Safe                       | Purple    | Sejf / Safe                                                                         | Słyszysz cichy trzask zapadek. Ten sejf ma 4 cyfry.                                                                           | You hear a quiet click inside. This safe has 4 digits.                                                                         |                |
|               |                                   | others    | Sejf / Safe                                                                         | Zamknięty. Otworzy go tylko kod.                                                                                              | Locked. Only a code will open it.                                                                                              |                |
| door          | Drzwi wyjściowe / Exit door       | everybody | Zamknięte na klucz / Locked                                                         | Na drzwiach wisi tabliczka: „Klucz w sejfie. Kod znają wszyscy po trochu.”                                                    | A sign on the door says: “The key is in the safe. Everyone knows a bit of the code.”                                           |                |
| crate         | Skrzynia / Crate                  | Red \*    | Ciężka skrzynia / Heavy crate                                                       | Dla ciebie to nie problem, ale jeszcze nie teraz.                                                                             | No problem for you, but not just yet.                                                                                          |                |
|               |                                   | others    | Ani drgnie / It won't budge                                                         | Spod skrzyni czuć przeciąg. Przesunie ją tylko Czerwony, czyli Siłacz.                                                        | You feel a draught from under the crate. Only Red, the Strongman, can move it.                                                 | helper: Red    |

\* Temporary: S-09 replaces the texts for Blue, Green and Red, S-10 adds the keypad to the safe. " · " separates lines, ~~crossed out~~ as in the design.

The rune signs (◆ ○ ▲ ▼ ◆ ··) are drawn above the text for everybody, as in the design; they are also public on the TV.

### Other texts

In `strings.ts` of the phone:

| When                                 | Polish                                                              | English                                                                |
| ------------------------------------ | ------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| button                               | Lupa                                                                | Magnifier                                                              |
| heading above the name               | Obok ciebie                                                         | Next to you                                                            |
| below the name                       | Naciśnij Lupę, żeby się przyjrzeć. Inni tego nie zobaczą.           | Press the Magnifier to take a closer look. The others will not see it. |
| nothing next to the elf, heading     | Ten ekran widzisz tylko ty                                          | Only you can see this screen                                           |
| nothing next to the elf, text        | Podejdź do czegoś i naciśnij Lupę. Potem powiedz innym, co widzisz. | Walk up to something and press the Magnifier. Then tell the others.    |
| place of a digit                     | cyfra 1 z 4                                                         | digit 1 of 4                                                           |
| close button                         | Zamknij                                                             | Close                                                                  |
| Magnifier with nothing next to it    | Podejdź bliżej czegoś.                                              | Move closer to something.                                              |
| Action, only a close-up is available | Tu nic nie da się zrobić. Spróbuj Lupy.                             | There is nothing to do here. Try the Magnifier.                        |

## What the TV shows

Reference: `docs/design/01-zamknieci-w-warsztacie-pokoj-1.dc.html`, function `scene()`, the branch with `s.lupa`.

- The room from spec 008. New: a cream bubble with a magnifier above the elf whose player has a close-up open.
- It says only **that** somebody is looking, so that the others ask "What do you see?". What they see is never on the TV.

## What the phone shows

Reference: the same file, the phone next to the TV (`vIdle`, `vKartka`, `vRunyNo`, `vUvNo`, `vSejf`, `vDoorClosed`, `vCrateOk`, `vCrateNo`).

- **Magnifier**: a round cream button, 74 px, above and to the left of Action. It reacts to the press at once, like the arrows. It is always
  active on a connected pad, so a child can try it anywhere.
- **Card above the buttons**, one of three:
  - _nothing next to the elf_: „Ten ekran widzisz tylko ty”. It replaces the sentence about the arrows from spec 006;
  - _something next to it_: „Obok ciebie” and its name in big letters;
  - _close-up_: in the colors that the design gives to the object – paper for the note, brown for the runes and the door, red for the present, gray for
    the safe, wood for the crate.
- What the own elf can do stays on the card when no close-up is open.
- **Private**: the close-up and "Next to you". The room files decide what each elf gets; the table above says who sees what.
- **Not for you**: below the text a small picture of the helper with its color name, so that a child who cannot read yet can point at the right player.
- The message after Action stays in its place below the card, also while a close-up is open.

## System impact

- **Protocol** (`src/shared/protocol.ts`, `PROTOCOL.md`), as in the draft; `v` stays `0`:
  - phone → server: `inspect` and `closePanel`, without fields. Not joined or before Start → `notAllowed`. `inspect` with a close-up already open and
    `closePanel` with none change nothing; the phone decides which one a press of the Magnifier sends,
  - `phoneView` gets the name of the object next to the elf or none, and the open close-up or none: look of the object, title, lines, digit with its
    place, helper. Two new message codes next to `nothingHere`,
  - `tvView`: every player gets a yes/no field "is looking at a close-up",
  - after a move the moving player also gets a `phoneView` if it has changed. Today only the TV gets a message after a move. This is the rule
    already written in `PROTOCOL.md` ("a view to those whose view has changed"); the sentences about today's behaviour are corrected.
- **Game state (`GameState`)**: which object each player has open. The content of a close-up is not stored; the view takes it from the room.
- **Where the rules are**: choosing the object and the close-up in `src/shared/rooms`, opening and closing in `reduceGame`. The phone computes neither.
- **Rooms / content**: objects get an optional name and close-ups; `packing-room-v1.json` gets those from the table. It now holds the first digit of the
  code, so `tvView` must keep picking its fields one by one.
- **Existing tests**: tests that say "a move sends nothing to the phones" are narrowed to moves that change nothing on the phone. The sentence about
  the arrows disappears from the pad. No other expectation gets weaker.
- **New ADR needed?** No. ADR 0003 and 0004 cover private views and rooms as data; both messages are in the protocol draft.

## Edge cases

- **2 vs 6 players**: the same rules. A close-up can point to an elf nobody has chosen; S-09 must solve this before the room can be finished.
- **Two objects in reach**: at (6, 0) the safe is before the door, as with Action. The door can be inspected from (5, 0).
- **Two phones at one object**: every phone has its own close-up.
- **A disconnect with an open close-up**: it closes and the magnifier on the TV disappears at once with the elf.
- **A press that crosses a step on the way**: handled in the order of arrival, so the object next to the elf at that moment counts.
- **The first moment after Start**: taps and keys are ignored for 400 ms, as on every new screen.
- **Two languages at one table**: the secrets are a digit and a color, so players can compare them in any language.
- **For S-09**: the shaft comes before the crate in the file, so it needs a rule "covered objects do not count". When the crate stands next to
  something else, "Next to you" may name that object while Action pushes the crate; S-09 decides whether that is acceptable.

## Open questions

Answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz (details in `docs/night-log/2026-12-18.md`):

- [x] **1. Do the Rune Reader and the UV Torch already see their digits?** No. The backlog gives these skills to S-09, so they get a temporary text. The note
      on the table needs no skill, so its digit is here.
- [x] **2. Is "Next to you" a list, as in the GDD, or one object?** One, as in the design. The Magnifier then always shows what the phone names.
- [x] **3. Does the TV show that somebody is looking?** Yes, a small magnifier above the elf, as in the design. It reveals nothing and makes the others ask.
- [x] **4. How does a child who cannot read know who can help?** A picture of the elf in its color is added to the sentence. The design only colors the name.
- [x] **5. What does Enter do when an arrow has the focus?** It is the Magnifier, as in the GDD and like Space for Action. Only the language button and
      „Zamknij” keep Enter for themselves, so that they can be used without a mouse.
