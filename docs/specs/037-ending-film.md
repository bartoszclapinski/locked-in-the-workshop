# 037. The ending film

- Story: S-52
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-22) – to be confirmed by Bartosz
- Date: 2026-12-22

## Goal (from the player's perspective)

As a **child** I want to see Santa fly away with the presents while my own elf waves to him, so that I know we have really saved Christmas.

As a **parent** I want the evening to end with a short film and big Christmas wishes, so that everybody looks up from the phones together before the results come.

As the **host** I want no button on my phone during the film, so that nobody ends the evening by accident before the family has seen the film and its times.

## Scope

- **A film of 26 seconds on the TV** after the last room, in five shots (see "The film"). It replaces the flight of 8 seconds.
- **The results after it**, with the same texts, times and dots as now.
- **The sounds of S-26 go with the film**: the sleigh bells from the take-off, the fanfare with the wishes.
- **The phones** show only „Brawo, elfy! Spójrz na telewizor.” during the film; „Zagraj jeszcze raz” comes after it.
- Everything in Polish and English.
- The documents that describe the ending are updated: `GDD.md` (sections 8 and 8a), `PROTOCOL.md`, `ARCHITECTURE.md`, `tests/e2e/README.md`.

This spec replaces criteria 19 and 21 of [spec 021](021-santas-bedroom.md) (the flight, a reloaded TV) and criterion 19 of [spec 036](036-sound-and-vibration.md) (the sounds of the ending).

## Out of scope

- A key or a button that skips, pauses or repeats the film.
- New sounds or music, speech, subtitles.
- Names of the players in the film.
- A film between rooms or at the start of the game.
- A change of the results: their texts, layout and the sentences in `content/rooms/santas-bedroom.json`.
- Video files, pictures, a new library, particle emitters, filters and shaders.
- `docs/design/`: it has no such film and stays as it is.

## The film

The times are from the start of the film. The plan may move a border between shots by up to 1 second; the whole film stays 26 seconds.

| Shot               | Time      | What happens                                                                                                                                                                         |
| ------------------ | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Goodbye         | 0–6 s     | Santa's Factory at night from outside, in the snow. Santa comes out of the door with a full sack. The elves of all players stand in front, each in its color, and wave.              |
| 2. Presents        | 6–10.5 s  | The sleigh with the reindeer stands beside the factory. Presents fly in small arcs onto it, and Santa sits in it at the end. The elves are still there.                              |
| 3. Take-off        | 10.5–16 s | The sleigh takes off and leaves a trail of sparkling stars. It crosses a big moon as a dark shape that is easy to recognize.                                                         |
| 4. Over the roofs  | 16–22 s   | Snowy roofs with dark windows. The sleigh flies over them, presents drop into the chimneys, and the windows of each house light up when its present is in.                           |
| 5. Merry Christmas | 22–26 s   | The sleigh gets small in the distance, in the sky of the results. „Wesołych Świąt!” / "Merry Christmas!" is big in the middle, and can be read for at least 3 seconds.               |
| Results            | from 26 s | The screen as now after the flight, only the sleigh is the small one from shot 5, where the film has left it. All texts are there at once, and nothing on the screen moves any more. |

**Rules of the picture**

- Plain shapes in the palette of the project, as in the rest of the TV. The elves are the ones from the lobby and the rooms, and Santa and the sleigh look like the ones of the ending today.
- What does not move is drawn once for each shot. At most 40 things move at the same time, the stars of the trail and the elves included.
- Shots change by a cut or a dark fade of at most 0.5 s. Nothing flashes.
- The film follows the clock and not the number of frames: a slow laptop shows fewer frames, but the film is not longer and stays with its sounds.

## When the film plays

- **Only live**: when the TV has shown the last room and now gets its end. So also when the connection was lost for a moment and the page stayed open.
- **On the first view after the page is opened or reloaded** the TV shows the results at once, without the film and without sounds. This is the rule of spec 036 for first views, and a reload never hides the times.
- The film needs no messages from the server: it goes on when the connection is lost, with the usual status on the screen.
- It ends early only when the game itself ends, that is when the lobby opens.
- A last room without an `ending` in its file has no film: the card comes, as today.

## Sounds

