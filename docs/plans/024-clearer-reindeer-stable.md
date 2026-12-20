# Plan 024. Clearer Reindeer Stable

- Spec: `docs/specs/024-clearer-reindeer-stable.md` (story S-48)
- Status: Done <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Branch: `night/2026-12-20` (night mode, rule 1; otherwise `feat/024-clearer-reindeer-stable`)

> **Spoilers.** This plan gives a part of the solution of the Reindeer Stable away, as the spec does.

## Approach

Two texts change in the room file. Everything else is on the TV: it compares the last two views it got, remembers for 8 seconds who was fed, and draws in every trough what the view says is in it.
The server already sends all of this (`items[].at` with `object` and `nth`), so there is no change of the protocol, of `GameState` or of the server. No new dependency, no ADR.

The order is: content, pure logic of the TV, its drawing, E2E, documents. The game can be played after every step.

_Measured_ means: run on 2026-12-20 with throwaway scripts outside the repo, in Chromium on the development computer. That covers the widths of all 56 sentences, the places of the pills, a still picture of the feed in the troughs, and the way of the E2E test played by the rules. The rest is read from the code or reasoned. Nothing was seen on a TV, and no production code was written.

## Who was fed

**What a reindeer has eaten** is one function, used by the sentences and by the troughs, so that both always agree. New file `src/client/tv/eaten.ts`:

```ts
/** What this reindeer has eaten, as it came (`nth`); empty for every other look. */
export function eatenBy(object: Pick<TvObject, 'id' | 'look'>, items: readonly TvItem[]): BucketLook[];
```

Only a bucket in an object with the look `reindeer` counts. A bucket on a table or a parcel in a shelf gives nothing.

**The memory** is a new file `src/client/tv/feedings.ts`. It is pure, and the time is an argument:

```ts
export interface Feeding {
  readonly sign: ReindeerSign;
  readonly look: BucketLook;
  /** When its sentence goes away. */
  readonly until: number;
}
export function feedingsAfter(
  feedings: readonly Feeding[],
  before: TvView | null,
  after: TvView,
  now: number,
): readonly Feeding[];
export function currentFeedings(feedings: readonly Feeding[], now: number): readonly Feeding[]; // `until` > `now`
export function nextEnd(feedings: readonly Feeding[]): number | null; // the earliest `until`
```

- **A feeding** is told by number, not by comparing items: for every reindeer of `after`, everything in `eatenBy(after)` behind the first `eatenBy(before).length` is new. This is safe, because `nth` is the number of items that were there before (`deeds.ts`), and nothing ever leaves an object. A refused bucket stays in the hands, and one that is picked up, put down or dropped is never in an object, so criterion 6 needs no rule of its own.
- **It compares only two views with `scene: 'room'` and the same `room.id`.** In every other case the result is empty, also for feedings that were still shown. That one rule covers:

| What happens                                  | `before`                        | Result                                     |
| --------------------------------------------- | ------------------------------- | ------------------------------------------ |
| the page was just loaded                      | `null`                          | no sentence (9)                            |
| a new game                                    | `null`, because of the lobby    | no sentence (9)                            |
| the stable opens after the walk               | the map                         | no sentence (9)                            |
| it opens, and the TV was offline for the walk | another room                    | no sentence (9)                            |
| the connection is back                        | the same room, before the break | a sentence for everything eaten since (10) |
| the room is completed                         | any; `after` has `roomDone`     | all sentences are gone (12)                |

- **Why a reconnect differs from a first view:** `TvModel.game` already stays while the TV is disconnected ("Also stays on screen while disconnected"). A loaded page starts with `null`. So nothing has to be remembered about the connection.
- **At most 3:** first the old ones are left out by time, then the new ones are added at the end, then the last 3 are kept. One view with feedings of several reindeer lists them in the order of the objects in the room file, because a view does not say who ate first; within one reindeer the order is `nth`, as the spec says.
- A reindeer without a sign gives no sentence. The type allows it, but no room has one (a test holds this, see step 5).

