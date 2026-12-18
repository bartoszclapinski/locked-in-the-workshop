---
name: plan
description: Tworzy plan techniczny dla zatwierdzonej specyfikacji (faza 2 AI SDLC).
argument-hint: NNN (numer specyfikacji)
disable-model-invocation: true
---

# /plan – plan techniczny

Wejście: $ARGUMENTS

1. Otwórz `docs/specs/$ARGUMENTS-*.md`. Jeśli status nie jest `Approved`, zatrzymaj się i poproś o zatwierdzenie.
2. Przeczytaj `CLAUDE.md`, `docs/architecture/ARCHITECTURE.md`, `docs/architecture/PROTOCOL.md` i obecny kod w dotkniętych modułach.
3. Zleć agentowi `architect` przygotowanie planu według `docs/plans/TEMPLATE.md`. Przekaż mu ścieżkę speca.
4. Sprawdź plan:
   - kroki po 15–60 minut, każdy z konkretnym testem i kończący się zielonym `npm run check`,
   - kolejność: logika w `src/shared/` z testami → serwer/protokół → klienci → E2E → dokumenty,
   - granice modułów z `CLAUDE.md` zachowane,
   - jeśli zmienia architekturę lub dodaje zależność – krok „ADR” na początku.
5. Zapisz `docs/plans/NNN-nazwa.md` (status `Draft`), zaktualizuj backlog (status `Plan`).
6. Podsumuj plan w 5–8 punktach i poproś o zatwierdzenie. **Nie pisz kodu.**
