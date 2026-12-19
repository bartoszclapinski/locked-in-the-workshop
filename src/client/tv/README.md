# src/client/tv

The TV screen in Phaser 4. Scenes: Lobby (QR), Room, Room complete, Route to the sleigh, Finale.
It only renders the `TvView` from the server. Design: `docs/design/`. After S-03: the lobby with elves and a temporary
start screen. `lobbyView.ts` and `startView.ts` decide what is shown, `LobbyScene.ts` and `StartScene.ts` draw it (common parts in
`sceneParts.ts`) and `mirror.ts` copies it into hidden DOM for tests and
screen readers. `L` (`languageKey.ts`) switches the language on every screen of the TV; texts are in `strings.ts`. The room (S-04) replaces the start screen.
A scene is created again every time it opens, so `create()` must reset its fields and make textures only once (`createTexture`).
