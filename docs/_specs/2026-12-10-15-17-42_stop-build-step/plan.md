Invoke the viber:spec-implementor skill to implement this plan.

# Stop a build step on the user's request

Spec: docs/_specs/2026-12-10-15-17-42_stop-build-step/spec.md
Plan: C:/Users/dariu/.claude-dario/plans/noble-humming-pumpkin-of-9ca07816-9e01-4245-81bb-eb1a9ccce074.md

## Order

- Wave 1: T1, T13, T14
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4, T9
- Wave 5: T5, T10
- Wave 6: T6, T11
- Wave 7: T7, T12
- Wave 8: T8

## Tasks

### T1 - Hold a stopped task coder's task at once
Delivers: In the Full flow, a task whose coder is stopped is held at once and its dependants are skipped, while independent tasks keep running.
Covers: R16
Files: viber/skills/spec-implementor/scripts/lib/build-tasks.ts, viber/skills/spec-implementor/scripts/lib/build-run.ts, viber/skills/spec-implementor/scripts/build.ts, +tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: build-tasks.ts `taskEvent`, `dispatchReady` | tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Model: sonnet
DoD:
- `taskEvent` with `STOPPED` for a task's open coder id holds the task with the reason of R16 and dispatches no second coder (R16).
- Every task that runs after the held one is `skipped`, and a coder of an independent task in flight still awaits its id (R16).
- build-run.ts passes `STOPPED` on to the task loop and the close like any word, its comments naming it beside the other return words (no test).
- The header of build.ts names the return word `STOPPED` (Contracts) and the stopped coder's handling (no test).
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts => all tests pass

### T2 - Commit a stopped task review as unreviewed at once
Delivers: In the Full flow, a task whose reviewer is stopped is committed at once as unreviewed and the tasks after it start.
Covers: R17
Files: viber/skills/spec-implementor/scripts/lib/build-tasks.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Blocked-by: T1
TDD: required
Tests: unit
Seam: build-tasks.ts `taskEvent`, `dispatchReady` | tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Model: sonnet
DoD:
- `taskEvent` with `STOPPED` for a task's open review id commits the task as `unreviewed`, state `done`, with no second reviewer dispatched (R17).
- `dispatchReady` after it sends the coder of a task that runs after it (R17).
- The header of build.ts states the stopped reviewer's handling (no test).
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts => all tests pass

### T3 - Record a stopped Final test run as STOPPED
Delivers: In the Full flow, a stopped Final test run is recorded as `STOPPED`, noted, and the run can still close clean.
Covers: R7, R8, R9, R6, D4
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/lib/build-state.ts, viber/skills/spec-implementor/scripts/build.ts, CLAUDE.md, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: build-close.ts `closeEvent`, `closeStep` | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: sonnet
DoD:
- `closeEvent` with `STOPPED` for the open `tests` id sets `close.tests` to `STOPPED`, notes R9's line, sends no repair coder and enters `writers` (R7, R9, R6).
- `facts.md` written at `finalize` shows `tests: STOPPED` (R7).
- A run with every task done and `close.tests` `STOPPED` marks its phase built and its END holds no unfinished line and no sentence about the tests (R8, R9, R6).
- The doc comment of `Close.tests` in build-state.ts lists `STOPPED` beside the existing values (no test).
- The header of build.ts and the line of CLAUDE.md on the tester's word `UNKNOWN` name the value `STOPPED` of `close.tests` (no test).
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => all tests pass

### T4 - Note a stopped repair coder of the tests
Delivers: In the Full flow, a stopped repair coder of the tests leaves the tests failing, is noted with the failures, and the close goes on to the writers.
Covers: R10, R6, D5
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: build-close.ts `closeEvent` | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: sonnet
DoD:
- `closeEvent` with `STOPPED` for the open `test-fix` id notes R10's line followed by the failures of `fix/tests-<round>.md`, leaves `close.tests` `FAIL`, commits nothing and enters `writers` (R10, R6).
- The header of build.ts states the stopped repair coder's handling (no test).
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => all tests pass

