# 036. Sound, music and vibration

- Story: S-26
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-22) – to be confirmed by Bartosz
- Date: 2026-12-22

## Goal (from the player's perspective)

As a **child** I want to hear the elves step, the safe click and the toys play, so that the workshop feels alive and I know at once that something has happened.

As a **parent** I want a quiet carol in the background that I can mute with one key, so that the music never gets in the way of talking.

As a **player looking at the TV** I want my phone to buzz briefly when something only for me appears on it, so that I know when to look down.

As the **host** I want the game to work exactly as before when the browser gives no sound or the phone cannot vibrate, so that sound can never stop the game.

## Scope

Exactly the six points agreed with Bartosz on 2026-12-21, nothing more:

1. **Effects on the TV**: quiet steps of the elves, a safe or a door opens, a mistake, a room completed.
2. **Toy Workshop**: every toy plays its own sound, and a whole tune at the end; a sound never gives away more than the picture on the TV.
3. **Clock Tower**: ticking and striking.
4. **Finale**: sleigh bells and a short fanfare.
5. **Quiet background music**, an old carol in the public domain, with a key on the computer that mutes it.
6. **Phones**: a short vibration when something only for this player appears; a phone without vibration works as before.

All sounds are synthesized in the TV browser with the Web Audio API: no sound files, no library, no internet. The page asks for one click or key when the browser needs it.

The documents that describe this are updated: `GDD.md` (a new short section on sound, and its open question 9 answered), `ARCHITECTURE.md`, `PROTOCOL.md`, `content/rooms/README.md` (the new effect) and the family guide in both languages.

## Out of scope

- Sounds on the phones (they only vibrate), and speech of any kind.
- Sounds of other objects and rooms than those listed: pushing a crate, items, plates, valves, drawers, books, cookies, reindeer, the lobby, the map of the factory, the walk between rooms.
- A volume setting, a key that mutes the effects, a setting that turns vibration off. The laptop's own volume keys mute everything.
- Choosing another carol in the game, or several carols.
- Mistake sounds in other rooms than the Toy Workshop and the Clock Tower, apart from wrong codes (see "Mistakes").
- `docs/design/`: it has no sound and stays as it is.

## Principles

- **Sound follows the picture.** Every effect, except the mistake, is played because the TV view has just changed in a way the TV draws: a tile, an open object, a sign, the scene. The TV never gets a field only for sound, apart from the count of mistakes. So no sound can tell more than the picture.
- **Nothing is heard on the first view of a room**, also after a reload of the TV page: only changes make sound, not states. The ticking of the Clock Tower is a state and starts at once.
- **Nothing is counted.** No sound is a series of equal knocks or strikes that someone could count and take for a digit of a code.
- **Hidden things are silent.** In a dark room an object that the TV does not show makes no sound. Steps are heard, because the caps of the elves are seen.
- **Light on the laptop.** Sounds are short envelopes of a few oscillators and one noise buffer made once. No convolver, no audio worklet, no work on every frame of the picture. At most 8 sounds at once; the oldest one ends first.
- **Without sound nothing changes.** Every test and playthrough passes with sound locked or missing.

## Sounds

Final timbres in the plan. Every sound is short and soft; effects are louder than the music, and the step is the quietest of them. Changed on 2026-12-22, after Bartosz had listened: the steps, the ticking, the door, the safe, the drum and the duck were too quiet or too short, so all of them are heard over the music and have a part above 300 Hz for the speakers of a TV. In the evening he heard the steps again, now too loud and tiring over a longer time, so the step is duller and quieter, only just above the music.

