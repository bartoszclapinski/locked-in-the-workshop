# Plan 009. Magnifier and private panels

- Spec: `docs/specs/009-magnifier-and-panels.md` (story S-08)
- Status: Done <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Branch: `night/2026-12-18` (night mode, rule 1; otherwise `feat/009-magnifier-and-panels`)

## Approach

Objects of the room file get a `name` and `closeUps`, chosen by the same conditions as rules. `GameState` remembers only **which object** each player has open;
`viewForPhone` takes the content from the room. The server compares the views before and after every action and sends only those that have changed. The phone gets a card in three
forms and the Magnifier button, and the TV a yes/no field per player. No new dependency, no ADR, `v` stays `0`.

### The room file

```json
{
  "id": "table",
  "look": "table",
  "tiles": [
    { "x": 5, "y": 2 },
    { "x": 6, "y": 2 }
  ],
  "blocks": true,
  "name": { "pl": "Stół z kartką", "en": "Table with a note" },
  "closeUps": [
    {
      "conditions": [],
      "title": { "pl": "Lista na dziś", "en": "To do today" },
      "lines": [
        { "text": { "pl": "1. Zapakować 300 kolejek", "en": "1. Wrap 300 toy trains" }, "crossedOut": true },
        { "text": { "pl": "3. Kod sejfu zaczyna się od:", "en": "3. The safe code starts with:" } }
      ],
      "digit": { "value": 4, "place": 1, "of": 4 }
    }
  ]
}
```

| Field              | Required | Check                                                                                       |
| ------------------ | -------- | ------------------------------------------------------------------------------------------- |
| `name`, `closeUps` | no       | both or neither; `closeUps` is not empty                                                    |
| `conditions`       | yes      | as in a rule; `[]` in the last close-up of the object                                       |
| `title`            | yes      | a text in both languages                                                                    |
| `lines`            | yes      | at least one; `text` in both languages, optional `crossedOut` (`true` or `false`)           |
| `digit`            | no       | `value` is a whole number from 0 to 9, `of` a positive whole number, `place` from 1 to `of` |
| `helper`           | no       | an elf id                                                                                   |

The rune signs are not in the file. The phone draws them for `look: "runeBoard"`, like the colors of the card.

### Types and signatures

```ts
// src/shared/rooms/conditions.ts – moved out of rules.ts, because close-ups use them too
export type Condition = /* as today */;
export function readConditions(value: unknown, place: string): Condition[];
export interface Finder { readonly elf: ElfId; readonly flags: readonly string[] }
/** The first one whose conditions are all met. Replaces `firstRuleMet`. */
export function firstMet<T extends { readonly conditions: readonly Condition[] }>(items: readonly T[], by: Finder): T | null;

// src/shared/rooms/fields.ts
export function readLocalized(value: unknown, place: string): LocalizedText; // taken out of readEffect

// src/shared/rooms/closeUps.ts
export interface CloseUpLine { readonly text: LocalizedText; readonly crossedOut: boolean }
export interface CodeDigit { readonly value: number; readonly place: number; readonly of: number }
export interface CloseUpContent {
  readonly title: LocalizedText;
  readonly lines: readonly CloseUpLine[];
  readonly digit: CodeDigit | null;
  /** Who can help; `null` = the close-up is for this elf. */
  readonly helper: ElfId | null;
}
export interface CloseUp extends CloseUpContent { readonly conditions: readonly Condition[] }
export function readCloseUps(value: unknown, place: string): CloseUp[];
/** `null` = valid. Also used by the protocol. */
export function digitProblem(value: unknown): string | null;

// src/shared/rooms/objects.ts
export interface RoomObject { /* … */ readonly name: LocalizedText | null; readonly closeUps: readonly CloseUp[] }
/** The first object with close-ups that can be used from the tile. `objectInReach` stays for Action. */
export function objectToInspect(objects: readonly RoomObject[], tile: Tile): RoomObject | null;

// src/shared/game
export type ToastCode = 'nothingHere' | 'tryMagnifier' | 'moveCloser'; // Toast.text: LocalizedText | ToastCode
export interface GameState { /* … */ readonly inspecting: Readonly<Record<PlayerId, string>> } // id of the open object
export type GameAction = { t: 'move'; dir: Direction } | { t: 'action' } | { t: 'inspect' } | { t: 'closePanel' };
export function withoutPrivate(game: GameState | null, id: PlayerId): GameState | null; // replaces withoutToast
export interface CloseUpView extends CloseUpContent { readonly look: ObjectLook }
export interface PhoneView extends LobbyPhoneView {
  readonly toast: Toast | null;
  /** The name of the object the Magnifier would show. */
  readonly nearby: LocalizedText | null;
  readonly closeUp: CloseUpView | null;
}
export function viewForPhone(game: GameState | null, lobby: LobbyState, id: PlayerId, room: Room): PhoneView;
export interface TvPlayer { /* … */ readonly looking: boolean } // false for an absent player

// src/client/phone
export function pressMagnifier(model: PhoneModel): PhoneStep; // phoneModel.ts
export function closeCloseUp(model: PhoneModel): PhoneStep;
export type CardKind = 'empty' | 'nearby' | 'closeUp';
export function cardKind(view: PhoneView): CardKind; // phoneScreens.ts
export function createCard(root: HTMLElement, onClose: () => void): (view: PhoneView, language: Language, enabled: boolean) => void; // card.ts
export function isMagnifierKey(event: KeyPress): boolean; // padKeys.ts; Enter without a modifier
export function isCloseKey(event: KeyPress): boolean; // Escape without a modifier
```

