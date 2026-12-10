Invoke the viber:spec-implementor skill to implement this plan.

# Criteria and test names in the plan

Spec: docs/_specs/2026-12-10-22-44-53_test-names-in-plan/spec.md
Plan: /Users/dario/.claude-p2p2/plans/gleaming-petting-gray-of-1e91ace3-2c27-4048-8ed9-b81bfb364754.md

## Order

- Wave 1: T1, T2, T3, T4, T5, T6, T7, T8, T9

## Tasks

### T1 - Ask the spec for per-case values of a decision
Delivers: A spec writer gives an `R` carrying a decision in the logic its cases as `R<n>.<k>: <value> -> <result>` sub-items, the spec reviewer reports one without them, and `spec-check.sh` accepts sub-items with and without ` -> `.
Covers: R1, R2, R3, R4, D1
Files: viber/skills/spec/references/spec-template.md, viber/agents/spec-writer.md, viber/agents/spec-reviewer.md, tests/skills/spec/scripts/spec-check.test.ts
Blocked-by: none
TDD: none (no-runtime)
Tests: composite
Seam: spec-check.sh <spec file> | tests/skills/spec/scripts/spec-check.test.ts
Model: haiku
DoD:
- The R line of the spec template asks, for an `R` carrying a decision in the logic, the sub-items of R1 in the shape R1 gives, beside the place sub-items it holds today (R2.1).
- `spec-writer` writes those sub-items with the boundary values and the result of each case (R1, R2.2).
- `spec-reviewer` reports an `R` carrying a decision in the logic without those sub-items (R3).
- `spec-check.sh` passes a spec whose `R1` holds `  - R1.1: amount 0 -> refused` and `  - R1.2: the list`, unchanged code (R4), proven by a test of `spec-check.test.ts`.
Verify: node --test tests/skills/spec/scripts/spec-check.test.ts => every test passes

### T2 - Make plan.sh check hold DoD clauses to the test field
Delivers: `plan.sh check` refuses a `TDD: required` clause ending in neither ` (no test)` nor ` | test: <name>`, and the misplaced, mislayered or empty test fields of R11.
Covers: R10, R11, D3
Files: viber/skills/planner/scripts/lib/plan-parse.ts, viber/skills/planner/scripts/lib/plan-check.ts, viber/skills/planner/scripts/plan.ts, tests/skills/planner/scripts/lib/plan-check.test.ts, tests/skills/planner/scripts/lib/plan-run.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: checkPlan(plan, ids, tree, records), parsePlan(draft) | tests/skills/planner/scripts/lib/plan-check.test.ts, tests/skills/planner/scripts/lib/plan-run.test.ts
Model: sonnet
DoD:
- On a `TDD: required` task, the clause `- done` gets one `FIX: T1:` line naming the clause, while `- done (no test)`, `- run() returns 1 | test: returns one` and, with `Tests: integration`, `- the row is stored | test: stores the row (integration)` get none (R10) | test: wants every clause of a TDD required task to end in no test or a test field
- `- run() returns 1 | test: returns one` on a `TDD: none (shape)` task gets one `FIX: T1:` line, the same clause without the field none (R11.1) | test: refuses a test field off TDD required
- `- the row is stored | test: stores the row (integration)` on a `TDD: required` task with `Tests: unit` or `Tests: composite` gets one `FIX: T1:` line (R11.2) | test: refuses an integration clause on a task whose Tests is not integration
- `- run() returns 1 | test:` and `- the row is stored | test:  (integration)` each get one `FIX: T1:` line naming an empty test name (R11.3) | test: refuses an empty test name
- The header of `plan.ts` states the rules of R10 and R11 (no test)
- The drafts of `plan-check.test.ts` and `plan-run.test.ts` whose `TDD: required` task holds `- done` take a clause the new rule passes, each change marked `// Changed on purpose: <why>`, and their tests pass as before (no test)
Verify: node --test tests/skills/planner/scripts/lib/plan-check.test.ts tests/skills/planner/scripts/lib/plan-run.test.ts => every test passes

### T3 - Have plans state values and name the test of each clause
Delivers: The plan template and `plan-writer` give each `TDD: required` clause concrete values, one clause per outcome flip, and a ` | test:` field naming its test.
Covers: R5, R6, R7, R8, R9, D2
Files: viber/skills/planner/references/plan-template.md, viber/agents/plan-writer.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The `DoD` placeholder of the plan template asks, on `TDD: required`, a clause not ending in ` (no test)` to state the input or state and the result with concrete values (R5), one clause per case that flips the outcome, the other variants as values in it (R6), ending in ` | test: <test name>` (R7.1) or ` | test: <test name> (integration)` (R7.2), the name as D2, one test named by several clauses and one integration scenario per path (R8) (R9.1).
- `plan-writer` writes clauses in that shape and names the tests (R9.2).
- The template's fields stay those of `FIELDS` in `plan-parse.ts`.
Verify: grep -n ' | test: ' viber/skills/planner/references/plan-template.md viber/agents/plan-writer.md => a line in each file

