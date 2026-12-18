# Protokół TV ↔ serwer ↔ telefon (wersja 0, szkic)

Wszystkie wiadomości to JSON `{ "t": "<typ>", ...pola }`. Typy żyją w `src/shared/protocol.ts`;
serwer waliduje każdą wiadomość przychodzącą i odrzuca nieznane. Zmiana protokołu = aktualizacja tego pliku + ADR,
jeśli zmienia zasady.

## Telefon → serwer

| t            | pola                            | kiedy                                     |
| ------------ | ------------------------------- | ----------------------------------------- |
| `join`       | `room`, `name`, `sessionToken?` | wejście / powrót po zerwaniu              |
| `chooseElf`  | `elf`                           | ekran wyboru elfa                         |
| `ready`      | –                               | gotowość w lobby                          |
| `start`      | `difficulty?`                   | tylko gospodarz                           |
| `move`       | `dir: "ne"\|"se"\|"sw"\|"nw"`   | krzyżak                                   |
| `action`     | –                               | przycisk Akcja                            |
| `inspect`    | –                               | przycisk Lupa                             |
| `closePanel` | –                               | zamknięcie zbliżenia                      |
| `keypad`     | `digits: string`                | sejf / zamek                              |
| `hold`       | `down: boolean`                 | dźwignia w finale, płyty z przytrzymaniem |

## Serwer → telefon

| t           | pola                                                                                                                            |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `welcome`   | `playerId`, `sessionToken`, `isHost`                                                                                            |
| `phoneView` | pełny `PhoneView`: ekran (`lobby`/`chooseElf`/`pad`/`keypad`/`lever`/`done`), elf, „Obok ciebie”, otwarty panel prywatny, toast |
| `error`     | `code`, `message` (po polsku, dla gracza)                                                                                       |

## Serwer → TV

| t           | pola                                                                                                               |
| ----------- | ------------------------------------------------------------------------------------------------------------------ |
| `tvView`    | pełny `TvView`: scena (`lobby`/`room`/`roomDone`/`route`/`finale`), pokój, pozycje elfów, obiekty, HUD, podpowiedź |
| `lobbyInfo` | `room`, `joinUrl`, lista graczy                                                                                    |

## Zasady

- Snapshoty, nie różnice. Serwer wysyła widok po każdej zmianie stanu i co najmniej raz na sekundę przy aktywnym timerze.
- `TvView` nigdy nie zawiera informacji prywatnych (treść kartek, cyfry z etykiet, wagi paczek).
- Każda wiadomość ma pole `v` (wersja protokołu) od pierwszej implementacji.
