# Criteria and test names in the plan

Phase P2 of a split change whose P1 is built: the spec gives concrete values per case, the plan names the tests, and the coder and task reviewer follow those names.

## Goal

The per-task review of the Full flow (`spec-implementor`) catches defects that the plan had already settled. The plan names neither the tests nor the concrete values of a decision, so the task reviewer judges after the fact what the plan reviewer could have held at the lowest cost. This affects the user running builds and the coders and reviewers of each task.

## Requirements

- R1: An `R` that carries a decision in the logic gives, as sub-items, the boundary values and the result of each case, each sub-item in the shape `  - R<n>.<k>: <input or state with a concrete value> -> <result>`.
- R2: The sub-item shape of R1 is given where a spec is written:
  - R2.1: the spec template
  - R2.2: `spec-writer`
- R3: `spec-reviewer` reports an `R` that carries a decision in the logic without the sub-items of R1.
- R4: `spec-check.sh` checks only the numbering and the form `  - R<n>.<k>: <text>` of sub-items, and accepts a sub-item with or without ` -> `.
- R5: A `DoD` clause of a `TDD: required` task that does not end in ` (no test)` states the input or the state and the expected result with concrete values.
- R6: A case gets a clause of its own only where it flips the outcome of the decision; the other variants of one input stand as values in one clause.
- R7: A clause of R5 ends in a ` | test:` field naming its test (the name as D2):
  - R7.1: a clause proven by a unit or composite test: ` | test: <test name>`
  - R7.2: a clause proven only by an integration test: ` | test: <test name> (integration)`
- R8: Several clauses may name the same test; an integration test is one scenario per path, named by every clause of that path.
- R9: The clause shape of R5 to R7 is given where a plan is written:
  - R9.1: the plan template
  - R9.2: `plan-writer`
- R10: `plan.sh check` requires every clause of a `TDD: required` task to end in ` (no test)` or in the ` | test:` field of R7. [CHANGED - was: `plan.sh check` only checks that `DoD` has at least one non-empty clause; no script reads the ` (no test)` mark]
- R11: `plan.sh check` refuses a plan in each of these cases:
  - R11.1: a ` | test:` field on a task that is not `TDD: required`
  - R11.2: a clause marked ` (integration)` on a task whose `Tests` does not include `integration`
  - R11.3: an empty test name
- R12: In `plan-reviewer`, each of these findings fails a plan alone:
  - R12.1: a wrong ` (no test)` mark
  - R12.2: a wrong test layer
  [CHANGED - was: a ` (no test)` finding and a test layer finding never fail a plan alone (section `## Never alone`)]
- R13: `plan-reviewer` reports each of these cases, each failing the plan alone:
  - R13.1: a clause of a `TDD: required` task without ` (no test)` that does not state a concrete value of the input or state and the expected result
  - R13.2: separate clauses for variants that do not flip the outcome of the decision
  - R13.3: a test name that describes how and not what the system does
- R14: The coder writes exactly the tests the clauses name, with the names they give, and no `PROOF` line for them. [CHANGED - was: the coder writes the unit and composite tests its `DoD` clauses need]
- R15: `task-reviewer` checks the tests the clauses name:
  - R15.1: a test named by a clause that is missing from the diff is `Critical`
  - R15.2: a test named by a clause that does not prove its clause is `Critical`
  - R15.3: a test of the diff that no clause names is a finding, as a test written for a ` (no test)` clause is today
- R16: A `TDD: required` task in which no clause carries a ` | test:` field (a plan landed before this change) is built and reviewed as today:
  - R16.1: the coder writes the tests its clauses need
  - R16.2: the reviewer does not compare tests with names
