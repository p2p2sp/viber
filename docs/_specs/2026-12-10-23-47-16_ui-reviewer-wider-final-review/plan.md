Invoke the viber:spec-implementor skill to implement this plan.

# UI reviewer and a wider final review

Spec: docs/_specs/2026-12-10-23-47-16_ui-reviewer-wider-final-review/spec.md
Plan: /Users/dario/.claude-p2p2/plans/zazzy-snacking-taco-of-46004567-f2d5-49cc-94c4-f68f422244a7.md
ADR: .temp/viber/2026-12-10-23-47-16_ui-reviewer-wider-final-review/adr/20261130165910-shared-test-run-reference.md
ADR: .temp/viber/2026-12-10-23-47-16_ui-reviewer-wider-final-review/adr/20261210235721-per-task-review-ui-only.md

## Order

- Wave 1: T1, T6, T9
- Wave 2: T2, T7, T8
- Wave 3: T3, T11
- Wave 4: T4, T5
- Wave 5: T10

## Tasks

### T1 - Narrow the per-task reviewer to ui-reviewer
Delivers: The per-task review of the Full flow is done by the agent `ui-reviewer`, dispatched as `viber:ui-reviewer`, which checks only the mockup and the UI references, runs no command and writes only the kind `UI`.
Covers: R1, R2, R3, R4, R5, R6, R29, R30, D1, D2, D9, D10, D14
Files: +viber/agents/ui-reviewer.md, -viber/agents/task-reviewer.md, viber/skills/spec-implementor/scripts/lib/build-tasks.ts, viber/skills/spec-implementor/scripts/lib/build-findings.ts, tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Blocked-by: none
TDD: none (no-runtime)
Tests: unit
Seam: dispatchReady(ctx), taskEvent(ctx, num, id, word, files) | tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Model: haiku
DoD:
- `viber/agents/ui-reviewer.md` exists with the frontmatter `name: ui-reviewer`, the model and effort of D9 and the content of `viber/agents/task-reviewer.md` as narrowed by the clauses below; `viber/agents/task-reviewer.md` is deleted (R1).
- Its `## Checks` holds only the Mockup check and the UI check, each with its binding list, its `viber:notes` rule and its reading rules word for word as `task-reviewer.md` has them; the checks Verify, DoD, Spec, Leftovers, Tests and Integration tests are gone, and no other section tells the reviewer to check what they checked (R2).
- The UI check reads only the references that `## UI references` of the task file names, and says the mockup and the project's design system override them (R3).
- The file tells the reviewer to run no test or build command, names `test-run.md` nowhere, and holds no log path `<report path>.<n>.log` and no `Verify not read` line (R4).
- `## Second round` checks only the findings of `previous:` (R5).
- The report line gives `UI` as the only kind of a `Critical` line, for a finding of the Mockup check (R6.1) and of the UI check (R6.2); the body labels and the return line stay as Must not change gives them.
- The sentence telling the reviewer to stop every process it started is gone whole, with no shortened form left (R30, D14).
- `sendReviewer` dispatches `agent: "viber:ui-reviewer"`, its model, id and body lines unchanged, and every comment of `build-tasks.ts` that names the reviewer by its old name or by a check it lost is reworded (R1, R29.6).
- Every assertion of `build-tasks.test.ts` on the reviewer's dispatch name expects `viber:ui-reviewer` (R29.9).
- The comments of `build-findings.ts` name `ui-reviewer` and give the per-task reviewer no kind but `UI`; no code line of the file changes (R6, R29.7).
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts => exit 0, every test passes

