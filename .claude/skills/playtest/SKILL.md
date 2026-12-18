---
name: playtest
description: Przygotowuje scenariusz playtestu na prawdziwym TV i telefonach albo zapisuje jego wyniki (faza 5 AI SDLC).
argument-hint: NNN [notatki z gry]
disable-model-invocation: true
---

# /playtest – test z rodziną

Wejście: $ARGUMENTS

Jeśli nie ma notatek z gry:

1. Na podstawie kryteriów akceptacji speca NNN przygotuj `docs/playtests/NNN-RRRR-MM-DD.md` z szablonu.
2. Dopisz krótką instrukcję uruchomienia (`npm run start`, adres, QR) i listę rzeczy do obserwowania
   (gdzie gracze się gubią, kto się nudzi, czy dzieci rozumieją teksty).

Jeśli Bartosz podał notatki:

1. Uzupełnij obserwacje i werdykt w pliku playtestu.
2. Każdy problem zamień na propozycję historyjki do backlogu (pokaż listę, dopisz po zgodzie).
3. Jeśli werdykt „Gotowe” i DoD spełnione – ustaw backlog na `Done`.