| Moment (what the TV sees)                                     | Sound                                                                                                   |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| an elf on the floor moves to another tile                     | a small, dull wooden tap, just heard over the music; at most one tap every 80 ms for all elves together |
| an object that looks like a `safe` opens                      | a click and a heavy clunk                                                                               |
| an object that looks like a `door` opens                      | a wooden creak that rises                                                                               |
| the count of mistakes grows                                   | a soft low "bonk", never scary; at most one in a second                                                 |
| the room becomes `roomDone` and there is a next room          | a short happy jingle, about 2 seconds                                                                   |
| a `toy` starts to shine, alone                                | the sound of that toy (below)                                                                           |
| more than one `toy` starts to shine in one view (the concert) | the concert tune (below), instead of single toy sounds                                                  |
| the room has a `bigClock` that shows a time                   | a soft tick-tock, heard over the music, one tick a second, until the room ends                          |
| the picture of the `bigClock` changes (also when it starts)   | one deep bell strike                                                                                    |
| the tower starts: the crank of the Clock Tower turns golden   | a short rising chime of four different bells, a melody and not equal strikes                            |
| the ending scene begins (after the last room)                 | sleigh bells during the flight, then a short fanfare when the sleigh stands still                       |

A return of a napping elf, an elf that leaves the floor, and a step that is refused make no sound. Only one sound of each kind is started for one view.

**The toys.** Each toy has its own timbre and its own fixed pitch from one pentatonic scale, so that every melody of the room sounds pleasant:

| Toy     | Sound                               |
| ------- | ----------------------------------- |
| `drum`  | a deep round drum beat              |
| `duck`  | a short squeaky quack that bends up |
| `train` | a two-tone whistle                  |
| `bear`  | a warm music-box note               |

**The concert tune** is a fixed merry phrase of about 4 seconds in which all four toys play together, the same on every level. It is not the melody of the room: the TV does not know that melody and must not learn it.

## The music

- **Which carol:** „Cicha noc” / "Silent Night" (Franz Xaver Gruber, 1818), in the public domain and known in both languages. Its notes are in one data file of the TV, so another carol is a change of that file.
- A soft synthesized melody with a simple bass, slow, quiet, in a loop with a pause of a few seconds between rounds.
- It plays in the lobby, in the rooms and on the map of the factory. It fades out when the ending scene begins, so that the bells and the fanfare are heard alone, and starts again when the lobby opens after "Play again".
- **The key M** (in both languages: muzyka, music) mutes and unmutes only the music; the effects stay. Like the key L, only M alone counts, not with Ctrl, Alt or Meta, and a held key counts once. The choice is remembered in the TV browser, as the language is.
- After M the TV shows a short note for 2 seconds: „Muzyka wyłączona” / „Muzyka włączona”, "Music off" / "Music on".

## Turning the sound on

Browsers often allow sound only after the page has been clicked or a key has been pressed.

- While the browser does not allow sound, the TV shows one line: „Kliknij albo naciśnij klawisz, żeby włączyć dźwięk.” / "Click or press a key to turn on the sound." In the lobby it stands next to the line about F11; in a room, on the map and in the ending it is a small line at the bottom that covers nothing important.
- The first click or key on the TV page turns the sound on and the line disappears. A key that turns the sound on does nothing else to the sound (M does not mute at that moment); L still switches the language, as before.
- When sound is allowed at once, the line never appears.
- A TV page without the Web Audio API shows no line and simply stays silent.

## Mistakes

The TV cannot see a mistake today: a wrong code or a wrong note changes nothing it gets. So the server counts mistakes:

- **A wrong code at any keypad**, in every room and on every level, is one mistake.
- **A rule with the new effect `mistake`** (no fields) is one mistake when it runs. In this story it is put on:
  - the Toy Workshop: every rule whose message says that a note was wrong („Melodia zaczyna się inaczej.”, „Jeszcze nie teraz. Kto zna następny dźwięk?”, „To nie ten dźwięk. Gramy od początku!”, „Coś się nie zgadzało. Gramy od początku!”), on every level where it exists. On Hard a wrong note that looks right stays silent until the melody fails at its end, as on the phone.
  - the Clock Tower: every rule of the crank whose message says that a clock rings at the wrong time („Zgrzyt! …”).
