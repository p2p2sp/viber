# Build runs only the tests it touches

The close of every flow runs the tests of the change instead of the project's full test suite.

## Goal

The maintainer of viber wants a build to run only the tests it touches. Today the close of each of the three flows (Full, Simple, Direct) runs the project's full test suite, which is the job of CI.

## Requirements

- R1: A build always runs only the tests it touches; no agent of any of the three flows runs the full test suite, which is left to CI. [CHANGED - was: the close of each of the three flows runs the project's full test suite]
- R2: The rule of R1 is stated as one sentence in the README and in the Architecture section of the root `CLAUDE.md`.
- R3: Full flow: at the close step `tests`, the build script hands `final-tester`, in a file, the `Verify` command of every task of the plan: each once, identical commands once. [CHANGED - was: the brief holds only the `report:` line and `final-tester` finds the build and test commands itself (project instructions, then the manifest)]
- R4: Full flow: the script takes the `Verify` of every task whatever its `Tests` field says; it does not judge whether a command is a test.
- R5: Full flow: `final-tester` runs the project's build once, before the tests, as today; a missing build command is no error.
- R6: Full flow: after the build, `final-tester` runs each handed command once and no other test command; it never looks for a test command itself. [CHANGED - was: after the build it runs the full test suite without the end-to-end tests, once]
- R7: The `final-tester` agent no longer holds the sentence about leaving out the end-to-end part of a suite. [REMOVES - reason: the tester runs each handed command and no other test command (R6)]
- R8: Full flow: after a repair round the tester runs the same list of commands again.
- R9: Simple flow: at the step `tests`, `simple-coder` runs the project's build or typecheck once, then once the test files present in `changed:` (the file listing one changed path a line; the test files added or changed by the stages), and fixes what the change broke. [CHANGED - was: after the last stage the script dispatches `simple-coder` with `changed:`, `blocked:`, `deviations:` and `goal: run the full test suite once and fix what the change broke`; `simple-coder` runs the project's typecheck or build and the test files it touches as the work of a stage goes, and the full test suite only when `goal:` asks for it]
- R10: `changed:` holds no test file: `simple-coder` runs no test and returns `DONE`.
- R11: Simple flow: after the fix of the review's findings, the run of R9 happens once more: the build or typecheck, then the test files of `changed:`. [CHANGED - was: the script dispatches `simple-coder` with `goal: fix every finding except the nit ones, then run the full test suite once`]
- R12: Simple flow: after the step `tests`, `END` and `outcome.md` say `The final test run is done: the test files the change touched ran once and what the change broke was fixed.` [CHANGED - was: `The full test suite ran once and what the change broke was fixed.`]
- R13: Simple flow: after the fix of the findings, `END` and `outcome.md` say `The findings were fixed, except the nit ones, and the final test run ran once more.` [CHANGED - was: `The findings were fixed, except the nit ones, and the full test suite ran once more.`]
- R14: Simple flow: the script does not tell apart the case of R10; the sentences of R12 and R13 are the same with and without a test file.
- R15: Simple flow: the commit line reads `The fixes of the final test run are ...` and a failed step reads `The final test run did not finish after a second try.` [CHANGED - was: the commit line reads `The fixes of the full test run are ...` and a failed step reads `The full test run did not finish after a second try.`]
- R16: Direct flow: the Finish dispatch of the `implementor` skill carries the same goal as the Simple flow's step `tests` (R9, R10). [CHANGED - was: after the last stage the skill dispatches one `simple-coder` with `changed:` and the goal to run the full test suite once and fix what the change broke]
- R17: Direct flow: the task list entry of that step has the subject `Final test run`. [CHANGED - was: the task list holds an entry "for the full test run" with no fixed subject]
- R18: One shared module, with no import of its own, holds the subject `Final test run`, the goal sentence of the test run, the `END` sentences of R12 and R13 and the two lines of R15, so the build script and the Simple flow's script print the same text; the task lists of the Full and the Simple flow and the run logic of the Simple flow import it. [CHANGED - was: the subject `Final test run` is two separate literals, one in the task list of the Full flow and one in that of the Simple flow]
- R19: In the agents `plan-writer`, `task-coder`, `task-reviewer` and `spec-writer` and in the parts reference of the intent skill, "the full test suite" becomes "the tests of the change": the set of R3 for the Full flow, of R9 for the Simple and Direct flows. [CHANGED - was: `plan-writer`, `task-coder` and `task-reviewer` say that an `R` saying only that the project builds or that the full test suite is green is delivered by the close of the build; `spec-writer` and the parts reference define a vertical slice as: the project builds, the full test suite is green and at least one new behaviour is observable]
- R20: An `R` asking for a green full test suite is delivered by the close only within the set of R19; the full suite is left to CI and the user.
- R21: The texts that describe the changed behaviour follow it: the `simple-coder` agent (its description and its rules naming the full test suite), the `final-tester` agent (its description too), the `implementor` skill, the headers of the build script and of the Simple flow's script, the README, the root `CLAUDE.md`, the flow diagram and the tests.

