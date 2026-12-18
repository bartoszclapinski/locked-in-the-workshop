---
name: adr
description: Zapisuje decyzję architektoniczną jako nowy ADR.
argument-hint: tytuł decyzji
disable-model-invocation: true
---

# /adr – nowa decyzja architektoniczna

Wejście: $ARGUMENTS

1. Przeczytaj `docs/architecture/adr/README.md` i istniejące ADR, żeby nie dublować decyzji.
2. Utwórz `docs/architecture/adr/NNNN-krotka-nazwa.md` z `TEMPLATE.md`. Status `Proposed`.
3. Opisz kontekst, co najmniej dwie opcje z plusami i minusami, decyzję i konsekwencje.
4. Dopisz wiersz do tabeli w `README.md`.
5. Poproś Bartosza o akceptację. Jeśli ADR zastępuje starszy, oznacz starszy `Superseded by NNNN`
   dopiero po akceptacji.
