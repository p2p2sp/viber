# The Full flow takes only the run's paths

Phase P3 of the change, started from the outcome of the run `2026-12-18-19-44-49_simple-sh-start-takes`.

## Goal

A user who edits files in the work tree while a Full flow build runs (`build.sh`, the `spec-implementor` skill) gets those edits committed by the build, or restored to HEAD by it. The Direct flow and the Simple flow already commit only the paths the run wrote; the Full flow does not.

## Requirements

- R1: The call that starts or resumes a Full flow build is `build.sh "<plan>" start "<record-id>"`, and the `spec-implementor` skill hands `${CLAUDE_SESSION_ID}` as the record id [CHANGED - was: `build.sh "<plan>" start`, with exactly two arguments]
- R2: `start` opens the session record and every `END` closes it [CHANGED - was: the Full flow uses none of the session record]
- R3: A `start` that cannot open a record exits 2 with one stderr line and writes no state, as `simple.sh` does:
  - R3.1: no record id
  - R3.2: a record id that names no file (anything but letters, digits, `.`, `_`, `-`, or only dots)
  - R3.3: a record that cannot be written
- R4: A `start` whose record id differs from the kept one (D2) closes (removes) the record of the kept id and opens an empty one for the new id: after a resume only the session of the current `start` counts.
- R5: A `start` with the kept id whose record file is still there leaves the record as it is, not emptied: the same session resuming its run keeps its record.
- R6: A `start` opens an empty record:
  - R6.1: the kept id, with no record file
  - R6.2: no kept id
- R7: A call that finds no `record.json` (D2), or one it cannot read, reads an empty record and does not fail: only a literal `Files` entry and a `FILES:` line attribute a path.
- R8: A literal `Files` path is the task's by the plan alone; a path only a glob of the task's `Files` matches is the task's only when the hook recorded it or a `FILES:` line named it [CHANGED - was: a glob of `Files` is every tree file it matches, so a parallel edit of any file a glob matches enters the task's commit]
  - R8.1: the task commit
  - R8.2: the reviewer's diff `diff/T<n>.diff`
  - R8.3: the note `- left in the tree | ...` of a held task
- R9: A path of a `FILES:` value that a glob of the task's own `Files` matches counts as named (R8) [CHANGED - was: the tree check skips such a path as the task's own]
- R10: A path is the run's when it differs from HEAD, is none of `before`, lies outside the run directory and `.temp/`, and one of these holds:
  - R10.1: the record holds it
  - R10.2: a `FILES:` line of an agent of the run named it (a path a task reported outside its `Files`, a path noted as `- conflict | <path> | ...` too)
  - R10.3: it is a literal `Files` path of a task whose coder was sent (on entering the close: a task `done` or `held`)
- R11: A path of a `skipped` task is the run's only by R10.1 or R10.2.
- R12: Entering the close, the commit `chore(viber): files the tasks left` stays and takes only the run's paths (R10) [CHANGED - was: every file that differs from HEAD, those of `before`, of the run directory and of `.temp/` left out]
- R13: The commit of a fix coder takes the files it reported and, of the files that differ from HEAD after its return and did not when it was sent (those of `before`, of the run directory and of `.temp/` left out), only the ones the hook recorded after the coder was sent: the record entries appended since its dispatch [CHANGED - was: the reported files and every file left in the tree after its return that was not when it was sent]
  - R13.1: the fix of the final review (`final-fix`)
  - R13.2: the repair after the tests (`test-fix`)
- R14: Of the memory files and the paths under `.claude/rules/viber/` that differ from HEAD and are none of `before`, a writer's step takes only the run's files: the ones the hook recorded after the step `writers` was entered (a retry carrying `take off:` counts from that same entry) or a `FILES:` line of that writer's return named [CHANGED - was: every memory file, or every path under `.claude/rules/viber/`, that differs from HEAD and is none of `before`]
  - R14.1: the growth measure
  - R14.2: the `W` lines of a retry
  - R14.3: the restore to HEAD after a second overrun
  - R14.4: the restore after a stop, that of `qa.md` and `qa.e2e.md` of the run directory too
