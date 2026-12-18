Invoke the viber:spec-implementor skill to implement this plan.

# The Full flow takes only the run's paths

Spec: docs/_specs/2026-12-18-20-05-04_full-flow-run-paths/spec.md
Plan: C:/Users/dariu/.claude-dario/plans/noble-meandering-raven-of-f7a1431f-dace-4a63-86aa-f39b41d9700d.md

## Order

- Wave 1: T1, T9
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4
- Wave 5: T5
- Wave 6: T6
- Wave 7: T7
- Wave 8: T8
- Wave 9: T10

## Tasks

### T1 - Take the record id on build.sh start and open the record
Delivers: `build.sh "<plan>" start "<record-id>"` starts a build with the session's record open, a `start` that cannot open one exits 2 and writes no state, and every `END` closes the record.
Covers: R1, R2, R3, R6, R20, D1, D2
Files: +viber/skills/spec-implementor/scripts/lib/build-record.ts, viber/skills/spec-implementor/scripts/lib/build-run.ts, viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, viber/skills/spec-implementor/SKILL.md, tests/skills/spec-implementor/scripts/lib/build-run.test.ts, +tests/skills/spec-implementor/scripts/lib/build-record.test.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Blocked-by: none
TDD: required
Tests: composite
Seam: runBuild, closeStep, closeEvent | tests/skills/spec-implementor/scripts/lib/build-run.test.ts, tests/skills/spec-implementor/scripts/lib/build-record.test.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Model: sonnet
DoD:
- R1: `runBuild` takes `<plan> start <record-id>` as the call that starts or resumes a build; `USAGE` and every line of `build-run.ts` that names the call show the form of R1.
- R2: after a `start` the record file of that id exists, opened through `openRecord` of `viber/scripts/lib/session-record.ts` (used as it is), and `record.json` of D2 keeps the id; `state.json` gains no field.
- R3.1: a `start` with no record id exits 2 with one stderr line and leaves no `state.json`, the line worded as `simple.sh` words its own (`viber/skills/simple-implementor/scripts/lib/simple-run.ts`, unchanged).
- R3.2: a `start` whose record id names no file exits 2 with one stderr line and leaves no `state.json`.
- R3.3: a `start` whose record cannot be written exits 2 with one stderr line and leaves no `state.json`.
- R6.2: a `start` that finds no kept id opens an empty record for its id.
- R6.1: a `start` with the kept id whose record file is gone opens an empty record for it.
- R2: the call that prints `END` leaves no record file of the kept id, read from `record.json` before `.temp/viber/<name>` is removed.
- R1: the `start` call of `viber/skills/spec-implementor/SKILL.md` hands `"${CLAUDE_SESSION_ID}"` as the record id (no test)
- R20.3: the header of `build.ts` states the call `start` with its record id, the exit 2 of R3, the record opened by `start` and closed by `END`, and `record.json` of D2 (no test)
- R20.4: `build-run.test.ts` and `build-record.test.ts` hold one test per clause above, each titled with the rule it pins; an expectation changed on purpose carries a `// Changed on purpose: <why>` comment (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-run.test.ts tests/skills/spec-implementor/scripts/lib/build-record.test.ts tests/skills/spec-implementor/scripts/lib/build-close.test.ts => exit 0, no failing test

### T2 - Keep or replace the record on a resumed start
Delivers: After a resume in another session only the session of the current `start` has a record, and the same session resuming its run keeps what its record holds.
Covers: R4, R5, R20, D3, D4
Files: viber/skills/spec-implementor/scripts/lib/build-record.ts, viber/skills/spec-implementor/scripts/lib/build-run.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-run.test.ts, tests/skills/spec-implementor/scripts/lib/build-record.test.ts
Blocked-by: T1
TDD: required
Tests: composite
Seam: runBuild | tests/skills/spec-implementor/scripts/lib/build-run.test.ts, tests/skills/spec-implementor/scripts/lib/build-record.test.ts
Model: sonnet
DoD:
- R4: a `start` whose record id differs from the one `record.json` keeps removes the record file of the kept id, opens an empty record for the new id and keeps the new id in `record.json`.
- R5: a `start` with the kept id whose record file is still there leaves every entry of that record in place.
- R20.3: the header of `build.ts` states which record counts after a resume (R4, R5) (no test)
- R20.4: `build-run.test.ts` and `build-record.test.ts` hold a test of the changed id and one of the same id, each titled with its rule (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-run.test.ts tests/skills/spec-implementor/scripts/lib/build-record.test.ts => exit 0, no failing test

### T3 - Read the session record into every call of the build
Delivers: Every call of a build works on the record of the session that started it, and a missing or unreadable `record.json` reads as an empty record instead of failing the call.
Covers: R7, R20, D2
Files: viber/skills/spec-implementor/scripts/lib/build-record.ts, viber/skills/spec-implementor/scripts/lib/build-state.ts, viber/skills/spec-implementor/scripts/lib/build-run.ts, tests/fake-ports.ts, tests/skills/spec-implementor/scripts/lib/build-record.test.ts, tests/skills/spec-implementor/scripts/lib/build-run.test.ts
Blocked-by: T1
TDD: required
Tests: composite
Seam: runBuild | tests/skills/spec-implementor/scripts/lib/build-run.test.ts, tests/skills/spec-implementor/scripts/lib/build-record.test.ts
Model: sonnet
DoD:
- A call whose `record.json` keeps an id with a record file gives its `Ctx` that id and the paths the record holds, read through `recordedPaths` of `viber/scripts/lib/session-record.ts` (used as it is).
- R7: a call other than `start` that finds no `record.json` works on an empty record and prints its blocks with exit 0.
- R7: a call whose `record.json` cannot be read or parsed works on an empty record and prints its blocks with exit 0.
- R20.4: `fakeCtx` of `tests/fake-ports.ts` builds a context with an empty record unless a test hands it a record id and entries, and the tests of the build's libraries stay green with it (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-record.test.ts tests/skills/spec-implementor/scripts/lib/build-run.test.ts => exit 0, no failing test

### T4 - Count a glob match of Files only when recorded or reported
Delivers: A file the user edits in parallel that only a glob of a task's `Files` matches stays out of that task's commit, of its reviewer's diff and of its held note, unless the hook recorded it or a `FILES:` line named it.
Covers: R8, R9, R18, R20, D5
Files: viber/skills/spec-implementor/scripts/lib/build-tasks.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Blocked-by: T3
TDD: required
Tests: composite
Seam: taskEvent, dispatchReady | tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts
Model: sonnet
DoD:
- R8.1: the commit of a task, the one `finishCommits` finishes on a later call too, takes every literal `Files` path and, of the paths only a glob of its `Files` matches, those the record of the call holds or a `FILES:` line named; a dirty glob match neither recorded nor named stays out, with an empty record (R7) every glob match no `FILES:` line named.
- R8.2: `diff/T<n>.diff` is cut over those same paths: the dirty glob match neither recorded nor named is not in it.
- R8.3: the note `- left in the tree | ...` of a held task names none of the dirty glob matches neither recorded nor named.
- R9: a `FILES:` path a glob of the task's own `Files` matches is kept as named and enters the task's commit with an empty record; a `FILES:` path in the `Files` or the reports of another unfinished task is still noted as `conflict` and left out.
- R18: a recorded path a glob of the task's `Files` matches enters that task's commit whichever coder of the session wrote it.
- R20.3: the header of `build.ts` states what a task commits, what its diff holds and what its held note names by R8 and R9 (no test)
- R20.4: `build-tasks.test.ts` holds one test per clause above, each titled with the rule it pins; an expectation changed on purpose carries a `// Changed on purpose: <why>` comment (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts => exit 0, no failing test

### T5 - Commit only the run's paths in the close commit
Delivers: The commit `chore(viber): files the tasks left` takes only the paths the run wrote, so a file the user edited in parallel that no agent of the run wrote stays uncommitted.
Covers: R10, R11, R12, R20, D6, D7
Files: viber/skills/spec-implementor/scripts/lib/build-record.ts, viber/skills/spec-implementor/scripts/lib/build-state.ts, viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/lib/build-run.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-record.test.ts, tests/skills/spec-implementor/scripts/lib/build-state.test.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/spec-implementor/scripts/lib/build-run.test.ts
Blocked-by: T3
TDD: required
Tests: composite
Seam: leftOf, closeStep, runBuild | tests/skills/spec-implementor/scripts/lib/build-state.test.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/spec-implementor/scripts/lib/build-record.test.ts, tests/skills/spec-implementor/scripts/lib/build-run.test.ts
Model: sonnet
DoD:
- R12: entering the close, `chore(viber): files the tasks left` takes a dirty path that is the run's by R10 and leaves a dirty path nothing attributes in the tree; with no path of the run no such commit is made; the `before` of a first `start` and the list kept in `close.left` still hold every file that differs from HEAD outside the run directory and `.temp/`.
- R10.1: a dirty path the record holds is the run's.
- R10.2: a dirty path a task reported outside its `Files`, and one noted as `- conflict | <path> | ...`, is the run's with an empty record.
- R10.3: a dirty literal `Files` path of a task `done` or `held` is the run's with an empty record.
- R11: a dirty literal `Files` path of a `skipped` task is the run's only when the record holds it or a `FILES:` line named it.
- R10: a path of `before`, of the run directory or under `.temp/` is never the run's, though the record holds it.
- R20.3: the header of `build.ts` states which paths the close commit takes by R10, R11 and R12 (no test)
- R20.4: `build-record.test.ts`, `build-state.test.ts` and `build-close.test.ts` hold one test per clause above, each titled with the rule it pins; an expectation changed on purpose carries a `// Changed on purpose: <why>` comment (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-record.test.ts tests/skills/spec-implementor/scripts/lib/build-state.test.ts tests/skills/spec-implementor/scripts/lib/build-close.test.ts tests/skills/spec-implementor/scripts/lib/build-run.test.ts => exit 0, no failing test

### T6 - Commit only recorded files after a fix coder
Delivers: The commit after the fix of the final review and after a test repair takes the files its coder reported and the newly dirty files the hook recorded since that coder was sent, so a parallel edit of the user stays out of it.
Covers: R13, R20, D8
Files: viber/skills/spec-implementor/scripts/lib/build-record.ts, viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/spec-implementor/scripts/lib/build-record.test.ts
Blocked-by: T3
TDD: required
Tests: composite
Seam: closeStep, closeEvent | tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/spec-implementor/scripts/lib/build-record.test.ts
Model: sonnet
DoD:
- R13.1: `fix(viber): final review` takes the files the coder reported and a file dirty after its return, clean when it was sent and recorded since its dispatch; a file dirty after its return that no entry since the dispatch names stays in the tree.
- R13.1: a file the record held before the dispatch that turns dirty after it with no new entry stays out of that commit (D8).
- R13.2: `fix(viber): post-test repair` takes its files by the same rule, each repair round counting from its own dispatch.
- Sending a fix coder keeps the record length of that moment in `record.json` (D8), read through `recordLength` and `recordedPaths(fs, root, session, from)` of `viber/scripts/lib/session-record.ts` (used as they are); with no readable `record.json` (R7) the commit takes the reported files only, and `state.json` gains no field.
- R20.3: the header of `build.ts` states what the commits of the fix coders take by R13 (no test)
- R20.4: `build-close.test.ts` holds one test per clause above, each titled with the rule it pins; an expectation changed on purpose carries a `// Changed on purpose: <why>` comment (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-close.test.ts tests/skills/spec-implementor/scripts/lib/build-record.test.ts => exit 0, no failing test

### T7 - Hold the writers' steps to the files the run wrote
Delivers: A memory or rules file the user edits while the writers of a Full flow build run is not measured, not listed as `W` and not restored to HEAD: the writers' steps take only the files the run wrote since the step was entered.
Covers: R14, R20, D8
Files: viber/skills/spec-implementor/scripts/lib/build-growth.ts, viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/lib/build-record.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-growth.test.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/spec-implementor/scripts/lib/build-record.test.ts
Blocked-by: T3
TDD: required
Tests: composite
Seam: writerPaths, closeStep, closeEvent | tests/skills/spec-implementor/scripts/lib/build-growth.test.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/spec-implementor/scripts/lib/build-record.test.ts
Model: sonnet
DoD:
- R14.1: `writerPaths`, a new export of `viber/skills/spec-implementor/scripts/lib/build-growth.ts` that `build-close.ts` calls for the paths of a writer's step, gives of the dirty memory files outside `before` only those recorded since the step `writers` was entered or named by that writer's `FILES:` line, and of the dirty paths under `.claude/rules/viber/` by the same rule, so the growth measure counts no byte of a file neither recorded since nor named; the record filter lies in that export alone: `memoryPaths` and `rulesPaths` keep returning every dirty memory or rules file outside `before`, their tests as they are, because `viber/skills/simple-implementor/scripts/lib/simple-run.ts` (unchanged) calls them with a context that holds no record.
- R14.2: the `W` lines of a retry name only the files `writerPaths` gives, the retry counting from the entry of the step, not from its own dispatch.
- R14.3: the restore after a second overrun leaves a dirty memory or rules file neither recorded since the entry nor named as the user left it.
- R14.4: the restore after a stop leaves such a file as it is, `qa.md` and `qa.e2e.md` of the run directory too when no entry since the step was entered names them.
- A memory or rules file the record held before the step was entered that changes after it with no new entry is taken by none of the four (D8); a file of `before` is taken by none of them, as today.
- Entering the step `writers` keeps the record length of that moment in `record.json` (D8); with no readable `record.json` (R7) only the files that writer's `FILES:` line named count, and `state.json` gains no field.
- R20.3: the header of `build.ts` states which files the writers' measure, `W` lines and restores take by R14 (no test)
- R20.4: `build-growth.test.ts` and `build-close.test.ts` hold one test per clause above, each titled with the rule it pins; an expectation changed on purpose carries a `// Changed on purpose: <why>` comment (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-growth.test.ts tests/skills/spec-implementor/scripts/lib/build-close.test.ts tests/skills/spec-implementor/scripts/lib/build-record.test.ts => exit 0, no failing test

### T8 - Print the three Left uncommitted lines at END
Delivers: `END` tells the user which uncommitted files are the run's, which were changed before the run too and which no agent of the run wrote, and a file of the last kind leaves the run clean.
Covers: R15, R16, R17, R20, D9
Files: viber/skills/spec-implementor/scripts/lib/build-record.ts, viber/skills/spec-implementor/scripts/lib/build-state.ts, viber/skills/spec-implementor/scripts/lib/build-close.ts, viber/skills/spec-implementor/scripts/build.ts, tests/skills/spec-implementor/scripts/lib/build-record.test.ts, tests/skills/spec-implementor/scripts/lib/build-state.test.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts
Blocked-by: T4, T5
TDD: required
Tests: composite
Seam: leftOf, closeStep, closeEvent | tests/skills/spec-implementor/scripts/lib/build-state.test.ts, tests/skills/spec-implementor/scripts/lib/build-close.test.ts, tests/skills/spec-implementor/scripts/lib/build-record.test.ts
Model: sonnet
DoD:
- R15.1: `END` names a path of the run (R10) left uncommitted in the line `Left uncommitted: <paths>`.
- R15.2: `END` names a dirty file of `before` the record holds or a `FILES:` line named in the line `Left uncommitted, changed before the run too: <paths>`, and does nothing else with it; a file of `before` nothing attributes is named in no line.
- R15.3: `END` names every other dirty file, none of `before`, in the line `Left uncommitted, written by no agent of this run: <paths>`.
- R15: none of the three lines names a file of the run directory or of `.temp/`, a group with no path prints no line, and the lines are worded by `leftLines` of `viber/skills/simple-implementor/scripts/lib/simple-commit.ts` (used as it is).
- R16: a run whose `END` prints the line of R15.3, every task done and its tests `PASS`, still marks its phase ` (built)` and ends on the `/viber:pr-create` hint.
- R17: in a context whose record is the empty one a `start` with another record id opened (R4), a dirty path only a glob of a task's `Files` matches, named by no `FILES:` line, is in no task commit and `END` names it in the line of R15.3.
- R20.3: the header of `build.ts` states the three lines of R15 and that the line of R15.3 leaves the run clean (no test)
- R20.4: `build-close.test.ts` and `build-state.test.ts` hold one test per clause above; each expectation of the old single line `Left uncommitted: <paths>` that this task changes carries a `// Changed on purpose: <why>` comment (no test)
Verify: node --test tests/skills/spec-implementor/scripts/lib/build-state.test.ts tests/skills/spec-implementor/scripts/lib/build-close.test.ts tests/skills/spec-implementor/scripts/lib/build-record.test.ts => exit 0, no failing test

### T9 - Make task-coder report files changed by commands in FILES
Delivers: A task coder names in `FILES:` every file a command of its created, changed or deleted, so a change made through Bash, which no record sees, still reaches the commit.
Covers: R19
Files: viber/agents/task-coder.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- R19: `viber/agents/task-coder.md` states, where it says what `FILES:` reports with `task:` and with none and at its return line, that `FILES:` names also every file a command created, changed or deleted (a formatter, a generator, a lockfile, `git mv`, `rm`), by the rule `viber/agents/simple-coder.md` gives its own `FILES:`, which stays as it is.
Verify: grep -c "git mv" viber/agents/task-coder.md => a count of 1 or more

### T10 - Restate the Full flow rule in CLAUDE.md and README.md
Delivers: A reader of the root `CLAUDE.md` and of `README.md` finds the rule the Full flow now commits by: the record id of `start`, the run's paths and the three lines of `END`.
Covers: R20
Files: CLAUDE.md, README.md
Blocked-by: T1, T2, T4, T5, T6, T7, T8, T9
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- R20.1: the Architecture section of the root `CLAUDE.md` states the call `build.sh "<plan>" start "<record-id>"` with `${CLAUDE_SESSION_ID}` handed by the `spec-implementor` skill, `record.json` of D2 and the record that counts after a resume (R4, R5), what a task commits (R8, R9), the run's paths (R10, R11) taken by `chore(viber): files the tasks left` (R12), the commits of the fix coders (R13), the writers' steps (R14), the three `END` lines (R15, R16) and the `FILES:` rule of `task-coder` (R19); each sentence of it that states the old rule of the Full flow is reworded, the sentences on the Direct and the Simple flow stay as they are.
- R20.2: `README.md` states that the Full path commits only the files the run wrote and names the rest at `END`.
Verify: grep -c 'build.sh "<plan>" start "<record-id>"' CLAUDE.md => a count of 1 or more
