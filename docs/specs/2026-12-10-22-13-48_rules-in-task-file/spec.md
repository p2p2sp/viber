# Rules in the task file

Phase P1 of narrowing the task review: the testing rules and the design references of a task reach its coder and its reviewer through the task file.

## Goal

In the Full flow (`spec-implementor`) the coder of a task often never gets the rules it is told to follow, because it must read them itself and the read is conditional; the user of the plugin pays for it in review findings and fix rounds. In the session transcripts of 1-10 December, 22 of 92 `task-coder` runs that wrote or edited tests (24%) never got the content of `testing-strategy.md`, about half of the first-attempt coders of a task with a `UI:` line opened none of the design references the line names, and in fix mode 0 of 26 did. The cause: the coder's read instructions all stand in the part of its prompt that applies only to a coder sent without `fix:`, so a coder sent with `fix:` has no such rule.

## Requirements

- R1: The script appends to the task file a section `## Testing strategy` holding the whole content of `testing-strategy.md` when the task's `Files` names a test file of its `Seam`; the test files of a `Seam` are the part after the one `|` of the `Seam` field, several files separated by commas, each with an optional ` (<note>)` behind it.
- R2: The script appends to the task file a section `## Integration tests` holding the whole content of `integration-tests.md` when the task's `Tests` is `integration`.
- R3: For a fix that has no task (the coder is sent `spec:` in place of `task:`), the script appends both contents, the one of R1 and the one of R2, to the fix file when a finding in it has the kind `Test`.
  - R3.1: the fix file of the final review
  - R3.2: the fix file of a round of the final tests
- R4: For a task with a `UI:` line the script appends to the task file a section `## UI references` holding, for each name on that line, the full path of its reference file (`<name>.md` among the `ui-designer` references of the plugin) and that name's line of the index of those references (the line ``- `<name>` - <what it decides>``), and one sentence telling the reader to read each file whole before building, fixing and reviewing.
- R5: The agent's prompt holds no conditional instruction to read `testing-strategy.md`, `integration-tests.md` or the `ui-designer` references; the agent takes these rules from the sections of the task file (R1, R2, R4) [CHANGED - was: the prompt tells the agent to read, or cites, these files at their path in the plugin; the coder's instructions stand in its section `## Build`, which opens with "No `fix:`: build the task."]
  - R5.1: `task-coder`; the coder of a fix with no task takes them from its fix file (R3)
  - R5.2: `task-reviewer`; its Tests, Integration tests and UI checks judge against the sections of the task file

## Out of scope

- The task reviewer still runs on every task it runs on today and keeps all its checks.
- `final-reviewer` is not changed in this phase.

## Must not change

- The Simple flow and the Direct flow; `simple-coder` keeps its own read of `testing-strategy.md`.
- Every section the task file holds today, `## Mockup` included, and the `DoD.<k>` numbering of the clauses.

## Decisions

- D1: The testing strategy and the integration tests rules are delivered as content by the script (R1, R2, R3), not by a read the agent performs. Rejected: an unconditional order at the top of each agent's prompt to read both references whole. Reason: a read stays the agent's choice and the measured reads were skipped.
- D2: The design references of a `UI:` task are delivered as paths with their index lines (R4), not as content. Rejected: the whole content of each named reference in the task file (up to about 30 KB for five references). Reason: the user did not want that many lines pasted into the task file.
- D3: The coder is not told to invoke the whole `viber:ui-designer` skill. Reason: the skill is a design mode and the `UI:` line narrows the references on purpose, the mockup settling the rest.

## Constraints

- The names a `UI:` line may hold are kept in two places that stay in step: the planner's check and the Build group of the index of the `ui-designer` references. With R4 the format of an index line becomes something the script reads.

## Tests

R1, R2 and R4 are visible in the task file the script writes, R3 in the fix files of the close; each has an existing test file (see Code). They run with `node --test "tests/**/*.test.ts"` from the repository root.

## Code

