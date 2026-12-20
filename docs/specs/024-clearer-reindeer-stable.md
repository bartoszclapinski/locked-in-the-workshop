# 024. Clearer Reindeer Stable

- Story: S-48
- Status: Approved <!-- Draft → Approved → Implemented -->
- Author: Claude Code
- Approved by: Claude (night mode, 2026-12-20) – to be confirmed by Bartosz
- Date: 2026-12-20

> **Spoilers.** This spec gives a part of the solution of the Reindeer Stable away, as [playtest 022](../playtests/022-2026-12-20.md) does. Nothing about other rooms.

## Goal (from the player's perspective)

As a **player who is looking at the own phone** I want the TV to tell me that somebody has just fed a reindeer, so that I do not look for a bucket that is already empty.

As a **player who comes back to the stalls later** I want to see in the trough what was eaten, so that nobody thinks that a wrong reindeer has taken the feed.

As **Tiny** I want my clue to say plainly that it is about the favorite food of this reindeer, so that I know what to tell the others.

## Scope

The three points decided by Bartosz in [playtest 022](../playtests/022-2026-12-20.md), "What to improve", 1–3:

- **The clue** at the hungry reindeer with the star gets new texts on Easy and Normal, for Tiny and for the others.
- **The TV tells everybody about every feeding**: which reindeer has eaten what.
- **The trough shows what was really eaten**, and not always the same yellow feed.
- The documents that describe this: the README of `src/client/tv`, and a note in spec 022 that its two texts and the look of the trough were changed here.

## Out of scope

- The texts on Hard, where the clue is meant to be harder, and all other clues, messages and toasts of the room.
- The order of feeding, which feed belongs to whom, the digits, the map, the levels.
- A message on the TV about a feed that was refused, or about things done in other rooms.
- New messages on the phones, sounds (S-26), a moving reindeer.
- Fonts (S-49).

## Acceptance criteria

**The clue**

1. **Given** Easy or Normal and the hungry reindeer with the star, **When** Tiny looks at it, **Then** the close-up has the new text for Tiny from "Texts". **When** another elf looks and Tiny is on the floor, **Then** it has the new text for the others, with the picture of Tiny. _(unit test)_
2. **Given** Hard, **When** anybody looks at this reindeer, **Then** the texts are the same as before this story, and none names an elf. _(unit test)_
3. **Given** a phone 360×640, **When** either new text is shown in either language, **Then** it fits without scrolling. _(E2E, the existing test of the cards)_

**The message on the TV**

4. **Given** a hungry reindeer whose turn it is, **When** an elf gives it a feed that it takes, **Then** the TV shows one sentence with this reindeer and this feed, in the language of the TV. _(unit test; E2E)_
5. **Given** a reindeer that waits for two buckets, **When** it gets them one after the other, **Then** each of them has its own sentence. _(unit test)_
6. **Given** a feed that is refused, as wrong or too early, or a bucket that is picked up, put down or dropped, **Then** the TV shows no sentence. _(unit test)_
7. **Given** a sentence on the TV, **When** 8 seconds have passed, **Then** it is gone; other changes in the room neither shorten nor extend this time. _(unit test)_
8. **Given** several feedings within 8 seconds, **Then** their sentences are one under another, the newest at the bottom, each with its own 8 seconds. There are at most 3; a fourth one replaces the oldest. _(unit test)_
9. **Given** the opening of the stable, a new game, or a TV page that was just loaded, **When** the first view comes, **Then** there is no sentence, also if reindeer are already fed. _(unit test)_
10. **Given** a TV that lost the connection, **When** it returns and a reindeer was fed in the meantime, **Then** the sentence comes then. _(unit test)_
11. **Given** a sentence on the TV, **When** the language of the TV is switched, **Then** the sentence is in the other language and its time goes on. _(unit test)_
12. **Given** the end of the room, **When** the card "Room complete" is shown, **Then** no sentence is on the TV. _(unit test)_
13. **Given** every reindeer, every kind of bucket and both languages, **Then** there is a sentence for each pair, in correct grammar. _(unit test of the table; the words are read by the reviewer)_
14. **Given** 3 of the widest sentences in the stable, **Then** they cover neither the floor, nor the strip with the players, nor the stalls, and they are inside the picture. _(unit test of the layout with measured widths)_

**The trough**

15. **Given** a fed reindeer, **When** the TV draws it, **Then** its trough has the feed that it has eaten, with the colors of this feed from its bucket. After two kinds both are in the trough, side by side. _(unit test of the shapes)_
16. **Given** a reindeer that has had one of its two buckets, **Then** this feed is already in the trough, and the reindeer still looks hungry. _(unit test)_
17. **Given** the seven kinds of feed, **Then** each looks different in the trough, also in shape and not only in color. _(unit test of the shapes; playtest for the look)_
18. **Given** a TV page that is loaded again, **Then** every trough shows the same as before. _(unit test: the picture depends only on the view)_

**Everything else stays**

19. **Given** the stable on every level and with every number of players, **When** the existing playthroughs, tests of secrets and E2E tests run, **Then** they pass; only the changed texts are changed in them. _(existing tests)_
20. **Given** everything sent to the TV in this room, **Then** it has no more fields than before. _(the existing integration test; the protocol does not change)_

