# Planner

## Intent file, phases

- No agent or interview reads `phases.md` whole (360 KB after 46 phases, about 147,000 tokens a read): they get its slice. Rejected: a file per phase, each split renames those behind it.
- `intent.md` is for a person: plain text, the conversation's language, no enforced numbering (rejected: less readable in the issue). Its assumed facts stand under a heading found by meaning, no fixed wording.
- Requirements are written before the mapping: the mapper searches by the `R`, the writer's context is spared the search.
- A script appends to the understanding, not `Edit`: answers fall in plan mode too.
- Changing the marker `<!-- viber:understanding <path> -->` orphans every posted comment.

## Code map, plan

- The map is made once and nothing holds the plan to it. Rejected: a script sending back every unnamed file, removed name and unplanned entry (more than half of the plans paid extra rounds, mostly over archived specs).
- Integration tests are tasks of their own, one running at a time: each run starts the whole stack. As backend tasks they waited for each other.
- With no verification kind enabled, no agent gets a byte on verification. Rejected: a line of the tests map, `lens-tests.md` is read with every kind off.
- `full-plan-reviewer` never fails a plan for a task's form alone: it costs a round and the coder settles it, a lost behaviour nobody does. A refuted answer to the integration gate is no form and fails the plan: the build would pay a coder, a review and a start of the stack for a test then deleted.
- With `integration: none` in the tests map no integration task is planned unless the interview asks: a harness nobody ordered is no part of the change. `## Tests` names the paths left unproven.
- The `ADR` agent's return stays fixed: a script reports and drops staged records.