**Where it lives.** `TvModel` (`tvModel.ts`) gets `feedings: readonly Feeding[]`, at first empty.

- `applyMessage(model, msg, now)` gets the time as a new, required argument. `lobbyInfo` empties the list; `tvView` sets it with `feedingsAfter(model.feedings, model.game, msg, now)`. `applyStatus` leaves it alone.
- New `withoutOldFeedings(model, now)` gives the same model when nothing has ended.

**How it ends (7).** Every feeding has its own `until`, set once, and nothing changes it later. `main.ts` has the only timer: after every message it is set again for `nextEnd(model.feedings)`; when it fires, it calls `withoutOldFeedings` and `refresh()`, and sets itself for the next one. Setting it again moves nothing, because the time comes from `until`. If it fires a moment too early, nothing has ended yet and it is simply set again. The clock is `performance.now()`.

**Language (11).** A feeding has no text, only the sign and the look. `tvScreen(model, language)` makes the texts each time, so a switch changes the words and not the time.

## The sentence

- **Texts** (`src/client/tv/strings.ts`): flat keys in each language, `bellAte` („Dzwonek zjadł”) for every sign and `hayBucket` („siano”) for every bucket. _(Changed during the implementation: two nested tables were planned, but `translations.test.ts` allows only flat texts.)_ The sentence is both with a space. The verb is with the reindeer, because in Polish it depends on it. `tsc` refuses a missing sign or bucket.
  `ReindeerSign` is a new type next to `REINDEER_SIGNS` in `src/shared/rooms/objects.ts`, one line.
- **New file `src/client/tv/feedLines.ts`**: `feedLines(feedings, language): PlateLine[]`, each `{ label, value: '', isNumber: false }`. This is the existing type of a pill with only a label, so no new layout is needed.
- `RoomView` gets `feedLines: readonly PlateLine[]`, and `sameLines` compares both lists. `mirror.ts` writes each as `tv-feed-line`.
- **Drawing** (`RoomScene.drawLines`): one call of `plateLineBoxes` with `[...feedLines, ...plateLines]`, so the two kinds could never cover each other, even if a future room had both. The first `feedLines.length` pills are gold with dark letters (`palette.gold`, `palette.night`), the others as today. They are in the container `lines`, and drawn again only when `sameLines` is false or the size of the window changes.

**The place (14).** Right edge 1240, 24 px, pills 36 px high. _Measured_ widths, rounded up:

|                  | hay | apples | carrots | acorns | sugar | moss | gingerbread |
| ---------------- | --- | ------ | ------- | ------ | ----- | ---- | ----------- |
| Gwiazda zjadła … | 220 | 227    | 278     | 252    | 228   | 222  | 242         |
| Księżyc zjadł …  | 195 | 202    | 253     | 227    | 203   | 197  | 217         |
| Dzwonek zjadł …  | 216 | 223    | 274     | 248    | 224   | 218  | 238         |
| Rudolf zjadł …   | 189 | 196    | 246     | 220    | 196   | 191  | 211         |
| The Star ate …   | 170 | 201    | 205     | 202    | 191   | 188  | 262         |
| The Moon ate …   | 192 | 224    | 227     | 225    | 214   | 210  | 285         |
| The Bell ate …   | 167 | 199    | 202     | 199    | 188   | 185  | 260         |
| Rudolph ate …    | 174 | 205    | 209     | 206    | 195   | 191  | 266         |

With the 3 widest, the widest at the top, where the floor comes nearest: the pills have their tops at 508, 548 and 588, and the top one begins at x = 934 in Polish and 927 in English. The floor ends at 924 there. Without the gingerbread, which nobody eats, English begins at 985. The strip begins at 632 and the pills end at 624; the stalls end at x = 854 and y = 325.
**So the letters must not be bold:** in bold the top pill would begin at 914 or 909 and cover the edge of the floor.

