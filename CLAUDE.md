# CLAUDE.md – Zamknięci w Warsztacie

Instrukcje dla Claude Code w tym repozytorium. Czytaj je na początku każdej sesji.

## Czym jest projekt

Rodzinna, kooperacyjna gra typu escape room na święta. Telewizor pokazuje warsztat Mikołaja
w rzucie izometrycznym, a 2–6 graczy steruje elfami telefonami (krzyżak, Akcja, Lupa).
Każdy telefon pokazuje prywatne informacje, więc gracze muszą ze sobą rozmawiać.
Gracze to rodzina z dziećmi, gra działa w domu, na laptopie podłączonym do TV.

- Wizja i zasady: `docs/product/VISION.md`, `docs/product/GDD.md`
- Projekt graficzny (źródło prawdy o wyglądzie): `docs/design/` – patrz `docs/design/README.md`
- Architektura: `docs/architecture/ARCHITECTURE.md`, protokół: `docs/architecture/PROTOCOL.md`
- Decyzje: `docs/architecture/adr/`
- Backlog: `docs/backlog/BACKLOG.md`

## Proces pracy (AI SDLC) – OBOWIĄZKOWY

Pełny opis: `docs/sdlc/WORKFLOW.md`. Skrót:

1. **Spec** (`/spec`) → `docs/specs/NNN-nazwa.md`. Bartosz zatwierdza (status `Approved`).
2. **Plan** (`/plan`) → `docs/plans/NNN-nazwa.md`. Bartosz zatwierdza.
3. **Implementacja** (`/implement`) – tylko według zatwierdzonego planu, na gałęzi `feat/NNN-nazwa`, test najpierw.
4. **Review** (`/review`) → `docs/reviews/NNN-nazwa.md` (agent `reviewer`).
5. **Playtest** (`/playtest`) → `docs/playtests/` – gra na prawdziwym TV i telefonach.
6. **Done** – spełniona Definition of Done z `docs/sdlc/WORKFLOW.md`, wpis w backlogu zaktualizowany.

Zasady twarde:

- **Nie pisz kodu gry bez zatwierdzonej specyfikacji i planu.** Jeśli prośba nie ma speca,
  zaproponuj `/spec` zamiast zgadywać.
- Nie zmieniaj zakresu po cichu. Jeśli plan okaże się zły, zatrzymaj się, zaktualizuj plan i zapytaj.
- Decyzja architektoniczna (nowa biblioteka, zmiana protokołu, zmiana struktury) = nowy ADR (`/adr`).
- Nie pushuj, nie merguj i nie publikuj niczego bez wyraźnej prośby Bartosza.
- Po każdym kroku planu: odhacz go w pliku planu i zrób mały commit.

## Stack

- TypeScript (strict), Node 22+, npm
- TV: Phaser 4 (renderowanie izometryczne), budowane przez Vite
- Telefon: zwykły TypeScript + DOM/CSS (bez frameworka), budowany przez Vite
- Serwer: Node + `ws` (WebSocket), uruchamiany przez `tsx`, trzyma stan gry
- Testy: Vitest (logika), Playwright (E2E: TV + kilka telefonów)
- Lint/format: ESLint (typescript-eslint) + Prettier

## Komendy

```bash
npm install          # instalacja
npm run dev          # serwer + Vite w trybie dev (TV: /tv/, telefon: /phone/)
npm run test         # testy jednostkowe (Vitest)
npm run test:e2e     # testy E2E (Playwright)
npm run typecheck    # tsc --noEmit
npm run lint         # ESLint
npm run check        # lint + typecheck + test – uruchom przed każdym commitem
npm run start        # tryb „wieczór z rodziną”: build + serwer w sieci domowej
```

## Architektura w trzech zdaniach

Serwer jest jedynym źródłem prawdy: trzyma `GameState` i przyjmuje akcje od telefonów.
Cała logika gry to czyste funkcje w `src/shared/` (`reduce(state, action)` i `viewFor(state, playerId)`),
więc testuje się ją bez sieci i bez Phasera. TV i telefony tylko wyświetlają widoki, które dostają od serwera.

```
src/shared/        czysta logika: siatka, izometria, pokoje, zagadki, protokół (typy)  ← bez I/O
src/server/        HTTP + WebSocket, sesje, lobby, zapis stanu                         ← używa shared
src/client/tv/     Phaser 4: sceny Lobby, Pokój, Trasa, Finał                          ← tylko renderuje
src/client/phone/  ekrany telefonu: dołącz, wybór elfa, pad, lupa, klawiatura, dźwignia
content/rooms/     pokoje jako JSON (kafelki, obiekty, warunki, skutki)
assets/            grafika i dźwięk
tests/e2e/         Playwright
```

## Konwencje kodu

- Identyfikatory w kodzie po angielsku, teksty dla graczy po polsku (w plikach `content/` i `src/client/**/strings.ts`).
- `src/shared/` nie importuje niczego z `server/`, `client/`, Node API ani Phasera. Pilnuj tego.
- Stan jest niemutowalny: `reduce` zwraca nowy obiekt. Losowość tylko przez przekazany seed (testowalność).
- Każda wiadomość sieciowa ma typ w `src/shared/protocol.ts` i jest walidowana na serwerze.
- Nowa zagadka = dane w JSON + ewentualnie nowy typ efektu/warunku w `src/shared/rooms/`. Nie hardkoduj pokoi w kodzie.
- Pliki małe i z jedną odpowiedzialnością. Bez martwego kodu i zakomentowanych bloków.
- Commity: Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `refactor:`, `chore:`), z numerem speca, np. `feat(007): lupa pokazuje kartkę`.

## Testy

- Logika w `src/shared/` – testy jednostkowe obok pliku (`*.test.ts`), pisane przed kodem.
- Każda zagadka ma test „przejścia”: sekwencja akcji od startu pokoju do jego ukończenia.
- Zmiana protokołu lub serwera – test integracyjny z prawdziwym WebSocketem.
- Funkcja widoczna dla gracza – scenariusz Playwright (1 TV + co najmniej 2 telefony).
- Nigdy nie wyłączaj ani nie pomijaj testu, żeby było zielono.

## Wygląd

Wygląd bierz z `docs/design/` (otwórz pliki `.dc.html` w przeglądarce). Kolory, fonty (Fredoka, Rubik),
układ ekranów telefonu i TV są tam. TV projektowany na 1280×720 i skalowany do 1080p.
Kafelek 72 px w małych pokojach, 44 px na dużej mapie 30×20.

## Czego nie robić

- Nie dodawaj frameworków (React, Vue itp.) ani silnika fizyki – ruch jest po kratkach.
- Nie zakładaj internetu podczas gry – wszystko działa w domowym Wi‑Fi.
- Nie przechowuj danych osobowych; imiona graczy żyją tylko w pamięci serwera i w `saves/`.
