Invoke the viber:spec-implementor skill to implement this plan.

# Checks of the script after the coder

Spec: docs/_specs/2026-12-10-23-09-48_script-checks-after-coder/spec.md
Plan: /Users/dario/.claude-p2p2/plans/prancy-imagining-waterfall-of-83a1811e-d86c-41c6-ad7a-9befe3991cf2.md

## Order

- Wave 1: T1, T2, T3, T4
- Wave 2: T5
- Wave 3: T6
- Wave 4: T7
- Wave 5: T8

## Tasks

### T1 - Refuse a Verify result that names a non-zero exit
Delivers: `plan.sh check` prints a `FIX` line for a task whose `Verify` result describes a failing command.
Covers: R18, D3
Files: viber/skills/planner/scripts/lib/plan-check.ts, viber/skills/planner/scripts/plan.ts, tests/skills/planner/scripts/lib/plan-check.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: checkPlan(plan, ids, tree) | tests/skills/planner/scripts/lib/plan-check.test.ts
Model: sonnet
DoD:
- R18.1: `Verify: node --test a.test.ts => exit 2` and `=> EXIT 1` each give one `FIX: T1:` line on `Verify`; `=> exit 0` and `=> exit=0, all pass` give none; a command holding `exit 1` before ` => ` with the result `all pass` gives none | test: refuses a Verify result naming exit with a number other than 0
- R18.2, R18.3, R18.4, R18.5: the results `exit code 1`, `Exits 1`, `Non-Zero exit` and `nonzero status` each give one `FIX: T1:` line on `Verify` | test: refuses a Verify result naming a failing exit in words
- The header of `plan.ts` states the `Verify` rule of `check` (no test)
Verify: node --test tests/skills/planner/scripts/lib/plan-check.test.ts => exit=0, all tests pass

### T2 - Teach plan-writer that Verify holds at exit=0
Delivers: `plan-writer` and the plan template state that a `Verify` result always holds at `exit=0`.
Covers: R19, D3
Files: viber/agents/plan-writer.md, viber/skills/planner/references/plan-template.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `plan-writer.md` gives the rule of R19, with `!` inverting a check that passes when a command finds nothing
- The `Verify` field of `plan-template.md` says its result holds at `exit=0`
Verify: grep -q "exit=0" viber/agents/plan-writer.md && grep -q "exit=0" viber/skills/planner/references/plan-template.md => exit=0

### T3 - Make plan-reviewer fail a Verify that expects failure
Delivers: `plan-reviewer` fails a plan whose `Verify` result describes a failing command in other words.
Covers: R20, D3
Files: viber/agents/plan-reviewer.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `plan-reviewer.md` fails a plan by R20, naming "grep finds nothing" as an example
Verify: grep -q "grep finds nothing" viber/agents/plan-reviewer.md => exit=0