## The trough

- **Drawn in the pieces of the stall**, not as an item of its own. `standingPieces(objects, projection, items = [])` gets the items and passes `eatenBy(object, items)` on; `reindeer()` draws the feed in place of today's yellow box `FEED`, which goes away.
- **The order of depth** stays as it is: the feed is in the same piece as the trough under it, after the trough and before the head and the front posts. So the head is never covered, an elf in front covers the feed as it covers the trough, and the next stall is drawn later, as today.
- **One heap for each of the two pieces.** The piece number `i` of `count` gets the kind `eaten[Math.floor((i * eaten.length) / count)]`. One kind fills the whole trough; two kinds have one half each, the first one on the left. When the second kind comes, the first one shrinks to its half. The trough never shows a free half, so it does not tell that a reindeer waits for more.
- **The heap is the content of the bucket.** `bucketShapes.ts` gets `feedHeap(look, rim, width)`: the part of `bucket()` above its rim, exported, and used by `bucket()` itself. So the colors and shapes are the same by construction (15, 17). Its width is 27 px in this room (0.375 of a tile), the same as of a carried bucket. Its middle is in the middle of the part of the trough on its tile (x 0.675 and 1.325), y 0.84, 13 px above the floor.
- _Measured_ as a still picture with all seven kinds: every heap stays in the columns and above the front corner of its tile, and all seven can be told apart on a monitor. From the sofa only the playtest can tell (22).
- **When it is drawn again:** `sameFurniture` also compares `eatenBy` of every object. So a feeding draws the room once more, as the opening of a door does today, and never in between. The first of two buckets needs this, because `open` does not change then (16). The eyes, the mouth and the nose still depend only on `open`.
- `coveredItems.ts` and `content/rooms/itemsInSight.test.ts` go on without items: nothing can lie behind a trough.

## Where the spec and the code disagree

| In the spec                                                                 | In the code                                                                                                           | Recommended, and planned here                                                                             |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| the pill is gold with dark letters, „like the numbers there"                | the numbers are bold; three widest bold sentences would cover the edge of the floor                                   | the same colors, but letters that are not bold                                                            |
| the documents to change are the README of `src/client/tv` and spec 022      | `content/rooms/README.md` says „What it has eaten cannot be seen, only that its trough is full", which becomes wrong  | also correct this sentence, and the list of tests in `tests/e2e/README.md`                                |
| two texts change                                                            | Hard has its own copy of these close-ups, and Easy has none for `star`, so only the base of `star` changes            | nothing to decide; a test holds Hard                                                                      |
| criterion 9: no sentence in a new game                                      | a TV that is offline from one game in the stable until the stable of the next game cannot see that it is another game | accept: the family would have to play two rooms in between, and the worst result is one sentence too many |
| one view with several feedings: „in the order of `nth` within one reindeer" | the view has no order between two reindeer                                                                            | the order of the objects in the room file                                                                 |

## Files

| File                                                                                                                                        | Change                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `content/rooms/reindeer-stable.json`                                                                                                        | two texts of `star`, in the base only                                   |
| `content/rooms/reindeer-stable.test.ts`, `content/rooms/testReindeerStable.ts`                                                              | the new texts; the solver knows the new clue and, for Hard, the old one |
| `src/shared/rooms/objects.ts`                                                                                                               | new type `ReindeerSign`                                                 |
| `src/client/tv/eaten.ts`, `feedings.ts`, `feedLines.ts`, each with a `.test.ts`                                                             | **new**                                                                 |
| `src/client/tv/strings.ts`                                                                                                                  | the texts in both languages                                             |
| `src/client/tv/tvModel.ts`, `roomView.ts`, `mirror.ts`, `main.ts`                                                                           | `feedings`, `now`, `feedLines`, `tv-feed-line`, the timer               |
| `src/client/tv/tvModel.test.ts`, `roomView.test.ts`, `lobbyView.test.ts`                                                                    | new cases; the new argument and field in the old ones                   |
| `src/client/tv/bucketShapes.ts`, `reindeerShapes.ts`, `objectShapes.ts`                                                                     | `feedHeap`; the feed in the trough                                      |
| `src/client/tv/objectShapes.test.ts`, `itemShapes.test.ts`, `roomPictures.test.ts`                                                          | new cases                                                               |
| `src/client/tv/RoomScene.ts`                                                                                                                | `drawLines` with the gold pills, `drawRoom` with the items              |
| `tests/e2e/feeding.spec.ts`                                                                                                                 | **new**, port 3109                                                      |
| `src/client/tv/README.md`, `content/rooms/README.md`, `tests/e2e/README.md`, `docs/specs/022-reindeer-stable.md`, `docs/backlog/BACKLOG.md` | documents                                                               |

