Invoke the viber:spec-implementor skill to implement this plan.

# Code review in all three build flows

Spec: docs/specs/2026-12-29-13-39-05_code-review-all-flows/P1/spec.md
Plan: /Users/dario/.claude-p2p2/plans/logical-snuggling-salamander-of-0f3e5fb3-c2e2-42d6-8d6b-8ab4a751f892.md
ADR: .temp/viber/2026-12-29-13-39-05_code-review-all-flows-P1/adr/20261229134226-proven-tasks-skip-review.md

## Order

- Wave 1: T1, T2
- Wave 2: T3, T6
- Wave 3: T4
- Wave 4: T5
- Wave 5: T7

## Tasks

### T1 - Pass the level high to code-review in the Simple flow
Delivers: A Simple build always reviews at level `high`, whatever level the user typed last.
Covers: R26, R28, D10
Files: viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/simple.ts, viber/CLAUDE.simple.md, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Blocked-by: none
TDD: none (shape)
Tests: composite
Seam: runSimple (viber/skills/simple-implementor/scripts/lib/simple-run.ts) | tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Model: sonnet
DoD:
- The body line under `SKILL: code-review` of a Simple build starts with the argument `high`, the rest of the line as before (R26), and the test of the exact review line asserts it.
- The header of `simple.ts` (R28.4) and `viber/CLAUDE.simple.md` (R28.3) name the level.
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts => all tests pass

