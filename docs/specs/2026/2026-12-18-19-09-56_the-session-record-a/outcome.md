# Outcome: 2026-12-18-19-09-56_the-session-record-a

## Summary

Delivered: P1 of the plan. A synchronous `PostToolUse` hook on `Edit|Write|NotebookEdit` records the files an open run writes, keyed by session id, and never blocks a tool call. `direct.sh start` opens the record with the id the `implementor` skill hands it, and every `END` closes it. The Direct flow now hands `viber:commit` only the paths the hook recorded or a `FILES:` value names. `END` prints the rest as `Left uncommitted, written by no agent of this run:` in place of `reported by no coder`, and that line does not hold back the `/viber:pr-create` hint. `simple-coder` now names in `FILES:` every file a command created, changed or deleted. `CLAUDE.md` and `README.md` state the new rule.
Not delivered: P2 (Simple flow) and P3 (Full flow) were not part of this build. Both flows still commit and print as before.
Spec drift: none
Next: P2 and P3 are left. Three choices the build settled that the plan left open are worth a look. The record library is `viber/scripts/lib/session-record.ts` and the record file is `.temp/viber/records/<session id>`. `direct.sh start` takes the record id as a required second argument. A recorded path that also differed at `start` is listed under `Left uncommitted, changed before the run too:`. One review finding stays open: in the Direct flow, paths that were clean at `start` and that no agent wrote are labelled "written by no agent of this run". The plan settles that label and the hint, so both were kept. Fixes for directory and absolute-path matching in `FILES:` narrowed the gap but did not remove it.

## Stages

- T1 - The session record: a `PostToolUse` hook on `Edit|Write|NotebookEdit` that appends each written path while a record is open for its session, never blocks, and the library that opens, closes and reads that record, with its tests: done
- T2 - The Direct flow opens the record on `start` with the session id the `implementor` skill hands it, closes it on every `END`, hands `viber:commit` only the paths the hook recorded or `FILES:` names, and prints the rest as `Left uncommitted, written by no agent of this run:`, the Simple flow left as it is: done
- T3 - `simple-coder` names in `FILES:` every file a command created, changed or deleted, and `CLAUDE.md` and `README.md` state the Direct flow's new commit rule: done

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

### P2 - The Simple flow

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
