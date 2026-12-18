---
name: spec
description: Tworzy specyfikację funkcji z backlogu (faza 1 AI SDLC). Użyj, gdy Bartosz chce zacząć nową historyjkę S-NN albo opisuje nową funkcję gry.
argument-hint: S-NN lub krótki opis funkcji
disable-model-invocation: true
---

# /spec – specyfikacja funkcji

Wejście: $ARGUMENTS

1. Przeczytaj `docs/sdlc/WORKFLOW.md`, `docs/backlog/BACKLOG.md`, `docs/product/GDD.md`
   i odpowiednie pliki w `docs/design/` (wyciągnij tekst z HTML, jeśli trzeba).
2. Znajdź historyjkę w backlogu. Jeśli jej nie ma, zaproponuj wpis i zapytaj, czy dodać – nie dopisuj sam.
3. Ustal numer: kolejny wolny `NNN` w `docs/specs/`. Nazwa pliku: `NNN-krotka-nazwa.md` (bez polskich znaków).
4. Wypełnij `docs/specs/TEMPLATE.md`:
   - cel z perspektywy gracza (dziecko, rodzic, gospodarz),
   - kryteria akceptacji Given/When/Then, każde sprawdzalne testem lub w playteście,
   - osobno: co widzi TV, co widzi telefon (prywatne informacje!),
   - wpływ na protokół, `GameState`, pokoje, czy potrzebny ADR,
   - przypadki brzegowe (2 vs 6 graczy, zerwanie połączenia, dwa telefony naraz).
5. Nie zgaduj w sprawach projektu gry. Wpisz wątpliwości do „Otwarte pytania” i zadaj je Bartoszowi
   (maksymalnie 5, najważniejsze najpierw, z proponowaną odpowiedzią).
6. Status zostaw `Draft`. Zaktualizuj backlog: status `Spec` i link do pliku.
7. Zakończ krótkim podsumowaniem i prośbą o zatwierdzenie. **Nie pisz planu ani kodu.**
