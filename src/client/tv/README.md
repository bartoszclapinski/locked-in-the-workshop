# src/client/tv

The TV screen in Phaser 4. Scenes: Lobby (QR), Room, Room complete, Route to the sleigh, Finale.
It only renders the messages from the server. Design: `docs/design/`. After S-04: the lobby with elves and an empty room with the
elves on their tiles.

- `lobbyView.ts` and `roomView.ts` decide what is shown, `LobbyScene.ts` and `RoomScene.ts` draw it (common parts in `sceneParts.ts`).
- `roomShapes.ts` turns a room into polygons and `stripLayout.ts` places the players in the strip under it. Neither needs Phaser, so
  both have unit tests.
- `mirror.ts` copies every screen into hidden DOM for tests and screen readers.
- `L` (`languageKey.ts`) switches the language on every screen of the TV; texts are in `strings.ts`.

A scene is created again every time it opens, so `create()` must reset its fields and make textures only once (`createTexture`).
