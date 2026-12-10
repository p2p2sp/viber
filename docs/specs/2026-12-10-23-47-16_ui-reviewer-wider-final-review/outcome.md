# Outcome: UI reviewer and a wider final review

## Summary

Delivered: all 11 tasks done and committed, tests PASS. The per-task review of the Full flow is now `viber:ui-reviewer` (UI and Mockup checks only, kind `UI` only, no `Verify` run) and runs only on a task with a `UI:` line or a `## Mockup` section, `none (no-runtime)` included; every other task is committed after the script checks (R1 to R8, R29.6 to R29.9, R30). The final review reads the testing references, checks test hygiene, every task file with its diff (HEAD for a no-change task) and judges every `PROOF` line (R9 to R15). A first attempt runs on `opus` for every `TDD: required` task (R16, R29.10). A red-check fix writes a `late:` PROOF line instead of a red run, stated consistently in `tdd.md`, the fix line and `task-coder`, and the fix log is named with `spec:` (R17 to R20). Root and plugin `CLAUDE.md`, `review-data.md`, README and the flow diagram are updated (R21 to R28, R29.1 to R29.5).
Not delivered: none
Spec drift: none
Next: three final-review Minor findings stand: `viber/agents/final-reviewer.md:3` (frontmatter description is stale after R11), `docs/review-data.md:10` (13.8% misread as the share of 7 of 53, which is 13.2%) and `docs/review-data.md:18` (measures named by this spec's R25.x ids). A T5 Minor stands: the test "keeps sonnet for a UI task that is not TDD: required and haiku for a shape task" in `tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts:503` proves no DoD clause. T5 also left unrun the plan-order and plan tests that may still expect `sonnet` for a `TDD: required` task, since its `Verify` named only `build-tasks.test.ts`.

## Tasks

- T1 - Narrow the per-task reviewer to ui-reviewer: done df99beb
- T2 - Review only a task with UI or a mockup: done a1a6d38
- T3 - Give the red-check fix a rule without a red run: done 7a2a0fd
- T4 - Name the log of a fix with spec: in task-coder: done 0150b49
- T5 - Code every TDD: required task on opus from the start: done a2dfd06
- T6 - Have the final review check the hygiene of the tests: done 594ad42
- T7 - Have the final review check every task of the build: done c688436
- T8 - Name ui-reviewer and the PROOF note in both CLAUDE.md: done 133f1cd
- T9 - Replace review-data.md with the closed decision: done 387cef0
- T10 - Reword the README to the new review and models: done b54b045
- T11 - Reword the flow diagram to the new review: done c941b90

## Notes

### T1

- decision | Minor line of the report format, no check of ui-reviewer writes Minor | kept the `- Minor | <path>:<line> | <what is wrong>` format line, the library still reads it; no Minor definition left in the agent
- decision | Proof section named "a command you ran", no command is left for the reviewer | reworded to code of the diff only, the Mockup and UI check's proof rules unchanged
- decision | DoD.3 needs the UI check to read only the named references, its text said "each reference file that the section names" | added "only" in the UI check's reading sentence, nothing else in the two checks changed
- decision | Intro "Gate the work of one task" would invite checks it lost | reworded to "Gate the UI of one task"
- decision | Comment of build-findings.ts lists every kind for all reviewers | added one line saying ui-reviewer writes UI alone; no code line changed

### T2

- decision | what counts as a UI line and a Mockup heading | a `UI:` field with a non-empty value, and a line matching /^## Mockup\s*$/m in `<work>/tasks/T<n>.md` (a missing task file reads as none)

### T3

- decision | the wording of the late reason in the red-check fix line (R17) | the reason names the place in the code that stops the red run, as the PROOF rule of tdd.md does for none
- decision | the fix line of a red-check miss carries the notes line format with its own pipes (R18.2) | written as the task's DoD.1 gives it; the check file is handed to the coder only and never parsed by readFindings, so the pipes are harmless there
- decision | the red log rule of task-coder.md on a red: log that exists (R18.3) | kept as it was minus "and is no run of that count" (R19); no sentence contradicts R17, because a fix round is always after code in the tree

### T5

- Minor | tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts:503 | Leftover: the test "keeps sonnet for a UI task that is not TDD: required and haiku for a shape task" proves no DoD clause of the task (DoD.1 names only the TDD: required case, R16.2); it asserts behaviour unchanged by the diff

### T6

- decision | Out of scope of final-reviewer lists a task's own tests, against the new test hygiene check (R10) | Read the exclusion as the tests' pass or fail, which one task's review gates; the hygiene check of the test files stays in Search.

### T7

- decision | the labels of the three lines the final-review brief gains after the five of today | tasks:, notes: and state:, read by final-reviewer.md
- decision | how final-reviewer judges a PROOF line (R14) | it checks the reason against the code the reason names, and reports Critical on the DoD.<k> when the clause carries a decision in the logic and no test fails without the code

### T8

- decision | Root CLAUDE.md line on the UI references: the path it named (${CLAUDE_PLUGIN_ROOT}/skills/ui-designer/references/) or the section it reads | named the section `## UI references` of the task file, as R22 and the build-cut section say; the directory sentence stays

### T9

- decision | Whether a task without UI or Mockup keeps a per-task review once the review is narrowed to UI | No per-task review for it; ui-reviewer runs only on UI or Mockup tasks (D4); the final review checks the build as a whole.
- decision | Which numbers the closed decision cites, since the old file's grep matches only one outcome line | Only the numbers the task names from D1, D3 and D5 (8 of 15, 7 of 53, 230 of 258); no count taken from the old grep.

### T11

- decision | The final-reviewer node has three text rows and no element may be added or moved (DoD.5), so the new checks had to fit beside the old ones in those rows | The old three lines are kept in meaning and compressed: the requirement and consumer checks stay, the Critical rule reads "Critical: fixed once, own commit"
- decision | The R28.2 label runs from x=832 and crosses the FAIL arrow at x=1130 if it is longer than about 40 characters | The label reads "skipped with no UI: line and no mockup" (38 characters)

### Close

- final review | Minor | viber/agents/final-reviewer.md:3 | The frontmatter description is stale after R11: "Reviews a finished build as a whole for what no single task shows." while the body (:11) now reads "what no single task shows, and each task against its own task file."
- final review | Minor | docs/review-data.md:10 | Misquotes D3: "7 `FAIL` on 53 first attempts, 13.8%, on harder tasks." reads 13.8% as the share of 7 of 53 (which is 13.2%); the spec's D3 says "7 `FAIL` on 53 first attempts against 13.8%", 13.8% being the comparison rate.
- final review | Minor | docs/review-data.md:18 | The measures are named by this spec's ids ("R25.1", "R25.2", "R25.3", "R25.4" at :18-21 and in the heading at :23), which mean nothing to a reader of the document outside this run's spec.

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

### P3 - Checks of the script after the coder (built)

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

### P4 - UI reviewer and a wider final review (built)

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
