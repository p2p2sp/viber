Invoke the viber:spec-implementor skill to implement this plan.

# Build runs only the tests it touches

Spec: docs/_specs/2026-12-09-09-59-15_build-runs-touched-tests/spec.md
Plan: C:/Users/dario/.claude-dario/plans/humming-juggling-kurzweil-of-d2ec7cb8-6916-4e50-84b5-c8612fbdbe01.md

## Order

- Wave 1: T1, T4, T6
- Wave 2: T2
- Wave 3: T3, T5
- Wave 4: T7

## Tasks

### T1 - Add the shared final test run module with the list subject
Delivers: The task lists of the Full and the Simple flow print the subject `Final test run` from one shared module instead of two literals.
Covers: R18, D7, D8
Files: +viber/scripts/lib/final-test-run.ts, viber/skills/spec-implementor/scripts/lib/build-list.ts, viber/skills/simple-implementor/scripts/lib/simple-list.ts, tests/skills/spec-implementor/scripts/lib/build-list.test.ts
Blocked-by: none
TDD: none (shape)
Tests: composite
Seam: listOf of build-list.ts, runSimple of simple-run.ts | tests/skills/spec-implementor/scripts/lib/build-list.test.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Model: haiku
DoD:
- `viber/scripts/lib/final-test-run.ts` exists at the place D7 names, holds no import and exports the subject `Final test run`.
- The Full flow's task list prints that export as the subject of the entry of the steps `tests` and `test-fix`: `build-list.ts` holds no literal of it, and `build-list.test.ts` proves the printed subject is the module's export and reads `Final test run`.
- `TESTS` of `simple-list.ts` is that same export, with no literal of its own, and the Simple flow's task list still prints `Final test run`.
- The header comment of `simple-list.ts` names that entry the final test run, not the full test run.
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-list.test.ts tests/skills/simple-implementor/scripts/lib/simple-run.test.ts => every test passes

### T2 - Send the touched-tests goal in the Simple flow
Delivers: At the Simple flow's step `tests` and after the fix of the findings, `simple-coder` is told to run the build or typecheck and the test files of `changed:`, and no longer the full test suite.
Covers: R1, R9, R10, R11, R18, R21, D4, D5
Files: viber/scripts/lib/final-test-run.ts, viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/simple.ts, viber/agents/simple-coder.md, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Blocked-by: T1
TDD: none (shape)
Tests: composite
Seam: runSimple | tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Model: haiku
DoD:
- The shared module exports the goal sentence of the test run, saying what R9 asks of the coder; `simple-run.ts` imports it and holds no goal literal naming the full test suite.
- The dispatch of the step `tests` carries `changed:`, `blocked:`, `deviations:` and a `goal:` line made of that sentence, pinned by `simple-run.test.ts`.
- The dispatch of the fix of the findings carries a `goal:` line asking for every finding except the nit ones to be fixed, then for the run of R9 once more (R11), pinned by `simple-run.test.ts`.
- `simple-coder.md`, in its description and in each rule that named the full test suite, has the coder on such a goal run the project's build or typecheck once, then once the test files present in `changed:`, and fix what the change broke; it never runs the full test suite.
- `simple-coder.md` says that with no test file in `changed:` the coder runs no test and returns `DONE` (R10).
- The header of `simple.ts` states both `goal:` lines as the script prints them.
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts => every test passes, those pinning the goal lines of the steps tests and fix among them

### T3 - Name the final test run in the Simple flow's END lines
Delivers: The `END` of a Simple flow run, its commit line and the line of a failed step speak of the final test run and of the test files the change touched, not of the full test suite.
Covers: R12, R13, R14, R15, R18, R21, D6, D10
Files: viber/scripts/lib/final-test-run.ts, viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/lib/simple-state.ts, viber/skills/simple-implementor/scripts/simple.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts
Blocked-by: T1
TDD: none (shape)
Tests: composite
Seam: runSimple | tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts
Model: haiku
DoD:
- The shared module exports the `END` sentences of R12 and R13 and the two lines of R15, word for word; `simple-run.ts` imports them and holds no literal of them.
- After the step `tests` closed, `END` holds the sentence of R12, the same whether or not `changed:` names a test file (R14); of R12 the user settled `END` alone, as today: `outcome.md` does not gain the sentence.
- After the fix of the findings, `END` holds the sentence of R13, the same in both cases (R14); of R13 too `END` alone: `outcome.md` does not gain the sentence and keeps, of these lines, only the failed-step line under `## Unfinished`.
- The commit of the step `tests` is reported under `END` by the commit line of R15, committed or not.
- A step `tests` that returned no `DONE` twice heads `END` and the `## Unfinished` section of `outcome.md` with the failed-step line of R15.
- `simple-run.test.ts` and `simple-writers.test.ts` pin these lines and hold no line of the old wording.
- The header of `simple.ts` states the `END` sentences, the commit line and the failed-step line as the script prints them, and no comment of `simple-run.ts` or `simple-state.ts` names the full test run.
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts => every test passes, those pinning the END sentences, the commit line and the failed-step line among them