- Nothing else is a mistake: a refused item, a plate that goes out, "not for you", "too dark", "nothing here".
- The count is public: `GameState` keeps the number of mistakes in this room, and the TV view of an open room carries it. A new room starts at 0. It is never saved.

## Vibration on the phone

A phone vibrates once, for about 50 ms, when something only for this player appears in its view:

- a new message (its number grows),
- a close-up opens, or another object's close-up replaces the open one,
- an item with a label comes into the hands of this elf.

Not on: the first view after joining or a reload, "Next to you", a new name of the Action button, the lobby, the elf choice, the end of a room, a typed digit, a wrong code inside the open keypad.

- At most one vibration in 300 ms.
- A phone or browser without `navigator.vibrate` (for example an iPhone) does nothing and shows nothing else.
- Nothing about vibration goes to the server.

## Acceptance criteria

**Effects on the TV**

1. **Given** a room and the view before it, **When** an elf on the floor moves to another tile, **Then** a step is played; **When** three elves move within 80 ms, **Then** only one step is played. _(unit test of the function that turns two views into sounds)_
2. **Given** an elf that returns from a nap or leaves the floor, **Then** no step is played. _(unit test)_
3. **Given** a closed `safe` or `door`, **When** the next view has it open, **Then** its sound is played once; another object that opens plays nothing. _(unit test)_
4. **Given** the first view of a room, also after a reload in the middle of it, **Then** no effect is played, whatever is already open. _(unit test)_
5. **Given** a room with a next room, **When** it becomes `roomDone`, **Then** the jingle is played; after the last room it is not, and the finale sounds come instead. _(unit test)_
6. **Given** a dark room, **When** an object that the TV hides changes, **Then** no sound is played. _(unit test)_
7. **Given** any view, **Then** at most one sound of each kind is started for it, and never more than 8 sounds sound at once. _(unit test with a fake audio output)_

**Mistakes**

8. **Given** any keypad, **When** a wrong code is typed, **Then** the count of mistakes in the TV view grows by one, and the TV plays the bonk; a right code does not count. _(unit test of `reduceGame` and the view; integration test with a real WebSocket)_
9. **Given** a rule with the effect `mistake`, **When** it runs, **Then** the count grows by one; the room schema accepts `{ "type": "mistake" }` and refuses it with any other field. _(unit test)_
10. **Given** the Toy Workshop and the Clock Tower on every level, **When** their playthroughs make each kind of wrong move listed in "Mistakes", **Then** the count grows at that move and at no other; on Hard a wrong note counts only when the melody fails at its end. _(playthrough tests)_
11. **Given** a new room, a "Play again" or a saved game played on, **Then** the count starts at 0, and the saved game has no field for it. _(unit test)_
12. **Given** every frame of a whole game, **Then** the count of mistakes says nothing else: no code, no digit, no id of a rule. _(the existing frame tests stay green)_

**Toy Workshop**

13. **Given** the view before, **When** exactly one `toy` starts to shine, **Then** the sound of that toy is played, and each of the four toys sounds different. _(unit test; playtest)_
14. **Given** one shining toy, **When** the next view has all four shining, **Then** the concert tune is played and no single toy sound. _(unit test)_
15. **Given** shining toys, **When** they all go dark, **Then** no toy sound is played (the bonk comes from the mistake, if it was one). _(unit test)_
16. **Given** any level, **Then** the TV plays a toy sound only at a change that the TV draws, so a player who does not look at the TV learns nothing that the picture would not show. _(unit test; review of the cue function)_

**Clock Tower**

17. **Given** a `bigClock` that shows a time, **Then** the TV ticks once a second, also on the first view after a reload; **Given** a stopped clock, the end of the room or a lost connection, **Then** it does not tick. _(unit test with a fake clock)_
18. **Given** a change of the picture of the `bigClock`, **Then** one bell strike is played; **When** the crank turns golden, **Then** the chime of four different bells is played once. _(unit test)_

