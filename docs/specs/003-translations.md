# 003. Translations: Polish and English

- Story: S-29
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Date: 2026-12-19

## Goal (from the player's perspective)

As a **player who reads English better than Polish** (a cousin or a guest from abroad) I want to switch my phone to
English with one tap, so that I can play with a Polish-speaking family and understand my private hints.

As the **host** I want to switch the TV to English when the whole table needs it, and otherwise do nothing:
a Polish family sees Polish everywhere without choosing anything.

As **Bartosz**, adding rooms and screens, I want the tests to tell me when a text has no translation,
so that a half-translated game never reaches the players.

## Scope

- **Language choice per screen**: every phone and the TV page has its own language, `pl` or `en`. The start is always
  Polish, whatever the browser's language is. The choice is remembered in that browser.
- **Language switch on the phone**: a button on the join form and on the waiting screen.
- **Language switch on the TV**: the `L` key on the laptop, or a click on a small label in the lobby.
- Switching works at once: no page reload, no new connection, nothing typed is lost.
- **Text format in `strings.ts`**: two tables with the same keys, `pl` and `en`, as today. A text is a string, or a function
  when a value goes into it (`greeting(name)`). Code asks for the table of the current language; the fixed
  `t = strings.pl` disappears.
- **Text format in `content/`** (rooms, from S-07 on): every player-facing text is an object
  `{ "pl": "…", "en": "…" }` with exactly these two non-empty strings. The type, its validation and choosing the text for
  a language are pure functions in `src/shared/`.
- **Completeness check** in `npm run test`, covering every `strings.ts` and every JSON file in `content/`,
  including files added later, with nothing to register by hand.
- `content/rooms/README.md`, `ARCHITECTURE.md`, the GDD (language question in section 9) and `README.md` updated.

## Out of scope

- The room JSON schema and any room texts (S-07); this story defines only what one text looks like.
- Sending room texts over the network (S-07, S-08), see "System impact".
- The switch on later screens (elf choice, pad, room on the TV): each of those stories decides whether to show it.
  The chosen language applies there anyway. The `L` key works on every TV scene.
- The host's phone changing the language of the TV (there is no host before S-03).
- The QR code carrying a language; detecting the browser's language; other languages.
- Values inside content texts (placeholders such as `{elf}`), plural forms: added when a story needs them.
- Console messages for the person starting the server: they are technical and stay in English.
- The room code: it is a name, the same in both languages (spec 002).

## Acceptance criteria

1. **Given** a browser without a saved choice, also one set to English, **When** the phone or the TV page opens,
   **Then** all its texts are in Polish. _(unit test + E2E with an `en-US` browser)_
2. **Given** the join form in Polish, **When** the player taps "English", **Then** every text on the screen, the page title
   and the `lang` attribute of the page change to English, and the button now says "Polski". _(E2E)_
3. **Given** a typed name and code, **When** the language changes, **Then** both fields keep their content. _(E2E)_
4. **Given** an error shown on the form (e.g. a wrong code), **When** the language changes, **Then** the same error is shown
   in the new language. _(unit test or E2E)_
5. **Given** a joined player on the waiting screen, **When** they change the language, **Then** the greeting changes
   ("Cześć, Ola!" → "Hi, Ola!") and the player stays in the lobby: the TV list does not change, the phone opens no new
   connection and sends nothing. _(E2E: 1 TV + 2 phones)_
6. **Given** two phones and a TV, **When** one phone switches to English, **Then** the other phone and the TV stay in
   Polish. _(E2E: 1 TV + 2 phones)_
7. **Given** the TV lobby with players, **When** someone presses `L` or clicks the language label, **Then** all TV texts
   change to English, with the same code, QR code and players; doing it again brings Polish back. _(E2E)_
8. **Given** a status or a request is visible on the TV (no connection, no network), **When** the language changes,
   **Then** it is shown in the new language. _(unit test of the TV view)_
9. **Given** a chosen language, **When** the page is reloaded, **Then** it opens in that language. _(E2E, phone and TV)_
10. **Given** the browser blocks storage or holds an unknown value (e.g. `de`), **When** the page opens, **Then** it is in
    Polish, shows no error, and the switch still works until the page is closed. _(unit test)_
