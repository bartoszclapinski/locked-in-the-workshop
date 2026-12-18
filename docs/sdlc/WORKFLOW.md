# Proces pracy z AI (AI SDLC)

Ten projekt powstaje głównie z Claude Code. Proces pilnuje, żeby AI robiło to, o co chodzi Bartoszowi,
małymi i sprawdzalnymi krokami. Człowiek decyduje na bramkach (🚦), AI wykonuje resztę.

```
Backlog ─► /spec ─🚦─► /plan ─🚦─► /implement ─► /review ─🚦─► /playtest ─🚦─► Done
```

## Fazy

### 1. Backlog

`docs/backlog/BACKLOG.md` – uporządkowana lista historyjek (S‑NN) w kamieniach milowych.
Bartosz ustala kolejność. AI może proponować nowe pozycje, ale ich nie dopisuje bez zgody.

### 2. Specyfikacja – `/spec S-NN`

- Wynik: `docs/specs/NNN-nazwa.md` z szablonu `docs/specs/TEMPLATE.md`.
- Zawiera: cel z perspektywy gracza, zakres i poza zakresem, kryteria akceptacji (Given/When/Then),
  co widzi TV, co widzi każdy telefon, wpływ na protokół i pokoje, otwarte pytania.
- AI zadaje pytania, zamiast zgadywać. Kryteria muszą dać się sprawdzić testem lub w playteście.
- 🚦 **Bramka 1:** Bartosz zmienia status na `Approved` (albo pisze „zatwierdzam spec”).

### 3. Plan – `/plan NNN`

- Wynik: `docs/plans/NNN-nazwa.md` z szablonu `docs/plans/TEMPLATE.md` (agent `architect`).
- Zawiera: pliki do zmiany, kroki po 15–60 minut pracy, testy dla każdego kroku, ryzyka, czy potrzebny ADR.
- Każdy krok kończy się zielonym `npm run check` i commitem.
- 🚦 **Bramka 2:** Bartosz zatwierdza plan.

### 4. Implementacja – `/implement NNN`

- Gałąź `feat/NNN-nazwa`. Krok po kroku według planu, test przed kodem (czerwony → zielony → refaktor).
- Po każdym kroku: odhacz w planie, `npm run check`, commit `feat(NNN): …`.
- Odstępstwo od planu = stop, aktualizacja planu, pytanie do Bartosza.

### 5. Review – `/review NNN`

- Agent `reviewer` (bez prawa edycji) porównuje zmiany ze specem i planem, sprawdza checklistę
  `docs/sdlc/REVIEW_CHECKLIST.md` i zapisuje `docs/reviews/NNN-nazwa.md`.
- Usterki „blokujące” naprawia `/implement`, potem ponowne review.
- 🚦 **Bramka 3:** Bartosz czyta raport i decyduje o merge (merge robi on albo AI na jego wyraźną prośbę).

### 6. Playtest – `/playtest NNN`

- AI przygotowuje scenariusz z kryteriów akceptacji: `docs/playtests/NNN-RRRR-MM-DD.md`.
- Gra na prawdziwym TV z prawdziwymi telefonami (najlepiej z dzieckiem). Uwagi wracają do backlogu jako nowe S‑NN.
- 🚦 **Bramka 4:** Bartosz uznaje funkcję za skończoną.

## Definition of Ready (spec może iść do planu)

- [ ] Cel i kryteria akceptacji są jasne i testowalne
- [ ] Wiadomo, co widzi TV i co widzi każdy telefon
- [ ] Otwarte pytania rozstrzygnięte albo świadomie odłożone
- [ ] Status `Approved`

## Definition of Done

- [ ] Wszystkie kryteria akceptacji spełnione i pokryte testami (jednostkowe, przejście pokoju, E2E gdy UI)
- [ ] `npm run check` zielone, `npm run test:e2e` zielone dla dotkniętych scenariuszy
- [ ] Review bez usterek blokujących
- [ ] Dokumentacja zaktualizowana (GDD, PROTOCOL, ADR – jeśli dotyczy)
- [ ] Sprawdzone na prawdziwym TV i co najmniej dwóch telefonach (Android i iPhone, jeśli są w domu)
- [ ] Backlog zaktualizowany (status, link do speca/planu/review)

## Role

| Kto                        | Robi                                                                    |
| -------------------------- | ----------------------------------------------------------------------- |
| Bartosz                    | właściciel produktu: kolejność backlogu, bramki, playtesty, merge       |
| Claude Code (sesja główna) | spec, plan, implementacja, aktualizacja dokumentów                      |
| agent `architect`          | plan techniczny, ADR, pilnowanie granic modułów                         |
| agent `reviewer`           | niezależne review zmian względem speca                                  |
| agent `test-writer`        | testy jednostkowe, przejścia pokoi, scenariusze E2E                     |
| agent `puzzle-designer`    | projekt zagadek i plików pokoi, balans trudności, czytelność dla dzieci |

## Numeracja i nazwy

- Historyjka: `S-NN` w backlogu. Spec/plan/review: ten sam numer trzycyfrowy, np. `007-lupa-i-panele`.
- Gałąź: `feat/007-lupa-i-panele`. Commity: `feat(007): …`, `test(007): …`.

## Praca równoległa

Jedna historyjka = jedna sesja Claude Code = jedna gałąź. Dwie sesje naraz tylko przy historyjkach,
które nie dotykają tych samych modułów (np. grafika TV i protokół). Można użyć `git worktree`.
