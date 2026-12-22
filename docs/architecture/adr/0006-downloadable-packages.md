# 0006. Downloadable packages with the server in one file

- Status: Proposed
- Date: 2026-12-22

## Context

Bartosz wants everybody to be able to download the game and play it. Until now a player needed Git, Node.js and `npm install`, or a copy of the
whole repository with `node_modules` (about 500 MB unpacked) that builds the pages at every start.

## Decision

`npm run release` (`scripts/make-release.mjs`) makes two ZIP files for a GitHub release. Both have the built pages, the rooms, and the server with
its libraries in one file, `game/app/server/main.mjs`, which Vite bundles. It lies two folders deep, as `src/server/main.ts` does, so the game finds
`dist`, `content` and `saves` without a change in its code. The package for Windows also has the official `node.exe`, with a fixed version and SHA-256.

## Options considered

- One `.exe` (Node single executable) – one file, but it needs another tool, the browser pages inside it need new code, and unsigned programs
  frighten virus scanners more than the signed `node.exe`.
- Electron – a real window, but over 100 MB, a new framework and a second way to run the TV.
- An installer – more to write and to trust, and nothing is gained for a game played a few evenings a year.
- Only instructions for `npm install` – no work, but not for families.

## Consequences

- About 34 MB for Windows and under 1 MB for macOS and Linux, which need Node.js. The game starts at once, because nothing is built.
- No new dependency. The version of Node.js in the script has to be raised by hand.
- The packages are not signed, so Windows may warn; the manual explains it.