- R15: `END` names each file left uncommitted in one of the three lines of the Direct and Simple flows, none naming a file of the run directory or of `.temp/` [CHANGED - was: one line `Left uncommitted: <paths>` with every file that differs from HEAD (those of `before`, of the run directory and of `.temp/` left out), never naming a file of `before`]
  - R15.1: `Left uncommitted: <paths>`: the run's paths (R10)
  - R15.2: `Left uncommitted, changed before the run too: <paths>`: a file of `before` the record holds or a `FILES:` line named
  - R15.3: `Left uncommitted, written by no agent of this run: <paths>`: the rest, none of `before`
- R16: A path printed in the line of R15.3 leaves the run clean: ` (built)` and the `/viber:pr-create` hint stay.
- R17: After a resume in a new session, a path only a glob matches that the old session wrote and no agent of the new session writes again is no task's (R4, R8); `END` names it in the line of R15.3.
- R18: Attribution is per file and per session, not per agent or task: up to 5 task coders run at once in one session, so a glob of one task takes a file another task's coder recorded, and a parallel edit by the user of such a recorded file too. Accepted.
- R19: The `FILES:` of `task-coder` names also every file a command created, changed or deleted (a formatter, a generator, a lockfile, `git mv`, `rm`), by the same rule as `simple-coder`, since no record sees a change made through Bash [CHANGED - was: with `task:`, the files it changed outside `Files`; with none, every file it changed]
- R20: The rule of the Full flow is restated in:
  - R20.1: the root `CLAUDE.md`
  - R20.2: `README.md`
  - R20.3: the header of `build.ts`
  - R20.4: the tests

## Out of scope

- Tracking Bash changes.
- Attribution per agent or task.
- Worktree isolation.
- A new field of `state.json`.
- Changes of `viber:commit`, of `orderOf` and of `plan.sh check`.

## Must not change

- `before` as today: a task's commit takes its `Files` and reported paths whatever `before` holds; the list of files left in the tree (`leftOf`), the close and the memory and rules writers' steps never measure, list, restore, remove or commit a file of `before`, apart from the `END` line of R15.2, which names such a file and does nothing else with it.
- The conflict check: a `FILES:` path in the `Files` of another unfinished task, or that one reported, is noted as `conflict` and left out of the commit.
- The task order (`orderOf`, `ownedFiles`, unchanged) and `plan.sh check`.
- The change lists (`changes.md`, `memory-changes.md`, `rules-changes.md`, `qa-changes.md`) are `git diff --name-status <base> HEAD`: they hold commits only and need no change, apart from the `W` lines of R14.2.
- The Direct flow and the Simple flow commit and print as today.

## Decisions

