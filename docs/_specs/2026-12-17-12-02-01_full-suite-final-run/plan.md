Invoke the viber:spec-implementor skill to implement this plan.

# Full flow: the final test run runs the whole unit and component suite

Spec: docs/_specs/2026-12-17-12-02-01_full-suite-final-run/spec.md
Plan: C:/Users/dariu/.claude-p2p2/plans/functional-bubbling-book-of-423222bc-502c-4a27-8dce-cda1c8b070a6.md
ADR: .temp/viber/2026-12-17-12-02-01_full-suite-final-run/adr/20261217123620-coder-judges-old-failures.md
ADR: .temp/viber/2026-12-17-12-02-01_full-suite-final-run/adr/20261217123620-test-commands-from-claude-md.md

## Order

- Wave 1: T1
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4
- Wave 5: T5
- Wave 6: T6

## Tasks

### T1 - Ask for the command of all unit and component tests
Delivers: `/viber:setup` reports a project's `CLAUDE.md` that names no command of all unit and component tests, and the contents of a root `CLAUDE.md` ask for that command.
Covers: R3, R4, R5, R6, D4
Files: viber/references/claude-md-root.md, viber/references/memory-root.md, viber/skills/setup/SKILL.md, CLAUDE.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `viber/references/claude-md-root.md` has an item of its own, on a line of its own, for the command or commands of all unit and component tests (R3.1, R5), says that they run what R4 allows only, and keeps its limit of 1000 bytes with that item included.
- The item naming what is left to CI no longer contradicts the new item.
- The `CLAUDE.md` check of `viber/skills/setup/SKILL.md` reads the new item beside the targeted test and build, names the command of all unit and component tests in its line for a complete file, and lists it among the missing items when it is absent (R6); it still edits no `CLAUDE.md`.
- Every item number of that reference named in the reference itself, in `viber/references/memory-root.md`, in the setup skill and in the root `CLAUDE.md` points at the right item.
Verify: git grep -c "unit and component" -- viber/references/claude-md-root.md viber/skills/setup/SKILL.md => one count line for each of the two files

### T2 - Run all unit and changed modules' integration tests
Delivers: The final test run of a Full flow build also runs all unit and component tests of the project and the whole integration test project of each changed module.
Covers: R1, R2, R3, R4, R16, R18, D1, D2, D3, D4, D11
Files: viber/agents/final-tester.md, viber/agents/task-coder.md, viber/agents/task-reviewer.md, viber/agents/plan-writer.md, viber/agents/plan-reviewer.md, viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, CLAUDE.md, README.md, docs/viber-flow.svg
Blocked-by: none
TDD: none (no-runtime)
Tests: unit
Seam: closeStep, closeEvent | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: haiku
DoD:
- `final-tester`, after the builds and the `run:` commands, runs the command or commands of all unit and component tests (R1.3) that the project's root `CLAUDE.md` names on a line of their own (R3.1); a line naming the whole test suite, integration or end-to-end tests included, is not taken for it (R4).
- `final-tester` then runs the whole integration test project of each changed module (R1.4), found from `changes:` by the definition of R2, by the command the root `CLAUDE.md` names for one package's integration tests (R3.2); it guesses no command and looks for none elsewhere.
- The description and the rules of `final-tester` state the new list, with no sentence left that forbids it (R18.3); a failure of the new runs is reported by the same `Critical` line as any other.
- A test in `build-close.test.ts` proves that after each repair round the tester is sent again with every `Verify` command and with a change list written afresh that holds the files of the repair (R16).
- The comments of the close step in `build-close.ts` (R18.9) and the header of `build.ts` (R18.8) say what the tester runs and that the change list names both the packages to build and the changed modules.
- The sentences of `task-coder` (R18.4), `task-reviewer` (R18.5), `plan-writer` (R18.6) and `plan-reviewer` (R18.7) on what the close of the build runs are true for the Full flow, keep what holds for the Simple and Direct flows, and still hold a task to its own `Verify`.
- The root `CLAUDE.md` (R18.1) and `README.md` (R18.2) say that the Full flow runs the list of R1 before it ends and what is still left to CI, and keep what holds for the Simple and Direct flows.
- The final-tester box of `docs/viber-flow.svg` names the new list, its text inside the box (R18.10).
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => every test passes, exit code 0

### T3 - Name in END the test command CLAUDE.md lacks
Delivers: A build in a project whose `CLAUDE.md` lacks one of the two test commands runs the rest, ends clean and says in its last lines which command is missing.
Covers: R13, R18, D9
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/lib/build-state.ts, viber/skills/spec-implementor/scripts/build.ts, viber/agents/final-tester.md, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Blocked-by: T2
TDD: required
Tests: unit
Seam: closeStep, closeEvent | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: sonnet
DoD:
- When the tester's report says that `CLAUDE.md` lacks the command of all unit and component tests, `END` holds one sentence naming it (R13.1).
- The same holds for the command of one package's integration tests (R13.2); with both missing it is still one sentence, naming both.
- A missing command opens no repair round and changes nothing in what the tester's word does: with `PASS` the phase gets ` (built)` and the pull request hint is printed where it is today.
- After a repair round `END` says what the last final test run reported, once.
- A state saved without the new field closes as today, with no such sentence.
- `final-tester` writes one line per missing command to `report:`, in the form the script reads, runs everything else, returns the verdict of what ran, and reports the integration command as missing only when a changed module needs it (no test).
- The header of `build.ts` states that report line and the `END` sentence (R18.8) (no test).
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => every test passes, exit code 0