### T4 - Hand the tasks' Verify commands to final-tester
Delivers: At the Full flow's close step `tests`, `final-tester` runs the build and then the `Verify` commands of the plan's tasks handed to it in a file, and no test command it found itself.
Covers: R1, R3, R4, R5, R6, R7, R8, R21, D1, D2, D3
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, viber/agents/final-tester.md, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Blocked-by: none
TDD: required
Tests: composite
Seam: closeStep, closeEvent | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: sonnet
DoD:
- Entering the step `tests`, the script writes a file in the run's work directory holding the `Verify` command of every task of the plan, each once (R3).
- Two tasks with the identical command give one line of that file (R3).
- A task whose `Tests` is `none` has its command in the file like any other: the script judges no command (R4).
- The brief of `final-tester` is the `report:` line, then a `commands:` line naming that file, as the spec's Contracts gives it.
- After a repair round (`test-fix` returned `DONE`) the brief names the file again and it holds the same list (R8), with no new field in `state.json`.
- `final-tester.md` has the tester run the project's build once before the tests, a missing build command being no error, then each command of the `commands:` file once and no other test command; it never looks for a test command itself (R5, R6) (no test)
- `final-tester.md` no longer holds the sentence about leaving out the end-to-end part of a suite (R7) (no test)
- The description of `final-tester.md` and the header of `build.ts` describe the brief with its `commands:` line and the run of the handed commands (R21) (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => every test passes, those of the step tests brief with its commands: line among them

### T5 - Give the Direct flow's Finish step the touched-tests goal
Delivers: In the Direct flow the Finish dispatch asks `simple-coder` for the same run as the Simple flow's step `tests`, and its task list entry reads `Final test run`.
Covers: R1, R16, R17, R21, D5
Files: viber/skills/implementor/SKILL.md, viber/skills/implementor/scripts/direct.ts
Blocked-by: T2
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The Finish dispatch of the `implementor` skill carries `changed:` and, word for word, the goal sentence the shared module holds for the test run (R16).
- The task list entry of that step has the subject `Final test run` (R17).
- No line of the skill names the full test run or tells an agent to run the full test suite.
- The header of `direct.ts` says of `done` the final test run, not the full test run.
Verify: grep -n "full test run" viber/skills/implementor/SKILL.md viber/skills/implementor/scripts/direct.ts => no line is printed

### T6 - Reword the full test suite to the tests of the change
Delivers: The planning and task agents and the parts reference speak of the tests of the change where they spoke of the full test suite.
Covers: R19, R20, D9
Files: viber/agents/plan-writer.md, viber/agents/plan-reviewer.md, viber/agents/task-coder.md, viber/agents/task-reviewer.md, viber/agents/spec-writer.md, viber/skills/intent/references/parts.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- In `plan-writer.md`, `task-coder.md` and `task-reviewer.md` the rule on an `R` saying only that the project builds or that the suite is green names the tests of the change in place of the full test suite (R19).
- `plan-reviewer.md` restates that rule with the same words where it judges the `DoD` of such an `R`.
- `spec-writer.md` and `parts.md` define a vertical slice with the tests of the change green in place of the full test suite.
- Where one of these six texts says how an `R` asking for a green full test suite is delivered, it says R20: by the close only within the set of R19, the full suite left to CI and the user.
- Each text that uses the term says once which set it is by flow, as R19 gives it.
Verify: grep -c "tests of the change" viber/agents/plan-writer.md viber/agents/plan-reviewer.md viber/agents/task-coder.md viber/agents/task-reviewer.md viber/agents/spec-writer.md viber/skills/intent/references/parts.md => every file counts 1 or more

### T7 - State the touched-tests rule in the README and CLAUDE.md
Delivers: The README, the root `CLAUDE.md` and the flow diagram state that a build runs only the tests it touches and describe the final test run of each flow.
Covers: R1, R2, R21
Files: README.md, CLAUDE.md, docs/viber-flow.svg
Blocked-by: T1, T2, T3, T4, T5
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The README holds one sentence stating the rule of R1 (R2).
- The Architecture section of the root `CLAUDE.md` holds one sentence stating the rule of R1 (R2).
- The README line that named the full test run names the final test run and what it runs.
- Every line of the root `CLAUDE.md` that named the full test run, or described the close step `tests`, follows R3, R6, R9, R15 and R17: the `commands:` line among the labels of the `final-tester` brief, the shared module among the files changed together with the lines it holds.
- No text of `docs/viber-flow.svg` names the full test run or says a flow runs the full test suite.
Verify: grep -n "full test run" README.md CLAUDE.md docs/viber-flow.svg => no line is printed
