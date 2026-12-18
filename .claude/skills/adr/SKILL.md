---
name: adr
description: Records an architectural decision as a new ADR.
argument-hint: decision title
disable-model-invocation: true
---

# /adr – new architectural decision

Input: $ARGUMENTS

1. Read `docs/architecture/adr/README.md` and the existing ADRs so you do not duplicate a decision.
2. Create `docs/architecture/adr/NNNN-short-name.md` from `TEMPLATE.md`. Status `Proposed`.
3. Describe the context, at least two options with pros and cons, the decision and its consequences.
4. Add a row to the table in `README.md`.
5. Ask Bartosz for acceptance. If the ADR replaces an older one, mark the older one `Superseded by NNNN`
   only after acceptance.
