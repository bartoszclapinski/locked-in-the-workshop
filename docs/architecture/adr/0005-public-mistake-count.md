# 0005. A public count of mistakes in the TV view, and the room effect `mistake`

- Status: Proposed
- Date: 2026-12-22
- Story: S-26, spec `docs/specs/036-sound-and-vibration.md`, plan `docs/plans/036-sound-and-vibration.md`
- Written in night mode (rule 4); to be confirmed by Bartosz.

## Context

Spec 036 adds sounds on the TV. Every sound follows a change that the TV already draws, so no sound can tell more than
the picture. One sound cannot follow the picture: the soft "bonk" after a mistake. Today the TV sees no mistake at all:

- a wrong code changes only `wrongCodes` of the player who typed it, which is in no view but that player's `phoneView`;
- a wrong note in the Toy Workshop on Easy changes no flag, and on Normal it only makes the toys go dark, which the TV
  also shows after other things;
- the crank of the Clock Tower changes nothing on a wrong setting.

The rules of the protocol say: snapshots, not diffs (`PROTOCOL.md`, "Rules"); `TvView` never has private information
(ADR 0003); a room is data, and a new block type comes with a spec and a test (ADR 0004).

## Decision

1. **`GameState.mistakes: number`** counts the mistakes in the open room. It is 0 in every new room (Start, the next
   room after the walk, "Play again", playing a saved game on), because all of them are made by
   `gameAfterLobbyChange(null, …)`. It is never saved: `SavedGame` is built field by field and does not get it.
2. **`reduceGame` adds one** for every wrong code at any keypad (where it already adds one to `wrongCodes`), and for
   every effect `mistake` of a rule that runs. A right code, a refused item, a plate that goes out, "not for you",
   "too dark" and "nothing here" add nothing. In a completed room nothing changes, as before.
3. **A new effect `{ "type": "mistake" }`** without fields (`src/shared/rooms/rules.ts`). The reader refuses it with any
   other field, like `showCloseUp`. In this story it is put only on the rules of the Toy Workshop whose message says that
   a note was wrong, and on the rules of the crank of the Clock Tower whose message says „Zgrzyt! …”, on every level.
   No other room uses it, and a test says so.
4. **The TV view of an open room (`scene: 'room'`) gets `mistakes`**, a whole number from 0, next to `elapsedMs`.
   `roomDone` and `map` do not get it. The TV validates it like every other field and refuses a room view without it.
   It is the number only: not who made the mistake, not where, not which rule, not the code.
5. **`PROTOCOL_VERSION` stays 0.** See "Options considered", C.
6. **`TvView` gets no other field only for sound.** Every other sound is derived on the TV from fields it already
   draws. A later story that wants another one needs a new ADR.

## Options considered

**A. How the TV learns about a mistake**

- A1. Public count in the TV view (chosen). A snapshot like every other field: a reloaded TV gets the same number and
  plays nothing for it, because a first view makes no sound. Two mistakes in quick succession are two different views.
  The number says only "someone made some mistake", which the family says aloud anyway.
- A2. Derive it on the TV from the picture (toys that go dark). Misses wrong codes, the most common mistake of all, and
  every Easy wrong note, so the bonk would be rare and unpredictable. Rejected.
- A3. A one-off message `{ t: "mistake" }` to the TV. Breaks "snapshots, not diffs": it is lost on a reconnect and
  needs its own sending rules in the hub. Rejected.
- A4. A count per player (`players[].mistakes`). Tells the whole table who got it wrong, which a family game should not
  do, and is more than the sound needs. Rejected.
- A5. A boolean "a mistake has just happened". A snapshot cannot say "just"; a second mistake would not change it.
  Rejected.

**B. Which rules count**

- B1. A new effect `mistake` in the room file (chosen). The author of a room decides in the data; the engine names no
  room and no message. Cheap to move to other rooms later.
- B2. Recognise the messages in code ("Zgrzyt!", "Gramy od początku"). Hardcodes rooms and Polish texts into logic.
  Rejected.
- B3. A field `isMistake` on the rule instead of an effect. Rules have only `conditions` and `effects`; an effect fits
  the existing reader, its strict field check and the order of effects. Rejected.

**C. The protocol version**

- C1. Keep `v: 0` (chosen). The protocol is "version 0, draft" (`PROTOCOL.md`), and every field added since S-41
  (`plates`, `items`, `dark`, `elapsedMs`, `saved`, `ending`) was added without a change of the version. The server
  serves the TV page itself from the same build, so a TV never talks to a server of another build, and a reload brings
  the new page. A TV page of the old build that is still open ignores the unknown field (its reader builds the message
  from the fields it knows). The test `expect(PROTOCOL_VERSION).toBe(0)` stays.
- C2. `v: 1`. Every message of both directions carries `v`, so phones would be refused too until reloaded, and nothing
  would be gained, because no client of another build exists. Rejected; can be done later in one line plus the test if
  clients ever come from elsewhere.

## Consequences

- After a wrong code the TV now gets a `tvView` (the count has changed). Before, only the phone of the player got a
  `phoneView`. `PROTOCOL.md` ("Who gets what") and two server tests that asserted the silence of the TV
  (`src/server/safe.test.ts`, `src/server/roomTime.test.ts`) change on purpose; see the plan.
- On Easy in the Toy Workshop a wrong note („Jeszcze nie teraz…”) now changes the TV view, only by the count. The
  integration tests of the Toy Workshop and the Clock Tower, which require that every room view has the same fields
  apart from the elves, the time and the open objects, take `mistakes` out of that comparison and check its sequence
  separately: it grows exactly at the wrong moves of the play and at no other. On Hard it still grows only when the
  melody fails at its end, so the TV still cannot tell a wrong note before the end.
- The Hard level of the Toy Workshop already has a flag named `mistake`. The flag and the effect have different
  namespaces and both stay; `content/rooms/README.md` says so, so nobody takes one for the other.
- `content/rooms/README.md`, `ARCHITECTURE.md` (effects, `GameState`) and `PROTOCOL.md` (the field, the order of
  messages) are updated in the last step of the plan.
- Reversible: removing the field and the effect is a change of `rules.ts`, `reduceGame.ts`, `tvView.ts`,
  `protocol.ts`, two room files and their tests; no saved game has to be migrated.
