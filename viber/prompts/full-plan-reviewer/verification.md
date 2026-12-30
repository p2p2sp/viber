## Verification tasks

A task of `TDD: none (verify)` writes a test a nightly job alone runs, never the build, and its definition under `.claude/verification/defs/`. No findings: that it delivers no behaviour, that its `Verify` runs no test, a line of `## Tests` saying why a kind has no task.

- Fails the plan: a `DoD` clause of such a task stating a rule no `R` it covers holds.
- Never alone: such a task whose kind's condition the change does not meet, or one that is not behind every other task; a condition met with neither a task nor that line of `## Tests`.

The kinds, each with the condition of its task:
