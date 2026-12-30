# Decision: a task its tests prove skips the task review

Opened 2026-12-10, settled 2026-12-29. What is open now stands under `## Open question`.

## Decision

The script skips `task-reviewer` for a task its tests prove. The proof and the exceptions reviewed despite it: `proof` in the header of `viber/skills/full-implementor/scripts/build.ts`.

Of 454 `Critical` findings of `task-reviewer` counted by kind, in the outcome files and in the analysis of 2026-12-10, 349 (77%) are in the group a script can prove:

| Group | Kinds | Findings |
|---|---|---|
| Provable by a script | `Test` 205, `DoD` 137, `Verify` 7 | 349 |
| Needs a reader | `Bug` 41, `UI` 35, `R` 27, `D` 1, `Leftover` 1 | 105 |

This is the first case under `## Rule`. The kind `Test` also holds test quality (duplicates, the wrong layer, badly built integration tests), which the script cannot prove.

## Open question

How many tasks are skipped, and for what reason are the others not? Each task the script decides on leaves one line in `outcome.md`, under `### T<n>`; a `TDD: none (no-runtime)` task leaves none:

```
- review | skipped, proven
- review | skipped, shape
- review | sent | <the exception or the missing proof>
```

Count them over the builds run with a plugin version that writes them:

```
grep -rhoE --include=outcome.md "^- review \| (skipped, (proven|shape)|sent \| .*)" docs/specs | sed -E 's/DoD\.[0-9]+/DoD/' | sort | uniq -c | sort -rn
```

The rest of this file is the question as it was opened and the data it was settled on.

## Question of 2026-12-10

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
grep -rh --include=outcome.md "Critical by kind" docs/specs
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

- `viber/skills/full-planner/references/plan-template.md`, the `DoD` placeholder: one outcome a caller observes, false on the code as it stands, provable inside the task alone.
- The same file, the `Delivers` placeholder: "What, never how".
- `viber/agents/full-plan-reviewer.md`, the `DoD` check: holds a plan to the same. A clause that needs another task's work or restates the title is a finding.
- The same file, the `Critical only` section: "a clause that proves nothing" is a problem to report.

No evidence shows these rules fail. The plan and the review reports are removed when a run is closed, so no closed build shows the quality of its clauses.

No prompt was changed. A new rule for `DoD` is decided by the data of this file: the number of findings of kind `DoD` in the `Critical by kind` lines.

Waits for that data:

- A rule tying a `DoD` clause to a test file (the field `Seam` it named left the plan on 2026-12-30).
