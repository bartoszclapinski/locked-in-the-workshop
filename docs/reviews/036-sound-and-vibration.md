# Review 036: Sound, music and vibration (S-26)

- Spec: `docs/specs/036-sound-and-vibration.md`
- Plan: `docs/plans/036-sound-and-vibration.md`, ADR: `docs/architecture/adr/0005-public-mistake-count.md` (`Proposed`)
- Branch: `night/2026-12-21`, diff `0583e46..9d8f9dd` (without `f81f21f`, the backlog entry of S-52)
- Reviewer: agent `reviewer` (read-only). The main session read the core logic, ran the checks, fixed the points marked "fixed" and wrote this report.
- Date: 2026-12-22 (night run of 2026-12-21)

## Verdict: ✅ done, no blocking issues

The code follows the spec, and all 21 plan steps are ticked. Criteria 30–33, and how everything sounds (13, 19, 20), can only be checked in the playtest.

## Results

- **`npm run check` on `9d8f9dd`: ✅** 192 files, 11377 tests.
- **`npm run test:e2e` on `9d8f9dd`: ❌ 168 passed, 1 failed** (`sharp-picture.spec.ts`, the language label at `?picture=2160`). Repeated, it failed in 1 of 24 runs. A fault of the test setup, fixed (F1).
- **After the fixes (`d500d66`): ✅** `npm run check` 192 files, 11378 tests; the two repaired tests, 12 repeats each: 48 of 48; the full E2E suite 169 of 169 in 37.8 minutes.

## Acceptance criteria

| #      | Test or evidence                                                                                                | Met?                        |
| ------ | --------------------------------------------------------------------------------------------------------------- | --------------------------- |
| 1      | `soundCues.test.ts` (one step for one or three elves), `cueGate.test.ts` (80 ms)                                | Yes                         |
| 2      | `soundCues.test.ts` (nap, leaving the floor, refused step)                                                      | Yes                         |
| 3      | `soundCues.test.ts` (safe, door; other objects silent)                                                          | Yes                         |
| 4      | `soundCues.test.ts` (nothing, the map or another room before)                                                   | Yes                         |
| 5      | `soundCues.test.ts` (jingle, finale, neither)                                                                   | Yes                         |
| 6      | `soundCues.test.ts` (a door outside and inside the light)                                                       | Yes                         |
| 7      | `soundCues.test.ts` (one per kind), `effects.test.ts` (6 effects and 2 lines of music)                          | Yes                         |
| 8      | `reduceGame.test.ts`, `tvView.test.ts`, `soundCues.test.ts`; real WebSocket: `mistakes.test.ts`, `safe.test.ts` | Yes                         |
| 9      | `rules.test.ts`, `reduceGame.test.ts`                                                                           | Yes                         |
| 10     | `toy-workshop.test.ts`, `clock-tower.test.ts`, and the server tests of both rooms                               | Yes                         |
| 11     | `gameState.test.ts`, `nextRoom.test.ts`, `savedGame.test.ts` (shared and server), `mistakes.test.ts`            | Yes                         |
| 12     | Frame comparisons in the server room tests; key list in `tvView.test.ts`                                        | Yes, only a number          |
| 13     | `soundCues.test.ts`, `recipes.test.ts` (four timbres)                                                           | Yes; by ear in playtest     |
| 14, 15 | `soundCues.test.ts`                                                                                             | Yes                         |
| 16     | `soundCues.test.ts`; reading of `soundCues.ts`: only drawn fields and `mistakes`                                | Yes                         |
| 17     | `soundState.test.ts`, `ticker.test.ts`                                                                          | Yes                         |
| 18     | `soundCues.test.ts`, `recipes.test.ts`                                                                          | Yes                         |
| 19     | `recipes.test.ts` (bells before 8 s, fanfare after), `soundState.test.ts`                                       | Yes; by ear in playtest     |
| 20     | `musicPlayer.test.ts`, `carol.test.ts`, `soundState.test.ts`                                                    | Logic yes; loudness pending |
| 21     | `musicKey.test.ts`, `tvKeys.test.ts`, `tvModel.test.ts`, `sound.spec.ts`                                        | Yes                         |
| 22     | `musicSetting.test.ts`, `sound.spec.ts` (reload)                                                                | Yes                         |
| 23     | `lobbyView.test.ts`, `sound.spec.ts`                                                                            | Yes; for the place see S1   |
| 24     | `sound-allowed.spec.ts`                                                                                         | Yes                         |
| 25     | The whole E2E suite runs with the sound locked until a gesture                                                  | Yes, 169 of 169             |
| 26, 27 | `vibration.test.ts`, `vibration.spec.ts`                                                                        | Yes                         |
| 28     | `phoneSession.test.ts` (299 and 300 ms)                                                                         | Yes                         |
| 29     | `phoneSession.test.ts`, `vibration.spec.ts` (a phone without `vibrate`)                                         | Yes                         |
| 30–33  | Playtest                                                                                                        | Pending                     |