### T2 - Run code-review beside final-reviewer in the Full flow
Delivers: The final review of a Full build runs `final-reviewer` and `code-review` together, and one coder fixes the findings of both before the final test run.
Covers: R1, R2, R3, R4, R5, R6, R7, R8, R11, R28, D1, D2, D3, D4, D6, D10
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/lib/build-state.ts, viber/skills/spec-implementor/scripts/lib/build-run.ts, viber/skills/spec-implementor/scripts/build.ts, viber/skills/spec-implementor/SKILL.md, viber/skills/simple-implementor/scripts/lib/simple-review.ts, viber/agents/task-coder.md, viber/CLAUDE.build.md, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/spec-implementor/scripts/lib/build-run.test.ts
Blocked-by: none
TDD: optional
Tests: composite
Seam: closeStep, closeEvent (viber/skills/spec-implementor/scripts/lib/build-close.ts), runBuild (viber/skills/spec-implementor/scripts/lib/build-run.ts) | tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/spec-implementor/scripts/lib/build-run.test.ts
Hard: ordering: two returns arrive in any order, either one lost or `final-reviewer` stopped, and the wait must survive a resume from a state saved by an older version.
Model: opus
DoD:
- Entering the final review with a change, one call prints the `DISPATCH:` block of `viber:final-reviewer` and a `SKILL: code-review | id: <id>` block with one body line of arguments (R1).
- That body line starts with `high`, asks for the whole diff since the build's base commit in the shared review format written to a file of the work directory (R2), and names neither the spec nor the mockup (R11).
- After the first of the two returns, in either order, the build waits; after the second it goes on (R1).
- The Critical findings of `final-reviewer` and every `code-review` finding but `nit`, `pre_existing` included, stand in one fix file handed to one `final-fix` coder, and the tests step follows its return (R3, R4).
- With nothing to fix from either review the build goes on to the tests with no `final-fix` coder.
- A `final-reviewer` with no report leaves its present note, is not sent again, and the `code-review` findings go to the fix (R5.1).
- A `code-review` with no result leaves a note of its own in the outcome, is not started again, and the findings of `final-reviewer` go to the fix (R5.2).
- A stopped `final-reviewer` leaves its present note, its report is ignored, and the `code-review` findings go to the fix, whichever of the two returned first (R6).
- A build with a held task (R8.1) or a skipped task (R8.2) starts neither review.
- A resumed `start` in the step `final-review` or `final-fix` starts both reviews afresh, with no result of the earlier try left; a saved state awaiting only `final-reviewer`, without the new fields, goes on after that one return.
- `spec-implementor/SKILL.md` allows the tool `Skill`, starts a `SKILL:` block together with the dispatches of the same printout, passes its body line verbatim, waits for its task notification, and reports its return to `build.sh` with the words the Simple flow uses, never reading the review file (R1, R28.5) (no test)
- `spec-implementor/SKILL.md` answers a request to stop `code-review` with `Nothing stopped.` and leaves it running (R7) (no test)
- `task-coder.md` names the `code-review` finding lines a `fix:` file may hold beside the Critical ones and has them all fixed (R28.6) (no test)
- The headers of `build.ts` (R28.4) and `simple-review.ts` and `viber/CLAUDE.build.md` (R28.3) describe the two reviews, the `SKILL:` block and the shared review format (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts tests/skills/spec-implementor/scripts/lib/build-run.test.ts => all tests pass

### T3 - Keep code-review findings in the outcome and the register
Delivers: After a Full build the user reads every `code-review` finding in the outcome with whether it was fixed, and recurring ones reach the findings register.
Covers: R9, R10, R28, D5
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/lib/build-state.ts, viber/skills/spec-implementor/scripts/build.ts, viber/CLAUDE.build.md, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Blocked-by: T2
TDD: optional
Tests: unit
Seam: closeStep, closeEvent (viber/skills/spec-implementor/scripts/lib/build-close.ts) | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: opus
DoD:
- After a `final-fix` coder returned `DONE`, the close notes hold each `code-review` finding sent to it as fixed; after any other word, `STOPPED` included, as not fixed (R10).
- Each `nit` stands in the close notes as not fixed, also when no `final-fix` coder is sent (R10).
- The findings kept for the register hold each `code-review` finding but `nit` with the text form of R9, beside the Critical findings of `final-reviewer`, and no `nit` (R9).
- The header of `build.ts` (R28.4) and `viber/CLAUDE.build.md` (R28.3) name `code-review` as a source of the register and the new outcome lines (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => all tests pass

### T4 - Skip the task review when tests prove the task
Delivers: A Full build commits a task proven by its tests without a task review, and its outcome says for each task why it was or was not reviewed.
Covers: R12, R13, R14, R15, R16, R18, R27, R28, D7, D8, D9, D12
Files: viber/skills/spec-implementor/scripts/lib/build-tasks.ts, viber/skills/spec-implementor/scripts/lib/build-state.ts, viber/skills/spec-implementor/scripts/build.ts, viber/agents/task-coder.md, viber/agents/task-reviewer.md, viber/CLAUDE.build.md, docs/review-data.md, tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Blocked-by: none
TDD: optional
Tests: unit
Seam: dispatchReady, taskEvent (viber/skills/spec-implementor/scripts/lib/build-tasks.ts) | tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Model: opus
DoD:
- A coder's `DONE` on a task with every proof of R13 and no case of R15 commits the task with no `viber:task-reviewer` dispatch, and the state marks it as skipped by the proof (R13).
- A task whose notes file lacks a `DoD.<k> -> <test name>` pair for a clause not ending in ` (no test)` is reviewed (R13.1).
- A task with a pair whose test name is missing from the test files of its diff, or from its red log, is reviewed (R13.2).
- A task whose red log ends with `exit=0` or with no `exit=` line is reviewed (R13.3).
- A task whose last `Verify` log does not end with `exit=0`, or that has none, is reviewed; a log left by an earlier dispatch of its coder never counts as the last (R13.4).
- A `TDD: optional` task with no red log is reviewed (R14); a `refactor`, `shape` or `repro` task is always reviewed, and a `no-runtime` task never, as the spec's Out of scope says.
- A fully proven task is still reviewed with a `UI:` line (R15.1), a `Hard:` line (R15.2), a `## Mockup` section (R15.3), a `## Contracts` section (R15.4), `Tests: integration` (R15.5) or a clause ending in ` (no test)` (R15.6).
- A task whose review found a `Critical` goes back to `viber:task-reviewer` with its `previous:` line after the fix, also with full proof (R16).
- The notes of a skipped task hold the line of R18.1, those of a sent task the line of R18.2 with its reason, those of a `no-runtime` task neither; a task decided on more than once holds one such line, matching what was done last (R18.1, R18.2).
- `task-coder.md` has the coder write the pairs of R12 to its notes file, with the test name exactly as it stands in the test file and the log, and names the red log and the `Verify` logs as what the script reads (R12, R28.6) (no test)
- `task-reviewer.md` says which tasks reach it (R28.6) (no test)
- The header of `build.ts` (R28.4) and `viber/CLAUDE.build.md` (R28.3) describe the proof, its exceptions, the pair format and the two outcome lines (no test)
- `docs/review-data.md` holds the decision, the counts and the open question R27 names (R27) (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts => all tests pass

### T5 - Have final-reviewer check the tasks that skipped review
Delivers: The final review of a Full build checks, for the tasks that skipped their review, what that review would have checked beyond the tests.
Covers: R17, R28, D11
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, viber/agents/final-reviewer.md, viber/CLAUDE.build.md, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Blocked-by: T4
TDD: optional
Tests: unit
Seam: closeStep, closeEvent (viber/skills/spec-implementor/scripts/lib/build-close.ts) | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: opus
DoD:
- The `viber:final-reviewer` block carries one line listing the tasks skipped by the proof, and no such line when there is none; a task that was reviewed, is `unreviewed` or is `no-runtime` is not on it (R17).
- `final-reviewer.md` reads that line and checks, for the listed tasks only, leftovers (R17.1), `Out of scope` (R17.2), `Must not change` (R17.3), `Decisions` (R17.4) and the quality of the tests (R17.5); for every other task these stay out of its scope (no test)
- `final-reviewer.md` leaves plain bugs to `code-review` (D11, R28.6) (no test)
- The header of `build.ts` (R28.4) and `viber/CLAUDE.build.md` (R28.3) name the line and its reader (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => all tests pass

### T6 - Review the change of a Direct build before its final coder
Delivers: A Direct build reviews its change with `code-review`, fixes the `important` findings and tells the user what the review found or why there is nothing to report.
Covers: R19, R20, R21, R22, R23, R24, R25, R28, D10, D13, D14, D15
Files: viber/skills/implementor/scripts/lib/direct-run.ts, viber/skills/implementor/scripts/direct.ts, viber/skills/implementor/SKILL.md, viber/skills/intent/SKILL.md, viber/skills/simple-implementor/scripts/lib/simple-review.ts, viber/agents/simple-coder.md, viber/CLAUDE.simple.md, tests/skills/implementor/scripts/lib/direct-run.test.ts
Blocked-by: none
TDD: optional
Tests: composite
Seam: runDirect (viber/skills/implementor/scripts/lib/direct-run.ts) | tests/skills/implementor/scripts/lib/direct-run.test.ts
Model: opus
DoD:
- A new call of `direct.sh`, made after the last stage, prints `SKILL: code-review` with one line of arguments starting with `low`, asking for a review of the build's uncommitted change, new files included and the user's own earlier changes left out, in the shared review format written to a file under `.temp/viber/<session-id>/` (R19).
- That call prints that the review is skipped when every changed file is of a type R20 lists, and the `SKILL:` block when at least one is not (R20).
- The lines under `END` give the number of findings, how many are `important` and the path of the review file, zero findings of a review that gave a result included (R24).
- The lines under `END` hold one sentence saying the review was skipped (R25.1) or gave no result (R25.2) in place of those counts; a review file left by an earlier build of the session never counts as a result.
- A build that never made the review call ends as today, with no line on a review (R22).
- `implementor/SKILL.md` makes the call and starts `code-review` after the last stage returned `DONE`, waits for its return without reading the review file, and only then dispatches the final coder; a stage `BLOCKED` twice starts no review (R19, R22, R28.5) (no test)
- `implementor/SKILL.md` hands the final coder the path of the review file as `findings:`, and dispatches it without that line when the review was skipped or gave no result (R21, R23) (no test)
- `implementor/SKILL.md` relays the review lines under `END` in the final message and lists the review in the task list (R24, R25.1, R25.2) (no test)
- `simple-coder.md` has a Direct coder given `findings:` fix the `important` ones first, then run the build, tests and lint as today (R21, R28.6) (no test)
- The `Build now` option of `intent/SKILL.md` names the code review (R28.5) (no test)
- The headers of `direct.ts` (R28.4) and `simple-review.ts` and `viber/CLAUDE.simple.md` (R28.3) describe the new call, its skip rule, its output lines and the Direct flow as a user of the review format (no test)
Verify: node --test tests/skills/implementor/scripts/lib/direct-run.test.ts => all tests pass

### T7 - Describe the reviews of the three flows in readme and diagram
Delivers: A reader of the readme and the flow diagram sees which reviews each of the three flows runs.
Covers: R28
Files: README.md, docs/viber-flow.svg
Blocked-by: T1, T2, T3, T4, T5, T6
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `README.md` states for each flow where `code-review` runs, when a task review or the Direct review is skipped, and that `code-review` findings of a Full build reach the register; no sentence says the Direct flow has no review (R28.1).
- `docs/viber-flow.svg` shows `code-review` in the Direct flow before the final coder and in the Full flow beside `final-reviewer`, and the task review as skipped for proven tasks; its description says the same (R28.2).
Verify: grep -c "no plan and no review" README.md => 0
