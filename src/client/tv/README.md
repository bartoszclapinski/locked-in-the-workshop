# src/client/tv

The TV screen in Phaser 4. Scenes: Lobby (QR), Room, Room complete, Map of the factory, Ending.
It only renders the messages from the server. Design: `docs/design/`. After S-40: the lobby with elves and the chosen level under the hint, the map between rooms and the rooms of the adventure,
in which the elves walk among the furniture and push the crate, with a magnifier above those whose players are looking at a close-up, the safe and the door open, pressure plates shine, items lie on the floor, above the elves and on the furniture, the troughs show what was eaten and a gold sentence says who has just been fed, a card shows the time of the room and the total, and after the last room the sleigh flies off over the texts of the ending.

- `lobbyView.ts` and `roomView.ts` decide what is shown, `LobbyScene.ts` and `RoomScene.ts` draw it (common parts in `sceneParts.ts`).
- `roomShapes.ts` turns a room into polygons and `stripLayout.ts` places the players in the strip under it. Neither needs Phaser, so
  both have unit tests.
- `objectShapes.ts` (with `isoBox.ts`) has the shapes of every look. Things on the walls and on the floor are drawn once with the empty room. Standing ones are cut into one piece for every tile, so
  `RoomScene` can sort them together with the elves (`inDrawingOrder`); one key for a whole table would be wrong at one of its ends. Cut objects have no outline.
  The next piece is drawn later and covers what sticks out of the one before it, so the toys of the `shelf` stay in the left part of their piece. `roomPictures.test.ts` checks that the bigger rooms fit the screen.
  Shapes are drawn once for a room, and again when something opens or a reindeer gets a bucket (`sameFurniture`); `safe`, `door`, `bed`, `reindeer`, `boiler` and `valve` have an open shape. A pushed object only gets another position: `pieceTile` says on which tile every piece is.
- `reindeerShapes.ts` draws a reindeer in its stall with the sign above it. The head and the sign are whole in the second piece, and the posts are low there, so the next stall does not cover them.
  In the trough is what it has eaten: `feedHeap` of `bucketShapes.ts`, one heap for each of the two pieces, so one kind fills both and two kinds lie side by side.
- **Feedings.** `eaten.ts` says what a reindeer has eaten, for the trough and for the sentences. `feedings.ts` compares the last two views of the same room, and keeps every new bucket for 8 seconds, at most 3. After any other change (a loaded page, another room, the end) there is none; after a lost connection everything eaten since comes at once.
  They are in `TvModel.feedings`, without texts, so another language does not change their time. `feedLines.ts` makes the sentences, and one timer in `main.ts` ends them.
- `boilerShapes.ts` draws the boiler and the valves, and `signShapes.ts` the round plates with signs, also those of the reindeer. An elf in front of a valve never covers its sign.
- **The dark.** `darkness.ts` makes one layer of rings around the point (0, 0), big enough for the whole screen wherever the light is. `RoomScene` draws it once and then only moves it with the lantern, over the floor and the walls. What stands or hangs is not under it: `brightness` gives it an alpha by its tile, so the head of the elf with the lantern is never cut off.
  Elves in the dark are a cap and two eyes (`elfInDarkShapes`), by the tiles of the view and not of the slide, so the TV and the phone agree. When the room is no longer dark, the layer fades for a second and is destroyed. The order from the bottom: `empty`, `darkness`, `flat`, `plates`, `standing`, `lines`, `texts`. The lantern is in `lanternShapes.ts`.
- `plateShapes.ts` draws the pressure plates flat on the floor: under all standing objects and elves, over the empty room. `RoomScene` draws them again only when a plate changes (`samePlates`).
  `plateLines.ts` makes the lines „Płyty 1 / 2”, „Trzymajcie 3 s” and „Wejdźcie razem”, and `plateLinesLayout.ts` places them above the strip on the right, beside the floor of even a 16×12 room. There is place for two groups. The sentences about feedings are in the same column and container (`lines`), above them, on gold pills; their letters are not bold, or three of them would cover the edge of the floor of the stable. The seconds come from the server; the TV counts nothing itself.