## Blocking issues

None.

## Fixed with this report

- **F1. An unstable E2E test.** `sharp-picture.spec.ts` waited for an empty sound line, which is also empty before the request appears (500 ms after the page), so its click could fall into the frame of a redraw. It now waits for the request first, as `full-screen.spec.ts` does. `language.spec.ts` had the same weakness and got the same line. Setup only, no assertion changed. A click that turns the sound on by itself is not lost: the label reacts to the same `pointerdown`.
- **F2. A sound problem could stop the picture.** An `AudioContext` that throws would have left the TV page empty; now the TV is only silent (`webAudioOutput.ts`, with a unit test). Effects are played after the view is applied and shown, so an error in them cannot lose a view (`main.ts`; no test of its own).
- **F3. The first tap on a touch screen.** Browsers count a touch as a gesture only when the finger is lifted, so `pointerup` also turns the sound on (`main.ts`). Not tested on a touch screen.
- **F4.** Plan decision 25 now says where the line is in the lobby.

## Suggestions (non-blocking)

- **S1 – for Bartosz.** In the lobby the spec has the request next to the F11 line and „M: muzyka” as a line of its own. The code draws one line at the top left, where the request replaces „M: muzyka”, and neither is drawn while the status pill is shown (night log, implementation decision 8).
- **S2 – small.** `src/client/tv/mirror.ts`: while the sound is locked, `tv-music-key` still says „M: muzyka”, which the canvas does not show then. An E2E test would not notice the missing text.
- **S3 – for the playtest.** The line is 18 px in the lobby and 16 px elsewhere, below the 24 px of the checklist. The spec asks for a small line, but it is what tells a family why the TV is silent.
- **S4 – unlikely.** `src/client/tv/main.ts`: the note after M is removed by a single timer; if it ever fired too early, the note would stay until the next M.
- **S5 – harmless.** An unrelated formatting change in `content/rooms/clock-tower.json`.

## Logic checked

- **Existing tests:** none weakened. `safe.test.ts` and `roomTime.test.ts` changed because the TV now gets one view after a wrong code (ADR 0005); the server tests of the two rooms check the count separately.
- **Private information:** the TV gets only the number, without who, where or which rule. On Hard it grows only when the melody fails at its end, or at a wrong first note, as the spec says.
- **Saves:** the format is unchanged; a game played on starts at 0.
- **Reload and reconnect:** the first view makes no sound and no vibration; after a reconnect at most one sound of each kind.
- **Languages:** all new texts and the family guide sentence exist in Polish and English.
- **Rules of the project:** no new dependency, no new import in `src/shared/`, `docs/design/` untouched.

## Not verified

- Loudness and pleasantness of any sound; smoothness on the Christmas laptop.
- Making the audio context held the page for 600–800 ms in headless Chromium (night log); a real TV page was not measured.
- Vibration on a real Android phone; a touch on the TV page (F3).