- viber/agents/task-coder.md:29 | in `## Build`, which opens with "No `fix:`: build the task.": "Before writing or editing a test: read `${CLAUDE_PLUGIN_ROOT}/references/testing-strategy.md`" | R5
- viber/agents/task-coder.md:30 | in the same section: read `integration-tests.md` right before writing or editing an integration test | R5
- viber/agents/task-coder.md:32 | in the same section: read `${CLAUDE_PLUGIN_ROOT}/skills/ui-designer/references/<name>.md` for each name on the `UI:` line | R5
- viber/agents/task-reviewer.md:22 | UI check: read `${CLAUDE_PLUGIN_ROOT}/skills/ui-designer/references/<name>.md` for each name on the `UI:` line | R5
- viber/agents/task-reviewer.md:24 | Tests check: read `${CLAUDE_PLUGIN_ROOT}/references/testing-strategy.md` | R5
- viber/agents/task-reviewer.md:25 | Integration tests check: cites `${CLAUDE_PLUGIN_ROOT}/references/integration-tests.md` | R5
- viber/agents/simple-coder.md:21 | its own read of `testing-strategy.md`, which stays | R5
- viber/skills/spec-implementor/scripts/lib/build-cut.ts:52-81 | `cutTask` builds the task file: the task, the covered spec lines, `## Mockup` with the path of the mockup, the whole-spec sections and `## Built before`; no rule of testing and no design reference; every coder, in fix mode too, and the reviewer of the task read the file whole | R1, R2, R4
- viber/skills/spec-implementor/scripts/lib/build-run.ts:175 | calls `cutTask` | R1, R2, R4
- viber/skills/spec-implementor/scripts/lib/build-close.ts:314 | writes the fix file `fix/final-review.md` | R3
- viber/skills/spec-implementor/scripts/lib/build-close.ts:350 | writes the fix file `fix/tests-<round>.md` | R3
- viber/agents/final-tester.md:23 | writes the kind `Test` for each failing test | R3
- viber/references/testing-strategy.md | the testing strategy, 2976 bytes | R1, R3
- viber/references/integration-tests.md | the integration tests rules, 2330 bytes | R2, R3
- viber/skills/ui-designer/references/index.md | its Build group lists the names a `UI:` line may hold, one line ``- `<name>` - <what it decides>`` per name | R4
- viber/skills/planner/scripts/lib/plan-check.ts | `UI_REFS`, the names a `UI:` line may hold | R4
- viber/skills/planner/scripts/lib/plan-check.ts:124-126 | reads the test files of a `Seam` field | R1
- tests/skills/spec-implementor/scripts/lib/build-cut.test.ts | the tests of the task file | R1, R2, R4
- tests/skills/spec-implementor/scripts/lib/build-close.test.ts | the tests of the fix files of the close | R3

## Phases

Shared facts:

- The change narrows the per-task review of the Full flow (`spec-implementor`) and replaces the review of the logic by three things: the rules delivered into the task file, a plan that names the tests, and checks of the script after the coder. The planning reviewers (`spec-reviewer`, `plan-reviewer`, `simple-reviewer`) stay and hold the plan harder.
- Data, both profiles, 10 November to 10 December: 131 builds, 1803 reviewed tasks, the first review ends `FAIL` on 13.1% of them; of 389 blocking findings 54% are test hygiene, 27% a test that cannot fail, 10% a defect of production code, 8% bookkeeping; each of the 15 production defects whose report line could be matched broke a criterion already written (8 a `DoD` clause, 4 the UI check, 3 an `R`).
- A coder fixes what it is told exactly: after a `FAIL` the second review passed in 230 of 258 cases.
- Unchanged in every phase: the Simple flow, the Direct flow, the coder's effort, the strongest model on every attempt after the first.
- Out of scope in every phase: the script never runs `Verify` itself and never reverts code to rerun a test; the coder gets no instruction to check its own work; the UI reviewer never invokes the whole `viber:ui-designer` skill.
- Assumed, not verified: a `Verify` that passes always ends its log with `exit=0`; the name of a failing test stands in the red log of every test runner in use as the plan wrote it; about 40% of the tasks carry `UI:` or a mockup and about 14% carry `UI:` and `TDD: required`; coding more tasks on the strongest model most likely raises the cost of a build above what the narrower review saves, no amount was computed.

### P1 - Rules in the task file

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
