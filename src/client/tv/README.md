# src/client/tv

The TV screen in Phaser 4. Scenes: Lobby (QR), Room, Room complete, Route to the sleigh, Finale.
It only renders the messages from the server. Design: `docs/design/`. After S-06: the lobby with elves and an empty room in
which the elves walk.

- `lobbyView.ts` and `roomView.ts` decide what is shown, `LobbyScene.ts` and `RoomScene.ts` draw it (common parts in `sceneParts.ts`).
- `roomShapes.ts` turns a room into polygons and `stripLayout.ts` places the players in the strip under it. Neither needs Phaser, so
  both have unit tests.
- `slide.ts` says where every elf is at a given moment: it slides to its new tile for 130 ms. `RoomScene` moves the pictures in every frame, but draws
  the texts again only when they change (`sameTexts`), because making text textures would be seen as a jerk.
- `secondLine.ts` gives the text under a name: the skill, or „Drzemie…” for an absent player, whose tile or pill is also dimmed (`NAPPING_ALPHA`). An absent
  elf has no tile, so it has no slide and no picture.
- `mirror.ts` copies every screen into hidden DOM for tests and screen readers. It shows the tile from the server at once, without the slide.
- `L` (`languageKey.ts`) switches the language on every screen of the TV; texts are in `strings.ts`.

A scene is created again every time it opens, so `create()` must reset its fields and make textures only once (`createTexture`).
