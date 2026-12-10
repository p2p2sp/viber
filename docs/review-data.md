# Open decision: does the task review earn its place?

Opened 2026-12-10. Settle it after 5 to 10 builds run with a plugin version that holds commit `8b21d022`.

## Question

`task-reviewer` runs once per task and is a large share of a build's cost. Can part of its work move to the script and to the plan review, so that it runs on fewer tasks?

## Data

Since `8b21d022` every task review with a `Critical` finding leaves one line in `outcome.md`, under `### T<n>`:

```
- review | Critical by kind | DoD 2, Bug 1, R 1
```

- `DoD.<k>`, `R<n>` and `D<n>` count under `DoD`, `R` and `D`.
- A finding standing from the round before is counted once.
- The final review is not counted here: its findings reach the outcome whole, under `### Close`.
- A build made by an older plugin version has no such line. Projects that use the released plugin need a release that holds the commit.

Read it with:

```
grep -h "Critical by kind" docs/specs/*/outcome.md
```

Sum the counts per kind over all builds. Count the reviewed tasks too (every task but `TDD: none (no-runtime)`), to see how many reviews found nothing.

## Rule

Two groups of kinds:

- Provable by a script: `DoD`, `Verify`, `Test`.
- Needs a reader: `Bug`, `Contract`, `Leftover`, `R`, `D`, `UI`.

Then:

- More than half of the findings are in the first group: build the proof in the script. The coder records a pair `DoD.<k> -> test`, the script checks that the test fails in the `red` log and passes in the `Verify` log. After that, widen `reviewed()` in `build-tasks.ts` to skip a task whose proof the script checked.
- More than half are in the second group: the reviewer earns its place and stays on every task. Close this decision.
- Near half each: build the proof, and keep the reviewer for the second group only.
- Most reviews find nothing at all: the same as the first case, the review is the candidate for running on fewer tasks.

## Limits

- A `DoD` clause cannot cover a leftover, a thing built out of scope, a broken contract or a plain bug. If the task review goes, `final-reviewer` must take them: today its prompt puts them out of scope.
- A removal is tested one change at a time on real specs, against the builds before it.

## DoD quality rules: checked 2026-12-10

The rules for the quality of a `DoD` clause already exist:

- `viber/skills/planner/references/plan-template.md`, the `DoD` placeholder: one outcome a caller observes, false on the code as it stands, provable inside the task alone.
- The same file, the `Delivers` placeholder: "What, never how".
- `viber/agents/plan-reviewer.md`, the `DoD` check: holds a plan to the same. A clause that needs another task's work or restates the title is a finding.
- The same file, the `Critical only` section: "a clause that proves nothing" is a problem to report.

No evidence shows these rules fail. The plan and the review reports are removed when a run is archived, so no archived build shows the quality of its clauses.

No prompt was changed. A new rule for `DoD` is decided by the data of this file: the number of findings of kind `DoD` in the `Critical by kind` lines.

Waits for that data:

- A rule tying a `DoD` clause of a `TDD: required` task to an entry of `Seam`.
- The script proof `DoD.<k> -> test` named under `## Rule`.
