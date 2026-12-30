## Verification tasks

A verification test is run by a nightly job alone, never by a build. Plan at most one task per kind below, only for a kind whose condition this change meets. None met: no task and no word on it.

- They are the last tasks of the plan, behind the integration tasks, `Blocked-by` naming every task whose code the test verifies.
- `TDD: none (verify)`, a value the template lacks, and `Tests: none`.
- `Covers` names the `R` whose rules the test states, each `DoD` clause one such rule, by its `R<n>`.
- `Files`: the test files, beside the project's other tests, and `+.claude/verification/defs/<kind>-<slug>.mts`, the definition of the test, the slug in lowercase letters, digits and hyphens.
- `Verify`: a command of the project instructions that only builds, type-checks or lists these tests, never one that runs them, then ` => ` and its result. They give none: plan no task and say so in one line of `## Tests` naming the kind, the section added in the template's place when the draft lacks it.

The kinds, each with the condition of its task:
