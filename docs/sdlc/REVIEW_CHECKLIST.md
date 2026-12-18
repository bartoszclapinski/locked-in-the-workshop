# Checklista review

## Zgodność

- [ ] Każde kryterium akceptacji ze speca ma test i jest spełnione
- [ ] Nic poza zakresem speca (brak „przy okazji”)
- [ ] Plan odhaczony, odstępstwa opisane

## Architektura

- [ ] `src/shared/` bez importów z `server/`, `client/`, Node API, Phasera
- [ ] Reguły gry tylko w `reduce`/`viewFor*`, klienci nie liczą reguł
- [ ] `TvView` nie zawiera informacji prywatnych
- [ ] Nowe wiadomości opisane w `PROTOCOL.md` i walidowane na serwerze
- [ ] Pokoje w `content/rooms/`, nie w kodzie

## Jakość

- [ ] Testy sprawdzają zachowanie, nie implementację; żaden test nie jest pominięty
- [ ] Losowość przez seed, czas przez `tick` (testy deterministyczne)
- [ ] Obsługa zerwania połączenia telefonu i ponownego wejścia
- [ ] Brak martwego kodu, `console.log` tylko w loggerze serwera

## Gracz

- [ ] Teksty po polsku, krótkie, zrozumiałe dla 7‑latka
- [ ] Przyciski na telefonie min. 56 px, działają jednym kciukiem
- [ ] Elementy na TV czytelne z kanapy (tekst min. 24 px przy 1280×720)
- [ ] Komunikat „nie dla ciebie” mówi, kto może pomóc
