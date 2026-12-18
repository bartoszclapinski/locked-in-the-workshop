# 004. Elf choice and Start

- Story: S-03
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Date: 2026-12-19

## Goal (from the player's perspective)

As a **child** I want to pick my own elf on my phone and see it in its color next to my name on the TV,
so that I know which one is me and what only I can do.

As a **parent helping the others** I want to see on the TV who has an elf and who is ready, so that I know whom to help.

As the **host** I want one big Start button on my phone that works once everybody is ready, so that nobody is left behind.

## Scope

- **Six elves** with a color and a skill from GDD section 3: Strongman, Handyman, Tiny, UV Torch, Rune Reader, Keen Ear.
  Every elf belongs to at most one player, and all six can always be chosen, whatever the number of players.
- **Elf choice screen** on the phone, right after joining: a tap takes the elf at once, the others see it as taken, and
  a tap on another free elf changes the choice.
- **Ready**: „Gotowe” / "Ready" confirms the elf and opens the waiting screen; „Zmień elfa” / "Change elf" goes back.
- **The host**: the player who joined first among those present. When the host leaves, the next one takes over by itself.
- **Start** on the host's phone: possible when at least 2 players have joined and all of them are ready.
- **TV lobby**: colored elves, skill names, a ready mark and the hint about Start.
- **After Start**: simple temporary screens on the TV and the phones, which S-04 (room) and S-05 (pad) replace. New phones are
  refused; when the last player leaves, the lobby opens again with the same code.
- All rules are pure functions in `src/shared/`, and the server checks every request.
- All new texts in Polish and English; the language button and the `L` key work on every new screen.
- `PROTOCOL.md`, `ARCHITECTURE.md` (if modules change) and the GDD updated: colors in the glossary, how the host is chosen.

## Out of scope

- Using the skills (S-09), and what happens to the skills nobody has chosen (see open question 5).
- The isometric room, starting tiles (S-04) and the pad (S-05).
- Keeping the elf, "ready" and the host role after a disconnect or a page reload (S-06).
- Choosing the difficulty (S-18); `start` has no `difficulty` field yet.
- Ending a game, going back to the lobby with a button, removing a player, handing over the host role by hand.
- Fredoka/Rubik fonts and the final graphics (S-11), sound and vibration (S-26).

## Acceptance criteria

1. **Given** a phone, **When** it joins, **Then** it shows six elves in the order of the GDD table, each with its color, skill
   name and a one-sentence description, and „Gotowe” is disabled. _(E2E)_
2. **Given** a TV and two phones, **When** Ola takes the Strongman, **Then** within 1 second her row says „ty”, Kuba's phone
   shows the Strongman as taken by „Ola” and he cannot take it, and Ola's tile on the TV has a red elf and the skill name.
   _(integration test + E2E: 1 TV + 2 phones)_
3. **Given** Ola has the Strongman and is not ready, **When** she taps a free elf, **Then** she gets the new one and the
   Strongman is free for everybody again. _(unit + integration test)_
4. **Given** two phones take the same free elf at once, **When** the server handles both requests, **Then** the first one gets
   it, the second one gets `elfTaken`, keeps the elf it had before (or none) and sees a message that somebody was faster.
   _(unit + integration test; text: unit test of the phone model)_
5. **Given** a player with an elf, **When** they tap „Gotowe”, **Then** their phone shows the waiting screen with their elf and
   their tile on the TV gets a ready mark. **When** they tap „Zmień elfa”, **Then** the choice screen is back with
   their elf still taken and the mark disappears. _(integration test + E2E)_
6. **Given** several players, **When** I ask who the host is, **Then** it is the one who joined first among those present; exactly
   one player is the host in a lobby that is not empty. _(unit test)_
7. **Given** the host leaves, **When** the lobby updates, **Then** the next player in joining order is the host and, if ready,
   sees the Start button without any tap. _(unit + integration test)_
8. **Given** a host who is ready, **When** somebody is not ready, **Then** Start is disabled and the names of those players are
   listed above it; **When** the host is alone, **Then** it says that at least 2 elves are needed. _(unit test + E2E)_
9. **Given** 2 or more players, all ready, **When** the host taps Start, **Then** within 1 second the TV shows the start screen
   with every player's name and elf, and every phone shows its own elf. _(integration test with 2 and 6 players + E2E)_
