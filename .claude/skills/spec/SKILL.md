---
name: spec
description: Creates a specification for a backlog feature (phase 1 of the AI SDLC). Use when Bartosz wants to start a new story S-NN or describes a new game feature.
argument-hint: S-NN or a short feature description
disable-model-invocation: true
---

# /spec – feature specification

Input: $ARGUMENTS

1. Read `docs/sdlc/WORKFLOW.md`, `docs/backlog/BACKLOG.md`, `docs/product/GDD.md`
   and the relevant files in `docs/design/` (extract the text from the HTML if needed).
2. Find the story in the backlog. If it is not there, propose an entry and ask whether to add it – do not add it yourself.
3. Determine the number: the next free `NNN` in `docs/specs/`. File name: `NNN-short-name.md` (English, kebab-case).
4. Fill in `docs/specs/TEMPLATE.md` (in English):
   - the goal from the player's perspective (child, parent, host),
   - Given/When/Then acceptance criteria, each verifiable by a test or in a playtest,
   - separately: what the TV shows, what the phone shows (private information!),
   - impact on the protocol, `GameState`, rooms, whether an ADR is needed,
   - edge cases (2 vs 6 players, disconnect, two phones at once).
5. Do not guess about game design. Put doubts into "Open questions" and ask Bartosz
   (at most 5, most important first, each with a proposed answer).
6. Leave the status as `Draft`. Update the backlog: status `Spec` and a link to the file.
7. Finish with a short summary and a request for approval. **Do not write a plan or code.**
