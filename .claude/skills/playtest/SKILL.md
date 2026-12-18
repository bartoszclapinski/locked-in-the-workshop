---
name: playtest
description: Prepares a playtest scenario on a real TV and phones or records its results (phase 5 of the AI SDLC).
argument-hint: NNN [notes from the game]
disable-model-invocation: true
---

# /playtest – testing with the family

Input: $ARGUMENTS

If there are no notes from the game:

1. Based on the acceptance criteria of spec NNN, prepare `docs/playtests/NNN-YYYY-MM-DD.md` from the template.
2. Add short run instructions (`npm run start`, address, QR) and a list of things to watch
   (where players get lost, who gets bored, whether children understand the texts).

If Bartosz provided notes:

1. Fill in the observations and the verdict in the playtest file.
2. Turn every problem into a proposed backlog story (show the list, add after consent).
3. If the verdict is "Done" and the DoD is met – set the backlog status to `Done`.