- `itemShapes.ts` has the shapes of the items (the buckets of feed are in `bucketShapes.ts`) and says where they are drawn. A carried one is in the picture of its elf (`drawElf.ts`), so it slides with it; with a label it has a „?” (but not the lantern), and the magnifier then stands on its left: on the right the `shelf` would cut it off. The others are pictures of their own, sorted by their tile: furniture, then items, then elves (`inStandingOrder`).
  An item has no id here: `RoomScene` knows it by its number in the list, and draws it again only when `itemKey` changes or furniture covers it.
- `coveredItems.ts` finds the items on the floor of which furniture leaves less than 40% in sight. Such an item is drawn over the furniture, half transparent and with a light outline, under the elves in front. `RoomScene` asks again only when an item or furniture has moved (`sameItems`). `content/rooms/itemsInSight.test.ts` checks every free tile of every room with items.
- `slide.ts` says where every elf and every object is at a given moment: it slides to its new tile for 130 ms. `RoomScene` moves the pictures in every frame, but draws
  the texts again only when they change (`sameTexts`), because making text textures would be seen as a jerk.
  `roomSlides.ts` has the slides of one room: in another room everything stands on its tile at once, although the elves and some ids are the same.
- "Room complete" is a dark layer with a card over the room, not another scene. `doneView.ts` makes its texts (`RoomView.done`) and `doneLayout.ts` places them; a title that is too long gets smaller. The same card says „Koniec przygody” after the last of many rooms; the line with the total is there from the second room on.
- The ending of the story is a scene of its own, because it covers everything. `endingView.ts` makes its texts (only when the server sends an `ending`), `endingLayout.ts` places them under the picture, `endingShapes.ts` has the sky, the roofs and the sleigh, and `endingFlight.ts` says where the sleigh is at a given moment.
  `EndingScene.ts` draws the sky and the sleigh once; for 8 seconds only the sleigh gets a new position, and then nothing moves. Another language or size draws the texts again, but does not start the flight again; a reloaded page does.
- `drawElf.ts` draws an elf and the magnifier above it in one picture, so both slide and are sorted together. `RoomScene` draws it again when `looking` or the carried item changes.
- The map between rooms: `factoryView.ts` makes its texts, `factoryLayout.ts` places the house, the rooms and the elves, `factoryWalk.ts` says where the elves are at a given moment, and `FactoryScene.ts` draws it. No position depends on the language. The factory is drawn once (`sameFactory`);
  in every frame only the group of elves with the arrow gets a new position. `walkAfter` keeps the walk going when a new view of the same map comes. The server ends it by sending a room. `testFactory.ts` has maps and measured widths of names for the tests.
- `secondLine.ts` gives the text under a name: the skill, or „Drzemie…” for an absent player, whose tile or pill is also dimmed (`NAPPING_ALPHA`). An absent
  elf has no tile, so it has no slide and no picture.
- `mirror.ts` copies every screen into hidden DOM for tests and screen readers. It shows the tile from the server at once, without the slide. `data-dark` is there only while the room is dark; the objects in the dark are in the mirror, too.
- `L` (`languageKey.ts`) switches the language on every screen of the TV; texts are in `strings.ts`.

- `screen.ts` is the size of the layout (1280×720), `pictureSize.ts` the size of the drawing, which follows the screen up to Full HD; the browser enlarges it on a 4K screen. Write positions in pixels of the layout: `fitCamera` enlarges them by `pictureScale`.
  Anything that becomes a texture must be made for this scale, as `addText` does with `resolution`. Each scene remembers its `drawnScale` and draws its textures again when the scale changes.
- `/tv/?picture=2160` allows a drawing up to 4K, for a strong graphics card. `?picture=720` is the old, enlarged picture, for a slow computer and for comparing. Any other value gives the normal limit, `1080`.

A scene is created again every time it opens, so `create()` must reset its fields and make textures only once (`createTexture`).
