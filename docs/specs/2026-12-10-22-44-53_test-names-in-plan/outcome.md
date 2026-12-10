# Outcome: Criteria and test names in the plan

## Summary

Delivered: all 9 tasks done, tests PASS. A spec now gives per-case sub-items `R<n>.<k>` with concrete values and results (R1 to R4); a plan states concrete values per `DoD` clause and names the test of each in ` | test: <name>` or ` | test: <name> (integration)` (R5 to R9); `plan.sh check` requires that field or ` (no test)` on every clause of a `TDD: required` task and refuses the three cases of R11 (R10, R11); `plan-reviewer` fails a plan alone on a wrong mark, a wrong test layer and the three cases of R13, and `## Never alone` is gone (R12, R13); the coder writes exactly the named tests and the task reviewer checks them, with a plan landed before this change built as before (R14 to R16); the P1 leftovers are fixed: no spec ids in `task-coder` and `task-reviewer`, the pointer of the testing strategy text, the build-start comment, and the build-cut test of the rule path constants deleted (R17 to R20).
Not delivered: none
Spec drift: none
Next: phases P3 (checks of the script after the coder) and P4 (UI reviewer and a wider final review) are not built: run `/viber:intent` on this outcome. The stale lines of the root `CLAUDE.md` (D8) are left to `/viber:memory`. In the final test fix rounds the coder disputed four `Verify` commands of the plan (T4 to T7, `grep` that prints 0 or no line and exits 1, the result the plan declares); the files were right and the final tests ended `PASS`, but a `Verify` that is green only on exit 1 stays a trap for the next run.

## Tasks

- T1 - Ask the spec for per-case values of a decision: done 1cf078b
- T2 - Make plan.sh check hold DoD clauses to the test field: done 9dd7c33
- T3 - Have plans state values and name the test of each clause: done 9795297
- T4 - Fail plans on test marks, layers, values and names alone: done a87fc4d
- T5 - Make the coder write exactly the tests the clauses name: done bf6240c
- T6 - Check named tests in the task review: done e089726
- T7 - Point the pasted testing strategy at its integration rules: done 0f4c82f
- T8 - Reword the comment on reading rule texts at build start: done b76f36a
- T9 - Delete the build-cut test of the rule path constants: done 9922e4a

## Notes

### T1

- decision | Integration test of the task (Tests: composite) | none beyond the composite tests of spec-check.test.ts, which run the real spec-check.sh as a child process (the Seam)
- decision | Form of the case sub-items in spec-writer and spec-reviewer | the template's shape R<n>.<k>: <input or state with a concrete value> -> <result>, with a case the I lines leave open ending in [?]

### T2

- decision | an empty test name on an (integration) clause whose Tests is not integration could give two FIX lines | only the empty-name FIX is given, so DoD.4 holds one line per clause
- decision | a test field on a non-TDD-required task with an empty name or an integration mark | only the R11.1 FIX is given (one line per clause)

### T3

- decision | Title of a test the task writes or runs in a `| test:` field | A test the task writes gets a new title unique within its test files; one it only runs keeps its title from the tests map (plan-writer Text section).

### T4

- decision | Where the R13 checks go in plan-reviewer | Added to the TDD bullet of Checks, each as a finding alone, beside the existing ` (no test)` mark rule

### T6

- decision | Scope of the R15.3 unnamed-test finding on a task with no ` | test:` clause | Applied only where a clause carries ` | test:`, so R16.2 holds: with no named clause no name is compared
- decision | Match of a named test in the diff | By its title verbatim as passed to `it` or `test`, as plan-writer defines it; an ` (integration)` field names an integration test, which counts as named

### T9

- decision | The describe "plugin paths" held only the removed test | Deleted the whole describe block with its helper, and dropped the imports the block alone used (fileURLToPath, INTEGRATION_TESTS, TESTING_STRATEGY).

## Phases

Shared facts:

- The change narrows the per-task review of the Full flow (`spec-implementor`) and replaces the review of the logic by three things: the rules delivered into the task file, a plan that names the tests, and checks of the script after the coder. The planning reviewers (`spec-reviewer`, `plan-reviewer`, `simple-reviewer`) stay and hold the plan harder.
- Data, both profiles, 10 November to 10 December: 131 builds, 1803 reviewed tasks, the first review ends `FAIL` on 13.1% of them; of 389 blocking findings 54% are test hygiene, 27% a test that cannot fail, 10% a defect of production code, 8% bookkeeping; each of the 15 production defects whose report line could be matched broke a criterion already written (8 a `DoD` clause, 4 the UI check, 3 an `R`).
- A coder fixes what it is told exactly: after a `FAIL` the second review passed in 230 of 258 cases.
- Unchanged in every phase: the Simple flow, the Direct flow, the coder's effort, the strongest model on every attempt after the first.
- Out of scope in every phase: the script never runs `Verify` itself and never reverts code to rerun a test; the coder gets no instruction to check its own work; the UI reviewer never invokes the whole `viber:ui-designer` skill.
- Assumed, not verified: a `Verify` that passes always ends its log with `exit=0`; the name of a failing test stands in the red log of every test runner in use as the plan wrote it; about 40% of the tasks carry `UI:` or a mockup and about 14% carry `UI:` and `TDD: required`; coding more tasks on the strongest model most likely raises the cost of a build above what the narrower review saves, no amount was computed.

### P1 - Rules in the task file (built)

