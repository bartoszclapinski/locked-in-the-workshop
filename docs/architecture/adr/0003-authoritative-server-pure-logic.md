# 0003. Serwer autorytatywny, logika jako czyste funkcje

- Status: Accepted
- Data: 2026-12-18

## Kontekst

Każdy telefon widzi inne informacje. Gdyby logika była na TV lub telefonach, prywatne dane trafiałyby do wszystkich.
Potrzebny jest też zapis stanu i łatwe testy (dużo pracy wykonuje AI, więc testy są siatką bezpieczeństwa).

## Decyzja

Stan gry trzyma serwer. Reguły to czyste funkcje w `src/shared/`: `reduce(state, action, ctx)`,
`viewForTv(state)`, `viewForPlayer(state, id)`. Losowość przez seed, czas przez akcje `tick`.

## Konsekwencje

Logikę testujemy bez sieci i bez Phasera, łącznie z pełnym przejściem pokoju. Klienci są „głupi”.
Zapis stanu to serializacja `GameState` do JSON.