### Rules of the game

| Action       | What `reduceGame` does                                                                                                               |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `inspect`    | something open → the same state; `objectToInspect` finds nothing → toast `moveCloser`; otherwise `inspecting[id]` = id of the object |
| `closePanel` | removes `inspecting[id]`; the same state when nothing is open                                                                        |
| `move`       | a step also removes `inspecting[id]`; a blocked way returns the same state                                                           |
| `action`     | as today; when no rule is applied the code is `tryMagnifier` if `objectToInspect` finds something, otherwise `nothingHere`           |

- `gameAfterLobbyChange` removes `inspecting` of players who are absent or gone, like toasts. It must also count in `isSame`.
- The view chooses the close-up with `firstMet` every time, so a changed flag shows the one that fits now (21).

### Magnifier on the phone (12, 15)

`pressMagnifier` sends `closePanel` when `model.view.closeUp` is set, otherwise `inspect`. The phone remembers no guess. Two presses before the answer are therefore two `inspect`, and the
second one changes nothing on the server: the close-up is open. `closeCloseUp` („Zamknij” and Escape) sends `closePanel` only when a close-up is shown. Both go through `actOnPad`, so nothing
is sent without a connection (18).

### Who gets what (3)

`Hub.play` writes down every view (`JSON.stringify`) before the action and sends only the views that differ after it. The views are built field by field in a fixed order, so equal text means an equal view.

| After                                 | Phones                                                                     | TVs                            |
| ------------------------------------- | -------------------------------------------------------------------------- | ------------------------------ |
| a step                                | only the player who moved, and only when `nearby` or `closeUp` has changed | `tvView`                       |
| a blocked step, a repeated request    | nothing                                                                    | nothing                        |
| `inspect`, `closePanel`               | only this player                                                           | `tvView`, because of `looking` |
| `inspect` with nothing near, `action` | this player (the message)                                                  | nothing                        |
| an `action` that sets a flag          | also a player whose open close-up has changed because of it                | nothing                        |
| a change of the lobby                 | everybody, as today                                                        | as today                       |

**Returning (14).** A noticed loss is handled by `gameAfterLobbyChange`. If the loss was **not** noticed, the lobby does not change and `updateLobby` returns at once. `Hub.join` then calls
`withoutPrivate` before the first `phoneView`, and if `inspecting` has changed it must also send `tvView`; otherwise the magnifier would stay on the TV. A phone without a connection still shows
its last close-up, with inactive buttons, until it returns.

### Privacy (5, 6)

- `viewForTv` adds only `looking` and keeps picking its fields one by one. `viewForPhone` has `nearby` (a name) without a close-up, so the digit leaves the server only after `inspect`.
- Both client builds contain no room file: nothing in `src/client` imports `content/` except tests, and `vite.config.ts` publishes only `assets/`. Checked by hand: the message for the Strongman
  is not in today's `dist/`. Step 13 turns this into a test. `npm run dev` is for development only and is not covered.

### Phone card

- `.pad-info` is replaced by `.card` with a fixed place: `flex: 1 0 0; min-height: 240px; overflow-y: auto`. An explicit `min-height` means the content cannot make it taller, so nothing below moves (24).
- `.controls`: the D-pad, then `.buttons` (`width: clamp(120px, calc(100% - 192px), 160px)`, 180 px high) with the Magnifier at the left top and Action at the right bottom.
- „Zamknij”, the digit and the helper share one row at the bottom of the card. The helper is a dark pill with the picture of the elf and its color name, readable on every card color.
- Magnifier label: 16 px, weight 600, `letter-spacing: -0.02em`, under a 20 px icon, in the middle of the circle. The design has 12 px, which criterion 23 does not allow.
- On screens higher than 700 px: title 28 px, name 32 px, lines 18 px, digit 96 px.