10. **Given** a player who is not the host, **When** their phone shows the waiting screen, **Then** there is no Start
    button, only the name of the host. A `start` sent anyway gets `notAllowed` and nothing changes.
    _(integration test + E2E)_
11. **Given** somebody joins or stops being ready just before the host taps Start, **When** `start` arrives, **Then** the answer
    is `cannotStart`, the game does not start, and the host's phone shows who is missing. _(unit + integration test)_
12. **Given** a player in the lobby, **When** they leave, **Then** their elf is free at once on all phones and their tile
    disappears from the TV. _(integration test)_
13. **Given** the game has started, **When** a new phone joins, **Then** it gets `gameStarted` and sees a friendly message on the
    form, and the TV does not change. _(integration test + unit test of the phone model)_
14. **Given** the game has started, **When** the last player leaves, **Then** the TV shows the empty lobby with the same code
    and phones can join again. _(unit + integration test)_
15. **Given** an unknown elf, a missing field, or a request that does not fit the moment (not joined, ready without an elf,
    after Start), **When** it arrives, **Then** the server answers with `error`, the connection stays open and the state does not
    change. _(unit + integration test)_
16. **Given** the TV page was reloaded or a second TV was opened, **When** it connects, **Then** it immediately shows the current
    lobby with elves and ready marks, or the start screen after Start. _(integration test)_
17. **Given** any new screen, **When** the language changes, **Then** all its texts change, and the elf, ready state and
    connection stay as they were. _(E2E)_
18. **Given** a phone 360×640, **When** the choice screen is open in either language, **Then** nothing is cut or overlaps, every
    row and main button is at least 56 px high, and „Gotowe” is visible without scrolling (the list may scroll).
    _(E2E or screenshots in the implementation and the review; playtest)_
19. **Given** the TV at 1280×720 with 6 ready players and 12-character names, **When** I look at the lobby in both languages,
    **Then** no text leaves its tile or overlaps another one. _(screenshots; playtest)_

## What the TV shows

Reference: `docs/design/01-zamknieci-w-warsztacie-pokoj-1.dc.html`, section „Lobby, wybór elfa, trasa do sań”, screen
„TV · lobby”. The left column (how to join) does not change.

- **Tile of a player without an elf**: the gray elf and the name, as today.
- **Tile with an elf**: the elf in its color `oklch(0.72 0.16 h)`, the name, and below it the skill name in the same color.
  The design writes „Czerwony · Siłacz” in 15 px; at the 24 px that can be read from the sofa only the skill fits, and
  the color is shown by the elf itself. A long name or skill may shrink to 20 px, as names do today.
- **Ready mark**: a small gold check mark in the corner of the tile (not in the design).
- **Hint** below the tiles, in the dark pill from the design: „Gdy wszyscy będą gotowi, gospodarz naciska **Start** na
  telefonie”. At 24 px it may take two lines. When Start is possible, it changes to „Wszyscy gotowi! Ola naciska **Start**”
  with the host's name, so that everybody knows whom to look at.
- **After Start** (temporary, until S-04): the same background, a big „Zaczynamy!” / "Here we go!" and the colored elves with
  names. No join address and no code.

Everything here is public: names, elves and who is ready.

## What the phone shows

No private information in this story: what the phones show is also on the TV. The status and the language button stay at the top.