### T4 - Fail plans on test marks, layers, values and names alone
Delivers: `plan-reviewer` fails a plan on a wrong ` (no test)` mark, a wrong test layer, a clause without concrete values, split variants or a how-name, each alone.
Covers: R12, R13, D4
Files: viber/agents/plan-reviewer.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `## Never alone` is gone and a wrong ` (no test)` mark (R12.1) or a wrong test layer (R12.2) fails a plan alone.
- The TDD check reports, each failing the plan alone, a `TDD: required` clause without ` (no test)` lacking a concrete value of input or state and result (R13.1), separate clauses for variants that do not flip the outcome (R13.2), and a test name describing how and not what the system does (R13.3).
Verify: grep -c 'Never alone' viber/agents/plan-reviewer.md => 0

### T5 - Make the coder write exactly the tests the clauses name
Delivers: `task-coder` writes the tests the clauses name, under those names and with no `PROOF` line, and builds a plan with no test field as today; it names the task file's sections by heading only.
Covers: R14, R16, R17, D6
Files: viber/agents/task-coder.md, viber/references/tdd.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `task-coder` and `tdd.md` say to write exactly the tests the ` | test:` fields name, with those names, an ` (integration)` one after the code, and no `PROOF` line for them (R14).
- On a `TDD: required` task with no clause carrying ` | test:`, both keep today's rule: the tests its clauses need (R16.1).
- The Input item of `task-coder` names `## Testing strategy`, `## Integration tests` and `## UI references` by heading only, with no `R` id (R17.1).
Verify: grep -nE '\(R[0-9]\)' viber/agents/task-coder.md => no line, exit 1

### T6 - Check named tests in the task review
Delivers: `task-reviewer` holds the diff's tests to the names the clauses give, compares no names on a plan without test fields, and names the task file's sections by heading only.
Covers: R15, R16, R17, D5, D6
Files: viber/agents/task-reviewer.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The DoD check makes `Critical` a test a ` | test:` field names that is missing from the diff (R15.1) or does not prove its clause (R15.2); the Red check stays as it is (D5).
- The Tests check makes a test of the diff that no clause names a finding, as one written for a ` (no test)` clause is (R15.3).
- On a `TDD: required` task with no clause carrying ` | test:`, no name is compared and the DoD check works as today (R16.2).
- The UI, Tests and Integration tests checks name `## UI references`, `## Testing strategy` and `## Integration tests` by heading only, with no `R` id (R17.2).
Verify: grep -nE '\(R[0-9]\)|, R[0-9]\)' viber/agents/task-reviewer.md => no line, exit 1

### T7 - Point the pasted testing strategy at its integration rules
Delivers: The testing strategy text, pasted into a task file or a fix file, points to the `## Integration tests` section of that file instead of a file beside it.
Covers: R18
Files: viber/references/testing-strategy.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The pointer of `testing-strategy.md` names the section `## Integration tests` of the file the text is pasted in, true in the task file (R18.1) and in the fix file (R18.2).
Verify: grep -c 'beside this file' viber/references/testing-strategy.md => 0

### T8 - Reword the comment on reading rule texts at build start
Delivers: The comment on the read of the rule texts in `build-run.ts` says what the code does (D9).
Covers: R19, D9
Files: viber/skills/spec-implementor/scripts/lib/build-run.ts
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The comment says the rule texts are read before the first task file is written, after the plan copy, and that one that cannot be read refuses the start; the code is unchanged.
Verify: grep -n 'first task file' viber/skills/spec-implementor/scripts/lib/build-run.ts => one comment line

### T9 - Delete the build-cut test of the rule path constants
Delivers: The build-cut tests no longer hold the test R20 names (D10).
Covers: R20, D7, D10
Files: tests/skills/spec-implementor/scripts/lib/build-cut.test.ts
Blocked-by: none
TDD: none (no-runtime)
Tests: unit
Seam: cutTask(task, tasks, spec, mockup, rules) | tests/skills/spec-implementor/scripts/lib/build-cut.test.ts
Model: haiku
DoD:
- The test `exports the plugin's rule paths, each with / as its only separator` is gone and every other test of `build-cut.test.ts` stays and passes.
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-cut.test.ts => every test passes, none titled `exports the plugin's rule paths, each with / as its only separator`