**Height budget at 360×640.** _Measured_ with a sketch in Chromium on Windows: today's `styles.css`, the new styles and all texts of the spec.

| Part                                            | px  |
| ----------------------------------------------- | --- |
| padding of the page, top and bottom             | 44  |
| header                                          | 48  |
| gap below the header                            | 16  |
| card                                            | 240 |
| gap + place of the message + gap                | 112 |
| controls                                        | 180 |
| **sum** (`scrollHeight` was 640 in every state) | 640 |

| Content of the card (with 10 px padding, 2 px border, 6 px gaps)  | pl  | en  | left of 240 |
| ----------------------------------------------------------------- | --- | --- | ----------- |
| note with the digit at 64 px                                      | 200 | 200 | 40          |
| runes, not for you (the tallest close-up)                         | 209 | 209 | 31          |
| present, not for you                                              | 199 | 199 | 41          |
| every other close-up, at most                                     | 179 | 179 | 61          |
| "Next to you", the Handyman at the table (label of the elf 16 px) | 222 | 189 | 18          |
| nothing near, at most                                             | 191 | 183 | 49          |

- The longest message of each language takes 66 of 92 px (two lines).
- The Magnifier is at (216, 436), 74×74, and Action at (236, 516), 100×100. The circles are about 11 px apart and the Magnifier is 12 px from the D-pad (calculated).
- “Magnifier” is 67.5 px wide; its farthest pixel is 34.3 px from the middle of the circle, whose radius is 37.
- _Not measured_: fonts of real phones, and the sizes on higher screens (an estimate: about 440 px for the card on 412×839).

**Colors** converted from oklch in Chromium: paper `#f5eedc` with ink `#1b2130`, crossed out `#5e636f`, digit `#ac3031`; runes `#492a18`; present `#a83634`; safe `#202730`; door `#6e401e`;
crate `#83592e`; idle card `#192133` with a dashed border `#343d50`. Cream text on the dark cards and all colors on the paper have a contrast of at least 5.2.

### Keys on the pad (17)

| Key                                              | What happens                                                                          |
| ------------------------------------------------ | ------------------------------------------------------------------------------------- |
| Enter, focus on the language button or „Zamknij” | left to the button                                                                    |
| Enter anywhere else                              | `preventDefault`, then `pressMagnifier`; a repeat or the first 400 ms: only cancelled |
| Escape                                           | `closeCloseUp`; not cancelled, because it also leaves the full screen                 |
| Enter or Escape with a modifier, or before Start | left to the browser                                                                   |

### TV

The bubble is drawn in the same `Graphics` as the elf, so it slides and is sorted with it: a cream pill 34×28 px, centred 100 px above the feet, with the lens and handle from `scene()`.
`RoomScene` remembers whether an elf was drawn with it and draws the elf again when `looking` changes. `sameTexts` ignores `looking`. The mirror gets `data-looking` on `tv-player`.

## Files

| File                                                                                         | Change                                                           |
| -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `src/shared/rooms/conditions.ts`, `closeUps.ts`                                              | new                                                              |
| `src/shared/rooms/rules.ts`, `objects.ts`, `fields.ts`, `src/shared/index.ts`                | change – moved conditions, `name`, `closeUps`, `objectToInspect` |
| `content/rooms/packing-room-v1.json`                                                         | change – six names and ten close-ups                             |
| `src/shared/game/gameState.ts`, `reduceGame.ts`, `phoneView.ts`, `tvView.ts`                 | change – as above                                                |
| `src/shared/protocol.ts`                                                                     | change – two messages, codes, three new fields                   |
| `src/server/hub.ts`                                                                          | change – routing, who gets what, returning                       |
| `src/server/inspect.test.ts`                                                                 | new – this story over a real WebSocket                           |
| `src/client/phone/phoneModel.ts`, `phoneSession.ts`, `phoneScreens.ts`, `padKeys.ts`         | change                                                           |
| `src/client/phone/card.ts`                                                                   | new – draws the card                                             |
| `src/client/phone/main.ts`, `index.html`, `styles.css`, `strings.ts`                         | change – card, Magnifier, keys, texts; `walk` is removed         |
| `src/client/tv/drawElf.ts`, `RoomScene.ts`, `mirror.ts`                                      | change – magnifier above the elf                                 |
| `tests/e2e/close-up.spec.ts`, `card-layout.spec.ts`                                          | new                                                              |
| `tests/e2e/pages.ts`, `pad.spec.ts`, `return.spec.ts`, `elf-choice.spec.ts`                  | change – see below                                               |
| `PROTOCOL.md`, `ARCHITECTURE.md`, `GDD.md`, `README.md`, READMEs of rooms, phone, TV, server | change – step 15                                                 |

