# 0001. Gra w przeglądarce: TypeScript + Phaser 4 na TV

- Status: Accepted
- Data: 2026-12-18

## Kontekst

Telefony muszą działać bez instalowania aplikacji (QR + kod), więc strona telefonu i tak jest webowa.
Projekt graficzny powstał w HTML (1280×720). Gra to ruch po kratkach bez fizyki, z sortowaniem po głębokości.

## Decyzja

TV renderowany w przeglądarce przez Phaser 4 (TypeScript, Vite). Telefon to zwykły TypeScript + DOM/CSS.

## Rozważane opcje

- Phaser 4 – sprite'y, sortowanie, tweeny, skalowanie, dźwięk gotowe; jeden język z telefonem i serwerem.
- Własny canvas bez silnika – realne, ale animacje, skalowanie i dźwięk trzeba pisać samemu.
- Godot 4 – dobry edytor izometrii, ale telefon i serwer w innej technologii (dwa światy).
- Unity – za ciężkie, duży build web.
- AirConsole – gotowe łączenie telefonów, ale zależność od platformy i jej SDK.

## Konsekwencje

Mapy edytujemy jako JSON (opcjonalnie Tiled później). Jeden toolchain (npm, Vite, Vitest) dla całości.
