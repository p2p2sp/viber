# Checks of the script after the coder

The build script, not the task reviewer, proves after each task coder that the tests failed before the code, that `Verify` passed and that the named files changed (phase P3 of the split).

## Goal

In the Full flow (`spec-implementor`) the per-task review is to be narrowed. Today the proof that a task's tests fail before the code, that `Verify` passed and that the named files changed rests with the task reviewer, so a task without a reviewer has none. Moving that proof to the build script makes it hold on every task, with a reviewer or without.

## Requirements

- R1: For each `DoD` clause ending in ` | test: <name>` without ` (integration)`, the script checks the red log for that clause, unless R13 applies; `<name>` is matched as a verbatim, case sensitive substring.
  - R1.1: no red log: a miss.
  - R1.2: a last line `exit=0`, or a last line that is no `exit=` line: a miss.
  - R1.3: a last line such as `exit=1` with `<name>` in the log: no miss.
  - R1.4: `<name>` absent from the log, or present only with a different case: a miss.
- R2: A clause marked ` (integration)` is not checked against the red log; it is checked by `Verify` only (R6).
- R3: A clause without the field ` | test:` (a plan landed before the change) is not checked against the red log; R6 and R7 apply to its task all the same.
- R4: The coder writes every `Verify` run also to the fixed log `<work>/blocked/T<n>.md.verify.log`, overwriting it each time. [CHANGED - was: the coder logs a run to `<blocked:>.<n>.log`, 1 for the first run and 2 for the second, repeated runs overwrite `.1.log`, a `.2.log` of an earlier round can remain, and no script code knows these names]
- R5: The script deletes the `Verify` log of R4 before every dispatch of the coder of that task, so the log it reads comes from the current return.
- R6: The script reads only the `Verify` log of R4 and checks its last line.
  - R6.1: no `Verify` log: a miss.
  - R6.2: a last line `exit=0`: no miss.
  - R6.3: a last line `exit=1`, or a last line that is no `exit=` line: a miss.
- R7: Each `Files` entry is checked against HEAD at the coder's return, a miss otherwise; the existing checks of a `+` and a `-` entry stay. [CHANGED - was: only that a file exists: a `+` entry must exist, a `-` entry must be gone, an unmarked entry must exist; globs are skipped and an unmarked entry is never checked for a change]
  - R7.1: an unmarked path must differ from HEAD.
  - R7.2: a glob entry needs at least one matching file that differs from HEAD.
- R8: The checks of R1, R6 and R7 run on every `DONE` return of a task coder, before the review.
  - R8.1: after the first coding.
  - R8.2: after a fix round of the review.
  - R8.3: after a refused commit.
  - R8.4: after a fix round of the script's own findings (R11).
- R9: The checks of R8 run on every task, with a reviewer or without.
  - R9.1: a reviewed task.
  - R9.2: a `TDD: none (no-runtime)` task, which goes to its commit with no review.
- R10: The red log is checked the same way on every return of R8; it stays from the first run.
- R11: Each miss is written as a line `- Critical | <place> | <kind> | <what> | <fix>` to `fix/T<n>-check.md` and the task goes back to its coder.
- R12: The misses of R11 count on the same attempt counter as today's tree check: the second failed attempt in a row holds the task as today; the review rounds are not used by them.
- R13: A line `PROOF | DoD.<k> | none | <reason>` in the coder's notes stands in for the red log entry of clause `<k>`.
- R14: The coder may write the line of R13 only when the named unit or composite test cannot fail on the code before the change because the behaviour already exists; `<reason>` names that place in the code. [CHANGED - was: the coder writes no `PROOF` line]
- R15: The script copies each line of R13 into `outcome.md` under `### T<n>`, the way `DECISION |` lines are copied there today.
- R16: Sending a proof back leaves the line `- proof | sent back | DoD.<k>, ...` in `outcome.md` under `### T<n>`, naming the clauses whose red log entry was missing.
- R17: The task reviewer's part in the red run goes. [REMOVES - reason: the proof that a task's tests fail before the code moves from the task reviewer to the build script, so it holds on every task, with a reviewer or without]
  - R17.1: the reviewer's brief carries no `red:` line.
  - R17.2: the task reviewer has no Red check.
  - R17.3: the line `- Minor | - | No red run: <reason>` is written nowhere.