### Existing tests that change

| Test                                                                                                 | Change                                                                                                                                                 | Step |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---- |
| `rules.test.ts` `firstRuleMet`                                                                       | moves to `conditions.test.ts` under the new name; same cases                                                                                           | 1    |
| object literals in `floor`, `gameState`, `reduceGame` tests; `room.test.ts` "reads the objects…"     | `name: null, closeUps: []`                                                                                                                             | 1    |
| `GameState` literals in `gameState`, `reduceGame`, `phoneView`, `tvView` and `rooms` tests           | `inspecting: {}`; `withoutToast` → `withoutPrivate`                                                                                                    | 4    |
| `phoneView` literals in `protocol`, `phoneModel`, `phoneSession` tests; calls in `phoneView.test.ts` | `nearby: null, closeUp: null`; the argument `room`                                                                                                     | 5    |
| player literals in `protocol`, `tvView`, `tvModel`, `roomView` and `slide` tests                     | `looking: false`                                                                                                                                       | 6    |
| exact player lists in `elfChoice.test.ts` (3 players) and `seats.test.ts` "leaves its tile free"     | `looking: false`; the checks stay exact                                                                                                                | 6    |
| `move.test.ts` "is shown on every tv, and the phones stay silent"                                    | Ola leaves the crate, so she gets one `phoneView` with `nearby: null`; Kuba stays silent. New: her next step, `nw` to (3, 3), is silent on both phones | 7    |
| `move.test.ts` "into the wall", "into another elf"                                                   | Ola's first step leaves the crate: that one view is read first, then the silence is checked as before                                                  | 7    |
| `action.test.ts` "a move after a message sends nothing to the phones"                                | the first step gives Ola one view with the **same** toast; the second one, to (3, 3), gives nothing; Kuba is silent throughout                         | 7    |
| `pad.spec.ts` (2 sentences), `elf-choice.spec.ts` (3 sentences) about the arrows                     | „Obok ciebie”, „Skrzynia” / “Next to you”, “Crate”: Ola starts next to the crate                                                                       | 10   |
| `pad.spec.ts` `expectArrows`, `padPlaces`                                                            | six buttons in the pad instead of five; the place of the Magnifier is checked too                                                                      | 10   |
| `return.spec.ts` "a phone told that the network is gone…" (N1 of review 008)                         | all buttons of the pad are disabled, not only the four arrows                                                                                          | 11   |
| `pad.spec.ts` "Enter on an arrow with the focus is a step"                                           | Enter is one `inspect` and no step, also held; Ola stays on (7, 5). Required by criterion 17                                                           | 12   |
| `pad.spec.ts` "keys do nothing in the game before the pad is ready"                                  | also presses Enter: swallowed and not sent                                                                                                             | 12   |

Only the silence of the moving phone is narrowed, as the spec allows. Everything else is replaced by an equally exact check or a stricter one. No limit of pixels changes.

## Steps

Each step: test first (red), then code (green), `npm run check`, tick the box, commit. `npm run test:e2e` is also green after every step from 7 on.

### Shared

- [x] 1. **Close-ups in the room file, read strictly** — tests: `closeUps.test.ts` and `room.test.ts`, one case per row of "Checks of the room file" below, each with its place; a condition on a flag is fine when
      a rule sets it. `conditions.test.ts`: the moved cases. `objects.test.ts`: `objectToInspect` skips objects without close-ups, takes the first in the order of the file and does not depend on rules.
      `roomFile.test.ts`: file, place and problem of a close-up in one error.
      Code: `conditions.ts`, `closeUps.ts`, `fields.ts`, `rules.ts`, `objects.ts`, `index.ts`; literals in tests.
      Commit `feat(009): close-ups in the room file`.