1. **Elf choice** (design: „Telefon · wybór elfa”): heading „Wybierz elfa”, the sentence „Każdy elf umie coś, czego nie
   umieją inni.”, six rows and a big „Gotowe” button in the color of the chosen elf.

   | Elf (color)        | Polish                      | English                        |
   | ------------------ | --------------------------- | ------------------------------ |
   | Strongman (red)    | Przesuwa ciężkie skrzynie   | Moves heavy crates             |
   | Handyman (orange)  | Naprawia zepsute mechanizmy | Repairs broken mechanisms      |
   | Tiny (yellow)      | Wchodzi do szybów           | Crawls into ventilation shafts |
   | UV Torch (green)   | Widzi ukryte znaki          | Sees hidden marks              |
   | Rune Reader (blue) | Czyta stare runy elfów      | Reads old elf runes            |
   | Keen Ear (purple)  | Słyszy, co tyka w środku    | Hears what ticks inside        |

   A row shows on the right „wolny” / "free", the name of the player who has it (the row is dimmed), or „ty” / "you" (the row
   has a border in the elf's color). Texts in the rows are bigger than the 13 px in the design, at least 16 px.

2. **Waiting screen** (ready): the player's elf, „Cześć, Ola!”, „Czerwony · Siłacz”, what the elf can do, and a smaller
   „Zmień elfa” button. Below it:
   - the host: a big **Start** button; when disabled, the reason above it: „Czekamy na: Kuba, Babcia” or „Potrzebne są co
     najmniej 2 elfy”,
   - the others: „Gdy wszyscy będą gotowi, Ola naciśnie Start.”
3. **After Start** (temporary, until S-05): the player's elf and „Zaczynamy! Patrz na telewizor.”

## System impact

- **Protocol** (`src/shared/protocol.ts`, `PROTOCOL.md`), following the existing draft tables; `v` stays `0`:
  - phone → server: `chooseElf { elf }`; `ready { ready: boolean }` (the draft has no field, but going back to the choice
    needs "not ready"); `start`,
  - server → phone: the first version of `phoneView`, a full snapshot after joining and after every change. `screen` is
    `chooseElf` (not ready), `lobby` (ready) or `pad` (after Start). It also has the player's elf, who has which elf, `isHost`,
    the host's name, whether Start is possible and whom it waits for. The phone does not work out these rules,
  - `welcome` does not get `isHost`, unlike in the draft: the host can change, so it belongs to the snapshot,
  - server → TV: in `lobbyInfo` every player also has `elf` (or `null`) and `ready`, plus the host's id and whether Start is
    possible; after Start the first version of `tvView` with `scene: "room"` and the players with their elves,
  - new `error` codes: `elfTaken`, `cannotStart`, `gameStarted` and `notAllowed` (a request our phone page never sends in
    that state: not joined, not the host, ready without an elf, choosing while ready).
- **Elf ids** are technical: `strongman`, `handyman`, `tiny`, `uvTorch`, `runeReader`, `keenEar`. Their names are only in
  `strings.ts`.
- **Game state (`GameState`)**: no room yet. The lobby state gets elves, readiness and the information that the game has
  started; S-04 creates the room from the list of players with elves.
- **Privacy**: names still live only in the server's memory and are not logged.
- **Rooms / content**: none. The word "Start", the same in both languages, goes on the list of allowed identical texts.
- **New ADR needed?** No. The messages are already in the protocol draft; no dependency and no module boundary changes.

## Edge cases

- **2 vs 6 players**: with 2, four elves stay free; with 6, every elf is taken, so a player changes elf only after somebody
  releases one. Two players who want to swap: one takes a free elf first; with 6 players one of them has to leave and join again.
- **One player**: can choose an elf and be ready, but cannot start. For a check at the desk, open a second tab.
- **Double tap** on a row, „Gotowe” or Start: repeating the same request while it is still valid changes nothing and shows
  no error; a second Start gets `gameStarted`, which the phone ignores once it shows the start screen.
- **A player puts the phone away without being ready**: the host sees the name on the list. Closing the page or losing the
  connection (up to 10 s) removes them, so the others can start.
- **A short disconnect, a locked screen or a reload** (until S-06): the phone joins again as a new player, at the end of the
  list, without an elf and no longer the host. After Start it gets `gameStarted`; the game goes on without it.
- **All phones lose Wi-Fi after Start** (until S-06): the lobby opens again and the phones join it by themselves.
- **No connection**: the rows and buttons are disabled, and the status says why.
- **The server restarts**: as in spec 002, a new code and an empty lobby.

## Open questions

Answered by Claude in night mode on 2026-12-19, to be confirmed by Bartosz (details in `docs/night-log/2026-12-18.md`):

- [x] **1. Who is the host?** The player who joined first; when they leave, the next one. Nothing to set up, and the parent who
      starts the game usually joins first.
- [x] **2. When can the host press Start?** At least 2 players and everybody ready. The design says "when everybody is
      ready", and nobody is left without an elf.
- [x] **3. Is an elf taken by a tap or by „Gotowe”?** By a tap. The others see it at once, so two children do not plan on the same
      elf and find out only at the end.
- [x] **4. May somebody join after Start?** No, until S-06 brings returning to the same elf. When everybody leaves, the
      lobby opens again, so the laptop does not have to be restarted.
- [x] **5. What if nobody picks an elf that the room needs?** Consciously deferred to S-09: all six can be chosen and Start
      does not check the skills. The GDD already says that missing skills must be unnecessary or taken over.
