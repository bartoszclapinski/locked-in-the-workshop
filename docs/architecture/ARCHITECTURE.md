# Architektura

## Kontekst

```
   ┌──────────── domowe Wi‑Fi ────────────┐
   │                                      │
 Telefony (przeglądarka)          Laptop ──HDMI──► TV
 /phone/  ◄──WebSocket──►  Serwer Node (port 3000)
                           │  serwuje /tv/ i /phone/
                           │  trzyma GameState
                           └► saves/*.json (zapis stanu)
 TV = przeglądarka na laptopie, pełny ekran, /tv/
```

Telefony skanują QR z TV (adres `http://<IP-laptopa>:3000/phone/?room=MROZ`), nic nie instalują.

## Zasada główna: serwer autorytatywny, logika w czystych funkcjach

```ts
// src/shared/game.ts (szkic kontraktu, nie implementacja)
reduce(state: GameState, action: PlayerAction, ctx: { now: number; rng: Rng }): GameState
viewForTv(state: GameState): TvView          // to, co wolno pokazać wszystkim
viewForPlayer(state: GameState, id: PlayerId): PhoneView  // prywatne: lupa, cyfry, wskazówki
```

- Serwer: odbiera wiadomość → waliduje → `reduce` → wysyła nowy `TvView` do TV i `PhoneView` do każdego telefonu.
- Klient nigdy nie liczy reguł gry. Dzięki temu prywatne informacje nie wyciekają (telefon dostaje tylko swój widok).
- Czas (timery, płyty „3 sekundy”, podpowiedzi) to akcje `tick` generowane przez serwer, np. co 250 ms.

## Moduły

| Moduł                 | Odpowiedzialność                                                   | Może importować        |
| --------------------- | ------------------------------------------------------------------ | ---------------------- |
| `src/shared/grid`     | współrzędne kratek, kierunki, kolizje                              | –                      |
| `src/shared/iso`      | rzut izometryczny (kratka ↔ piksel), sortowanie po głębokości      | grid                   |
| `src/shared/rooms`    | schemat pokoju (JSON), ładowanie, warunki i efekty                 | grid                   |
| `src/shared/puzzles`  | typy zagadek (płyty, sejf, waga…) jako reguły                      | rooms                  |
| `src/shared/game`     | `GameState`, `reduce`, `viewFor*`, poziomy trudności               | wszystkie shared       |
| `src/shared/protocol` | typy wiadomości + walidacja                                        | game (typy)            |
| `src/server`          | HTTP (statyczne pliki), WebSocket, sesje, lobby, kod pokoju, zapis | shared, `ws`           |
| `src/client/tv`       | Phaser 4: sceny, kafelki, elfy, HUD, QR                            | shared (iso, protocol) |
| `src/client/phone`    | ekrany DOM telefonu, wysyłanie akcji, reconnect                    | shared (protocol)      |

## Pokoje jako dane

`content/rooms/<id>.json` opisuje: wymiary, kafelki (podłoga/ściany), obiekty (pozycja, sprite, czy blokuje,
kto może z nimi działać), warunki (`allOf`, `playerOnTile`, `hasItem`, `skill`…) i efekty (`showPrivate`,
`moveObject`, `unlock`, `giveItem`, `setFlag`…). Nowy pokój = nowy JSON + grafika. Schemat ustala spec silnika pokoi.

## Izometria

- Kafelek romb 2:1 (szerokość = 2 × wysokość). Kafelek 72 px (małe pokoje) lub 44 px (mapa 30×20).
- `screenX = (x - y) * tileW/2`, `screenY = (x + y) * tileH/2`; głębokość = `x + y` (+ warstwa).
- Krzyżak obrócony o 45° mapuje się 1:1 na osie siatki (↗ = −y, ↘ = +x, ↙ = +y, ↖ = −x – do potwierdzenia w specu ruchu).

## Sieć

- Jeden WebSocket na klienta: `/ws?role=tv|phone&room=MROZ`.
- Telefon dostaje `sessionToken` (localStorage) i po zerwaniu wraca do tego samego elfa.
- Komunikaty JSON, opisane w `PROTOCOL.md`. Pełne widoki (snapshoty) zamiast różnic – stan jest mały.

## Uruchamianie

- Dev: `npm run dev` – Vite (hot reload klientów, proxy `/ws` do serwera) + `tsx watch` serwera.
- Rodzinny wieczór: `npm run start` – build klientów do `dist/`, serwer serwuje `dist/` i WebSocket na `0.0.0.0:3000`,
  wypisuje adres IP i otwiera `/tv/`. Przeglądarka na TV w trybie pełnoekranowym (F11).

## Zapis stanu

Po każdej zmianie postępu serwer zapisuje `saves/<kod>.json` (stan bez sesji sieciowych). Po restarcie
gospodarz może wznowić grę. Zapis nie zawiera nic poza imionami podanymi w lobby.