- [x] 2. **Close-ups of the Packing Room** — tests: `rooms.test.ts`: the object to inspect on **all 56 tiles**, from a list written out in the test (1): table (4, 2) (5, 1) (5, 3) (6, 1) (6, 3) (7, 2); rune
      board (0, 2) (0, 3); present (1, 4) (2, 3) (2, 5) (3, 4); safe (6, 0) (7, 1); door (5, 0); crate (3, 5) (4, 4) (4, 6) (5, 5); nothing elsewhere. **For every room file**: for each object, every set of
      the flags named in its close-ups and every elf, the chosen close-up never has this elf as the helper (10); every message has at most 70 characters in each language (N2 of review 008).
      `packing-room-v1.test.ts`: for all six elves the title, lines, digit and helper from the table of the spec (9, 11).
      Code: the JSON file.
      Commit `feat(009): close-ups of the packing room`.
- [x] 3. **Two more messages** — tests: `reduceGame.test.ts`: Action next to an object with a close-up and no rules → `tryMagnifier`; with nothing near → `nothingHere` (20). `protocol.test.ts`: both new codes are
      accepted, another one is refused. `strings.test.ts`: the three texts in both languages.
      Code: `ToastCode`, `use`, `readToast`, `strings.ts` of the phone. All in one step, or the phone would refuse the view.
      Commit `feat(009): action sends to the magnifier`.
- [x] 4. **Opening and closing in the game** — tests: `reduceGame.test.ts`: `inspect` opens; again → the same state (15); nothing near → `moveCloser` and nothing open (7); two players at one object, one closes
      (8); `closePanel` with nothing open → the same state; a step closes only the own one, a blocked way returns the same state (13); `notAllowed` for both actions (19). `gameState.test.ts`: an absent or
      ended player has nothing open, the others keep theirs; `withoutPrivate`. `packing-room-v1.test.ts`: the playthrough walks to the table and opens the note.
      Code: `gameState.ts`, `reduceGame.ts`; in the hub the new name `withoutPrivate` and both cases next to `action` in `onPhoneMessage`, or it does not compile. No phone can send them yet.
      Commit `feat(009): inspect and close in the game`.
- [x] 5. **The private view** — tests: `phoneView.test.ts`: exact view with nothing near, with a name and with a close-up; the view before `inspect` does not contain the texts or the digit (6); another player's
      close-up is never there; in a test room a flag changes the open close-up (21); `null` before Start. `protocol.test.ts`: accepts every form, drops extra fields, refuses each field when it is missing
      or wrong (look, no lines, `crossedOut`, digit 10, place 5 of 4, helper).
      Code: `phoneView.ts`, `protocol.ts`, the new argument in the hub.
      Commit `feat(009): phone view carries the close-up`.
- [x] 6. **The public view** — tests: `tvView.test.ts`: `looking` for one of two players, exact players; `false` for an absent one; the whole view equals the one before apart from `looking` (26).
      `protocol.test.ts`: a missing field and an absent player who is looking are refused. `roomView.test.ts`: `sameTexts` does not depend on it.
      Code: `tvView.ts`, `protocol.ts`, literals in tests.
      Commit `feat(009): tv view says who is looking`.

### Server and protocol

- [x] 7. **A phone learns what is next to its elf** — tests: `inspect.test.ts`: Ola walks `ne`, `ne` to the table → „Stół z kartką” within 1 s, one step back → `null` (2); Kuba gets nothing, and a step that
      changes nothing near gives Ola nothing either (3). The changed cases of `move.test.ts` and `action.test.ts`.
      Code: `Hub.play` compares views.
      Commit `feat(009): phones get a view after a move that changes it`.
- [x] 8. **`inspect` and `closePanel` on the server** — tests: `protocol.test.ts`: both messages, extra fields dropped. `inspect.test.ts`: the note with digit 4, place 1 of 4, within 1 s (4). **Raw frames**
      (5, 6): before the press Ola's own frames have no text of the note and no digit; after it no frame to the TV or to Kuba has them, also after a later change of the lobby; the `tvView` equals the one
      before apart from `looking`. `closePanel` and a step close it and tell the TV; a repeated request is silent. Return (14): after a closed connection, and through a newer one while the old is still
      open: `closeUp: null`, and the TV gets `looking: false` both times; when another elf has taken the tile, `nearby` fits the new tile. Not joined and before Start → `notAllowed`, silence (19). With a
      test room, a flag set by Kuba changes what Ola sees.
      Code: parser; the extra `tvView` in `Hub.join`, when `withoutPrivate` has closed something and the lobby is the same.
      Commit `feat(009): magnifier on the server`.

### Phone

