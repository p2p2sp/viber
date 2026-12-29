Invoke the viber:spec-implementor skill to implement this plan.

# Deterministic checks

Spec: docs/specs/2026-12-29-00-37-58_deterministic-checks/P1/spec.md
Plan: /Users/dario/.claude-p2p2/plans/curried-purring-crayon-of-7203fb5c-0fc0-4d26-8d6a-dd391bb1dff2.md
ADR: .temp/viber/2026-12-29-00-37-58_deterministic-checks-P1/adr/20261229004200-checks-on-node-test.md

## Order

- Wave 1: T1
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4
- Wave 5: T5
- Wave 6: T6, T7
- Wave 7: T8
- Wave 8: T9
- Wave 9: T10, T12
- Wave 10: T11, T15
- Wave 11: T13, T17
- Wave 12: T14, T18
- Wave 13: T16
- Wave 14: T19
- Wave 15: T20

## Tasks

### T1 - Add the runner that proves and runs every check
Delivers: `node --test` on the runner of a repository passes or fails by its checks, their examples and the old violations they record.
Covers: R1, R2, R3, R4, R5, R6, R7, D1, D2, D3, D4, D5
Files: +viber/skills/setup/templates/run.test.mts, +tests/skills/setup/templates/run.test.ts
Blocked-by: none
TDD: optional
Tests: composite
Seam: node --test .claude/checks/run.test.mts | tests/skills/setup/templates/run.test.ts
Model: opus
DoD:
- With the template copied to `.claude/checks/run.test.mts` of a temporary repository, the command of R1 runs every check beside it (R1.1) and passes when all hold; with no check there it passes too.
- A check whose `bad` example goes undetected (R5.1) or whose `good` example is caught (R5.2) fails the run, the output naming the check and the example.
- A new violation fails the run (R5.3), the output naming the check, its `why`, the file, the line and the message: more than the number in `known` (R6.1), or in a file absent from `known` (R6.2).
- A file with as many violations as its number in `known`, or fewer, passes (R7).
- A check gets exactly the repository's files its `files` globs match, git-ignored files left out, the file list made once and each file read once however many checks match it (R4).
- A check module off the contract of R3 fails the run with the check and the field named.
- The runner runs in a host whose `package.json` says `"type": "commonjs"` and imports only what R2 allows.
Verify: node --test tests/skills/setup/templates/run.test.ts => all tests pass

### T2 - Let setup install the runner and the CI workflow
Delivers: `/viber:setup` offers to install the runner and, on GitHub, the workflow, and to replace either when it differs from its template.
Covers: R1, R8, R9, R10, R11, R12, R13, R52, D6, D7
Files: +viber/skills/setup/templates/viber-checks.yml, viber/skills/setup/SKILL.md, viber/skills/setup/scripts/bootstrap.sh, viber/skills/setup/scripts/reset-file.sh, +tests/skills/setup/scripts/checks-install.test.ts, README.md
Blocked-by: T1
TDD: optional
Tests: composite
Seam: viber/skills/setup/scripts/bootstrap.sh, viber/skills/setup/scripts/reset-file.sh | tests/skills/setup/scripts/checks-install.test.ts, tests/skills/setup/scripts/branching.test.ts
Model: opus
DoD:
- The workflow template holds the steps of R13 on Node 22.18 or newer, runs the command of R1 (R1.3) on every pull request (R13.1) and on a push to the default branch whatever its name (R13.2), with no path filter. (no test)
- With files not installed yet, the bootstrap prints one `ASK:` line offering install or skip for the runner and the workflow together; the viber.yml line stays the first `ASK:` line and the exit code 0.
- The install command of that line writes the runner to `.claude/checks/run.test.mts` and the workflow to `.github/workflows/viber-checks.yml` when the remote is on GitHub, and only the runner otherwise (R10); no other workflow file changes.
- After a skip nothing is written or remembered: the next bootstrap prints the same line (R9).
- An installed runner (R11.1) or workflow (R11.2) that differs from its template gets a replace or keep line; its replace command keeps the old file in `.temp/viber/setup/` and writes the template.
- An installed runner (R12.1) or workflow (R12.2) that matches its template gets no `ASK:` line.
- The setup skill puts the questions on the runner and the workflow in an `AskUserQuestion` call of their own (R8), and its `allowed-tools` prefixes match every command line printed for them. (no test)
- The headers of `bootstrap.sh` and `reset-file.sh` and the setup part of `README.md` state the new behaviour (R52). (no test)
Verify: node --test tests/skills/setup/scripts/checks-install.test.ts tests/skills/setup/scripts/branching.test.ts => all tests pass