### T4 - Check the coder's Verify log on every DONE
Delivers: a task coder's `DONE` whose `Verify` log does not end in `exit=0` goes back to the coder, on every task, and the task is held on the second miss in a row.
Covers: R4, R5, R6, R8, R9, R11, R12, D2, D4, D5, D10
Files: viber/skills/spec-implementor/scripts/lib/build-tasks.ts, viber/skills/spec-implementor/scripts/build.ts, viber/agents/task-coder.md, tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: taskEvent(ctx, num, id, word, files) | tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Model: sonnet
DoD:
- R4: `task-coder.md` logs every `Verify` run to `<blocked:>.verify.log`, overwriting it, and the `.1.log`/`.2.log` rule is gone (no test)
- R5: a stale `<work>/blocked/T1.md.verify.log` is gone when the first dispatch of T1's coder is printed, and again when a fix round's dispatch is printed | test: deletes the Verify log before each coder dispatch
- R6.1, R6.2, R6.3: on `DONE` of T1, no Verify log, a last line `exit=1` or a last line `PASS` each write one `- Critical | ...` line to `fix/T1-check.md` and dispatch T1's coder again; a last line `exit=0` dispatches the reviewer | test: checks the last line of the Verify log
- R8.1, R8.2, R8.3, R8.4: a Verify log ending in `exit=1` sends T1 back with `fix: <work>/fix/T1-check.md` after the first coding, after a review fix round, after a refused commit and after a fix round of `fix/T1-check.md` | test: checks the Verify log on every DONE return
- R9.1, R9.2: with a Verify log ending in `exit=1`, a `TDD: required` task gets no reviewer and a `TDD: none (no-runtime)` task gets no commit: both go back to their coder | test: checks the Verify log of a reviewed and of an unreviewed task
- R11, R12: a second `DONE` in a row with a Verify log ending in `exit=1` holds T1 as the tree check does, its `round` staying 0; a clean `DONE` in between resets the count | test: holds a task on the second Verify miss in a row
- The fixtures `started()` and `inReview()` write a Verify log ending in `exit=0` for each task returning `DONE`, so their existing tests stay green
- The header of `build.ts` states the Verify log, its deletion before each coder dispatch and the check on every `DONE` (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts => exit=0, all tests pass

### T5 - Hold each Files entry to a change against HEAD
Delivers: a task coder's `DONE` that left an unmarked `Files` path or a glob entry unchanged against HEAD goes back to the coder.
Covers: R7, D7
Files: viber/skills/spec-implementor/scripts/lib/build-tasks.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Blocked-by: T4
TDD: required
Tests: unit
Seam: taskEvent(ctx, num, id, word, files) | tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Model: sonnet
DoD:
- R7.1: `Files: src/a.ts`, the file present and not in `dirtyPaths`, writes a `- Critical | src/a.ts | Files | ...` line to `fix/T1-check.md` and dispatches the coder again; with `src/a.ts` in `dirtyPaths` no line is written for it | test: requires an unmarked Files path to differ from HEAD
- R7.2: `Files: docs/*.md` matching `docs/a.md` and `docs/b.md`, none in `dirtyPaths`, writes one Critical line for the glob; with `docs/b.md` in `dirtyPaths` none | test: requires a Files glob to match a file that differs from HEAD
- The fixtures `started()` and `inReview()` list every unmarked `Files` path of a task returning `DONE` in `dirtyPaths`, so their existing tests stay green
- The header of `build.ts` states the check of each `Files` entry against HEAD (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts => exit=0, all tests pass

### T6 - Check each named test against the red log
Delivers: a task coder's `DONE` whose red log lacks a named unit or composite test, or shows no failing run, goes back to the coder unless a `PROOF` line stands in for it.
Covers: R1, R2, R3, R10, R13, R14, R16, D1, D2, D6, D9
Files: viber/skills/spec-implementor/scripts/lib/build-tasks.ts, viber/skills/spec-implementor/scripts/build.ts, viber/agents/task-coder.md, viber/references/tdd.md, tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Blocked-by: T5
TDD: required
Tests: unit
Seam: taskEvent(ctx, num, id, word, files) | tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Model: sonnet
DoD:
- R1.3: `DoD.1` ending in ` | test: parses an empty list` and a red log holding `parses an empty list` with the last line `exit=1` give no miss: the reviewer is dispatched | test: passes a named test found in a failing red log
- R1.1, R1.2: for that clause, no red log, a red log ending in `exit=0` and one ending in `ok` each write a Critical line naming `DoD.1` to `fix/T1-check.md` and send the coder again | test: refuses a missing or passing red log
- R1.4: a red log ending in `exit=1` that holds only `Parses An Empty List` gives a miss on `DoD.1` | test: matches the test name case sensitively
- R2, R3: a clause ending in ` | test: saves the row (integration)` and a clause with no ` | test:` field give no red log miss with no red log at all | test: skips integration clauses and clauses without a test field
- R13: the notes line `PROOF | DoD.1 | none | the guard exists at parse.ts:40` with no red log gives no miss on `DoD.1` | test: takes a PROOF line in place of the red log entry
- R10: a red log that passed at the first `DONE` is checked again and passes on the `DONE` of a review fix round, still in place | test: checks the red log on every DONE return
- R16: misses on `DoD.1` and `DoD.3` add `- proof | sent back | DoD.1, DoD.3` to T1's notes | test: notes the clauses whose proof was sent back
- R14: `task-coder.md` and `tdd.md` allow the line of R13 only for a test that cannot fail before the change because the behaviour exists, its reason naming that place in the code, and the ban on `PROOF` lines is gone (no test)
- The header of `build.ts` states the red log check, the `PROOF` stand-in and the `- proof | sent back` note (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts => exit=0, all tests pass

### T7 - Copy the coder's PROOF lines into the outcome
Delivers: each `PROOF | DoD.<k> | none | <reason>` line of a coder's notes appears in `outcome.md` under `### T<n>`.
Covers: R15
Files: viber/skills/spec-implementor/scripts/lib/build-state.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-state.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: decisionsOf(ctx, file, known), renderOutcome(ctx) | tests/skills/spec-implementor/scripts/lib/build-state.test.ts
Model: sonnet
DoD:
- A notes file holding `PROOF | DoD.2 | none | the guard exists at parse.ts:40` twice gives the one note `- proof | DoD.2 | none | the guard exists at parse.ts:40` beside its `- decision | ...` notes, and none already in `known` | test: copies PROOF lines as proof notes
- The header of `build.ts` states the copy of `PROOF` lines into the outcome (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-state.test.ts => exit=0, all tests pass

### T8 - Take the red run out of the task review
Delivers: the task reviewer no longer gets the red log nor checks the red run.
Covers: R17, D8
Files: viber/skills/spec-implementor/scripts/lib/build-tasks.ts, viber/skills/spec-implementor/scripts/build.ts, viber/agents/task-reviewer.md, viber/references/tdd.md, CLAUDE.md, tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: taskEvent(ctx, num, id, word, files) | tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Model: sonnet
DoD:
- R17.1: for a `TDD: required` task, the reviewer's dispatch holds no `red:` line and the coder's still holds `red: <work>/blocked/T1.md.red.log` | test: gives the red log to the coder only
- R17.2: `task-reviewer.md` holds no Red check and no `red:` input (no test)
- R17.3: the line `- Minor | - | No red run: <reason>` and the reviewer's `red:` line are named in none of `task-reviewer.md`, `tdd.md`, `CLAUDE.md` and the header of `build.ts` (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts && ! grep -q "No red run" viber/agents/task-reviewer.md viber/references/tdd.md CLAUDE.md viber/skills/spec-implementor/scripts/build.ts => exit=0
