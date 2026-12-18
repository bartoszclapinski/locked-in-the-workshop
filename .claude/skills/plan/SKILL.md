---
name: plan
description: Creates a technical plan for an approved specification (phase 2 of the AI SDLC).
argument-hint: NNN (specification number)
disable-model-invocation: true
---

# /plan – technical plan

Input: $ARGUMENTS

1. Open `docs/specs/$ARGUMENTS-*.md`. If the status is not `Approved`, stop and ask for approval.
2. Read `CLAUDE.md`, `docs/architecture/ARCHITECTURE.md`, `docs/architecture/PROTOCOL.md` and the current code in the affected modules.
3. Have the `architect` agent prepare the plan according to `docs/plans/TEMPLATE.md`. Pass it the spec path.
4. Check the plan:
   - steps of 15–60 minutes, each with a concrete test and ending with a green `npm run check`,
   - order: logic in `src/shared/` with tests → server/protocol → clients → E2E → documents,
   - module boundaries from `CLAUDE.md` preserved,
   - if it changes the architecture or adds a dependency – an "ADR" step at the beginning.
5. Save `docs/plans/NNN-name.md` (status `Draft`), update the backlog (status `Plan`).
6. Summarize the plan in 5–8 points (in Polish, in chat) and ask for approval. **Do not write code.**
