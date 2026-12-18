---
name: implement
description: Implementuje zatwierdzony plan krok po kroku z TDD (faza 3 AI SDLC).
argument-hint: NNN (numer planu) [numer kroku]
disable-model-invocation: true
---

# /implement – implementacja według planu

Wejście: $ARGUMENTS

1. Otwórz `docs/plans/NNN-*.md`. Jeśli status nie jest `Approved` (albo `In progress`), zatrzymaj się.
2. Upewnij się, że jesteś na gałęzi `feat/NNN-nazwa` (utwórz ją z aktualnej `main`, jeśli nie istnieje).
   Drzewo robocze musi być czyste.
3. Ustaw w planie status `In progress`, w backlogu `In progress`.
4. Dla każdego nieodhaczonego kroku (albo tylko wskazanego):
   a. Napisz test opisany w kroku. Uruchom go – musi być czerwony z właściwego powodu.
   b. Napisz najprostszy kod, który go zazieleni. Potem refaktor.
   c. `npm run check` – wszystko zielone. Nie wyłączaj i nie pomijaj testów.
   d. Odhacz krok w planie, commit: `feat(NNN): <krok>` (lub `test`/`refactor`/`docs`).
5. Jeśli krok okazuje się zły lub brakuje decyzji – zatrzymaj się, opisz problem, zaproponuj zmianę planu i zapytaj.
6. Po ostatnim kroku: `npm run test:e2e` dla dotkniętych scenariuszy, plan `Done`, backlog `Review`.
7. Podsumuj: co zrobione, jakie testy, co sprawdzić ręcznie. Zaproponuj `/review NNN`.
   **Nie pushuj i nie merguj** bez wyraźnej prośby.