- R18: `plan.sh check` prints a `FIX` line when the text after ` => ` in `Verify` contains, case ignored, one of these.
  - R18.1: `exit` followed by a number other than 0.
  - R18.2: `exit code 1`.
  - R18.3: `exits 1`.
  - R18.4: `non-zero`.
  - R18.5: `nonzero`.
- R19: `plan-writer` gets the rule: the result of `Verify` always holds at `exit=0`; a check that passes when a command finds nothing is inverted with `!`.
- R20: `plan-reviewer` fails a plan whose `Verify` result describes a failing command in other words (for example "grep finds nothing").

## Out of scope

- The script running `Verify` itself.
- Reverting code to rerun a test.
- An instruction to the coder to check its own work.
- The close's fix coders (final fix, test fix): they are no task coders and get no checks of R8.
- Renaming or narrowing `task-reviewer` beyond the Red check (phase P4).

## Must not change

- The Simple flow and the Direct flow.
- The review rounds of `fixRound`.
- The existing checks of the tree check.
- Every section of the task file.
- The coder's effort and model.

## Decisions

- D1: No refusal of an old plan and no review fallback for it (R3). Rejected: giving a `TDD: required` task without any ` | test:` field the task reviewer as today, and refusing such a plan at `build.sh start`. Reason: only plans in flight are affected, a plan is built right after it is accepted.
- D2: The script reads the coder's logs and never runs `Verify` itself (R1, R6).
- D3: A `Verify` is never green on a non-zero exit (R18 to R20). Rejected: leaving the plan as it is and letting such a task be sent back and held; a rule in `plan-writer` and `plan-reviewer` only with no script check. Reason: in the P2 build the coder disputed four `Verify` commands (T4 to T7, `grep` that prints 0 or no line and exits 1, the result the plan declared), a trap once the script requires `exit=0`.
- D4: The misses use the attempt counter of the tree check, not the review rounds (R12). Rejected: `fixRound`, where a miss of the script uses one of the 2 rounds shared with the review.
- D5: A fixed `Verify` log the script deletes before each dispatch (R4 to R6). Rejected: the script picking the newer of `blocked/T<n>.md.1.log` and `.2.log` by modification time with the coder unchanged.
- D6: A test name is matched as a verbatim, case sensitive substring (R1). Rejected: matching with case ignored and whitespace squeezed to one blank.
- D7: Globs are checked against HEAD (R7). Rejected: skipping globs as the tree check does.
- D8: `red:` stays only in the coder's brief (R17). Rejected: keeping `red:` in the reviewer's brief for reading, with no Red check.
- D9: A `PROOF` line only for a behaviour that already exists (R14). Rejected: allowing the line whenever the coder cannot get a red run of the named test, for any reason.
- D10: The checks run on every `DONE` return (R8, R10). Rejected: checking only the first `DONE` and leaving fix rounds to the review.

## Constraints

- `.ts` runs directly on Node 22.18+ with `.ts` import extensions and erasable syntax only.
- The block format, body labels, return lines and the review report line change together in `build.ts`'s header, the skill and the agents.

## Tests

Unit tests at the script seams: `taskEvent` driven with the fake git port (its `diff` and `dirtyPaths` list) for R1 to R13 and R16; the existing fixtures with `TDD: none (shape)` tasks that return `DONE` must pass the new checks or be adapted. The outcome copy beside the existing `decisionsOf` tests for R15. `plan.sh check` for R18.

## Code

- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:15-19 | `MAX_ATTEMPTS = 2` | R12
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:27 | a `TDD: none (no-runtime)` task is not reviewed | R9
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:30 | the line `red: <work>/blocked/T<n>.md.red.log`, only on a `TDD: required` task | R1, R17
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:60-85 | `treeCheck`: a `+` entry must exist, a `-` entry must be gone, an unmarked entry must exist; globs skipped | R7, R8
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:103 | the coder's brief gets `red:` | R5, R17
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:124 | the reviewer's brief gets `red:` | R17
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:131-149 | `hold` | R12
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:152-157 | `retry` | R11, R12
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:160-168 | `fixRound`, `MAX_ROUNDS = 2` | R12
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:173 | the task commit's filter commits files `blocked/T<n>...` with the task | R4
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:228-242 | `coderBack` runs `treeCheck`; `run.attempt` reset to 0 after a clean check (line 236); a no-runtime task goes straight to `commitTask` (line 242) | R8, R9, R12
- lib/build-findings.ts:6-10 | format of the line `- Critical | <place> | <kind> | <what> | <fix>` | R11
- lib/ports.ts:30-49 | the git port's `dirty` | R7
- lib/build-run.ts:178 | `start` removes the `blocked` directory | R4, R10
- lib/build-state.ts:155-163 | `decisionsOf` copies `DECISION |` lines of the coder's notes; no code reads or writes a `PROOF |` line | R15
- lib/build-state.ts:170-172 | `renderOutcome` writes them under `### T<n>` | R15, R16
- lib/build-close.ts | the close's fix coders `blocked/final-fix.md`, `blocked/test-fix.md` | R8
- build.ts:216-218 | header names the reviewer's `red:` line and the Minor line | R17
- build.ts:232 | header: a `TDD: none (no-runtime)` task is not reviewed | R9
- viber/skills/planner/scripts/lib/plan-check.ts:168 | `plan.sh check` refuses only a backticked `Verify` | R18
- viber/skills/planner/scripts/lib/plan-parse.ts:116-129 | `testField(clause)` returns `{ name, integration }` | R1, R2, R3
- viber/skills/planner/scripts/lib/plan-order.ts:15-31 | `fileEntries`: kinds `create` (`+`), `delete` (`-`), `modify` (no mark), `glob` (`*` or `?`, never with a mark) | R7
- viber/agents/task-coder.md:30 | ban on `PROOF` lines | R14
- viber/agents/task-coder.md:53 | a run logged to `<blocked:>.<n>.log`, 1 for the first run, 2 for the second | R4
- viber/agents/task-coder.md:54 | a `red:` log that exists is an earlier attempt's, kept; with the code in the tree no red run is made | R1, R10
- viber/agents/task-reviewer.md:19 | Red check | R17
- viber/agents/task-reviewer.md:32 | severity of `No red run` | R17
- viber/references/tdd.md:9 | a task with no unit or composite test has no red run; the red run holds no integration test | R1, R2
- viber/references/tdd.md:14 | ban on `PROOF` lines | R14
- viber/references/tdd.md | names the reviewer's `red:` line and the Minor line | R17
- viber/references/test-run.md:8-11 | every run ends its log with `exit=<code>` | R1, R6
- viber/references/test-run.md:50 | a log with no `exit=` line is an unread run | R1, R6
- CLAUDE.md | the rule naming the red log and the Minor line | R17
- tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts:16 | fixture `started()`, `TDD: none (shape)` tasks returning `DONE` | R7, R8, R9
- tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts:67 | fixture `inReview()`, `TDD: none (shape)` tasks returning `DONE` | R7, R8, R9
- tests/fake-ports.ts:55-67 | `fakeGit` with `diff` and a `dirtyPaths` list for `dirty` | R7
- build-state.test.ts:84 | covers `decisionsOf` | R15
- tests/skills/planner/scripts/lib/plan-check.test.ts | covers `plan.sh check` | R18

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