### T3 - Add the build.checks switch
Delivers: The configuration holds a switch for the writing of checks that reads as on unless it says `false`.
Covers: R30, R52
Files: viber/skills/setup/templates/viber.yml, viber/skills/spec-implementor/scripts/lib/build-config.ts, tests/skills/spec-implementor/scripts/lib/build-config.test.ts, README.md
Blocked-by: none
TDD: optional
Tests: unit
Seam: viber/skills/spec-implementor/scripts/lib/build-config.ts | tests/skills/spec-implementor/scripts/lib/build-config.test.ts
Model: opus
DoD:
- The switch reads as off for `build.checks: false` only, and as on when the key (R30.1), the group (R30.2) or the file (R30.3) is missing.
- The `viber.yml` template carries the key as given in Contracts, and `README.md` says what it governs and what it does not. (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-config.test.ts => all tests pass

### T4 - Add the check mode of the rules skill
Delivers: `/viber:rules check "<description>"` adds, corrects or removes a check in the work tree, or says why it did not.
Covers: R2, R3, R14, R15, R16, R17, R18, R19, R20, R21, R22, R23, R52, D8, D9, D10, D11
Files: +viber/agents/check-writer.md, +viber/scripts/lib/checks.ts, viber/skills/rules/SKILL.md, viber/skills/rules/scripts/rules.ts, viber/skills/rules/scripts/lib/rules-run.ts, +tests/scripts/lib/checks.test.ts, +tests/skills/rules/scripts/lib/rules-run.test.ts, README.md, viber/CLAUDE.memory.md
Blocked-by: T1
TDD: optional
Tests: composite
Seam: viber/skills/rules/scripts/rules.ts, viber/scripts/lib/checks.ts | tests/skills/rules/scripts/lib/rules-run.test.ts, tests/scripts/lib/checks.test.ts
Model: opus
DoD:
- Without an installed runner the mode sends no writer, writes nothing and prints that the user is to run `/viber:setup` (R23).
- With the runner installed the mode hands the description to the check-writer, whatever `build.checks` says (R21).
- After each return of the writer the script runs the runner (R17.1): a green result ends the work, a first red one sends the writer back once with the runner's output, a second red one puts every file under `.claude/checks/` back to its state before the writer, the user's uncommitted changes there included, and the report says so.
- A check added (R20.1), corrected (R20.2) or removed (R20.3) stays in the work tree, nothing staged or committed (R22).
- The report carries from the writer the reason of a refusal (R18), the number of old violations put in `known` (R19) and the linter rule to enable instead of a check (R16).
- The existing `check <id>` subcommand works as before beside the new mode.
- The agent `check-writer` writes only under `.claude/checks/` (R14), on the contract of R3 and the imports of R2, holds each check to R15.1, R15.2, R15.3 and R15.4, follows R16 without touching the linter configuration, and names `autoCompactWindow: 400000`. (no test)
- The skill, the header of `rules.ts`, `README.md` and `viber/CLAUDE.memory.md` describe the mode and the lines its parts exchange (R52). (no test)
Verify: node --test tests/skills/rules/scripts/lib/rules-run.test.ts tests/scripts/lib/checks.test.ts => all tests pass

### T5 - Turn checkable rules into checks in update and rewrite
Delivers: `/viber:rules` `update` and `rewrite` replace what a check can verify in a rule by that check, and say why each remaining rule is still text.
Covers: R16, R17, R18, R19, R24, R25, R26, R27, R30, R52, D8, D10, D11
Files: viber/agents/rules-editor.md, viber/agents/check-writer.md, viber/skills/rules/SKILL.md, viber/skills/rules/scripts/rules.ts, viber/skills/rules/scripts/lib/rules-run.ts, tests/skills/rules/scripts/lib/rules-run.test.ts, README.md, viber/CLAUDE.memory.md
Blocked-by: T3, T4
TDD: optional
Tests: composite
Seam: viber/skills/rules/scripts/rules.ts | tests/skills/rules/scripts/lib/rules-run.test.ts
Hard: the order of cutting a rule's text and proving its check spans the editor, the check-writer and the script's restore
Model: opus
DoD:
- With the runner installed and the switch on, the checkable rules the editors name, existing or new, go to the check-writer in the same run, in `update` (R24.1) and in `rewrite` (R24.2).
- The control of R17.1 follows each run of the writer in both modes.
- Once its check stands, a rule loses only the part the check covers, and a rule fully covered is deleted; a rule whose check was refused or restored keeps its text (R25).
- A rule a ready linter rule covers keeps its text, and the report names that linter rule (R16).
- The report gives the old violations per written check (R19), the reason of each refusal (R18) and, for each remaining rule, why it cannot be checked (R26).
- With no runner installed (R27.1) or `build.checks: false` (R27.2) no check-writer is sent, and the briefs, the rule files and the section `Proposed checks` come out as today.
- `rules-editor.md` sorts each rule into checkable, covered by a linter rule or not checkable with the reason, and keeps its present gate for the cases of R27. (no test)
- The skill, the header of `rules.ts`, `README.md` and `viber/CLAUDE.memory.md` state the new note lines and report sections (R52). (no test)
Verify: node --test tests/skills/rules/scripts/lib/rules-run.test.ts => all tests pass

### T6 - Run all checks in the final test run of every flow
Delivers: The final test run of a Full, Simple or Direct build also runs the runner on the whole repository when it is installed.
Covers: R1, R28, R29, R31, R52, D12
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, viber/agents/final-tester.md, viber/scripts/lib/final-test-run.ts, viber/agents/simple-coder.md, viber/skills/simple-implementor/scripts/simple.ts, viber/skills/implementor/SKILL.md, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, README.md, viber/CLAUDE.build.md, viber/CLAUDE.simple.md
Blocked-by: T4
TDD: optional
Tests: unit
Seam: closeStep, closeEvent in viber/skills/spec-implementor/scripts/lib/build-close.ts, runSimple in viber/skills/simple-implementor/scripts/lib/simple-run.ts | tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Model: opus
DoD:
- With the runner installed, the commands of the Full final test run hold the command of R1 once (R1.2, R28.1), also with `build.checks: false` and on every repair round.
- Without the runner the commands of the Full final test run are those of today (R31).
- A violation the Full run reports goes to the repair coder, and after 2 repair rounds no further one opens (R29).
- The goal of the final test run and of the fix in Simple asks for the command of R1 when the runner is installed (R28.2).
- The goal text in the implementor skill asks the same of Direct (R28.3). (no test)
- `final-tester.md` and `simple-coder.md` report a violation as a failure a repair can act on, and the headers of `build.ts` and `simple.ts`, `README.md`, `viber/CLAUDE.build.md` and `viber/CLAUDE.simple.md` state the wider run (R52). (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts tests/skills/simple-implementor/scripts/lib/simple-run.test.ts => all tests pass

### T7 - Have the memory skill write a lint command into the root
Delivers: `/viber:memory` puts a lint command for given files into the root `CLAUDE.md` of a project that has a linter.
Covers: R40, R52
Files: viber/references/claude-md-root.md, viber/references/memory-root.md, viber/CLAUDE.memory.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The items of the root `CLAUDE.md` include the lint command for given files, written only when the project has a linter and inside the 1000 bytes of the root.
- Every item number `memory-root.md` cites points at the item it means.
- `viber/CLAUDE.memory.md` names the places that change together with the lint item (R52).
Verify: grep -n -i "lint" viber/references/claude-md-root.md => a line of the contents list names the lint command for given files

### T8 - Lint the changed files in the final test run
Delivers: The final test run of every flow lints the files the build changed, and only errors the build introduced are fixed.
Covers: R31, R41, R42, R43, R52, D17
Files: viber/agents/final-tester.md, viber/agents/task-coder.md, viber/agents/simple-coder.md, viber/scripts/lib/final-test-run.ts, viber/skills/simple-implementor/scripts/simple.ts, viber/skills/implementor/SKILL.md, viber/skills/spec-implementor/scripts/build.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, README.md, viber/CLAUDE.build.md, viber/CLAUDE.simple.md
Blocked-by: T7
TDD: optional
Tests: unit
Seam: runSimple in viber/skills/simple-implementor/scripts/lib/simple-run.ts | tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Model: opus
DoD:
- The goal of the final test run and of the fix in Simple asks for the lint command of the root `CLAUDE.md` on the files changed in the build (R41.2), and for no lint when the root names none (R42).
- `final-tester.md` runs that command on the existing files of its `changes:` list (R41.1), with or without an installed runner, and runs no lint when the root names none. (no test)
- The goal text in the implementor skill asks the same of Direct (R41.3). (no test)
- `task-coder.md` and `simple-coder.md` fix only lint errors the build introduced and leave warnings and old errors, which do not fail the run (R43). (no test)
- The headers of `build.ts` and `simple.ts`, `README.md`, `viber/CLAUDE.build.md` and `viber/CLAUDE.simple.md` state the lint run (R52). (no test)
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts => all tests pass

### T9 - Restore a coder's changes to checks in the Full flow
Delivers: A check a coder changed in a Full build is back at HEAD, and the summary says so.
Covers: R32, R33, R52, D13
Files: viber/scripts/lib/checks.ts, viber/skills/spec-implementor/scripts/lib/build-tasks.ts, viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, tests/scripts/lib/checks.test.ts, tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, viber/CLAUDE.build.md
Blocked-by: T4
TDD: optional
Tests: unit
Seam: viber/scripts/lib/checks.ts, runBuild in viber/skills/spec-implementor/scripts/lib/build-run.ts, closeStep, closeEvent in viber/skills/spec-implementor/scripts/lib/build-close.ts | tests/scripts/lib/checks.test.ts, tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Hard: task coders run at once in one tree, so a restore on one return must respect the files of the others
Model: opus
DoD:
- When a task coder returns, its changes under `.claude/checks/` are at HEAD, a new file removed, before its diff is reviewed or committed (R32.1).
- The same holds for the coders of the final review fix and of the test repair (R32.1).
- A file a task of the plan names literally in `Files` is left as the coder made it (R33.1); one only a glob matches is restored.
- A file that differed from HEAD before the build is left as it is (R33.2).
- Each restored file is named in the summary, and a restore git refuses is noted instead of stopping the build.
- The header of `build.ts` and `viber/CLAUDE.build.md` state the restore (R52). (no test)
Verify: node --test tests/scripts/lib/checks.test.ts tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts tests/skills/spec-implementor/scripts/lib/build-close.test.ts => all tests pass

### T10 - Restore a coder's changes to checks in the Simple flow
Delivers: A check a coder changed in a Simple build is back at HEAD, and the summary says so.
Covers: R32, R33, R52, D13
Files: viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/simple.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, viber/CLAUDE.simple.md
Blocked-by: T9
TDD: optional
Tests: unit
Seam: runSimple in viber/skills/simple-implementor/scripts/lib/simple-run.ts | tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Model: opus
DoD:
- When a coder of a stage, the final test run or the fix returns, its changes under `.claude/checks/` are at HEAD, a new file removed, before the step's commit is asked for (R32.2).
- A file the plan names explicitly (R33.1) or one that differed from HEAD at `start` (R33.2) is left as it is.
- END and the outcome name each restored file.
- The header of `simple.ts` and `viber/CLAUDE.simple.md` state the restore (R52). (no test)
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts => all tests pass

### T11 - Restore a coder's changes to checks in the Direct flow
Delivers: A check changed by a Direct build is back at HEAD, and the summary says so.
Covers: R32, R33, R52, D13
Files: viber/skills/implementor/scripts/lib/direct-run.ts, viber/skills/implementor/scripts/direct.ts, viber/skills/implementor/SKILL.md, tests/skills/implementor/scripts/lib/direct-run.test.ts, viber/CLAUDE.simple.md
Blocked-by: T9
TDD: optional
Tests: unit
Seam: runDirect in viber/skills/implementor/scripts/lib/direct-run.ts | tests/skills/implementor/scripts/lib/direct-run.test.ts
Model: opus
DoD:
- On `done` the build's changes under `.claude/checks/` go back to HEAD, a new file removed, and none of them is handed to the commit skill (R32.3).
- A file handed to the script as named by the plan (R33.1) or one that differed from HEAD at `start` (R33.2) is left as it is.
- END names each restored file.
- The implementor skill hands over the check files the plan names. (no test)
- The header of `direct.ts` and `viber/CLAUDE.simple.md` state the restore, the exempt files and the END line (R52). (no test)
Verify: node --test tests/skills/implementor/scripts/lib/direct-run.test.ts => all tests pass

### T12 - Report an outdated check in the Full flow
Delivers: A coder of a Full build can report a check the ordered change breaks on purpose, and the build goes on and names it in the summary.
Covers: R34, R37, R52, D14, D16
Files: viber/scripts/lib/checks.ts, viber/agents/task-coder.md, viber/skills/spec-implementor/scripts/lib/build-tasks.ts, viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/lib/build-state.ts, viber/skills/spec-implementor/scripts/lib/build-run.ts, viber/skills/spec-implementor/scripts/build.ts, tests/scripts/lib/checks.test.ts, tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/spec-implementor/scripts/lib/build-run.test.ts, viber/CLAUDE.build.md
Blocked-by: T6
TDD: optional
Tests: unit
Seam: viber/scripts/lib/checks.ts, runBuild in viber/skills/spec-implementor/scripts/lib/build-run.ts, closeStep, closeEvent in viber/skills/spec-implementor/scripts/lib/build-close.ts | tests/scripts/lib/checks.test.ts, tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/spec-implementor/scripts/lib/build-run.test.ts
Model: opus
DoD:
- A report of a task, fix or repair coder, naming the check and the reason, is kept once per check and holds no task (R34).
- In the final test run a violation of a reported check opens no repair round and leaves the run clean, while any other failure is repaired as before.
- With `build.checks: false` (R37.2) and in a build that goes straight to finalize (R37.4), the check stays as it is and the summary gives its name, the coder's reason and the command of R37 with the description filled in.
- A report survives a resumed `start`, and a state saved without the new field is still read.
- `task-coder.md` says when and how to report an outdated check and not to change it. (no test)
- The header of `build.ts` and `viber/CLAUDE.build.md` state the report line and its readers (R52). (no test)
Verify: node --test tests/scripts/lib/checks.test.ts tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts tests/skills/spec-implementor/scripts/lib/build-close.test.ts tests/skills/spec-implementor/scripts/lib/build-run.test.ts => all tests pass

### T13 - Report an outdated check in the Simple flow
Delivers: A coder of a Simple build can report a check the ordered change breaks on purpose, and the build goes on and names it in the summary.
Covers: R34, R37, R52, D14, D16
Files: viber/agents/simple-coder.md, viber/skills/simple-implementor/scripts/lib/simple-report.ts, viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/lib/simple-state.ts, viber/skills/simple-implementor/scripts/simple.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, viber/CLAUDE.simple.md
Blocked-by: T12
TDD: optional
Tests: unit
Seam: runSimple in viber/skills/simple-implementor/scripts/lib/simple-run.ts | tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Model: opus
DoD:
- A report of a stage, test run or fix coder, naming the check and the reason, is kept once per check, and the next step follows as without it (R34).
- With `build.checks: false` (R37.3) and in a build that goes straight to finalize (R37.5), the check stays as it is and END and the outcome give its name, the coder's reason and the command of R37 with the description filled in.
- `simple-coder.md` says when and how to report an outdated check, not to change it, and to open no repair round for it. (no test)
- The header of `simple.ts` and `viber/CLAUDE.simple.md` state the report line and its readers (R52). (no test)
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts => all tests pass

### T14 - Report an outdated check in the Direct flow
Delivers: A Direct build that breaks a check on purpose ends normally and tells the user how to settle that check.
Covers: R34, R37, R52, D14, D15
Files: viber/agents/simple-coder.md, viber/skills/implementor/SKILL.md, viber/skills/implementor/scripts/lib/direct-run.ts, viber/skills/implementor/scripts/direct.ts, tests/skills/implementor/scripts/lib/direct-run.test.ts, viber/CLAUDE.simple.md
Blocked-by: T13
TDD: optional
Tests: unit
Seam: runDirect in viber/skills/implementor/scripts/lib/direct-run.ts | tests/skills/implementor/scripts/lib/direct-run.test.ts
Model: opus
DoD:
- `simple-coder.md` puts the report of an outdated check, with its name and reason, into its return when the prompt names no file for it. (no test)
- END gives for each reported check its name, the coder's reason and the command of R37 with the description filled in (R37.1); the check stays as it is and the change is committed as without a report (R34).
- With no report END is as before.
- The implementor skill passes the reports of its coders on without judging them and sends no check-writer. (no test)
- The header of `direct.ts` and `viber/CLAUDE.simple.md` state how a report reaches END (R52). (no test)
Verify: node --test tests/skills/implementor/scripts/lib/direct-run.test.ts => all tests pass

### T15 - Let the check-writer settle outdated checks in Full builds
Delivers: At the end of a Full build the check-writer corrects, removes or keeps each check reported as outdated, with its reason in the outcome.
Covers: R14, R17, R19, R31, R35, R36, R38, R39, R52, D10, D16
Files: viber/agents/check-writer.md, viber/agents/task-coder.md, viber/scripts/lib/checks.ts, +viber/skills/spec-implementor/scripts/lib/adapters/runner.ts, viber/skills/spec-implementor/scripts/lib/ports.ts, viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/lib/build-state.ts, viber/skills/spec-implementor/scripts/lib/build-run.ts, viber/skills/spec-implementor/scripts/lib/build-list.ts, viber/skills/spec-implementor/scripts/build.ts, viber/skills/spec-implementor/SKILL.md, tests/fake-ports.ts, tests/scripts/lib/checks.test.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/spec-implementor/scripts/lib/build-list.test.ts, README.md, viber/CLAUDE.build.md
Blocked-by: T3, T12
TDD: optional
Tests: unit
Seam: closeStep, closeEvent in viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/lib/build-list.ts, viber/scripts/lib/checks.ts | tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/spec-implementor/scripts/lib/build-list.test.ts, tests/scripts/lib/checks.test.ts
Hard: the new step must be ordered against the other writers, the runner control, the commits and a resumed state
Model: opus
DoD:
- With the runner installed, the switch on and a report present, the check-writer is sent once after the final test run and before the finalizer, never while tasks run (R39), and the task list shows its step.
- Its ruling on each report (corrected, removed or kept) stands in `outcome.md` with the reason (R35.1), with the number of old violations for a check it wrote (R19).
- After each return the script runs the runner (R17.2): a first red result sends the writer back once, a second one restores its files to their state before its work and notes that in the summary.
- A check the writer kept although it is violated is named in the summary (R36) and does not alone make the result red.
- The writer's files are committed in a commit of their own, no file of the user from before the build in it.
- No check-writer is sent with `build.checks: false` (R38.1), in a build that goes straight to finalize (R38.2) or without the runner (R31); the reports then follow R37.
- A build resumed in the new step goes on from it, and a state saved before this version still closes.
- The adapter runs the command of R1 in the host's root and hands back its result and output. (no test)
- `check-writer.md` holds the ruling on outdated reports and its return line, `task-coder.md` that a coder never writes a check beyond what its `Files` name, and the skill names the new step under Stop. (no test)
- The header of `build.ts`, `README.md` and `viber/CLAUDE.build.md` state the step (R52). (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts tests/skills/spec-implementor/scripts/lib/build-list.test.ts tests/scripts/lib/checks.test.ts => all tests pass

### T16 - Let the check-writer settle outdated checks in Simple builds
Delivers: At the end of a Simple build the check-writer corrects, removes or keeps each check reported as outdated, with its reason in the outcome.
Covers: R17, R19, R31, R35, R36, R38, R39, R52, D10, D16
Files: viber/agents/simple-coder.md, viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/lib/simple-state.ts, viber/skills/simple-implementor/scripts/lib/simple-list.ts, viber/skills/simple-implementor/scripts/simple.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts, viber/CLAUDE.simple.md
Blocked-by: T13, T15
TDD: optional
Tests: unit
Seam: runSimple in viber/skills/simple-implementor/scripts/lib/simple-run.ts | tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts
Model: opus
DoD:
- With the runner installed, the switch on and a report present, the check-writer is sent once after the last coder step and before the finalizer, never earlier (R39), and the task list shows its step.
- Its ruling on each report (corrected, removed or kept) stands in the outcome with the reason (R35.2), with the number of old violations for a check it wrote (R19).
- The control of R17.2 follows each return: one correction attempt after a red result, then the restore to the state before the writer's work, noted in END.
- A check kept although it is violated is named in END (R36) and does not alone make the result red.
- The writer's files go into the one commit after the finalizer, no file of the user from before the build in it.
- No check-writer is sent with `build.checks: false` (R38.1), in a build that goes straight to finalize (R38.2) or without the runner (R31); the reports then follow R37.
- `simple-coder.md` says a coder never writes a check the plan does not name. (no test)
- The header of `simple.ts` and `viber/CLAUDE.simple.md` state the step (R52). (no test)
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts => all tests pass

### T17 - Record recurring problems of Full builds in a register
Delivers: A Full build leaves in the committed register one line per class of statically checkable problem its reviews found.
Covers: R38, R44, R45, R46, R47, R52, D18
Files: +viber/scripts/lib/findings-register.ts, +tests/scripts/lib/findings-register.test.ts, viber/agents/check-writer.md, viber/skills/spec-implementor/scripts/lib/build-tasks.ts, viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/lib/build-state.ts, viber/skills/spec-implementor/scripts/lib/build-run.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/spec-implementor/scripts/lib/build-run.test.ts, README.md, viber/CLAUDE.build.md
Blocked-by: T15
TDD: optional
Tests: unit
Seam: viber/scripts/lib/findings-register.ts, runBuild in viber/skills/spec-implementor/scripts/lib/build-run.ts, closeStep, closeEvent in viber/skills/spec-implementor/scripts/lib/build-close.ts | tests/scripts/lib/findings-register.test.ts, tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/spec-implementor/scripts/lib/build-run.test.ts
Model: opus
DoD:
- The `Critical` findings of the task reviews and of the final review are kept for the close (R45.1), one repeated in a later round of the same review once (R46).
- They survive a resumed `start`, and a state saved without the new field is still read.
- With findings present the check-writer is sent at the end of the build also when no check was reported as outdated, with the findings and the register.
- For each class the writer names as statically checkable the script writes one line with the fields of R44 to the register `.claude/checks/findings.md` of the host project and commits the register with the writer's files; a finding it names no class for gets no line.
- A 51st line drops the oldest one (R47).
- The register is not written with `build.checks: false` (R38.1), in a build that goes straight to finalize (R38.2) or without the runner.
- `check-writer.md` says how to name the class of a finding and that the script alone writes the register. (no test)
- The header of `build.ts`, `README.md` and `viber/CLAUDE.build.md` state the register and the lines that feed it (R52). (no test)
Verify: node --test tests/scripts/lib/findings-register.test.ts tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts tests/skills/spec-implementor/scripts/lib/build-close.test.ts tests/skills/spec-implementor/scripts/lib/build-run.test.ts => all tests pass

### T18 - Write a check when a problem recurs in a Full build
Delivers: A problem found in two different builds becomes a check at the end of the second one, a Full build, and leaves the register.
Covers: R15, R18, R19, R47, R48, R49, R50, R52, D19
Files: viber/scripts/lib/findings-register.ts, tests/scripts/lib/findings-register.test.ts, viber/agents/check-writer.md, viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, README.md, viber/CLAUDE.build.md
Blocked-by: T17
TDD: optional
Tests: unit
Seam: viber/scripts/lib/findings-register.ts, closeStep, closeEvent in viber/skills/spec-implementor/scripts/lib/build-close.ts | tests/scripts/lib/findings-register.test.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: opus
DoD:
- A class counts as recurring only when the register holds a line of it from another build; several findings of it in one build count once (R48), and a class whose line dropped out counts as new (R47).
- Once the check of a recurring class stands after the runner control, its line is gone from the register (R50); a check refused or restored leaves the line.
- One build adds at most 2 new checks for recurrences (R49); a further recurring class keeps its line.
- `outcome.md` names each check written with its old violations (R19) and each refusal with its reason (R18).
- `check-writer.md` compares the findings with the register's lines to decide on the class, and holds a check for a recurrence to the gate of R15 and the limit of R49. (no test)
- The header of `build.ts`, `README.md` and `viber/CLAUDE.build.md` state the recurrence rule (R52). (no test)
Verify: node --test tests/scripts/lib/findings-register.test.ts tests/skills/spec-implementor/scripts/lib/build-close.test.ts => all tests pass

### T19 - Give the Simple review result a fixed format
Delivers: The review result of a Simple build has one fixed format, from which a script reads each finding with its severity.
Covers: R51, R52
Files: +viber/skills/simple-implementor/scripts/lib/simple-review.ts, viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/simple.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, viber/CLAUDE.simple.md
Blocked-by: none
TDD: optional
Tests: unit
Seam: runSimple in viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/lib/simple-review.ts | tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Model: opus
DoD:
- The review request spells out the format of the result file: severity, file and problem of each finding.
- A result in that format reads as its findings, those of severity `nit` told apart from the rest; text off the format and a missing file give no finding and stop nothing.
- The fix step and the numbers in END work as before on a result in the new format.
- The header of `simple.ts` and `viber/CLAUDE.simple.md` state the format and its readers (R52). (no test)
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts => all tests pass

### T20 - Feed the register from Simple builds
Delivers: Problems found by the review of a Simple build enter the register, and one that recurs becomes a check.
Covers: R18, R19, R38, R44, R45, R46, R48, R49, R50, R52, D18, D19
Files: viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/lib/simple-state.ts, viber/skills/simple-implementor/scripts/simple.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts, README.md, viber/CLAUDE.simple.md
Blocked-by: T16, T18, T19
TDD: optional
Tests: unit
Seam: runSimple in viber/skills/simple-implementor/scripts/lib/simple-run.ts | tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts
Model: opus
DoD:
- With a finding other than `nit` in the review result (R45.2), the check-writer is sent at the end of the build with those findings, each once (R46), and the register, also when no check was reported as outdated.
- For each class the writer names as statically checkable the register gets its line (R44), in the one commit after the finalizer.
- A class recurring from another build (R48) becomes a check, at most 2 a build (R49); its line leaves the register once the check stands after the runner control (R50), and the outcome names the check with its old violations (R19).
- The outcome names each refused check of a recurring class with the reason of the refusal (R18), and its line stays in the register.
- The register is not written with `build.checks: false` (R38.1), in a build that goes straight to finalize (R38.2) or without the runner.
- The header of `simple.ts`, `README.md` and `viber/CLAUDE.simple.md` state the source and the step (R52). (no test)
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts => all tests pass