- [x] 9. **Pressing, without the page** — tests: `phoneModel.test.ts`: `inspect` without a close-up, `closePanel` with one; two presses before the answer → two `inspect` (15); `closeCloseUp` with nothing open
      sends nothing; nothing is sent off the pad, disconnected, joining again or replaced (18). `phoneSession.test.ts`: nothing is sent later, after the connection returns. `phoneScreens.test.ts`: `cardKind`.
      Code: `phoneModel.ts`, `phoneSession.ts`, `phoneScreens.ts`.
      Commit `feat(009): phone decides between inspect and close`.
- [x] 10. **"Next to you" and the Magnifier button** — tests, `close-up.spec.ts`: Ola walks to the table → „Stół z kartką” within 1 s and it disappears when she walks on (2); the Magnifier far from everything →
      „Podejdź bliżej czegoś.”; a finger held for 3 s is one `inspect` (16). The changed sentences and button counts.
      Code: `card.ts` with two forms, `index.html`, `styles.css`, `strings.ts`, `main.ts`.
      Commit `feat(009): next to you and the magnifier button`.
- [x] 11. **The close-up on the phone** — tests, `close-up.spec.ts`: Ola opens the note: three lines, the first crossed out, 4, „cyfra 1 z 4”, and Kuba's phone has none of it (4); „Zamknij” and the Magnifier each
      close it and „Obok ciebie” is back (12); the language button changes it and it stays open (25); Kuba at the crate sees „Czerwony” and a picture in the color of the Strongman (9); a reload shows no
      close-up (14). `return.spec.ts`: with an open close-up and no connection every button of the pad is disabled (18).
      Code: the third form of the card, its colors, the helper, „Zamknij” through `onPress` and `setEnabled`.
      Commit `feat(009): private close-up on the phone`.
- [x] 12. **Enter and Escape** — tests: `padKeys.test.ts`: both keys, not with a modifier. `pad.spec.ts`: Enter with the focus on nothing, an arrow and Action is one `inspect` and no step; on the language button
      it only switches the language; on „Zamknij” it sends one `closePanel` (17); held for 3 s it is one press (16); Escape closes, and does nothing with nothing open (12). Before Start Enter submits the
      form and presses the focused Ready button.
      Code: `padKeys.ts`, the `keydown` listener in `main.ts`.
      Commit `feat(009): enter is the magnifier on a computer`.
- [x] 13. **Everything fits, and nothing secret is in the pages** — tests, `card-layout.spec.ts` at 360×640: the page talks to a fake server (`page.routeWebSocket`), which sends a view for **every close-up and every
      name in the room file**, all six elves, nothing near, both languages, with the longest message. Each time: no scrolling of the page or the card, no two parts overlap, texts ≥ 16 px (also on the
      Magnifier), digit ≥ 64 px, „Zamknij” ≥ 44 px, Magnifier ≥ 56×56 (23), and the rectangles of the arrows, Action and the Magnifier are always the same (24). `close-up.spec.ts`: no message or line
      of a room file is in any file of `dist/` (5, 6); the same search must find a known text of the phone, so that it cannot pass by finding nothing.
      Code: only sizes in `styles.css`; `pages.ts` gets a way to prepare the page before it opens.
      Commit `test(009): every close-up fits on a small phone`.

### TV, documents

- [x] 14. **The magnifier above the elf** — test, `close-up.spec.ts`: Ola opens the close-up at the crate → `data-looking="true"` and more than 400 cream pixels in the part 34×28 above her, 0 before; after
      closing, and after Kuba with an open close-up loses the connection, they are gone (26). Then all of `npm run test:e2e` twice in a row, and screenshots (not committed) next to the design.
      Code: `drawElf.ts`, `RoomScene.ts`, `mirror.ts`.
      Commit `feat(009): magnifier above the elf on the tv`.
- [x] 15. **Documents** — check: `npm run check`; every field in `PROTOCOL.md` agrees with `protocol.ts`, and the example in the README of the rooms with the parser.
      `PROTOCOL.md`: messages, fields, codes, "Who gets what", checks, returning. `ARCHITECTURE.md`: `viewForPhone`, the sentences about messages after a move, `closeUps`. `GDD.md`: "Next to you" is one
      object. `content/rooms/README.md`: fields, checks, order. `README.md`: Enter and Escape. READMEs of phone, TV, server and `tests/e2e`. `BACKLOG.md`: status.
      Commit `docs(009): magnifier and private panels`.

## Criteria → steps and tests