## Out of scope

- The archive of past specs under the docs is not edited.
- The plan template and the task-level rules of `task-coder` and `task-reviewer` (run `Verify` and only it) already hold the rule and change only in the sentence of R19.
- No split into parts; the change is built as one.

## Must not change

- Full flow: every plan task has a `Verify` field, one bare command scoped to that task's tests, never the whole suite; `task-coder` and `task-reviewer` run only it.
- Full flow: the tester's verdicts (`VERDICT: PASS | FAIL | SKIP | UNKNOWN`), its report line format, the rules of the test-run reference, the repair by `task-coder` after `FAIL` and the limit of 2 repair rounds.
- The plan of the Simple flow has no `Verify`.

## Decisions

- D1: The Full flow's close runs the tasks' `Verify` commands (R3). Rejected: the test files of every task's `Seam` plus the test files of the build's change list, with the tester composing a scoped command itself, because handed commands need no discovery by the agent and catch a later task's regression in an earlier task's tests.
- D2: R4. Rejected: only the tasks whose `Tests` is `unit`, `composite` or `integration`, because a `Tests: none` task's `Verify` (a typecheck, a grep on a file) also guards against a later task's regression.
- D3: The build runs at the Full flow's close (R5). Rejected: no build at the close.
- D4: The build or typecheck runs at the Simple flow's step `tests` (R9), as the build does in the Full flow. Rejected: no build at this step.
- D5: The set of the Simple and Direct flows is only the test files present in `changed:`. Rejected: also the existing test files that import or call a changed production file, found by Grep, because the rule is to run only the tests the build touches.
- D6: R14. Rejected: a new return line `TESTS: none` of `simple-coder` and a sentence of its own for that case, because it adds a contract line for a wording gain.
- D7: The shared module of R18 lives in the plugin's shared script library, beside the branching rules that skills already import from there, not under a skill.
- D8: The shared code unifies the label and the sentences only; the set stays different by flow (Full: the tasks' `Verify`; Simple and Direct: the test files of `changed:`) and who runs and who repairs stays as today in each flow. Rejected: one set for all three flows (the test files of the run's change list, no `Verify` at the Full close); and also one course for all three (`final-tester` plus a repair coder in the Simple and Direct flows too).
- D9: R19 and R20. Rejected: `spec-writer` never writing such an `R` and `spec-reviewer` failing one; and leaving the slice definitions as they are.
- D10: R15. Rejected: keeping "full test run" in the two lines, because the full suite is no longer run; and the bare "test run".

## Contracts

The brief of `final-tester` at the close step `tests`. The label `commands:` is assumed, not settled by the user.

```
report: <work>/review/tests.md
commands: <file holding the Verify commands of R3>
```

## Constraints

- `.ts` runs directly on Node 22.18+ with `.ts` import extensions and erasable syntax only.
- `state.json` is committed and resumed by a later plugin version, so no field or `Step` is renamed or dropped.
- Assumed, not settled by the user: `state.json` gets no new field.

## Tests

The requirements are visible in the test suite run with `node --test "tests/**/*.test.ts"` from the repo root: the build-close test pins the briefs byte for byte, the run test and the writers test of the Simple flow pin the goal lines and the `END` sentences, the build task list test pins the subject.
