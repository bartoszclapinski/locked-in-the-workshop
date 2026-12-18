# src/client/tv

The TV screen in Phaser 4. Scenes: Lobby (QR), Room, Room complete, Route to the sleigh, Finale.
It only renders the `TvView` from the server. Design: `docs/design/`. After S-02: the lobby.
`lobbyView.ts` decides what is shown, `LobbyScene.ts` draws it and `mirror.ts` copies it into hidden DOM for tests and
screen readers. `L` (`languageKey.ts`) switches the language on every screen of the TV; texts are in `strings.ts`. The room comes with S-04.