### T2 - Review only a task with UI or a mockup
Delivers: `ui-reviewer` is dispatched only on a task with a `UI:` line or a `## Mockup` section in its task file, whatever its `TDD:` value; every other task is committed after the script checks with no per-task review.
Covers: R7, R8, R29, D4
Files: viber/skills/spec-implementor/scripts/lib/build-tasks.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Blocked-by: T1
TDD: required
Tests: unit
Seam: dispatchReady(ctx), taskEvent(ctx, num, id, word, files) | tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Model: sonnet
DoD:
- A task `T1` with `TDD: none (no-runtime)` and `UI: forms`, whose coder returns `DONE` and passes the script checks: `taskEvent` dispatches `viber:ui-reviewer` with the id `T1.review.2`, the task's state is `review` and no commit is made (today: committed with no review) (R7.1) | test: reviews a no-runtime task that has a UI line
- A task `T1` with `TDD: none (no-runtime)` and no `UI:` line, whose task file `<work>/tasks/T1.md` holds the heading line `## Mockup`, after the same `DONE`: `viber:ui-reviewer` is dispatched and no commit is made (today: committed with no review) (R7.2) | test: reviews a task whose task file holds a Mockup section
- A task `T1` with `TDD: required` and no `UI:` line, whose task file holds no line `## Mockup`, after a `DONE` that passes the three script checks: the commit `T1 - <title>` is made, its state is `done` and no `viber:ui-reviewer` dispatch is sent (today: the reviewer is dispatched) (R8) | test: commits a task with no UI line and no Mockup section with no review
- A task `T1` with `TDD: required` and no `UI:` line, whose task file holds the text `## Mockup` only inside another line (a `DoD` clause ``- adds `## Mockup` to the file``) and no heading line of it: committed with no review, as in the clause before (R7.2, R8) | test: takes a Mockup mention inside a line for no section
- The header of `build.ts` on the review names `viber:ui-reviewer` and states R7 and R8 in place of "every task but `TDD: none (no-runtime)` is reviewed." (R8, R29.8) (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts => exit 0, every test passes

### T3 - Give the red-check fix a rule without a red run
Delivers: A coder sent back by the red check is told, in the fix line, in `task-coder` and in `tdd.md` alike, to write the named test and a `PROOF ... late:` notes line and to run no red.
Covers: R17, R18, R19, D8
Files: viber/skills/spec-implementor/scripts/lib/build-tasks.ts, viber/agents/task-coder.md, viber/references/tdd.md, tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Blocked-by: none
TDD: none (shape)
Tests: unit
Seam: taskEvent(ctx, num, id, word, files) | tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Model: haiku
DoD:
- After a coder `DONE` on a `TDD: required` task whose clause `DoD.1` names a test the red log lacks, the `Critical` line `taskEvent` writes to `fix/T<n>-check.md` tells the coder to write the test under the name the clause gives, to run no red and to write the notes line `PROOF | DoD.1 | none | late: <reason>`; it holds neither "see it fail" nor an order to log a red run; a test of `build-tasks.test.ts` asserts it (R17, R18.2).
- `tdd.md` allows the cause `late:` of a `PROOF` line only in the fix of a red-check finding and keeps, unchanged in meaning, the `PROOF` rule for a behaviour that already existed before the change (R18.1).
- `task-coder.md` states the rule of R17 for a fix whose finding is a red-check one, and its rule on a `red:` log that exists no longer leaves that coder without a rule it can follow: no sentence of the file contradicts R17 (R18.3).
- The rule of `task-coder.md` on the `red:` log holds the words "and is no run of that count" no more (R19).
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts => exit 0, every test passes

### T4 - Name the log of a fix with spec: in task-coder
Delivers: A coder fixing with `spec:` knows the log path of the tests the findings name.
Covers: R20
Files: viber/agents/task-coder.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The log rule of `## Test runs` in `task-coder.md` names, beside the `Verify` log, the log of the tests of a fix with `spec:` as `<blocked:>.tests.log`, overwritten by each run (R20).
Verify: grep -n "tests.log" viber/agents/task-coder.md => exit 0, the log rule printed

### T5 - Code every TDD: required task on opus from the start
Delivers: The first attempt of a `TDD: required` task runs on `opus`, with or without `UI:`; a task with `Hard:` stays on `opus`, the other tasks keep `sonnet` or `haiku` as today.
Covers: R16, R29, D3
Files: viber/skills/planner/scripts/lib/plan-order.ts, viber/skills/planner/scripts/plan.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: dispatchReady(ctx) | tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Model: sonnet
DoD:
- `dispatchReady` on a task with `TDD: required`, no `Hard:` line and no `Model:` line sends its first coder with the model `opus`, without a `UI:` line and with `UI: forms` alike (today `sonnet` in both cases) (R16.2) | test: sends the first coder of a TDD: required task on opus
- The comment above `modelOf` states the cases of R16 (R29.10) (no test)
- The header of `plan.ts` on the `Model:` line names `opus` for a `TDD: required` task too (R16.2) (no test)
- The header of `build.ts` on the model of a first attempt names `opus` for a `TDD: required` task too (R16.2, R29.8) (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts => exit 0, every test passes

### T6 - Have the final review check the hygiene of the tests
Delivers: `final-reviewer` reads the testing strategy and the integration tests rules on every run and reports a hygiene defect of a changed test file as `Critical` with the kind `Test`.
Covers: R9, R10
Files: viber/agents/final-reviewer.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `final-reviewer.md` tells the reviewer to read `${CLAUDE_PLUGIN_ROOT}/references/testing-strategy.md` and `${CLAUDE_PLUGIN_ROOT}/references/integration-tests.md` whole, under no condition, right after the spec and the plan and before `changes:` (R9).
- `## Search` holds a check of the hygiene of the tests against those two references, on the test files among the paths of `changes:`; a finding of it is `Critical` (R10).
- The report line lists `Test` among the kinds of a `Critical` line (R10).
- The checks Whole requirements, Consumers and Removed and the frontmatter stay as they are.
Verify: grep -n "testing-strategy.md" viber/agents/final-reviewer.md => exit 0, the read order printed

### T7 - Have the final review check every task of the build
Delivers: `final-reviewer` gets the task files, the coders' notes and each task's commit, and checks for every task its `DoD` clauses, the spec sections, bugs, leftovers and each `PROOF ... none` line; a finding on a clause has the kind `DoD.<k>` and starts with `T<n>:`.
Covers: R11, R12, R13, R14, R15, D7, D9, D12
Files: viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/agents/final-reviewer.md, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Blocked-by: none
TDD: none (shape)
Tests: unit
Seam: closeStep(ctx), closeEvent(ctx, id, word, files) | tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: haiku
DoD:
- `closeStep` on a run whose tasks are all `done` sends `viber:final-reviewer` the five brief lines of today and, after them, one line each for the directory of the task files (`<work>/tasks`), the directory of the coders' notes (`<work>/notes`) and the state file that holds each task's `sha` (`<work>/state.json`), under the labels `final-reviewer.md` reads them by; no model is set on the dispatch; a test of `build-close.test.ts` asserts the lines (R11, R13, R14).
- `final-reviewer.md` tells the reviewer, for every task of the plan, to read its task file and the diff of its commit (the `sha` of the state, read-only git) and to check each item of R11 (R11).
- For a task the state holds as `done` with no `sha` (`no-change`), it tells the reviewer to read the task file and check its clauses against the code at HEAD, with no diff (R13, D7).
- It tells the reviewer to read every `PROOF | DoD.<k> | none | <reason>` line of the notes files, a `late:` one like every other, and to judge it as R14 says (R14).
- A finding on a clause of a task is written with the kind `DoD.<k>`, its `<what>` starting with `T<n>:` and quoting the text of the clause; the report line lists `DoD.<k>` among the kinds (R15, D12).
- A final-review report holding `- Critical | a.ts:1 | DoD.2 | T3: "<clause text>" is not made true by the code | <fix>`, returned with `FAIL`: `closeEvent` writes that line whole to `fix/final-review.md` and sends the final fix; a test of `build-close.test.ts` proves it on the code as it stands (R15).
- The out-of-scope sentence of `## Search` excludes neither a `DoD` clause nor a task's own tests any more, style, naming and architecture opinion stay excluded, and no sentence of the file says a review of each task ran before it (R12).
- The checks Whole requirements, Consumers and Removed and the frontmatter stay as they are (D9).
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts => exit 0, every test passes

### T8 - Name ui-reviewer and the PROOF note in both CLAUDE.md
Delivers: The root `CLAUDE.md` and the plugin's `CLAUDE.md` describe the per-task reviewer as T1 leaves it and the copy of the `PROOF |` lines into the outcome.
Covers: R21, R22, R29
Files: CLAUDE.md, viber/CLAUDE.md
Blocked-by: T1
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The line of the root `CLAUDE.md` on the UI references says what R22 says, naming `ui-reviewer` (R22, R29.1).
- Its line on the ` (no test)` mark names `task-reviewer` no more, and names `ui-reviewer` only if `viber/agents/ui-reviewer.md` states the mark (R29.2).
- Its line on `test-run.md` names the three agents of R29.3 and says "three" where it said "four" (R29.3).
- Its line on the mockup binding list and `viber:notes` names `ui-reviewer` in place of `task-reviewer` (R29.4).
- Its line on `decisionsOf` names the `PROOF |` line and the note `- proof | ...` beside the `DECISION |` line (R21).
- The line of `viber/CLAUDE.md` on the `TDD: required` `DoD` clause names `task-reviewer` no more, and names `ui-reviewer` only if `viber/agents/ui-reviewer.md` states that rule (R29.5).
- Neither file holds the name `task-reviewer` any more.
Verify: grep -n "ui-reviewer" CLAUDE.md => exit 0, the reworded lines printed

### T9 - Replace review-data.md with the closed decision
Delivers: `docs/review-data.md` states the decision as taken, with its numbers, and the rule to compare four measures against their baselines after 10 builds.
Covers: R23, R24, R25, R26, D11
Files: docs/review-data.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- `docs/review-data.md` is written anew: none of the sections `## Question`, `## Data`, `## Rule`, `## Limits` and `## DoD quality rules: checked 2026-12-10` stays (R23, D11).
- It states the open decision of the old file as closed, with the numbers the old file's data and D1, D3 and D5 give (R24).
- It holds the rule to compare, after 10 builds, each measure against its baseline: R25.1, R25.2, R25.3 (with no baseline, as Constraints says) and R25.4 (R25).
- It states the consequence of R26 for the share of R25.4 (R26).
Verify: grep -n "25 of 128" docs/review-data.md => exit 0, the baseline of R25.1 printed

### T10 - Reword the README to the new review and models
Delivers: The README tells a user which tasks get a per-task review, what model codes a task and where each task's definition of done is checked.
Covers: R27, D13
Files: README.md
Blocked-by: T2, T5, T7
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- In place of the sentence of R27.1 the README says which tasks are reviewed, as T2 delivers it, and that such a task failing its review gets up to two fix rounds (R27.1).
- In place of the sentence of R27.2 it gives the models of a first attempt with `opus` for a `TDD: required` task too, as T5 delivers it (R27.2).
- In place of the sentence of R27.3 it says the build commits each task and reviews only the tasks of T2 (R27.3).
- In place of the sentence of R27.4 it says the script checks run before a task's commit and the final review checks each task against its definition of done, as T7 delivers it (R27.4).
- None of the four quoted sentences of R27 stays in the file.
Verify: git diff --stat -- README.md => exit 0, README.md listed as changed

### T11 - Reword the flow diagram to the new review
Delivers: The flow diagram shows `ui-reviewer` on the tasks with UI or a mockup and a final review that checks every task and the tests, in the layout it has today.
Covers: R28, D13
Files: docs/viber-flow.svg
Blocked-by: T1, T2, T6, T7
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The `<desc>` states the per-task review and the final review as T1, T2, T6 and T7 deliver them (R28.1).
- The label of R28.2 says the review is skipped for a task with no `UI:` line and no mockup (R28.2).
- The node of R28.3 is named `ui-reviewer` and its three texts say what T1 delivers: it checks the task's diff against the mockup and the UI references, runs no check itself, and a `Critical` finding opens a fix round, at most 2 a task (R28.3).
- The node `final-reviewer` says it checks every task against its task file and its commit and the hygiene of the changed tests, beside what it says today (R28.4).
- No element of the file changes its position, size or order: only text content differs (Out of scope).
Verify: grep -n "ui-reviewer" docs/viber-flow.svg => exit 0, the renamed node printed