- The carol plays on in shots 1 and 2, so that the film does not begin in silence, and has faded out when the sleigh takes off (changed on 2026-12-22: it starts to fade at 9 s, so that two tunes never play together). It starts again when the lobby opens, as today. The key M works as today.
- **Changed on 2026-12-22**, after Bartosz had seen the film: the uneven bells sounded strange, and he asked for more sounds than one. The flight has the tune of "Jingle Bells" (James Lord Pierpont, 1857, in the public domain) with sleigh bells in a steady beat until the wishes. They may be counted: nothing is left to solve after the last room.
- What is seen is also heard: the boots of Santa in the snow, a bell for every present that lands on the sleigh, up the scale, the sack and Santa landing, quick bells and a whoosh at the take-off, a whistle for every present that falls and two bells when the windows of a house light up.
- The tune belongs to the film and not to the background music, so M does not mute it.
- The fanfare of S-26 is played once, when „Wesołych Świąt!” appears.
- A film that has ended early starts no more sounds.
- Without sound the film is the same.

## Acceptance criteria

**The film**

1. **Given** the TV shows the last room, which has an `ending`, **When** the room is completed, **Then** within 1 second the film starts, and the results are not on the screen yet. _(unit test; E2E)_
2. **Given** the film, **When** we ask at any moment what it shows, **Then** the five shots come in the order and at the times of the table, without a gap, and the results from 26 s on. _(unit test of a pure function of the time)_
3. **Given** 2, 3, 4, 5 and 6 players, **Then** shots 1 and 2 have exactly one elf for every player, in its color, also for a napping one; no elf covers another elf, Santa or the sleigh, and all are inside the picture. _(unit test of the layout)_
4. **Given** shot 2, **Then** every present ends on the sleigh, and Santa is in it before the take-off. _(unit test of the positions)_
5. **Given** shot 3, **Then** the box of the sleigh passes over the middle of the moon, and the stars of the trail are behind the sleigh and disappear. _(unit test of the positions; playtest for the look)_
6. **Given** shot 4, **Then** at least 3 presents fall, each ends in a chimney, and the windows of a house are dark before its present is in and lit after it. _(unit test)_
7. **Given** shot 5, **Then** the sleigh only gets smaller, and „Wesołych Świąt!” or "Merry Christmas!" is at least 80 px high in font size at 1280×720, fits in the picture and is shown for at least 3 seconds. _(unit test, both languages)_
8. **Given** any moment of the film, **Then** at most 40 things move, and what stands still is not drawn again. _(unit test of the number; review)_
9. **Given** frames that come late or a pause of 3 seconds between two frames, **Then** the next frame shows the right moment of the clock. _(unit test)_

**The results**

10. **Given** the end of the film, **Then** the TV shows the heading, the title, the sentences, the time, the total, a dot for every elf and who can play again, as before this story, and nothing moves any more. _(unit test; E2E with two pictures that are equal)_
11. **Given** the results, **Then** the small sleigh is where shot 5 ended and covers no text. _(unit test)_
12. **Given** a TV page that is opened or reloaded during the film or after it, **Then** it shows the results at once, without the film and without a sound. _(unit test; E2E)_
13. **Given** a last room without an `ending`, or a room that is not the last, **Then** there is no film, and the card comes as today. _(unit test; the existing tests)_

**Language, connection, size**

14. **Given** the film, **When** L is pressed, **Then** the film goes on from the same moment, and the wishes and the results are in the other language. _(E2E)_
15. **Given** the film, **When** the connection is lost and comes back, **Then** the film does not stop or start again, and the status is on the screen meanwhile. _(unit test; E2E)_
16. **Given** a picture of 720, 1080 and 2160 lines, or a window that changes its size during the film, **Then** the film fills the picture, is sharp and does not start again. _(E2E of the size of the drawing, as in spec 012; playtest)_
17. **Given** the film, **When** the lobby opens, **Then** the film ends at once, no later sound of it starts, and the next ending plays the film from its start. _(unit test; E2E)_

**Sounds**

18. **Given** sound turned on, **Then** the bells and the tune start at the take-off, every other sound with what is seen, the fanfare with the wishes, each once, within 0.2 s of the picture. _(unit test with a fake clock; playtest)_
19. **Given** the music is on, **Then** it starts to fade out at 9 s and is silent from the take-off on until the lobby opens; muted music stays muted. _(unit test)_
20. **Given** the bells for the whole time of shots 3 and 4, **Then** they ring in one steady beat, and never more than 12 notes sound at once. _(unit test; changed on 2026-12-22, see "Sounds")_

**The phones**

21. **Given** the last room is completed, **When** the film plays, **Then** every phone shows „Brawo, elfy!” and „Spójrz na telewizor.” / "Look at the TV.", and neither „Zagraj jeszcze raz” nor the line about the host. _(unit test; E2E with 1 TV and 2 phones)_
22. **Given** 26 seconds have passed since then, **Then** the host has „Zagraj jeszcze raz”, and the others „Jeszcze raz? Grę zacznie …”, as today. _(unit test with a fake clock; E2E)_
23. **Given** a phone that is reloaded or comes to the finished game with a new page, **Then** it has the button or the line at once. _(unit test)_
24. **Given** a finished room without a film, **Then** the phones show their buttons at once, as today. _(the existing tests)_
25. **Given** the messages before the end of the last room, **Then** none of them says that a film will come. _(integration test with a real WebSocket)_

