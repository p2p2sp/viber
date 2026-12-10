Invoke the viber:spec-implementor skill to implement this plan.

# Rules in the task file

Spec: docs/_specs/2026-12-10-22-13-48_rules-in-task-file/spec.md
Plan: /Users/dario/.claude-p2p2/plans/lucky-skipping-sketch-of-8daaca49-04f9-4a43-a244-b9272ae29dd6.md

## Order

- Wave 1: T1, T2
- Wave 2: T3
- Wave 3: T4
- Wave 4: T5
- Wave 5: T6
- Wave 6: T7

## Tasks

### T1 - Export the Seam test-file reading of plan-check
Delivers: The planner's check reads the test files of a `Seam` field through one exported function another script can call, and checks every plan as before.
Covers: R1
Files: viber/skills/planner/scripts/lib/plan-check.ts
Blocked-by: none
TDD: none (refactor)
Tests: unit
Seam: the Seam check of plan-check.ts | tests/skills/planner/scripts/lib/plan-check.test.ts
Model: sonnet
DoD:
- `plan-check.ts` exports a function that takes the value of a `Seam` field and returns its test files as R1 reads them, and the check of the plan calls it in place of its inline reading.
- Every test of `plan-check.test.ts` passes with no change to that file.
Verify: node --test tests/skills/planner/scripts/lib/plan-check.test.ts => every test passes

### T2 - Hand the plugin's rule files to the task cut
Delivers: `cutTask` is handed the text of the plugin's two testing references, the path of the `ui-designer` references and the text of their index on every start, and the task files stay as they are.
Covers: R1, R2, R3, R4
Files: viber/skills/spec-implementor/scripts/lib/build-cut.ts, viber/skills/spec-implementor/scripts/lib/build-run.ts
Blocked-by: none
TDD: none (shape)
Tests: unit
Seam: cutTask | tests/skills/spec-implementor/scripts/lib/build-cut.test.ts
Model: haiku
DoD:
- `build-cut.ts` exports the full paths of `references/testing-strategy.md`, `references/integration-tests.md` and the directory `skills/ui-designer/references` of the plugin that holds the script, each with `/` as its only separator.
- `cutTask` takes one more argument holding the text of those two files, that directory path and the text of its `index.md`.
- `start` in `build-run.ts` reads the three texts through the `fs` port at the exported paths and hands them to `cutTask` with the directory path; every task file it writes is the one written today.
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-cut.test.ts => every test passes