Not changed: `src/server/`, `src/client/phone/`, `src/shared/game/`, `docs/architecture/`.

## Steps

Each step: test first, then code, `npm run check`, commit.

- [x] 1. **The clue.** The two texts from the spec in the base of `star`.
  - Test: `content/rooms/reindeer-stable.test.ts`, `hungryStar`: both `seen` and `others` now use `onHard(old, new)`, so Hard must still have the old texts, and the others still see the picture of Tiny below Hard (the existing table). The existing test „never names an elf or a color…" holds the rest of criterion 2.
  - `CLUES` in `testReindeerStable.ts`: the old entry stays for Hard, a new one for the other levels. Without it the solver does not know what the star eats, and the playthroughs fail.
  - `src/server/reindeerStable.test.ts` does not change: its parts „ogryzione marchewki" and "nibbled carrots" are in the new texts, too.
  - Commit: `feat(024): the clue of the star says what it likes to eat`
- [x] 2. **Who was fed, and the words.** `eaten.ts`, `feedings.ts`, `feedLines.ts`, the tables in `strings.ts`, `ReindeerSign`.
  - Test `eaten.test.ts`: the order of `nth` also when the items are in another order; nothing for a bucket on the floor, in the hands or on a table, and for a parcel in a reindeer.
  - Test `feedings.test.ts`: one and two buckets; picked up, put down, dropped and refused; another elf or object that changes; all rows of the table in "Who was fed"; two feedings in one view; gone at exactly 8000 ms and there at 7999; a later view does not move `until`; a fourth replaces the oldest; `nextEnd`.
  - Test `feedLines.test.ts`: all 28 pairs in both languages, written out as whole sentences from the spec, and the order.
  - Commit: `feat(024): the TV knows who has just been fed`
- [x] 3. **The sentence in the view.** `tvModel.ts`, `roomView.ts`, `mirror.ts`, the timer in `main.ts`.
  - Test `tvModel.test.ts`: a message with a feeding adds it; after `disconnected`, `connected` and a view with one more bucket there is a sentence; the lobby, the map and another room empty the list; `withoutOldFeedings` gives the same object when nothing has ended.
  - Test `roomView.test.ts`: `tvScreen` has the sentences, in the other language with the same model; none with `roomDone`, with the card and with the ending; `sameLines` is false for another sentence, and true when only something else changes.
  - The only changes in old cases are the argument `now` and the empty list.
  - Commit: `feat(024): the screen of the room says who was fed`
- [x] 4. **The gold pills.** `RoomScene.drawLines`.
  - Test `roomPictures.test.ts`, a new `describe`: the widths of the table above; the 3 widest of each language, the widest first, are right of the edge of the floor, right of the stalls, above the strip with at least 8 px, and inside the screen; with a line about plates after them nothing overlaps.
  - Look at it once in `npm run dev`.
  - Commit: `feat(024): a gold pill for every feeding`
