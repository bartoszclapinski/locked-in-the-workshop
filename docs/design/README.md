# Projekt graficzny (źródło prawdy o wyglądzie)

Kopie projektu „Projekt gry – design”. **Nie edytuj tych plików** – są zablokowane w `.claude/settings.json`.
Zmiany wyglądu rób w projekcie źródłowym i podmieniaj kopie.

| Plik | Zawartość |
|---|---|
| `01-zamknieci-w-warsztacie-pokoj-1.dc.html` | kierunek wizualny, pokój 1 (prototyp), 6 elfów, ekrany telefonu, lobby, wybór elfa, trasa do sań |
| `02-pakowalnia-wersja-docelowa.dc.html` | Pakowalnia 16×12: 6 etapów, telefon w każdym zadaniu, poziomy trudności, skalowanie 2–6 graczy |
| `03-noc-przed-wigilia-duzy-poziom.dc.html` | duży poziom 30×20: skrzydła, zależności, telefony w nowych skrzydłach, finał z dźwigniami |
| `uploads/notatka-mechanika-escape-room.png` | notatka: główny mechanizm, motywy, klocki zagadek, zakres |
| `uploads/notatka-duzy-poziom.png` | notatka: jeden duży poziom 30–40 minut |
| `support.js`, `compat.json` | biblioteka potrzebna do otwarcia plików `.dc.html` |

Jak oglądać: otwórz plik `.dc.html` w przeglądarce (potrzebny `support.js` w tym samym folderze i internet do fontów).
Claude Code: wyciągaj z nich tekst, wymiary, kolory (oklch) i układ – nie kopiuj kodu 1:1 do gry.

Kluczowe wartości: TV 1280×720, kafelek 72 px (pokoje) / 44 px (mapa 30×20), fonty Fredoka (nagłówki) i Rubik (tekst),
tło nocne `oklch(0.2 0.03 265)`, kremowy `oklch(0.96 0.015 85)`, złoty akcent `oklch(0.82 0.13 85)`,
kolory elfów `oklch(0.72 0.16 h)` z odcieniem h z tabeli w GDD.