**Playtest**

21. **Playtest:** **Given** the family in the stable, **When** one player feeds a reindeer without saying a word, **Then** the others can say who was fed and with what.
22. **Playtest:** from the sofa it can be seen what is in each trough.

## What the TV shows

- **The sentence** is on a pill in the bottom right corner, above the strip with the players, where the lines about pressure plates are in other rooms; the stable has no plates. The pill is gold with dark letters, like the numbers there, so that it is noticed. The text has at least 24 px, the smallest size that can be read from the sofa.
- **The trough** has the feed inside, over the rim, in the colors and simple shapes of the buckets. Two kinds share the length of the trough in the order in which they came. The feed stays there until the end of the room.
- The eyes, the mouth and Rudolph's nose say as before whether the reindeer is full.
- Nothing moves and nothing is drawn in every frame, so it stays light for the Christmas laptop.
- The look is based on `docs/design/03-noc-przed-wigilia-duzy-poziom.dc.html` (stalls, troughs), as in spec 022.

The sentence uses words, and the GDD says that a puzzle must not need comparing a word on a phone with a word on the TV. It does not: the sentence only tells what has already happened, and the trough and the sign above the stall show the same without words.

## What the phone shows

Only the two texts on Easy and Normal change. The player who feeds still gets the same message on the own phone.

## Texts

**The hungry reindeer with the star, Easy and Normal** (Polish by Bartosz, English by Claude; the titles stay)

| Who    | Title PL / EN                    | Polish                                                                | English                                                                                |
| ------ | -------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Tiny   | Pod żłobem / Under the trough    | Same ogryzione marchewki! To jego ulubione jedzenie.                  | Nothing but nibbled carrots! They are its favorite food.                               |
| Others | Głodny renifer / Hungry reindeer | Co on lubi jeść? Resztki pod żłobem sprawdzi tylko Żółty, czyli Mały. | What does it like to eat? Only Yellow, Tiny, can check the leftovers under the trough. |

**The sentence on the TV** is made of the reindeer and the feed, for example „Dzwonek zjadł siano” (by Bartosz).

| Sign   | Polish         | English      |
| ------ | -------------- | ------------ |
| `star` | Gwiazda zjadła | The Star ate |
| `moon` | Księżyc zjadł  | The Moon ate |
| `bell` | Dzwonek zjadł  | The Bell ate |
| `nose` | Rudolf zjadł   | Rudolph ate  |

| Bucket              | Polish    | English     |
| ------------------- | --------- | ----------- |
| `hayBucket`         | siano     | hay         |
| `appleBucket`       | jabłka    | apples      |
| `carrotBucket`      | marchewki | carrots     |
| `acornBucket`       | żołędzie  | acorns      |
| `sugarBucket`       | cukier    | sugar       |
| `mossBucket`        | mech      | moss        |
| `gingerbreadBucket` | pierniki  | gingerbread |

No reindeer takes the gingerbread. It is in the table only so that no kind is missing when a room changes.

## System impact

- **Protocol**: no change. `tvView` already says which look of an item is in which object, and in which order (`items[].at` with `object` and `nth`). The TV compares two views to notice a feeding.
- **Game state (`GameState`)**: no change.
- **Rooms / content**: two texts in `content/rooms/reindeer-stable.json`. The texts for the TV are in `src/client/tv/strings.ts`, by sign and by look, so they are not tied to this one room.
- **New ADR needed?** No. No new dependency.

## Edge cases

- **2 and 6 players**: no difference. With 6 players more feedings can come at almost the same time (criterion 8).
- **Two players feed at the same moment**: the server takes them one after the other, so there are two sentences.
- **A player disappears after feeding**: the sentence and the trough stay. One who disappears with a bucket drops it, and this is no feeding.
- **One view brings two feedings** (after a lost connection): both get a sentence, in the order of the troughs' items (`nth`) within one reindeer.
- **Rudolph is fed and somebody leaves at once**: the card of the end covers the room, so the sentence goes away early. Accepted.
- **An elf stands in front of a trough**: it may cover a part of the feed, as it covers the trough today. It walks away sooner or later.
- **Items in other objects** (parcels on a shelf, presents): no sentence. Only an object with the look `reindeer` eats, and only a bucket is eaten.
- **S-49 brings other fonts**: the widths will change, so the test of criterion 14 must be measured again there.

## Open questions

Answered by Claude in night mode on 2026-12-20, to be confirmed by Bartosz (details in `docs/night-log/2026-12-20.md`):

- [x] **1. How long does the sentence stay?** 8 seconds. Long enough for somebody who is looking at the phone; later the trough tells the same.
- [x] **2. Is there a sentence after each of two buckets, or only when the reindeer is full?** After each one, because Bartosz asked for every feeding. For the same reason the feed is in the trough at once.
- [x] **3. Does the TV also tell about a feed that was refused?** No. It is not a feeding, and it would show everybody who made a mistake.
- [x] **4. Does Hard get the new clue, too?** No. Bartosz named Easy and Normal, and on Hard the clue should need some thinking. The TV sentence and the trough are the same on every level.
- [x] **5. Where is the sentence?** In the bottom right corner, where the TV already writes about pressure plates. The stalls are at the top, but a text there would cover the signs.