### T4 - List the integration tests that could not start
Delivers: A build whose integration tests cannot start is judged by its other results, and its last lines and `outcome.md` say which integration tests did not run and why.
Covers: R14, R15, R18, D10
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/lib/build-state.ts, viber/skills/spec-implementor/scripts/build.ts, viber/agents/final-tester.md, viber/references/test-run.md, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Blocked-by: T2
TDD: required
Tests: unit
Seam: closeStep, closeEvent | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: sonnet
DoD:
- When the tester's report names integration tests that did not start, `END` says which ones and why (R15.1).
- `outcome.md` says the same (R15.2).
- Such a line opens no repair round and is no failure: with `PASS` the run is clean, with `FAIL` only the reported failures go to the repair coder.
- After a repair round both places say what the last final test run reported, once.
- A state saved without the new field closes as today.
- `final-tester` writes one line for the integration tests of each module or `Verify` command that cannot start, in the form the script reads, with the reason: Docker is off (R14.1), the start command is missing (R14.2) or it fails (R14.3); it never reports them as failures, and its verdict comes from the other results (no test).
- `viber/references/test-run.md` says what counts as integration tests that cannot start and that the reason is reported, and keeps its rules on starting and never stopping the environment for all its readers (no test).
- The header of `build.ts` states that report line, the `END` line and the outcome note (R18.8) (no test).
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => every test passes, exit code 0

### T5 - List old, parallel and unstable failures, end clean
Delivers: A build whose only failing tests are old, of a parallel session or unstable ends clean and lists each of them with its reason.
Covers: R7, R8, R9, R10, R11, R12, R17, R18, D5, D6, D7, D8
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/lib/build-state.ts, viber/skills/spec-implementor/scripts/build.ts, viber/agents/task-coder.md, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, CLAUDE.md
Blocked-by: none
TDD: required
Tests: unit
Seam: closeStep, closeEvent | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: sonnet
DoD:
- When the repair coder's notes judge a failure old (R10.1), parallel (R10.2) or unstable (R10.3) and the next final test run fails on judged failures only, no further repair round opens and the run is clean: its phase gets ` (built)` and the pull request hint is printed where it is for `PASS` (R12).
- `END` lists each judged failure with the test's name, its kind and the reason (R11.1), and a clean run prints no `The tests fail.`.
- `outcome.md` lists the same failures (R11.2), each once whatever the number of rounds that reported it.
- The judged failures stay listed when the next final test run returns `PASS`.
- A failing run that holds a failure not judged opens the next repair round, its `fix:` file without the judged ones.
- A failure not judged that is left after the last repair round leaves the run not clean, with `The tests fail.` and `/viber:intent <outcome.md>` as today (R17), the judged ones still listed.
- A state saved without the new field, at the step `tests` or `test-fix` too, resumes and closes.
- `task-coder`, on a test repair, judges each failure by R7, R8 and R9 before repairing it, tells the files this build changed from those of other commits since `base:`, runs a failed test once alone with no change to the code, repairs no failure of the three kinds, and appends for each one line with the test as the finding names it, the kind and the reason, in the form the script reads, in place of `PRE-EXISTING` (no test).
- The header of `build.ts` (R18.8) and the root `CLAUDE.md` (R18.1) state that notes line, where it is listed and when a run counts as clean; `CLAUDE.md` names the files to change together with the line (no test).
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => every test passes, exit code 0

### T6 - Judge a failure that first shows after the last repair
Delivers: A test that fails for the first time in the run after the last repair round is judged before the build ends, so an old, parallel or unstable one no longer leaves the build unfinished.
Covers: R17, R18, R19, R20, D12
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/lib/build-state.ts, viber/skills/spec-implementor/scripts/lib/build-list.ts, viber/skills/spec-implementor/scripts/build.ts, viber/agents/task-coder.md, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/spec-implementor/scripts/lib/build-list.test.ts
Blocked-by: T5
TDD: required
Tests: unit
Seam: closeStep, closeEvent, the task list of build-list.ts | tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/spec-implementor/scripts/lib/build-list.test.ts
Model: sonnet
DoD:
- When the final test run after the last repair round fails on a failure no earlier final test run of the build reported, `viber:task-coder` is sent once more, with those failures only and a brief that tells it to judge and change no code (R19).
- While that judgement is awaited, the task list shows `Final test run` as `in_progress` and `Final review` as `completed`.
- When it judges all of them old, parallel or unstable and no other unjudged failure is left, the run is clean and they are listed in `END` and `outcome.md` like those of the repair rounds.
- A failure it does not judge so, or a return other than `DONE`, leaves the run not clean (R17), the failures left named in `outcome.md`.
- After its return the close goes on to the writers: no final test run, no repair round and no repair commit follows (R20).
- When every failure of that run was reported by an earlier one, the coder is not sent and the run closes by the failures left (R19).
- A state saved while this judgement is awaited resumes by sending the judgement again, not the tester.
- `task-coder` states the judging brief: the same three rules and the same notes line as on a test repair, a failed test run once alone, no file of the project changed (no test).
- The header of `build.ts` states this dispatch, its brief and what follows its return (R18.8) (no test).
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts tests/skills/spec-implementor/scripts/lib/build-list.test.ts => every test passes, exit code 0