- D1: R3 fails the `start`. Rejected: a `start` with no id runs the build with no record, so only a literal `Files` entry and `FILES:` attribute a path.
- D2: The record id and the marks of D8 are kept between two calls in the file `<root>/.temp/viber/<name>/record.json`, beside the lock: never committed, removed at `END` with that directory. `state.json` gets no new field. Rejected: optional fields in `state.json` as the Simple flow's `record` and `mark` (the session id would ride in every commit and it breaks the shared limit "no new field of `state.json`").
- D3: Only the session of the current `start` counts (R4, R5), settled by the phase line. Rejected: the state keeping the id of every session that started the run (the user's later edits in the old session would enter the commit).
- D4: R4 closes the record of the kept id. Rejected: leaving the old record open (the hook would append every write of the old session until someone removes the file).
- D5: R8, settled by the phase line. Rejected: globs as today.
- D6: R12 keeps the commit, settled by the phase line. Rejected: dropping the commit (the files of a held task and the paths in conflict would stay uncommitted).
- D7: The plan attributes a path only through a task whose coder was sent (R10.3, R11). Rejected: the literal `Files` of every task of the plan, a skipped one too (a parallel edit of such a file by the user would enter `chore(viber): files the tasks left`).
- D8: Only record entries appended after the step was entered count, for the fix coders (R13) and the writers (R14) alike; the marks (the record length at the dispatch, at the entry) are kept in `record.json` (D2). Rejected: every entry of the record (the user's parallel edit of a file a task coder wrote earlier would enter the fix commit, or be restored to HEAD after a second overrun or a stop of a writer; the Simple flow fixed this case in commit `c9ec54cb`).
- D9: R15 prints three lines. Rejected: two lines, the files of `before` never named.

## Constraints

- `state.json` is committed and resumed on another machine by a later plugin version: no field is renamed or dropped and no absolute path is stored in it; a process-local file goes to `.temp/viber/<name>/`.
- A path from argv, cwd, git, a plan line or a `FILES:` value has every `\` turned to `/`, and is absolute when it opens on `/` or `<letter>:`, never by `path.isAbsolute`.
- `.ts` runs directly on Node 22.18+: `.ts` import extensions, erasable syntax only.
- A commit goes only through `commitRun`.
- Change together (root `CLAUDE.md`): the call `start`, the block and return lines in the header of `build.ts`, the run, task and close libraries of the build, the `spec-implementor` skill and the `task-coder` agent.
- The outcome this phase started from carries no `Issue:` line and no mockup: the run has no issue and no mockup.

## Tests

The requirements are visible in the unit and component tests of the build's libraries (the test directory named under Code), with the fake ports and the temporary repository of the test tree; the close tests there hold 7 mentions of the lines this change touches. Run with `node --test "tests/**/*.test.ts"` from the repository root.

## Code

- viber/scripts/lib/session-record.ts | the session record (`openRecord`, `closeRecord`, `recordedPaths(fs, root, session, from = 0)`, `recordLength`, `recordFile`), lying at `<root>/.temp/viber/records/<session id>`; the Full flow uses none of it | R2, R3, R4, R5, R6, R13, R14
- viber/hooks/scripts/lib/write-record.ts | the `PostToolUse` hook on Edit, Write and NotebookEdit appends each written path while the session's record file exists | R2, R8, R10
- viber/skills/spec-implementor/scripts/lib/build-run.ts:67-68 | `start` takes `<plan> start` with exactly two arguments | R1, R3
- viber/skills/spec-implementor/scripts/lib/build-run.ts:24 | `USAGE` | R1
- viber/skills/spec-implementor/SKILL.md:17 | the skill calls `"${CLAUDE_SKILL_DIR}/scripts/build.sh" "<plan>" start` | R1
- viber/skills/simple-implementor/scripts/lib/simple-run.ts:737-742 | how `simple.sh` fails a `start` on its record id: exit 2, one stderr line, no state | R3
- viber/skills/simple-implementor/scripts/lib/simple-run.ts:781 | how `simple.sh` fails a `start` on its record id: exit 2, one stderr line, no state | R3
- viber/skills/spec-implementor/scripts/lib/build-run.ts:97 | the lock `<root>/.temp/viber/<name>/lock` | R4, R5, R6, R7
- viber/skills/spec-implementor/scripts/lib/build-close.ts:229 | `end` removes `.temp/viber/<name>` already | R2, R7
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:33-35 | `taskPaths`: `ownedFiles(task, ctx.files())` plus the task's `extra` (the `FILES:` paths outside `Files`) | R8
- viber/skills/planner/scripts/lib/plan-order.ts:61-71 | a glob of `Files` is every tree file it matches (`ownedFiles`; with `orderOf`, unchanged) | R8
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:240 | the reviewer's diff `diff/T<n>.diff`, fed by `taskPaths` | R8
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:138-139 | the note "left in the tree" of a held task, fed by `taskPaths` | R8
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:188 | `commitTask`, fed by `taskPaths` | R8
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:215 | `finishCommits`, fed by `taskPaths` | R8
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:73-75 | `treeCheck` skips a `FILES:` path a glob of the task's own `Files` matches, because `own.has(path)` | R9
- viber/skills/spec-implementor/scripts/lib/build-tasks.ts:76-82 | the conflict check of `treeCheck`, which stays | R8, R10
- viber/skills/spec-implementor/scripts/lib/build-close.ts:338-339 | `closeStep` commits `chore(viber): files the tasks left` with `leftOf(ctx)` | R12
- viber/skills/spec-implementor/scripts/lib/build-state.ts:150-153 | `leftOf`: every file that differs from HEAD, those of `before`, of the run directory and of `.temp/` left out | R10, R12, R13, R15
- viber/skills/spec-implementor/scripts/lib/build-close.ts:160 | the fix coders' commit: the reported files and `fresh(ctx)` (`close.left`) | R13
- viber/skills/spec-implementor/scripts/lib/build-close.ts:258 | the fix coders' commit: the reported files and `fresh(ctx)` (`close.left`) | R13
- viber/skills/spec-implementor/scripts/lib/build-close.ts:272 | the fix coders' commit: the reported files and `fresh(ctx)` (`close.left`) | R13
- viber/skills/spec-implementor/scripts/lib/build-close.ts:376 | the fix coders' commit: the reported files and `fresh(ctx)` (`close.left`) | R13
- viber/skills/spec-implementor/scripts/lib/build-close.ts:460 | the fix coders' commit: the reported files and `fresh(ctx)` (`close.left`) | R13
- viber/skills/spec-implementor/scripts/lib/build-growth.ts:17-24 | `memoryPaths(ctx)` and `rulesPaths(ctx)`: every memory file, or every path under `.claude/rules/viber/`, that differs from HEAD and is none of `before` | R14
- viber/skills/spec-implementor/scripts/lib/build-close.ts:507-531 | `growthOf`, `limitedEvent`: the growth measure | R14
- viber/skills/spec-implementor/scripts/lib/build-close.ts:129-133 | `sendLimited`: the `W` lines on a retry | R14
- viber/skills/spec-implementor/scripts/lib/build-close.ts:521 | the restore to HEAD after a second overrun | R14
- viber/skills/spec-implementor/scripts/lib/build-close.ts:498-504 | `stoppedWriter`: the restore after a stop, of `qa.md` and `qa.e2e.md` of the run directory too | R14
- viber/skills/spec-implementor/scripts/lib/build-close.ts:216-217 | `END` prints one line `Left uncommitted: <paths>` with `leftOf(ctx)` | R15
- viber/skills/simple-implementor/scripts/lib/simple-commit.ts:54-64 | `leftLines`: the three lines of the Direct and Simple flows | R15
- viber/agents/task-coder.md:64-65 | `FILES:` reports, with `task:`, the files changed outside `Files`, with none every file changed | R19
- viber/agents/task-coder.md:83 | `FILES:` reports, with `task:`, the files changed outside `Files`, with none every file changed | R19
- viber/agents/simple-coder.md:40 | the `FILES:` rule of `simple-coder` | R19
- viber/skills/spec-implementor/scripts/lib/adapters/git.ts:94-107 | `changes`: the change lists as `git diff --name-status <base> HEAD` | R14
- viber/skills/spec-implementor/scripts/lib/build-state.ts:306-313 | `commitRun`, the only way a commit goes | R8, R12, R13
- viber/skills/spec-implementor/scripts/build.ts | the header: the call `start`, the block and return lines | R1, R20
- .claude/rules/viber/build-state.md | the rule on `state.json` and on process-local files | R7
- .claude/rules/viber/windows-paths.md | the rule on paths from argv, cwd, git, a plan line or a `FILES:` value | R1, R8, R10
- tests/skills/spec-implementor/scripts/lib/ | the tests of the build's libraries | R20
- tests/skills/spec-implementor/scripts/lib/build-close.test.ts | 7 mentions of the lines this change touches | R12, R13, R14, R15
- tests/fake-ports.ts | the fake ports of the tests | R20
- tests/temp-repo.ts | the temporary repository of the tests | R20

## Phases

- Attribution rule, shared: a path is the run's when it differs from HEAD, did not at `start`, and the hook recorded it, a `FILES:` line of an agent of the run names it, or the plan names it.
- The record counts per session, from the run's `start` to its `END`, whoever wrote: a dispatched agent, an agent it started, or the main thread. Rejected: per agent type (the `agent_type` of a plugin agent is undocumented and an agent a coder starts would be missed).
- The hook is synchronous and records only while a run's record is open. Rejected: recording always (a record would grow in every session); `async: true` (a commit may read the record before the last write lands).
- Chosen over the alternatives: commits from `FILES:` and the plan alone (a coder that forgets a file leaves an incomplete commit); a build in its own git worktree (needs a branch or a detached HEAD and changes how the user works).
- The END line `Left uncommitted, written by no agent of this run: <paths>` is the same in the three flows and leaves the run clean. Rejected: no line (a file made through Bash and not reported would vanish without a trace); a run that is not clean (every parallel edit of the user would close the build as unfinished).
- `before` works as today in every flow: a file that differed from HEAD at `start` is never committed.
- Attribution is per file, not per line; a change made through Bash is attributed only by `FILES:` or the plan.
- The skills hand the scripts `${CLAUDE_SESSION_ID}`: the manifest's `<session-id>` is not the session's id.
- Each phase restates the rule of its flow in `CLAUDE.md`, `README.md`, the script headers and the tests.
- Left out of every phase: tracking Bash changes, attribution per agent or task, worktree isolation, a new field of `state.json`, changes of `viber:commit`, of `orderOf` and of `plan.sh check`.

### P1 - The session record and the Direct flow (built)

- The hook `PostToolUse` on `Edit|Write|NotebookEdit` records the written path while a run's record is open for the session; with none it ends after one check.
- No `node`, unreadable input or a failed write end the hook with exit 0.
- A shared library opens, closes and reads the record: repo-relative paths with `/`, a path outside the repository left out.
- `direct.sh start` opens the record, every `END` closes it; the `implementor` skill hands it `${CLAUDE_SESSION_ID}`.
- The Direct flow's commit takes only the paths the hook recorded or a `FILES:` value names.
- `END` prints the rest as `Left uncommitted, written by no agent of this run:`, replacing `Left uncommitted, reported by no coder:`; the `/viber:pr-create` hint stays.
- `simple-coder`: `FILES:` names also every file a command created, changed or deleted.
- Must keep working: the Simple and the Full flow commit and print as today.

### P2 - The Simple flow (built)

- `simple.sh start` opens the record, `END` closes it; the `simple-implementor` skill hands it `${CLAUDE_SESSION_ID}`.
- The commit of every coder step (a stage, the final test run, the fix, a step that did not finish or was stopped) takes only the paths the hook recorded, a `FILES:` line named or the `Files:` lines of the stages sent so far name.
- `END` prints the rest in the same line as the Direct flow; the run stays clean (` (built)`, the hint).
- The change lists of the writers, the extensions and the finalizer (`changeList`) name what the run's commits hold and the dirty paths of the run, no other dirty path.
- The writers' steps (growth measure, `W` lines, the `kept` snapshot, restore, `commitWriters`) take only the memory and rules files of the run. Rejected: changing the commits only (a restore to HEAD would still destroy the user's parallel edit of a memory or rules file).

### P3 - The Full flow

- `build.sh <plan> start` takes the session id from the `spec-implementor` skill and opens the record, `END` closes it. After a resume only the session of the current `start` counts; the same session resuming its run keeps its record. Rejected: the state keeping the id of every session that started the run (the user's later edits in the old session would enter the commit).
- The task commit, the reviewer's diff (`diff/T<n>.diff`) and the note `- left in the tree`: a literal `Files` path is the task's by the plan alone, a path only a glob matches is the task's only when the hook recorded it or `FILES:` named it. Rejected: globs as today (`ownedFiles` expands a glob over the whole tree, so a parallel edit of any matching file enters the task's commit).
- `chore(viber): files the tasks left` stays and takes only the run's paths. Rejected: dropping the commit (the files of a held task and the paths in conflict would stay uncommitted).
- The commits of the fix coders (final review, post-test repair) take the reported files and the files dirty since the coder was sent that the hook recorded.
- `END`: `Left uncommitted:` for the run's paths, the new line for the rest; the run stays clean.
- The writers' steps (measure, `W` lines, restore after a second overrun and after a stop, `qa.md` and `qa.e2e.md` too) take only the run's files.
- `task-coder` gets the same `FILES:` rule as `simple-coder`.
