---
name: review
description: Niezależne review zmian względem specyfikacji i planu (faza 4 AI SDLC).
argument-hint: NNN
disable-model-invocation: true
---

# /review – review zmian

Wejście: $ARGUMENTS

1. Ustal gałąź `feat/NNN-*` i diff względem `main` (`git diff main...HEAD`).
2. Zleć agentowi `reviewer`: ścieżki speca, planu, diff i `docs/sdlc/REVIEW_CHECKLIST.md`.
   Reviewer niczego nie edytuje.
3. Zapisz raport do `docs/reviews/NNN-nazwa.md`:
   - Werdykt: ✅ gotowe / ⚠️ poprawki / ❌ blokujące
   - Kryteria akceptacji: tabela kryterium → test → spełnione?
   - Usterki blokujące (plik:linia, dlaczego, jak naprawić)
   - Sugestie (nieblokujące)
4. Uruchom `npm run check` i odnotuj wynik w raporcie.
5. Pokaż Bartoszowi werdykt i listę blokujących. Jeśli są – zaproponuj `/implement NNN` do poprawek.