- The script appends `## Testing strategy` with the whole content of `testing-strategy.md` to the task file when `Files` names a test file of `Seam`.
- The script appends `## Integration tests` with the whole content of `integration-tests.md` to the task file when `Tests` is `integration`.
- The script appends both contents to the fix file of a fix with no task when a finding in it has the kind `Test`.
- For a task with a `UI:` line the script appends `## UI references`: for each name on the line the full path of its reference file and its line of `references/index.md`, and one sentence to read each file whole before building, fixing and reviewing.
- The conditional read instructions for these files leave `task-coder` and `task-reviewer`.
- Decision (user): strategy and integration rules as content, not as a read. Rejected: an unconditional read order in each prompt, because a read stays the agent's choice and the measured reads were skipped.
- Decision (user): design references as paths with index lines, not as content. Rejected: the whole content of each named reference, up to about 30 KB, because the user did not want that many lines pasted.
- Left out: the task reviewer runs on the same tasks as today with all its checks; `final-reviewer` is unchanged.
- Must keep working: every section the task file holds today, the Simple and Direct flows.

### P2 - Criteria and test names in the plan (built)

- An `R` that carries a decision in the logic gives, as sub-items `R<n>.<k>`, the boundary values and the result of each case; `spec-writer` writes them and `spec-reviewer` reports an `R` without them.
- A `DoD` clause of a `TDD: required` task that does not end in ` (no test)` states the input or the state and the expected result with concrete values.
- A case gets a clause of its own only where it flips the outcome of the decision; the other variants of one input stand as values in one clause.
- Such a clause ends in ` | test: <test name>`; one proven only by an integration test ends in ` | test: <test name> (integration)`. Several clauses may name the same test; an integration test is one scenario per path, named by every clause of that path.
- `plan.sh check` requires every clause of a `TDD: required` task to end in ` (no test)` or in that field.
- The section `## Never alone` leaves `plan-reviewer`: a wrong ` (no test)` mark or a wrong test layer fails a plan alone.
- The coder writes exactly the tests the clauses name and no `PROOF` line for them.
- Decision (user): the plan names the tests. Rejected: the coder names them after the fact in `PROOF | DoD.<k> | <test name>` lines, because the violations found were settled already in the plan, where the plan reviewer catches them at the lowest cost.
- Decision (user): the spec carries the concrete values. Rejected: the spec unchanged, with `plan-reviewer` writing `Fix: OPEN: <question>` for a missing value.
- Decision (user): not one test per clause. Reason: `testing-strategy.md` puts the variants of one input into one parameterised test and one integration scenario on one path.

### P3 - Checks of the script after the coder

- On every task, with a reviewer or without: each named unit or composite test stands in the red log and that log has a non-zero `exit=`; a clause marked ` (integration)` is checked by `Verify` only.
- On every task: the last `Verify` log of the coder ends in `exit=0`.
- On every task: each `Files` entry without `+` and `-` has a change in the diff.
- A miss goes back to the coder as a `Critical` finding in the fix rounds that exist (at most 2), then the task is held as today.
- A line `PROOF | DoD.<k> | none | <reason>` in the coder's notes stands in for the red log entry of that clause and is copied into `outcome.md` under `### T<n>`.
- Sending a proof back leaves the line `- proof | sent back | DoD.<k>, ...` in `outcome.md` under `### T<n>`.
- The task reviewer loses its Red check.
- A clause without the field ` | test:` (a plan landed before the change) is not checked against the red log; the `Verify` and `Files` checks apply always.
- Decision (user): no refusal of an old plan and no review fallback for it. Rejected: giving a `TDD: required` task without any ` | test:` field the task reviewer as today; and refusing such a plan at `build.sh start`. Reason: only plans in flight are affected, a plan is built right after it is accepted.
- Decision (user): the script reads the coder's logs. Left out: the script running `Verify` itself.

### P4 - UI reviewer and a wider final review

- `task-reviewer` is renamed `ui-reviewer` and keeps only the Mockup and UI checks; it does not run `Verify`. It reads only the references the `UI:` line names, as today; the mockup and the project's design system override them.
- It runs only on a task with a `UI:` line or a `## Mockup` section; every other task is committed with no per-task review.
- `final-reviewer` reads `testing-strategy.md` and `integration-tests.md` unconditionally, right after the spec and the plan, and checks the hygiene of the tests on the test files the build changed, as `Critical`.
- For every task of the build, the UI ones too, `final-reviewer` reads the task file and the diff of its commit and checks: each `DoD` clause is made true by the code, Must not change, Contracts, Decisions, Out of scope, a bug giving a wrong result, leftovers.
- `final-reviewer` judges every `PROOF | DoD.<k> | none | <reason>` line: `Critical` when the clause carries a decision in the logic and no test fails without the code.
- The model of a first attempt: the strongest for `Hard:` and for every `TDD: required` task; the middle one for a task with `UI:` that is not `TDD: required` and for `none (refactor)` and `none (repro)`; the cheapest for `none (no-runtime)` and `none (shape)` without `UI:`.
- `docs/review-data.md` is rewritten: the open decision closed with the numbers of the history, and a rule to compare after 10 builds against the baseline: final review `FAIL` in 25 of 128 builds, final tests `FAIL` in 23 of 85 runs, the number of `Test` findings of the final review per build, the share of UI coders that opened the named references (about 50%). If that share does not rise, the whole content of the UI references goes into the task file.
- Decision (user): the per-task reviewer is narrowed to UI, not removed. Rejected: removing it and letting `final-reviewer` check Mockup and UI once per build, because 8 of the 15 real defects of the last two weeks were in UI tasks and a script cannot prove fidelity to a mockup.
- Decision (user): the contrast script of `ui-designer` is not added to the reviewer. Reason: none of the 8 UI defects found was about contrast.
- Decision (user): the strongest model for every `TDD: required` task. The data does not show that it fails less: 7 `FAIL` on 53 first attempts against 13.8%, on harder tasks.