**Finale**

19. **Given** the ending scene, **Then** sleigh bells sound during the flight of 8 seconds and a short fanfare when the sleigh stands still; the music is silent from the start of the ending until the lobby opens again. _(unit test of the order; playtest)_

**Music and the key M**

20. **Given** sound turned on, **Then** the carol plays in a loop in the lobby, in the rooms and on the map, quieter than the effects. _(playtest)_
21. **Given** the TV page, **When** M is pressed alone, **Then** the music stops and the note „Muzyka wyłączona” / "Music off" is shown for 2 seconds; pressed again, the music comes back with „Muzyka włączona” / "Music on". Ctrl+M, Alt+M and a held M do nothing more. _(unit test of the key; E2E for the note)_
22. **Given** the music muted, **When** the TV page is loaded again, **Then** it stays muted. _(E2E)_

**Turning the sound on**

23. **Given** a browser that does not allow sound yet, **Then** the line „Kliknij albo naciśnij klawisz, żeby włączyć dźwięk.” is shown in the lobby, and in English after L; **When** the page is clicked or a key is pressed, **Then** the line disappears and stays away. _(E2E with Chromium's autoplay policy that needs a gesture)_
24. **Given** a browser that allows sound at once, **Then** the line never appears. _(E2E)_
25. **Given** sound that never turns on (no click at all), **When** the existing E2E scenarios and playthroughs run, **Then** they pass as before. _(existing tests)_

**Vibration**

26. **Given** a phone view, **When** a new message appears, a close-up opens or changes to another object, or an item with a label comes into the hands, **Then** the phone calls `navigator.vibrate` once with about 50 ms. _(unit test of the function that compares two phone views)_
27. **Given** the first view after joining or a reload, "Next to you", a new name of Action, a typed digit or a wrong code in the open keypad, **Then** there is no vibration. _(unit test)_
28. **Given** two triggers within 300 ms, **Then** there is one vibration. _(unit test with a fake clock)_
29. **Given** a browser without `navigator.vibrate`, **Then** the phone works as before and nothing throws. _(unit test; E2E with 1 TV and 2 phones, where Chromium's `vibrate` is replaced to record calls)_

**On the laptop and at the table**

30. **Playtest:** on the Christmas laptop the picture is as smooth with sound as without it, also with six walking elves and the ticking tower.
31. **Playtest:** nobody finds the steps, the ticking or the music annoying after half an hour; the music is quiet enough to talk over.
32. **Playtest:** the children recognize the four toys by their sound, and nobody takes a sound for a digit.
33. **Playtest:** an Android phone buzzes when a message appears; an iPhone simply does not.

## What the TV shows

Almost nothing new; there is no screen for it in `docs/design/`. The colors and fonts of the existing texts are used.

- In the lobby, next to „Pełny ekran: klawisz F11”, the line about turning on the sound while it is needed, and a line about the key: „M: muzyka” / "M: music".
- Elsewhere, while it is needed, the same line about the sound, small, at the bottom.
- For 2 seconds after M: „Muzyka wyłączona” / „Muzyka włączona”, "Music off" / "Music on", small, at the bottom.
- The picture of the game does not change. The count of mistakes is never drawn.

| Polish                                              | English                                    |
| --------------------------------------------------- | ------------------------------------------ |
| Kliknij albo naciśnij klawisz, żeby włączyć dźwięk. | Click or press a key to turn on the sound. |
| M: muzyka                                           | M: music                                   |
| Muzyka wyłączona                                    | Music off                                  |
| Muzyka włączona                                     | Music on                                   |

The texts live in `src/client/tv/strings.ts`. The family guide gets one sentence in each language (final wording in the implementation):

| Polish                                                                                             | English                                                                             |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Jeśli telewizor milczy, kliknij raz w jego stronę albo naciśnij klawisz. Klawisz M wycisza muzykę. | If the TV is silent, click its page once or press a key. The M key mutes the music. |

## What the phone shows

Nothing new on the screen, the same for every elf. It only vibrates, as in "Vibration on the phone". Private information does not change, and the vibration itself is only on the phone that got the private thing.

## System impact

- **Protocol**: one new field in the TV view of an open room (`scene: 'room'`): `mistakes`, a whole number from 0. Validated on the TV side like the other fields; the plan decides whether `PROTOCOL_VERSION` changes. Nothing changes in the phone messages.
- **Game state (`GameState`)**: a new `mistakes: number`, 0 in a new room; `reduceGame` adds one for a wrong code and for every `mistake` effect. Not in `SavedGame`.
- **Rooms / content**: a new effect `mistake` (`src/shared/rooms/rules.ts`, meaning in `reduceGame`), added to the rules listed in "Mistakes" in `toy-workshop.json` and `clock-tower.json`, on every level. No other room changes. The family guide gets its sentence.
- **Client, TV**: a new sound part: a pure function that turns the view before and the view now into a list of sounds (tested without audio), the synthesizer with Web Audio, the music with its notes, the key M and the line about turning the sound on. Phaser's own sound is not used, so that there is only one audio context.
- **Client, phone**: a pure function that compares two phone views and says whether to vibrate, and one call of `navigator.vibrate`.
- **New ADR needed?** Yes. A public count of mistakes in the TV view, with the effect `mistake`, is a change of the protocol and of the room schema: an ADR with the status `Proposed` is written with the plan (night mode rule 4). Web Audio is part of the browser, so there is no new dependency.

## Edge cases

- **2 vs 6 players**: six elves walking at once give at most one step sound every 80 ms; the cue function looks at all of them together.
- **Many changes in one view** (a door opens while an elf steps): every kind plays once; nothing is queued for later.
- **A reload of the TV page** in the middle of a room: no effect for what is already open, the ticking starts again, the music needs the click again if the browser asks.
- **The TV loses the connection**: no new views, so no effects and no ticking; the music goes on.
- **A second TV page** (another tab): each page plays by itself, as each one draws by itself. Not handled further.
- **The browser tab in the background**: the browser decides; nothing in the game depends on it.
- **A mistake in the last moment**: a wrong code and the end of the room in two views: the bonk and then the jingle.
- **Hard in the Toy Workshop**: a wrong note looks right and sounds right (the toy shines and plays); the bonk comes only when the melody fails.
- **Phone in the pocket or a page in the background**: the browser ignores the vibration; nothing is repeated later.
- **Two phones of one player** (a new tab takes the seat): only the page with the seat gets views, so only it vibrates.
- **Language**: no sound depends on the language; the lines on the TV switch with L.

## Open questions

Answered by Claude in night mode on 2026-12-22, to be confirmed by Bartosz (details in `docs/night-log/2026-12-21.md`):

- [x] **1. How does the TV learn about a mistake, which it cannot see today?** A public count of mistakes in the TV view, counted by the server: every wrong code, and every rule with the new effect `mistake`. Deriving it on the TV from the picture would miss wrong codes, the most common mistake of all. It is a protocol change, so the ADR is written as `Proposed`.
- [x] **2. Which rooms get the effect `mistake`?** Only the Toy Workshop (wrong notes) and the Clock Tower (the crank's "Crunch!"), plus wrong codes everywhere. In the other rooms a wrong try is private, and the players should say it aloud; a sound would do the talking for them.
- [x] **3. Which carol?** „Cicha noc” / "Silent Night", in the public domain, known in both languages and quiet enough to talk over. Another carol is a change of one data file.
- [x] **4. Which key mutes the music, and is it remembered?** M, the first letter of the word in both languages; only the music; remembered in the TV browser like the language, with a short note on the TV.
- [x] **5. Is the tune at the end of the concert the melody that was played?** No, a fixed merry tune of all four toys, the same on every level. The TV does not know the melody and must not, and a fixed tune can never give anything away.