### T5 - Note a stopped final review and run the tests
Delivers: In the Full flow, a stopped final review is noted and the close goes on to the tests.
Covers: R11, R6
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: build-close.ts `closeEvent` | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: sonnet
DoD:
- `closeEvent` with `STOPPED` for the open `final-review` id notes R11's line instead of `returned no report`, whatever the report file holds, sends no fix coder and enters `tests` (R11, R6).
- The header of build.ts states the stopped final review's handling (no test).
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => all tests pass

### T6 - Note a stopped final fix and commit nothing
Delivers: In the Full flow, a stopped final fix is noted with the findings, commits nothing, and the close goes on to the tests.
Covers: R12, R6, D6
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: build-close.ts `closeEvent` | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: sonnet
DoD:
- `closeEvent` with `STOPPED` for the open `final-fix` id notes R12's line followed by the findings, makes no commit, even with files the coder changed in the tree, and enters `tests` (R12, R6).
- The header of build.ts states the stopped final fix's handling (no test).
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => all tests pass

### T7 - Restore a stopped close writer's files to HEAD
Delivers: In the Full flow, a stopped memory, rules or QA writer is noted and its files are restored to HEAD, while the other writers finish and the extensions follow.
Covers: R13, R14, R6, D7
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: build-close.ts `closeEvent` | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: sonnet
DoD:
- `closeEvent` with `STOPPED` for a `memory.` id notes R13's line for `memory`, restores the memory writer's paths to HEAD, a file of `before` left as it is, and commits nothing (R13.1, R6).
- The same for a `rules.` id with the rules writer's paths (R13.2, R6).
- The same for a `qa.` id with `qa.md` and `qa.e2e.md` beside the spec, nothing posted to the issue (R13.3, R6).
- With a writer stopped and another still awaited, no extension is sent; the other's return is handled as today and the `extensions` step is entered once the last writer returned (R14).
- A run with every task done, the tests `PASS` and a writer stopped marks its phase built (R6).
- The header of build.ts states the stopped writer's handling (no test).
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => all tests pass

### T8 - Restore only a stopped extension's out: directory
Delivers: In the Full flow, a stopped extension is noted, only its `out:` directory is undone, its other changes are listed as left uncommitted, and the close goes on.
Covers: R15, R6, D8
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: build-close.ts `closeEvent` | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: sonnet
DoD:
- `closeEvent` with `STOPPED` for an `ext.<name>.` id notes R15's line, restores or removes `<work>/ext/<name>` only and commits nothing (R15, R6).
- Another path the stopped extension changed stays in the tree and END lists it under `Left uncommitted` (R15).
- Another extension of the same step is still awaited and handled as today; the next extension step, or `finalize`, follows once the last one returned (R15).
- A run with every task done, the tests `PASS` and an extension stopped marks its phase built (R6).
- The header of build.ts states the stopped extension's handling (no test).
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => all tests pass

### T9 - Close the Simple run on a stopped stage coder
Delivers: In the Simple flow, a stopped stage coder closes the run at once as unfinished, with no second try.
Covers: R18
Files: viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/simple.ts, CLAUDE.md, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: simple-run.ts `runSimple` | tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Model: sonnet
DoD:
- `runSimple` with `STOPPED` for a stage's open id sends no second coder: what the step left gets its `SKILL: viber:commit` block, then the finalizer, with no later stage, test run, review, writer or extension (R18).
- The outcome of that run holds `## Unfinished` and no ` (built)`, and END ends on `/viber:intent <outcome>` (R18).
- The header of simple.ts names the return word `STOPPED` (Contracts) and the stopped stage coder's handling (no test).
- The Simple flow line of CLAUDE.md lists `STOPPED` among the return words (no test).
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts => all tests pass

### T10 - Note a stopped Simple test run or fix and go on
Delivers: In the Simple flow, a stopped Final test run or fix is noted and the next step follows, the run still closing in full.
Covers: R19, R6
Files: viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/simple.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: simple-run.ts `runSimple` | tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Model: sonnet
DoD:
- `runSimple` with `STOPPED` for the open `tests` id sends no second try, gives what the step left in the tree its `SKILL: viber:commit` block, then moves on to the review, and R19.1's line stands under `## Notes` of the run's outcome.md (R19.1, R6).
- `runSimple` with `STOPPED` for the open `fix` id sends no second try, gives what the step left in the tree its `SKILL: viber:commit` block, then moves on to the writers, and R19.2's line stands under `## Notes` of the run's outcome.md (R19.2, R6).
- END of a run whose test run was stopped holds no `TESTS_DONE` sentence, and END of one whose fix was stopped reads "The findings were not fixed." instead of `FIXED_AND_RAN` (R19.1, R19.2).
- A run whose only stop was one of these closes in full: its outcome has no `## Unfinished` and gets ` (built)` (R6).
- The header of simple.ts states the stopped test run's and fix's handling (no test).
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts => all tests pass