- [x] 5. **The feed in the trough.** First `feedHeap` is taken out of `bucket()` without any other change: the existing tests of the buckets must stay green. Then `standingPieces` with items, `reindeer`, `sameFurniture`, `drawRoom`.
  - Test `itemShapes.test.ts`: every bucket contains the shapes of `feedHeap` at its rim.
  - Test `objectShapes.test.ts`, "a reindeer in its stall": one kind is in both pieces; of two kinds the first is only in the first piece and the second only in the second; all fills of a heap are in the bucket of this kind; seven different shapes without colors; with one of two buckets the face is the one of a hungry reindeer; nothing eaten = an empty trough; the existing limits of columns and height, now with every kind; the same view gives the same shapes (18).
  - Test `roomView.test.ts`: `sameFurniture` is false after the first of two buckets, and true for a bucket in the hands or on the floor.
  - Test `roomPictures.test.ts`, for all rooms and levels: every reindeer has a sign, waits only for buckets, and for no more kinds than it has tiles.
  - The test „has a head that the next stall does not cover" must stay as it is.
  - Commit: `feat(024): the trough shows what was really eaten`
- [x] 6. **E2E** `tests/e2e/feeding.spec.ts`, on its own server: `playOnOwnServer(3109, familyRooms('reindeer-stable'))`, on Normal, with `startedPair` (Strongman and Tiny).
  - First test, with steps of a `RecordedPlay` and `replay` (_measured_ by the rules: 12, 18 and 19 steps): the sugar is refused by the bell, no `tv-feed-line`; the hay is taken, „Dzwonek zjadł siano", and yellow pixels of hay in both halves of the trough, where there were none; `L` gives "The Bell ate hay"; the apples, „Dzwonek zjadł jabłka", with red pixels on the right and hay only on the left; after 8 seconds no sentence; a reloaded TV has no sentence, and the same colors in the trough.
    The elf walks away from the stall before any pixels are counted, because it covers the trough. Every part that is given to `replay` must begin with a walk, because it counts the half second between two presses only within one call. `replay.ts` does not change.
  - Second test, a fake server behind the real TV page as in `plates.spec.ts`, in both languages: three sentences at once from one view; the strip does not change (`changedPixels`), the gold pills begin and end where `plateLineBoxes` puts them (`edgesOf`) and right of the floor. These are the real widths behind the table of step 4.
  - `card-layout.spec.ts` measures the two new texts on 360×640 without a change. Run the whole E2E suite once.
  - Commit: `test(024): feeding on a real TV page and two phones`
- [x] 7. **Documents.**
  - `src/client/tv/README.md`: the new files, `lines`, when the room is drawn again. `content/rooms/README.md`: the trough of a `reindeer` shows what it has eaten, one kind for each of its two tiles, so it should wait for at most two. `tests/e2e/README.md`: the new file and port 3109.
  - `docs/specs/022-reindeer-stable.md`: a note at the top, that the two texts of `star` and the look of the trough were changed in spec 024. Its tables stay as they were.
  - The backlog: S-48 to `Review`, with the link to this plan.
  - Commit: `docs(024): feedings and troughs in the guides`

## Where each criterion is checked

| Criterion | Step | Test                                                                                              |
| --------- | ---- | ------------------------------------------------------------------------------------------------- |
| 1, 2      | 1    | `content/rooms/reindeer-stable.test.ts`                                                           |
| 3         | 6    | `tests/e2e/card-layout.spec.ts`, unchanged                                                        |
| 4         | 2, 6 | `feedings.test.ts`, `feedLines.test.ts`; `tests/e2e/feeding.spec.ts`                              |
| 5, 6      | 2, 6 | `feedings.test.ts`; `feeding.spec.ts`                                                             |
| 7, 8      | 2    | `feedings.test.ts`; that the timer works: `feeding.spec.ts`                                       |
| 9, 10     | 2, 3 | `feedings.test.ts`, `tvModel.test.ts`; the reloaded TV: `feeding.spec.ts`                         |
| 11        | 3    | `roomView.test.ts`                                                                                |
| 12        | 2, 3 | `feedings.test.ts`, `roomView.test.ts`                                                            |
| 13        | 2    | `feedLines.test.ts`; the grammar is read by the reviewer                                          |
| 14        | 4, 6 | `roomPictures.test.ts`; the real widths: `feeding.spec.ts`                                        |
| 15, 16    | 5    | `objectShapes.test.ts`, `roomView.test.ts` (`sameFurniture`)                                      |
| 17        | 5    | `objectShapes.test.ts`; **the look: playtest**                                                    |
| 18        | 5, 6 | `objectShapes.test.ts`; `feeding.spec.ts`                                                         |
| 19        | all  | `npm run check` after every step; the whole E2E suite in step 6                                   |
| 20        | all  | `src/server/reindeerStable.test.ts`, unchanged; nothing in `src/server/` or `protocol.ts` changes |
| 21, 22    | –    | **playtest, left for Bartosz**                                                                    |