### T3 - Append the testing strategy to the task file
Delivers: The task file of a task whose `Files` names a test file of its `Seam` holds the section `## Testing strategy` with the whole testing strategy.
Covers: R1, D1
Files: viber/skills/spec-implementor/scripts/lib/build-cut.ts, tests/skills/spec-implementor/scripts/lib/build-cut.test.ts, viber/skills/spec-implementor/scripts/build.ts
Blocked-by: T1, T2
TDD: required
Tests: unit
Seam: cutTask | tests/skills/spec-implementor/scripts/lib/build-cut.test.ts
Model: sonnet
DoD:
- `cutTask` on a task whose `Files` names the test file of its `Seam` writes the section of R1 with the whole text of the testing strategy it was handed, below the sections the task file holds today (Must not change).
- With a `Seam` of several test files, each with a note behind it, the section is written when `Files` names one of them; the test files are read through the function T1 exports.
- A test file that `Files` gives as `+<path>` counts as named.
- No section is written when `Files` names no test file of the `Seam`: a `Seam` of `none`, and a `Seam` whose test file the task only runs.
- The header of `build.ts` lists the section among those of the task file (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-cut.test.ts => every test passes, the new ones of the section included

### T4 - Append the integration tests rules to the task file
Delivers: The task file of a task whose `Tests` is `integration` holds the section `## Integration tests` with the whole integration tests rules.
Covers: R2, D1
Files: viber/skills/spec-implementor/scripts/lib/build-cut.ts, tests/skills/spec-implementor/scripts/lib/build-cut.test.ts, viber/skills/spec-implementor/scripts/build.ts
Blocked-by: T2
TDD: required
Tests: unit
Seam: cutTask | tests/skills/spec-implementor/scripts/lib/build-cut.test.ts
Model: sonnet
DoD:
- `cutTask` on a task whose `Tests` is `integration` writes the section of R2 with the whole text of the integration tests rules it was handed, below the sections the task file holds today (Must not change).
- No such section is written for a `Tests` of `none`, `unit` or `composite`.
- The header of `build.ts` lists the section among those of the task file (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-cut.test.ts => every test passes, the new ones of the section included

### T5 - Append the UI references to the task file
Delivers: The task file of a task with a `UI:` line holds the section `## UI references`: the full path and the index line of each reference the line names, and one sentence to read each file whole.
Covers: R4, D2
Files: viber/skills/spec-implementor/scripts/lib/build-cut.ts, tests/skills/spec-implementor/scripts/lib/build-cut.test.ts, viber/skills/spec-implementor/scripts/build.ts
Blocked-by: T2
TDD: required
Tests: unit
Seam: cutTask | tests/skills/spec-implementor/scripts/lib/build-cut.test.ts
Model: sonnet
DoD:
- `cutTask` on a task with a `UI:` line writes the section of R4 below the sections the task file holds today (Must not change): for each name of the line the path `<name>.md` under the references directory it was handed and that name's line of the index text it was handed.
- With several names on the `UI:` line each one gets its own path and its own index line, and no line of a name the `UI:` line lacks is written.
- The section holds the one sentence of R4 on reading each file whole (no test)
- No such section is written for a task without a `UI:` line.
- The header of `build.ts` lists the section among those of the task file (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-cut.test.ts => every test passes, the new ones of the section included

### T6 - Append the testing rules to a fix file with a Test finding
Delivers: The fix file of the final review and the fix file of a round of the final tests hold the whole testing strategy and the whole integration tests rules after their findings when one of the findings has the kind `Test`.
Covers: R3, D1
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, viber/skills/spec-implementor/scripts/build.ts
Blocked-by: T2
TDD: required
Tests: composite
Seam: closeEvent, closeStep | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: sonnet
DoD:
- R3.1: after a final review whose report holds a `Critical` finding of the kind `Test`, `fix/final-review.md` holds the findings as today, followed by both contents of R3, read through the `fs` port at the paths `build-cut.ts` exports.
- R3.1: with no finding of the kind `Test`, `fix/final-review.md` is the file written today.
- R3.2: after a failing run of the final tests whose report holds a `Critical` finding of the kind `Test`, `fix/tests-<round>.md` holds the findings as today, followed by both contents of R3.
- R3.2: with no finding of the kind `Test`, `fix/tests-<round>.md` is the file written today.
- When the repair coder of a round with a `Test` finding returns a word other than `DONE`, the note `- tests | failing, the repair coder ...` of the outcome lists the findings of that fix file and none of the two contents.
- The header of `build.ts` states what the files of the fix directory hold with a `Test` finding (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => every test passes, the new ones of the fix files included

### T7 - Take the rules from the task file in coder and reviewer
Delivers: `task-coder`, sent with `fix:` or without it, and `task-reviewer` follow the sections `## Testing strategy`, `## Integration tests` and `## UI references` of the task file, the coder of a fix with no task the rules in its fix file; neither prompt tells its agent to read those references in the plugin.
Covers: R5, D3
Files: viber/agents/task-coder.md, viber/agents/task-reviewer.md
Blocked-by: T3, T4, T5, T6
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- R5.1: `task-coder.md` holds no instruction to read and no citation of `testing-strategy.md`, `integration-tests.md` or the `ui-designer` references at a path of the plugin.
- R5.1: an instruction of `task-coder.md` that applies to a coder sent with `fix:` as to one sent without it tells the coder to follow the sections of R1, R2 and R4 of its task file and, on a fix with no task, the contents of R3 in its fix file.
- R5.2: `task-reviewer.md` holds no instruction to read and no citation of those three at a path of the plugin; its Tests, Integration tests and UI checks judge against the sections of R1, R2 and R4 of the task file.
Verify: awk '/testing-strategy\.md|integration-tests\.md|ui-designer\/references/ {n++} END {print n+0}' viber/agents/task-coder.md viber/agents/task-reviewer.md => prints 0
