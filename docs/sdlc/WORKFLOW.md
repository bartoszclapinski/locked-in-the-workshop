# Working with AI (AI SDLC)

This project is built mainly with Claude Code. The process makes sure the AI does what Bartosz wants,
in small, verifiable steps. The human decides at the gates (🚦), the AI does the rest.

```
Backlog ─► /spec ─🚦─► /plan ─🚦─► /implement ─► /review ─🚦─► /playtest ─🚦─► Done
```

## Phases

### 1. Backlog

`docs/backlog/BACKLOG.md` – an ordered list of stories (S‑NN) grouped into milestones.
Bartosz sets the order. The AI may propose new entries but does not add them without consent.

### 2. Specification – `/spec S-NN`

- Output: `docs/specs/NNN-name.md` from the template `docs/specs/TEMPLATE.md`.
- Contains: the goal from the player's perspective, scope and out of scope, acceptance criteria (Given/When/Then),
  what the TV shows, what each phone shows, impact on the protocol and rooms, open questions.
- The AI asks questions instead of guessing. Criteria must be verifiable by a test or in a playtest.
- 🚦 **Gate 1:** Bartosz changes the status to `Approved` (or writes "I approve the spec").

### 3. Plan – `/plan NNN`

- Output: `docs/plans/NNN-name.md` from the template `docs/plans/TEMPLATE.md` (agent `architect`).
- Contains: files to change, steps of 15–60 minutes of work, tests for every step, risks, whether an ADR is needed.
- Every step ends with a green `npm run check` and a commit.
- 🚦 **Gate 2:** Bartosz approves the plan.

### 4. Implementation – `/implement NNN`

- Branch `feat/NNN-name`. Step by step according to the plan, test before code (red → green → refactor).
- After every step: tick it off in the plan, `npm run check`, commit `feat(NNN): …`.
- A deviation from the plan = stop, update the plan, ask Bartosz.

### 5. Review – `/review NNN`

- The `reviewer` agent (no edit rights) compares the changes with the spec and the plan, goes through the checklist
  `docs/sdlc/REVIEW_CHECKLIST.md` and writes `docs/reviews/NNN-name.md`.
- "Blocking" issues are fixed with `/implement`, followed by another review.
- 🚦 **Gate 3:** Bartosz reads the report and decides on the merge (he merges, or the AI does at his explicit request).

### 6. Playtest – `/playtest NNN`

- The AI prepares a scenario from the acceptance criteria: `docs/playtests/NNN-YYYY-MM-DD.md`.
- Played on a real TV with real phones (ideally with a child). Feedback goes back to the backlog as new S‑NN.
- 🚦 **Gate 4:** Bartosz declares the feature finished.

## Definition of Ready (a spec can go to planning)

- [ ] Goal and acceptance criteria are clear and testable
- [ ] It is known what the TV shows and what each phone shows
- [ ] Open questions are resolved or consciously deferred
- [ ] Status `Approved`

## Definition of Done

- [ ] All acceptance criteria are met and covered by tests (unit, room playthrough, E2E for UI)
- [ ] `npm run check` green, `npm run test:e2e` green for the affected scenarios
- [ ] Review without blocking issues
- [ ] Documentation updated (GDD, PROTOCOL, ADR – if applicable)
- [ ] Checked on a real TV and at least two phones (Android and iPhone, if available at home)
- [ ] Backlog updated (status, link to the spec/plan/review)

## Roles

| Who                        | Does                                                                       |
| -------------------------- | -------------------------------------------------------------------------- |
| Bartosz                    | product owner: backlog order, gates, playtests, merge                      |
| Claude Code (main session) | spec, plan, implementation, updating documents                             |
| agent `architect`          | technical plan, ADRs, guarding module boundaries                           |
| agent `reviewer`           | independent review of changes against the spec                             |
| agent `test-writer`        | unit tests, room playthroughs, E2E scenarios                               |
| agent `puzzle-designer`    | designing puzzles and room files, difficulty balance, clarity for children |

## Numbering and names

- Story: `S-NN` in the backlog. Spec/plan/review: the same three-digit number, e.g. `007-magnifier-and-panels`.
- Branch: `feat/007-magnifier-and-panels`. Commits: `feat(007): …`, `test(007): …`.

## Parallel work

One story = one Claude Code session = one branch. Two sessions at once only for stories
that do not touch the same modules (e.g. TV graphics and the protocol). `git worktree` can be used.

## Night mode (unattended runs)

Bartosz can leave the AI working overnight with `scripts/night-run.ps1`. The script runs every phase
(spec → plan → implement → review → fixes) as a separate, fresh `claude -p` session, one story after another.
**This section applies only when the prompt starts with `NIGHT MODE`.** In every other session the normal gates apply.

In night mode these rules override the gates and the steps in the skills about branches, approval and asking Bartosz:

1. **Branch.** All work goes on the branch the script created (`night/YYYY-MM-DD`). Do not create `feat/` branches,
   do not switch branches. Never push, merge, rebase or reset. Commit after every gate and after every plan step;
   the working tree must be clean when a phase ends.
2. **Gates.** You approve your own spec and plan. First answer every open question with the option you would
   recommend to Bartosz, write the answer next to the question, then set `Status: Approved` and add the line
   `- Approved by: Claude (night mode, YYYY-MM-DD) – to be confirmed by Bartosz`.
3. **Decision log.** Every decision Bartosz would normally make goes into `docs/night-log/YYYY-MM-DD.md`
   (create it if missing, append otherwise): story, phase, question, options, the chosen option, why, and what it
   would cost to change it later. Also log every deviation from the plan and anything to check in the morning.
   Mark risky or hard-to-reverse decisions with ⚠️. Bartosz reads this file first in the morning.
4. **Prefer reversible.** Stay inside the story's scope. When in doubt, pick the smallest option that is easy to
   change later. A new dependency, a protocol rule change or a structural change is allowed only if the story
   cannot be done without it: write the ADR with status `Proposed`, continue, and log it with ⚠️.
5. **Review.** The `reviewer` agent works as usual. Blocking issues are fixed in a fix phase, at most two rounds.
   Non-blocking suggestions: fix them when they are small and clearly in scope, otherwise list them in the log.
6. **Playtest is skipped.** After a green review set the backlog status to `Playtest` with the note
   "night run – needs Bartosz". Never set `Done`.
7. **When stuck** (a decision that cannot be reasonably made without Bartosz, tests still failing after about three
   honest attempts, broken tooling): do not hack around it and never skip or weaken a test. Commit what works,
   restore your own uncommitted changes that do not, write a ⚠️ BLOCKED entry in the log and reply
   `NIGHT_RESULT: BLOCKED <reason>`. The script then stops the night, because later stories depend on earlier ones.
8. **Do not edit** `CLAUDE.md`, this section, `scripts/night-run.ps1`, `.claude/` or `docs/design/`.
9. **Result line.** End the final reply with exactly one line: `NIGHT_RESULT: OK`, `NIGHT_RESULT: FIXES_NEEDED`
   (review only: blocking issues found) or `NIGHT_RESULT: BLOCKED <reason>`.

In the morning Bartosz reads the decision log, corrections are made on the night branch, and he decides about the
merge into `main` himself.
