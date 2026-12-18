# Zamknięci w Warsztacie 🎄

Kooperacyjny escape room w warsztacie Mikołaja na święta. TV pokazuje izometryczny pokój,
a 2–6 osób steruje elfami z telefonów. Każdy telefon widzi coś innego, więc trzeba rozmawiać.

> Stan: **dokumentacja i konfiguracja gotowe, kodu gry jeszcze nie ma.** Pierwszy krok to historyjka S-01.

## Jak zacząć (pierwszy raz)

1. Zainstaluj Node 22+ (https://nodejs.org) i Git. Na Windows wystarczy instalator Node i Git for Windows.
2. Rozpakuj ten folder, wejdź do niego w terminalu i zainicjuj repozytorium:
   ```bash
   git init
   git add .
   git commit -m "chore: start projektu – dokumentacja i konfiguracja AI SDLC"
   npm install
   npm run check        # powinno być zielone (brak testów to jeszcze OK)
   npx playwright install chromium   # przeglądarka do testów E2E
   ```
3. Uruchom Claude Code w tym folderze: `claude`
4. Pierwsze polecenia w Claude Code:
   ```
   /status
   /spec S-01
   ```
   Potem kolejno: zatwierdzasz spec → `/plan 001` → zatwierdzasz plan → `/implement 001` → `/review 001`.

Opcjonalnie podłącz zdalne repo (GitHub), wtedy CI z `.github/workflows/ci.yml` sprawdzi każdy push.

## Jak to działa (AI SDLC)

```
Backlog ─► /spec ─🚦─► /plan ─🚦─► /implement ─► /review ─🚦─► /playtest ─🚦─► Done
```

🚦 = decyzja Bartosza. Szczegóły: [docs/sdlc/WORKFLOW.md](docs/sdlc/WORKFLOW.md).

| Komenda Claude Code | Co robi                                    |
| ------------------- | ------------------------------------------ |
| `/status`           | stan backlogu i następny krok              |
| `/spec S-NN`        | specyfikacja historyjki                    |
| `/plan NNN`         | plan techniczny (agent `architect`)        |
| `/implement NNN`    | implementacja z testami, krok po kroku     |
| `/review NNN`       | niezależne review (agent `reviewer`)       |
| `/playtest NNN`     | scenariusz testu z rodziną / zapis wyników |
| `/adr tytuł`        | nowa decyzja architektoniczna              |

## Mapa repozytorium

| Ścieżka                                                          | Co tam jest                                               |
| ---------------------------------------------------------------- | --------------------------------------------------------- |
| `CLAUDE.md`                                                      | instrukcje dla Claude Code (czytane automatycznie)        |
| `.claude/`                                                       | ustawienia, komendy (skills), agenci, hook formatowania   |
| `docs/product/`                                                  | wizja i GDD                                               |
| `docs/design/`                                                   | Twój projekt graficzny (otwórz `.dc.html` w przeglądarce) |
| `docs/architecture/`                                             | architektura, protokół, ADR                               |
| `docs/sdlc/`                                                     | proces, Definition of Done, checklista review             |
| `docs/backlog/`                                                  | backlog z kamieniami milowymi                             |
| `docs/specs/`, `docs/plans/`, `docs/reviews/`, `docs/playtests/` | artefakty kolejnych faz                                   |
| `src/shared/`                                                    | logika gry (czyste funkcje)                               |
| `src/server/`                                                    | serwer Node + WebSocket                                   |
| `src/client/tv/`, `src/client/phone/`                            | TV (Phaser 4) i telefon                                   |
| `content/rooms/`                                                 | pokoje w JSON                                             |
| `assets/`                                                        | grafika i dźwięk                                          |
| `tests/e2e/`                                                     | testy Playwright                                          |

## Wieczór z rodziną (gdy gra będzie gotowa)

1. Laptop i telefony w tym samym Wi‑Fi (nie w sieci gości). Laptop → HDMI → TV.
2. `npm run start` – otwórz adres `/tv/` na TV w pełnym ekranie (F11).
3. Telefony skanują QR z ekranu i wybierają elfy.
