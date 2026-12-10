# Outcome: Checks of the script after the coder

## Summary

Delivered: after every task coder's `DONE`, with a reviewer or without, the build script now checks the red log of each named unit or composite test (R1 to R3, R10), the fixed `Verify` log that it deletes before each dispatch (R4 to R6) and each `Files` entry against HEAD, globs included (R7). The checks run after the first coding, a review fix round, a refused commit and a fix of the script's own findings (R8, R9). A miss goes back to the coder as a `Critical` line in `fix/T<n>-check.md` on the tree check's attempt counter (R11, R12). `PROOF | DoD.<k> | none | <reason>` lines are accepted and copied into `outcome.md`, and a proof sent back leaves `- proof | sent back | ...` (R13 to R16). The task reviewer has no Red check and no `red:` line (R17). `plan.sh check` refuses a `Verify` result that names a non-zero exit, and `plan-writer` and `plan-reviewer` hold the same rule (R18 to R20).
Not delivered: none
Spec drift: none
Next: four Minor findings of the final review stand open. (1) `viber/agents/task-coder.md:54` still refers to the 1/2 run count that was removed. (2) `task-coder.md:53` names no log path for the runs of a fix with `spec:`, including the close's fix coders. (3) The red-check fix line in `viber/skills/spec-implementor/scripts/lib/build-tasks.ts:138` tells the coder to log a red run, which contradicts `task-coder.md:54` and `tdd.md:12`. (4) The `decisionsOf` rule in `CLAUDE.md:47` names only `DECISION |`, although `PROOF |` lines are copied too. The Critical finding about `test-run.md:54` was fixed in the final review and not reviewed again. Phase P4 (`ui-reviewer`, wider `final-reviewer`) is not built: start it from `/viber:intent` on this outcome.

## Tasks

- T1 - Refuse a Verify result that names a non-zero exit: done 7558494
- T2 - Teach plan-writer that Verify holds at exit=0: done edaaf69
- T3 - Make plan-reviewer fail a Verify that expects failure: done 472eefd
- T4 - Check the coder's Verify log on every DONE: done eadf96c
- T5 - Hold each Files entry to a change against HEAD: done fc365fb
- T6 - Check each named test against the red log: done 1d43340
- T7 - Copy the coder's PROOF lines into the outcome: done 6f679fe
- T8 - Take the red run out of the task review: done fcce619

## Notes

### T3

- decision | Report tag of a Verify finding (the report line `F1 - <tag>`) | the task id, as the report's `T<n>` tag, the same form the other task findings use

### T4

- decision | task-coder's unread-run rule keeps the first log beside the second, but the Verify log is one fixed overwritten path (R4) | the second run overwrites the same `<blocked:>.verify.log`; the `.1.log`/`.2.log` rule is gone
- decision | hold reason when only the Verify log missed | `verify check` (`tree check` when the tree missed too)

### T5

- decision | a glob's matched files | read from ctx.files() (the tree list) filtered by globRegex, the way ownedFiles reads it
- decision | a missing unmarked file | only the existing 'tree does not hold it' line, no second 'does not differ' line

### T6

- decision | which tasks the red check reads | only `TDD: required` tasks, the ones whose brief carries `red:`
- decision | the retry reason when only the red log missed | `red check`; a tree miss wins, then a Verify miss
- decision | repeated misses of the same clauses | the `- proof | sent back` line is written once per distinct text
- review | Critical by kind | DoD 1

### Close

- final review | Minor | viber/agents/task-coder.md:54 | stale: "The red run of `tdd.md` is logged to `red:` and is no run of that count." refers to the 1/2 run count removed from line 53
- final review | Minor | viber/agents/task-coder.md:53 | the log rule now names only the `Verify` log, so the runs of a fix with `spec:` (task-coder.md:46 "With `spec:` run the tests the findings name", the close's final-fix and test-fix coders) have no log path, while test-run.md:14 says "The log path is the one the agent's own rule names"
- final review | Minor | viber/skills/spec-implementor/scripts/lib/build-tasks.ts:138 | the red-check fix line tells the coder to "write the test named ..., see it fail, and log that red run", which contradicts task-coder.md:54 "with the code in the tree run no red" and tdd.md:12 "Never delete or rename that log", so a coder sent back after the code exists gets two conflicting instructions
- final review | Minor | CLAUDE.md:47 | the `decisionsOf` rule still names only the `DECISION |` line, but decisionsOf (build-state.ts:160) now copies `PROOF |` lines too and the `- proof | ...` note format is a new coupling of task-coder, tdd.md, decisionsOf and the header of build.ts
- final review | fixed, not reviewed again:
  - Critical | viber/agents/task-coder.md:55 | Contract | the coder's rule for an unread Verify run now contradicts the shared reference it is told to follow for every command (task-coder.md:51 "follow it for every command this agent runs"); the build changed task-coder alone, though CLAUDE.md says test-run.md and its four agents change together. If the coder follows the reference, the second, read run goes to a new file and the fixed log the script reads (R4, R6) keeps the unread first run, so verifyCheck (build-tasks.ts:105-108) reports a miss on a Verify that passed | change viber/references/test-run.md:54 to defer the log of the second run to the agent's own rule (or say that an agent with a fixed log overwrites it), keeping it consistent with final-tester, task-reviewer and simple-coder
      task-coder.md:55: "An unread run (as `test-run.md` defines it) is run once more, into the same log, overwriting it."
      test-run.md:54: "An unread run is run once more, with the same command, into a new log file. The first log is kept beside it and never overwritten."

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
