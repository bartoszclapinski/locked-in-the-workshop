# 0001. Browser game: TypeScript + Phaser 4 on the TV

- Status: Accepted
- Date: 2026-12-18

## Context

Phones must work without installing an app (QR + code), so the phone page is web-based anyway.
The visual design was made in HTML (1280×720). The game is tile-based movement without physics, with depth sorting.

## Decision

The TV is rendered in the browser with Phaser 4 (TypeScript, Vite). The phone is plain TypeScript + DOM/CSS.

## Options considered

- Phaser 4 – sprites, sorting, tweens, scaling and sound out of the box; one language with the phone and the server.
- Custom canvas without an engine – feasible, but animation, scaling and sound would have to be written by hand.
- Godot 4 – good isometric editor, but the phone and the server would be in another technology (two worlds).
- Unity – too heavy, large web build.
- AirConsole – ready-made phone pairing, but a dependency on the platform and its SDK.

## Consequences

Maps are edited as JSON (optionally Tiled later). One toolchain (npm, Vite, Vitest) for everything.