| Criterion                         | Steps     | Automatic test                                                                    | Only in the playtest      |
| --------------------------------- | --------- | --------------------------------------------------------------------------------- | ------------------------- |
| 1. Right name on every tile       | 2, 5      | `rooms.test.ts`, `phoneView.test.ts`                                              | –                         |
| 2. Name comes and goes            | 7, 10     | `inspect.test.ts`, `close-up.spec.ts`                                             | –                         |
| 3. Only the moving phone          | 7         | `inspect.test.ts`, `move.test.ts`, `action.test.ts`                               | –                         |
| 4. Note with the digit            | 8, 11     | `inspect.test.ts`, `close-up.spec.ts`                                             | –                         |
| 5. Nothing to the TV and others   | 6, 8, 13  | `tvView.test.ts`, `inspect.test.ts` (raw frames), `close-up.spec.ts` (`dist/`)    | –                         |
| 6. Nothing before the press       | 5, 8, 13  | `phoneView.test.ts`, `inspect.test.ts` (raw frames), `close-up.spec.ts` (`dist/`) | –                         |
| 7. Nothing near                   | 4, 10     | `reduceGame.test.ts`, `close-up.spec.ts`                                          | –                         |
| 8. Two at the table               | 4         | `reduceGame.test.ts`                                                              | –                         |
| 9. Who can help                   | 2, 11     | `packing-room-v1.test.ts`, `close-up.spec.ts`                                     | do children understand it |
| 10. Helper is another elf         | 2         | `rooms.test.ts`, over all files                                                   | –                         |
| 11. Keen Ear at the safe          | 2         | `packing-room-v1.test.ts`                                                         | –                         |
| 12. Closing                       | 9, 11, 12 | `phoneModel.test.ts`, `close-up.spec.ts`, `pad.spec.ts` (Escape)                  | –                         |
| 13. A step closes                 | 4         | `reduceGame.test.ts`                                                              | –                         |
| 14. Reload and return             | 8, 11     | `inspect.test.ts` (both ways back), `close-up.spec.ts`                            | –                         |
| 15. Two quick presses             | 4, 9      | `reduceGame.test.ts`, `phoneModel.test.ts`                                        | –                         |
| 16. Held Magnifier                | 10, 12    | `close-up.spec.ts` (finger), `pad.spec.ts` (Enter)                                | iPhone and Android        |
| 17. Enter                         | 12        | `padKeys.test.ts`, `pad.spec.ts`                                                  | Firefox and Safari        |
| 18. No connection                 | 9, 11     | `phoneModel.test.ts`, `phoneSession.test.ts`, `return.spec.ts`                    | –                         |
| 19. `notAllowed`                  | 4, 8      | `reduceGame.test.ts`, `inspect.test.ts`                                           | –                         |
| 20. Hint of Action                | 3         | `reduceGame.test.ts`                                                              | –                         |
| 21. First that fits, changed flag | 1, 5, 8   | `conditions.test.ts`, `phoneView.test.ts`, `inspect.test.ts`                      | –                         |
| 22. Mistakes in the file          | 1         | `closeUps.test.ts`, `room.test.ts`, `roomFile.test.ts`                            | –                         |
| 23. Everything fits               | 13        | `card-layout.spec.ts`                                                             | fonts of real phones      |
| 24. Buttons do not move           | 13        | `card-layout.spec.ts`                                                             | –                         |
| 25. Language                      | 11        | `close-up.spec.ts`                                                                | –                         |
| 26. Magnifier on the TV           | 6, 8, 14  | `tvView.test.ts`, `inspect.test.ts`, `close-up.spec.ts`                           | seen from the sofa        |

### Checks of the room file → step 1