## Breakages

Each is made by hand once, must turn a test red, and is taken back. All were tried on 2026-12-20, and each one was noticed by the test named here.

| Breakage                                       | Must be noticed by                    |
| ---------------------------------------------- | ------------------------------------- |
| `feedingsAfter` does not compare `room.id`     | `feedings.test.ts`, another room      |
| a new view sets `until` of all sentences again | `feedings.test.ts`                    |
| `main.ts` sets no timer                        | `feeding.spec.ts`: the sentence stays |
| `sameFurniture` forgets what was eaten         | `roomView.test.ts`                    |
| the kinds in a trough change places            | `objectShapes.test.ts`                |
| the new text also on Hard                      | `reindeer-stable.test.ts`             |

## Choices

Bartosz can change each of them later. None is hard to reverse, so there is no ⚠️.

| Question                                  | Options                                                               | Chosen | Why                                                                                       | Cost to change later |
| ----------------------------------------- | --------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------- | -------------------- |
| 1. Where are the sentences remembered?    | a) `TvModel`, b) `RoomScene`                                          | a      | testable without Phaser, and the hidden texts for tests and screen readers have them, too | small                |
| 2. Who ends a sentence?                   | a) one timer in `main.ts`, b) a check in every frame                  | a      | nothing runs in every frame, as the spec asks                                             | small                |
| 3. How is the feed drawn?                 | a) in the pieces of the stall, b) as an item, like parcels on a table | a      | the order of depth is right by itself; an item has one tile, and a full trough has two    | medium               |
| 4. The trough after the first of two      | a) full of this kind, b) half of it stays empty                       | a      | a free half would tell that something is missing, and today's TV does not say that        | one line             |
| 5. Three sentences and lines about plates | a) one column for both, b) two layouts                                | a      | no new layout, and they can never overlap                                                 | small                |

## Risks

- **The pills are near the floor.** 10 px in Polish and 3 px in English, the latter only with gingerbread, which no reindeer eats. Other fonts change this: on the Christmas laptop, if it has another `system-ui`, and in S-49 for sure. S-49 must measure the table again; with wider letters the sentences would need a smaller space inside the pill or another place.
- **The feed is small:** 27 px on the 1280×720 layout, as big as a carried bucket. Hay next to the light wood and acorns next to the dark trough are the weakest. If the playtest says no, the heap can grow to about 36 px before it leaves the columns of its tile; then heaps of two kinds overlap.
- **A full redraw of the room at every feeding,** also for the first of two buckets. It is the same work as when a reindeer gets full today, at most six times in the room, so it should not be seen. Not measured on the Christmas laptop.
- **A sentence of 8 seconds in an E2E test** can end before a slow machine looks. Each check comes right after the Action, and the test never waits for two sentences at once in the real game; three at once are checked with the fake server.
- **The new argument `now`** touches old unit tests in three files. This is not against criterion 19, which is about playthroughs, secrets and E2E tests.

No open questions that would stop the work. The answers recommended to the differences are in "Where the spec and the code disagree".

## ADR

Needed? No: no new library, no change of the protocol or the structure, see "Approach".