- R17: The task file's sections are named by heading only, with no `R` ids of the P1 spec, which mean something else in the spec of the task being built:
  - R17.1: `task-coder`
  - R17.2: `task-reviewer`
  [CHANGED - was: they cite the P1 spec's ids (R1, R2, R4, R3)]
- R18: The pointer of the testing strategy text to the integration tests rules holds where the text is pasted:
  - R18.1: the task file
  - R18.2: the fix file
  [CHANGED - was: it says "read `integration-tests.md` beside this file", which names no file once pasted]
- R19: The comment on the read of the rule texts at build start says they are read before the first task file is written and that one that cannot be read refuses the start (D9). [CHANGED - was: it says the rule texts are read before any write, but the plan copy is written first]
- R20: The build-cut test `exports the plugin's rule paths, each with / as its only separator` no longer exists (D10). [REMOVES - reason: it checks only the shape of constants exported by P1's T2, a `TDD: none (shape)` task, and proves no clause of its task]

## Out of scope

- The behaviours of the later phases (P3, P4) under `## Phases`.
- The stale lines of the root `CLAUDE.md` (D8).

## Must not change

- The Simple and Direct flows (they have no `DoD`).
- The place sub-items of a spec (R4).
- `checkPlaces`: each sub-item `R<n>.<k>` is named in a `DoD` clause of a task covering `R<n>`; one clause may name several sub-items.
- `plan.sh split`.
- Every section P1 appends to the task file.
- `cutTask` numbering the clauses as `- DoD.<k>: <clause>` verbatim.
- The Red check of `task-reviewer`, which reads the `red:` log (D5).
- The order at build start: the plan copy is written before the rule texts are read (D9).

## Decisions

- D1: The sub-items of R1 carry ` -> <result>` through the spec template and `spec-writer`, and `spec-check.sh` keeps checking only the numbering (R2, R4). Rejected: `spec-check.sh` refusing a sub-item without ` -> `, because it would also refuse the existing place sub-items that have no result.
- D2: `<test name>` is the test's title verbatim, the string passed to `it` / `test`, without the `describe` names and without the file path, unique within the test files of the task's `Files`. Rejected: the full `describe > test` path; `<test file>: <test title>`.
- D3: `plan.sh check` also refuses the cases of R11. Rejected: only the rule of R10; allowing the field outside `TDD: required` unchecked.
- D4: `plan-reviewer` also reports the cases of R13. Rejected: only R13.1 and R13.2; nothing beyond removing `## Never alone`.
- D5: In this phase `task-reviewer` checks the named tests (R15) and its Red check stays unchanged. Rejected: `task-reviewer` unchanged, leaving the names to a later script check.
- D6: A plan landed before this change is built and reviewed as today (R16).
- D7: This phase also fixes four Minor findings left by P1 (R17 to R20).
- D8: The stale lines of the root `CLAUDE.md` (the UI reference paths; "no script reads the mark" and its change-together list, which lacks `plan-check.ts`, `spec-writer` and `spec-reviewer`) are left to `/viber:memory`; no build edits the root `CLAUDE.md`. The build's `memory-writer` may suggest the wording in `outcome.md`.
- D9: The comment of R19 is reworded to be true; the behaviour is unchanged. Rejected: moving the read of the rule texts before the write of the plan copy.
- D10: The test of R20 is deleted. Rejected: keeping it unchanged and closing that finding with no change.

## Constraints

- `.ts` runs directly on Node 22.18+ with erasable syntax only.
- Tests run with `node --test "tests/**/*.test.ts"`.
- The fields of the plan template match the field list of the plan parser and the header of `plan.ts`.
- The sections of `spec-check.sh` match the spec template.
- Bash scripts target bash 3.2.

## Tests

The `plan.sh check` rules (R10, R11) at the plan check unit tests, which cover no `DoD` rule today; `spec-check.sh` (R4) at its own tests; the build-cut unit tests, from which R20 removes one test. Agent prompts and templates have no tests. A deliberately changed expectation is marked `// Changed on purpose: <why>`.

## Code

- viber/skills/spec/references/spec-template.md:11 | sub-items written as `  - R1.1: <place or case>` for an `R` holding in 2 or more named places or cases | R1, R2
- viber/agents/spec-writer.md:32 | writes those sub-items | R2
- viber/agents/spec-reviewer.md:18 | reports an `R` naming several places or cases in its sentence instead of sub-items | R3
- viber/skills/spec/scripts/spec-check.sh:40-43,181-191 | checks only the numbering and the form of sub-items | R4
- viber/skills/planner/references/plan-template.md:15-17 | a `DoD` clause is one `- ` line under `DoD:`; on `TDD: required` a clause holding no decision in the logic ends in ` (no test)` | R5, R6, R7, R9
- viber/skills/planner/scripts/lib/plan-parse.ts:52,96-98 | parses `DoD` clauses raw, unnumbered, with no suffix read | R10, R11
- viber/skills/planner/scripts/lib/plan-check.ts:155-159 | only checks that `DoD` has at least one non-empty clause | R10, R11
- viber/skills/planner/scripts/lib/plan-check.ts:267-290 | `checkPlaces` requires each sub-item to be named in a `DoD` clause of a task covering its `R` | R1
- viber/agents/plan-reviewer.md:22 | TDD check defining the ` (no test)` finding | R12, R13
- viber/agents/plan-reviewer.md:23 | Tests check defining the test layer finding | R12
- viber/agents/plan-reviewer.md:42-44 | section `## Never alone` | R12
- viber/agents/plan-writer.md:15 | takes the wording of each field from the template | R9
- viber/agents/plan-writer.md:32-33,51-57 | says nothing about test names or values | R9
- viber/agents/task-coder.md:22 | cites the P1 spec's id R1 | R17
- viber/agents/task-coder.md:29-30 | "the unit and composite tests of every clause", "Write only the tests the `DoD` clauses need" | R14, R16
- viber/references/tdd.md:7 | "write every unit and composite test the task needs from its `DoD` clauses" | R14, R16
- viber/agents/task-reviewer.md:18 | reviews each `DoD.<k>` and on `TDD: required` names the test of the diff that fails without that code, bar a ` (no test)` clause | R15, R16
- viber/agents/task-reviewer.md:19 | Red check reading the `red:` log | R15
- viber/agents/task-reviewer.md:22,24,25 | cites the P1 spec's ids R2, R4, R3 | R17
- viber/agents/task-reviewer.md:24 | a test of the diff written for a ` (no test)` clause is a finding | R15
- viber/references/testing-strategy.md:8 | "read `integration-tests.md` beside this file" | R18
- viber/references/testing-strategy.md:26 | a test name describes what, not how, the system does | R13
- viber/skills/spec-implementor/scripts/lib/build-cut.ts:69-80 | `cutTask` numbers clauses as `- DoD.<k>: <clause>` verbatim | R7
- viber/skills/spec-implementor/scripts/lib/build-cut.ts:99 | pastes the testing strategy text into the task file | R18
- viber/skills/spec-implementor/scripts/lib/build-close.ts:134 | pastes the testing strategy text into the fix file | R18
- viber/skills/spec-implementor/scripts/lib/build-run.ts:120,147 | the comment at 147 says the rule texts are read before any write; the plan copy is written at 120 first | R19
- tests/skills/spec-implementor/scripts/lib/build-cut.test.ts:141-146 | the test `exports the plugin's rule paths, each with / as its only separator` checks only the shape of constants exported by P1's T2, a `TDD: none (shape)` task | R20
- tests/skills/planner/scripts/lib/plan-check.test.ts | `plan.sh check` rules; no test of the `DoD` rules | R10, R11
- tests/skills/spec/scripts/spec-check.test.ts | `spec-check.sh` tests | R4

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

### P2 - Criteria and test names in the plan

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
