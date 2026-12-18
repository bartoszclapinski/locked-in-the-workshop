---
name: review
description: Independent review of changes against the specification and the plan (phase 4 of the AI SDLC).
argument-hint: NNN
disable-model-invocation: true
---

# /review – review of changes

Input: $ARGUMENTS

1. Find the branch `feat/NNN-*` and the diff against `main` (`git diff main...HEAD`).
2. Hand the `reviewer` agent: the spec and plan paths, the diff and `docs/sdlc/REVIEW_CHECKLIST.md`.
   The reviewer edits nothing.
3. Save the report to `docs/reviews/NNN-name.md`:
   - Verdict: ✅ done / ⚠️ fixes needed / ❌ blocking
   - Acceptance criteria: table criterion → test → met?
   - Blocking issues (file:line, why, how to fix)
   - Suggestions (non-blocking)
4. Run `npm run check` and record the result in the report.
5. Show Bartosz the verdict and the list of blocking issues. If there are any – suggest `/implement NNN` for the fixes.