**At the table**

26. **Playtest:** on the Christmas laptop with the TV the film is smooth from start to end, also when the shots change.
27. **Playtest:** every child finds the own elf in shot 1, and everybody understands the story without a word of explanation.
28. **Playtest:** nobody finds the film too long, and nobody misses the button on the phone.

## What the TV shows

The film and then the results, both over the whole screen; there is no screen for them in `docs/design/`, so they use its palette.

During the film the only text is the wishes in shot 5. The key L works, but its label is hidden until the results. The status of a lost connection and the small line about the sound are shown as on every other screen.

| Polish          | English          | Where                                     |
| --------------- | ---------------- | ----------------------------------------- |
| Wesołych Świąt! | Merry Christmas! | shot 5, new in `src/client/tv/strings.ts` |

## What the phone shows

The same for every elf, and no private information: the golden screen of today with „Brawo, elfy!” and „Spójrz na telewizor.”. During the film it has nothing else. After 26 seconds the button of the host and the line of the others appear below, where they are today. There are no new texts, and the phone does not vibrate.

## System impact

- **Protocol**: no new message. The phone view with the screen `done` gets one optional field, `film: true`, only when this end has a film; it is missing in every other case. The phone needs it, because today it cannot tell the last room with an ending from one without. It is an addition like `saved` in S-41, so `v` stays `0`. `tvView` does not change: `ending` already says everything.
- **Game state (`GameState`)**: nothing. The server does not know how far the film is and does not refuse „Zagraj jeszcze raz” during it; only the phone hides the button.
- **Shared**: the length of the film is one constant in `src/shared/`, used by the TV and the phone.
- **Rooms / content**: nothing.
- **Client, TV**: pure functions of the time for the shots, positions and sounds; the drawing in the scene of the ending or one next to it, which the plan decides. The flight of 8 seconds with its code and tests goes away.
- **Client, phone**: a timer from the moment the end comes while the page is open.
- **Existing tests that change on purpose**: `ending.spec.ts` and `endingFlight.test.ts` (the flight), the end of `adventure-end.spec.ts` (waits for the film), the tests of the finale sounds and of the music in the ending. What they protect stays: the texts, a picture that stands still at the end, a language switch that starts nothing again.
- **New ADR needed?** No. There is no new dependency and no new rule of the protocol; S-38 and S-41 added such fields without one.

## Edge cases

- **2 vs 6 players**: the elves stand in one group in the middle of their place, so two do not look lost and six fit.
- **A napping player** at the end: the elf waves with the others, because the player has played, too. The results already have a dot for it.
- **All phones disappear during the film**: the TV plays it to the end; the game waits for the phones as today.
- **The host changes during the film**: the new host gets the button when the film is over.
- **A phone that was asleep during the film** and wakes with its page: it counts from the moment it got the end of the room, so its button may come some seconds after the film.
- **The TV page in a background tab**: the browser draws nothing; when it is back, it shows the current moment or the results.
- **The TV was away when the room ended** and its page stayed open: the film starts when the connection is back. The phones may then have their buttons before its end.
- **Two TV pages**: each plays the film by itself, as each one draws by itself.
- **Sound turned on in the middle of the film**: only sounds that start later are heard.

## Open questions

Answered by Claude in night mode on 2026-12-22, to be confirmed by Bartosz (details in `docs/night-log/2026-12-22.md`):

- [x] **1. May the host cut the film with „Zagraj jeszcze raz”?** No, the button appears after the film. The results now come 26 seconds later, and one early tap would throw them away unseen. This needs the small field `film` for the phones.
- [x] **2. What does a TV that is reloaded during the ending show?** The results at once. The times are never hidden behind a film that has already been seen; the price is that a reload in the middle loses the rest of the film.
- [x] **3. How long is the film?** 26 seconds, from the 20–30 that Bartosz asked for: about 5 seconds for each shot and at least 3 for reading the wishes.
- [x] **4. What is heard before the take-off?** The carol plays on and fades out at the take-off. Bartosz asked for bells at the take-off and the fanfare at the end, and ten seconds of silence before them would feel like a fault.
- [x] **5. Where is the sleigh in the results?** Small in the sky, where the film has left it. The big one of today beside the moon would look as if Santa had come back.