### T11 - Restore a stopped Simple writer's files to HEAD
Delivers: In the Simple flow, a stopped memory or rules writer is noted and its files are restored, while the other writer finishes and the extensions follow.
Covers: R19, R20, R6, D7
Files: viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/simple.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: simple-run.ts `runSimple` | tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Model: sonnet
DoD:
- `runSimple` with `STOPPED` for a `memory.` id restores the memory writer's paths to HEAD, a file of `before` left as it is, none of them in the writers' commit, and R19.3's line stands under `## Notes` of the run's outcome.md (R19.3, R20.1, R6).
- The same for a `rules.` id with R19.4's line and the rules writer's paths (R19.4, R20.1, R6).
- The other writer, still awaited, is handled as today and the extensions follow once it returned.
- A run whose only stop was a writer closes in full with ` (built)` (R6).
- The header of simple.ts states the stopped writer's handling (no test).
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts => all tests pass

### T12 - Restore a stopped Simple extension's out: directory
Delivers: In the Simple flow, a stopped extension is noted, only its `out:` directory is undone, and the next step follows.
Covers: R19, R20, R6, D8
Files: viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/simple.ts, tests/skills/simple-implementor/scripts/lib/simple-extensions.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: simple-run.ts `runSimple` | tests/skills/simple-implementor/scripts/lib/simple-extensions.test.ts
Model: sonnet
DoD:
- `runSimple` with `STOPPED` for an `ext.<name>.` id restores or removes `<dir>/ext/<name>` only, none of the extension's files in the final commit, and R19.5's line stands under `## Notes` of the outcome.md, the one already written before the extension was sent (R19.5, R20.2, R6).
- Another extension of the same step is handled as today, and the next extension step or the finalizer follows once the last one returned.
- A run whose only stop was an extension closes in full with ` (built)` (R6).
- The header of simple.ts states the stopped extension's handling (no test).
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-extensions.test.ts => all tests pass

### T13 - Stop a named agent on the user's word in the Full flow
Delivers: During a Full flow build, the user's message stops the running agents it names and the build goes on.
Covers: R1, R2, R3, R4, R5, D1, D2, D3
Files: viber/skills/spec-implementor/SKILL.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `allowed-tools` and the tools sentence hold `TaskStop` (R1.1).
- On a user message asking to stop, the skill runs `TaskStop` on every running agent whose step or name the message names, then one `build.sh` call each with `STOPPED` (R2).
- No running agent matches, or the message names the finalizer: nothing stopped, one line saying so, the wait goes on, that line being the one-line message allowed while an agent runs (R3.1, R3.2).
- A stop of an agent whose call was made: one line that the step already finished, the build going on (R4).
- A stop seen before the agent's return makes that call carry `STOPPED`, and a later return of that agent gets no call (R5).
Verify: claude plugin validate . => validation passes

### T14 - Stop a named agent on the user's word in the Simple flow
Delivers: During a Simple flow build, the user's message stops the running agents it names and the build goes on.
Covers: R1, R2, R3, R4, R5, D1, D2, D3
Files: viber/skills/simple-implementor/SKILL.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `allowed-tools` and the tools sentence hold `TaskStop` (R1.2).
- On a user message asking to stop, the skill runs `TaskStop` on every running agent whose step or name the message names, then one `simple.sh` call each with `STOPPED` (R2).
- No running agent matches, the message names the finalizer, or it names the review: nothing stopped, one line saying so, the wait goes on, that line being the one-line message allowed while an agent or skill runs (R3.1, R3.2, R3.3).
- A stop of an agent whose call was made: one line that the step already finished, the build going on (R4).
- A stop seen before the agent's return makes that call carry `STOPPED`, and a later return of that agent gets no call (R5).
Verify: claude plugin validate . => validation passes