| Mistake                                                  | Test               | Error, for example                                                                 |
| -------------------------------------------------------- | ------------------ | ---------------------------------------------------------------------------------- |
| a name without close-ups                                 | `room.test.ts`     | `objects[0].closeUps is missing, but the object has a name`                        |
| close-ups without a name                                 | `room.test.ts`     | `objects[0].name is missing, but the object has close-ups`                         |
| an empty list of close-ups                               | `closeUps.test.ts` | `closeUps must be a list that is not empty`                                        |
| the last close-up has conditions                         | `closeUps.test.ts` | `closeUps[1].conditions must be empty, because the last close-up is for everybody` |
| no title; no lines or an empty list                      | `closeUps.test.ts` | `closeUps[0].title: …`, `closeUps[0].lines must be a list that is not empty`       |
| a name, title or line without Polish or English          | both               | `closeUps[0].lines[1].text: "en" is missing`                                       |
| a digit that is not a whole number from 0 to 9           | `closeUps.test.ts` | `closeUps[0].digit: value must be a whole number from 0 to 9` (10, −1, 1.5, "4")   |
| a place outside the code (0, 5 of 4), a wrong `of`       | `closeUps.test.ts` | `closeUps[0].digit: place must be a whole number from 1 to 4`                      |
| an unknown helper                                        | `closeUps.test.ts` | `closeUps[0].helper is not a known elf: "santa"`                                   |
| an unknown condition                                     | `closeUps.test.ts` | `closeUps[0].conditions[0].type is not a known condition: "hasItem"`               |
| a flag that no effect sets                               | `room.test.ts`     | `objects[0].closeUps[0].conditions[0]: no effect in the room sets the flag "x"`    |
| an unknown field of a close-up, line, digit or condition | `closeUps.test.ts` | `closeUps[0].lines[0].crossed is not a known field`                                |
| `crossedOut` that is not `true` or `false`               | `closeUps.test.ts` | `closeUps[0].lines[0].crossedOut must be true or false`                            |

## Risks and questions

**Risks**

- **The unnoticed loss** (`Hub.join`) is the easiest thing to forget: without the extra `tvView` a magnifier stays on the TV. Step 8 tests it.
- **Other fonts.** "Next to you" of the Handyman at the table has 18 px left. With a bigger font the card scrolls inside and the buttons still do not move. A real phone with a browser bar can be
  lower than 640 px; then the page scrolls. Both are for the playtest.
- **A step and a press at the same moment.** If a step closes the close-up while `closePanel` is on its way, the press does nothing and the child presses again. The spec accepts the order of arrival.
- **For S-09**: `inspecting` has the id of the object. If an object moves away while it is open, S-09 must close it. N3 of review 008 (the canvas does not redraw moved furniture) also stays with S-09.

**Questions, answered in night mode (to be confirmed by Bartosz)**

- [x] **1. How is a crossed-out line written?** `{ "text": {…}, "crossedOut": true }`. A third key next to `pl` and `en` would break the check of all texts. Changing it later: the parser and one file.
- [x] **2. Where are the rune signs and the colors of the cards?** On the phone, by the `look` of the object. They carry no information and the spec gives them to everybody. Later: small.
- [x] **3. How does the server find out who gets a message?** It compares whole views. Comparing single fields of the state would miss a close-up changed by somebody else's flag. Later: one function.
- [x] **4. Does „Spróbuj Lupy.” also appear when there are rules but none fits?** Yes, because it is true there too. No room does this now. Later: one condition.
- [x] **5. “Magnifier” at 12 px, as in the design, or at 16 px?** 16 px with a smaller icon, because of criterion 23. Later: CSS only.
- [x] **6. What does the phone show without a connection?** The last close-up, with inactive buttons. The first view after the return closes it. Later: one condition.
- [x] **7. Should the sign on the present be a tilted piece of paper, as in the design?** No, an ordinary line. The table of the spec does not ask for it. Later: CSS and perhaps one field.
- [x] **8. Should the name of the helper also be colored inside the sentence, as in the design?** No, the pill with the picture has the color. Coloring would need markup in the texts. Later: medium.
- [x] **9. Is "the helper is another elf" a check of the parser?** No, a test over all room files, as criterion 10 says. Later: small.
- [x] **10. How are the sizes of all close-ups tested?** With a fake server behind the real page. Walking six elves to six objects in two languages would be slow, and a new close-up would need a new walk.
      The real flows are in `close-up.spec.ts`. Later: only the test.

## ADR

Needed? No. ADR 0003 (private views) and ADR 0004 (rooms as data) cover it, and both messages are in the protocol draft.

## Deviations during the implementation

- **Red before green:** the unit tests of step 1 and the E2E tests of steps 10–13 were first run together with the code, so they were not seen red. All other tests were. The layout test of step 13 was then checked
  with a broken style sheet: bigger gaps and an overlapping button both make it fail.
- **E2E runs:** the whole suite ran after step 7 and twice after step 14; after steps 8–13 only the scenarios of the changed parts, because one run takes 7–9 minutes.
- **Card:** the picture of the own elf stays (the sketch of the plan did not show it), and the four dots next to a digit are from the design, for children who cannot read „cyfra 1 z 4”. Everything still fits.
- **`return.spec.ts`:** the check with an open close-up is a scenario of its own, because the older one walks first, and a step closes the close-up.
- **`elfPicture.ts`:** the drawing of an elf moved out of `elfList.ts`, because the card uses it too.
