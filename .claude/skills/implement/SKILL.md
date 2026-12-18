---
name: implement
description: Implements an approved plan step by step with TDD (phase 3 of the AI SDLC).
argument-hint: NNN (plan number) [step number]
disable-model-invocation: true
---

# /implement – implementation according to the plan

Input: $ARGUMENTS

1. Open `docs/plans/NNN-*.md`. If the status is not `Approved` (or `In progress`), stop.
2. Make sure you are on branch `feat/NNN-name` (create it from the current `main` if it does not exist).
   The working tree must be clean.
3. Set the plan status to `In progress` and the backlog status to `In progress`.
4. For every unticked step (or only the given one):
   a. Write the test described in the step. Run it – it must be red for the right reason.
   b. Write the simplest code that makes it green. Then refactor.
   c. `npm run check` – everything green. Do not disable or skip tests.
   d. Tick the step off in the plan, commit: `feat(NNN): <step>` (or `test`/`refactor`/`docs`), in English.
5. If a step turns out to be wrong or a decision is missing – stop, describe the problem, propose a plan change and ask.
6. After the last step: `npm run test:e2e` for the affected scenarios, plan `Done`, backlog `Review`.
7. Summarize: what was done, which tests, what to check manually. Suggest `/review NNN`.
   **Do not push or merge** without an explicit request.