11. **Given** any `src/client/**/strings.ts`, **When** the tests run, **Then** they fail and name the file and the key if:
    a key is missing in one language, a text is empty or blank, or a text with a value does not show that value.
    _(unit test, with broken examples)_
12. **Given** a text that is identical in Polish and English, **When** the tests run, **Then** they fail unless the text is on
    a short explicit list of intended cases (e.g. "Start"). _(unit test; catches a copied, untranslated text)_
13. **Given** any JSON file in `content/`, at any depth, **When** it has an object with a `pl` or `en` key that is not
    exactly two non-blank strings `pl` and `en`, **Then** the tests fail and name the file and the place in it.
    _(unit test, with broken examples, because no room file exists yet)_
14. **Given** a new `strings.ts` or content file, **When** the tests run, **Then** it is checked without changing any test.
    _(unit test: the check finds at least the existing phone and TV files)_
15. **Given** the TV in English at 1280×720, **When** I look at the lobby with 0 and 6 players, **Then** no text overlaps
    another, leaves the screen or is cut. The same for the phone at 360 px width. _(screenshots checked in the
    implementation and the review; playtest)_

## What the TV shows

Reference: the lobby from spec 002 (`docs/design/01-zamknieci-w-warsztacie-pokoj-1.dc.html`, „TV · lobby”).
The design has no language switch and is in Polish only.

- In the top right corner, above the counter, a quiet label: „English · L” in the Polish version, „Polski · L” in the
  English one. 24 px, the muted color, so it does not compete with the QR code. It can be clicked.
- The layout does not move when the language changes. The English title is longer than the Polish one, so if it does not
  fit in the design's place, the font of the English title gets smaller; the Polish version stays as in the design.

## What the phone shows

The same on every phone; there is no private information in this story.

- A small button at the top of the join form and of the waiting screen with the name of the **other** language, written
  in that language: "English" or "Polski". No flags. The tap area is at least 44×44 px, away from the Join button.
- Everything else as in spec 002, in the chosen language.

## System impact

- **Protocol**: none. The server does not know the language of any screen, and error texts are still chosen by `code`.
- **Direction for S-07 and S-08**: the server sends room texts in both languages (`{ pl, en }`) and the screen shows its
  own. The first story that sends such a text writes this into `PROTOCOL.md`. What may be seen is still decided
  on the server: both versions of a private text go only to the phone that may see it.
- **Game state (`GameState`)**: none. The language is a setting of a screen, not a part of the game, and is not saved in
  `saves/`.
- **Privacy**: the browser stores only `pl` or `en`. Names are still not stored.
- **Rooms / content**: the text format above. `content/room-codes.json` does not change.
- **Puzzles**: two languages may be used at one table, so a puzzle must not require comparing a word from a phone
  with a word on the TV, unless it is a symbol, a digit or a color (an addition to the GDD rule about both languages).
- **New ADR needed?** No. No message, dependency or module boundary changes.

## Edge cases

- **2 vs 6 players**: no difference; every phone decides for itself.
- **Switching while disconnected or while joining**: works, the screen's text changes and the join goes on.
- **Disconnect, rejoin, server restart**: the language stays, because the server has no part in it.
- **Two tabs or two TV pages in one browser**: an open page keeps its language until it is reloaded.
- **The laptop gets a new network address**: the browser treats it as a different page, so a phone starts in Polish again.
- **A child taps the button by accident**: the same button, now called "Polski", brings the old language back.
- **`L` with Shift or Caps Lock** works; a held key switches once.

## Open questions

Answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz (details in `docs/night-log/2026-12-18.md`):

- [x] **1. One language for the whole game, or one per screen?** One per screen. A mixed family can play together, no
      protocol change and no host are needed, and the TV is simply one more screen.
- [x] **2. What is the starting language?** Always Polish, also on a phone set to English: the first players are a Polish
      family, and many Polish phones have an English system. English is one tap away.
- [x] **3. How does the TV change its language?** With the `L` key or a click on a label in the lobby. The host's phone
      could do it later, once the host exists (S-03).
- [x] **4. Is the choice remembered between games?** Yes, in that browser only.
- [x] **5. What does a text in room files look like?** Both languages next to each other, `{ "pl": "…", "en": "…" }`,
      instead of a separate file per language: a missing translation is visible at once when writing a room.
