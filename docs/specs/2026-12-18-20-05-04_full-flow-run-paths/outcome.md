# Outcome: The Full flow takes only the run's paths

## Summary

Delivered: a Full flow build (R1 to R20) now commits only the paths its own run wrote. `build.sh "<plan>" start "<record-id>"` opens the session record, with `spec-implementor` handing `${CLAUDE_SESSION_ID}`. A resume in a new session replaces the record and a resume in the same session keeps it (R1 to R7). A glob of a task's `Files` counts only for a file the hook recorded or a `FILES:` line named (R8, R9). The close commit, the fix coders' commits and the writers' steps (measure, `W` lines, restores) take only the run's paths (R10 to R14). `END` prints the three `Left uncommitted` lines and the run stays clean (R15 to R17). `task-coder` reports every file a command changed (R19). The rule is restated in the root `CLAUDE.md`, `README.md`, the header of `build.ts` and the tests (R20). The final tests pass.
Not delivered: none
Spec drift: none
Next: one Minor finding of the final review is left standing: the `close.left` comment at `viber/skills/spec-implementor/scripts/lib/build-state.ts:74` still states the old R13 rule, while `fresh` in `build-close.ts` now takes a file only when the record holds an entry appended after the dispatch mark. Also, a resumed start loses the fix coders' marks (T6), so a fix coder returning after a resume commits only the files it reported.

## Tasks

- T1 - Take the record id on build.sh start and open the record: done 354e75d
- T2 - Keep or replace the record on a resumed start: done ddd2bfd
- T3 - Read the session record into every call of the build: done 28394d1
- T4 - Count a glob match of Files only when recorded or reported: done f35ad8b
- T5 - Commit only the run's paths in the close commit: done 36faa27
- T6 - Commit only recorded files after a fix coder: done 7c74daf
- T7 - Hold the writers' steps to the files the run wrote: done f3912c4
- T8 - Print the three Left uncommitted lines at END: done 297f7a2
- T9 - Make task-coder report files changed by commands in FILES: done 2472c31
- T10 - Restate the Full flow rule in CLAUDE.md and README.md: done 4f10e6b

## Notes

### T1

- decision | what a start does with a record file that exists for the kept id | it keeps it (a resumed run); any other id, or no kept id, begins the record empty (R6 lists only those two cases)
- decision | where a start opens the record | right after the lock and the state read, before the plan.md copy and any state write, so a refusal leaves no state.json; a later refusal (unreadable base) leaves the record open until the next start or END
- decision | closing the record of an earlier, different kept id on a start (D4/R4) | not done here: not in this task's Covers
- review | Critical by kind | Test 1

### T3

- decision | the Ctx fields for the record | `record: string | null` (the kept id, only when its record file exists) and `recorded: string[]` (repo-relative, from `recordedPaths`), filled by `readRecord` of build-record.ts for every call, start included, after `beginRecord`
- decision | a kept id whose record file is gone | reads as no record (`record` null, `recorded` empty), same as no or unreadable record.json

### T4

- decision | a FILES: path a glob of the task's own Files matches, also owned by another unfinished task | kept as named in `extra` with no conflict check (the own match is checked first, as the old own-skip was); only paths outside the task's own Files are checked for a conflict

### T5

- decision | where the run's-own-paths filter lives | runLeftOf in build-state.ts beside leftOf (build-tasks.ts is no Files entry); leftOf stays unchanged for before, close.left and END
- review | Critical by kind | Test 2

### T6

- decision | where the marks of D8 live and their keys | record.json gains an optional `marks` object (`{"final-fix": n, "test-fix": n}`), written by `markRecord` in build-record.ts when the fix coder is sent and read by `recordedSince`; a repair round overwrites the key of `test-fix`. `beginRecord` rewrites record.json without marks, so a resumed start loses them and a later return commits the reported files only

### T7

- decision | signature of writerPaths and the qa files | writerPaths(ctx, "memory" | "rules" | "qa", named) reads the "writers" mark itself through recordedSince; "qa" covers qa.md and qa.e2e.md of the run directory by the same rule (R14.4), so a stopped QA writer restores a file only when recorded since the entry or named by its FILES line
- decision | which FILES line a retry's W lines use | the return that triggers the retry: the files it named plus the record since the entry of the step

### T8

- decision | where the three END lines are built | endLeftLines in build-state.ts beside runLeftOf (both read namedOf); build-record.ts needed no change
- decision | which paths count as "reported" for the before line (R15.2) | the record, the coder's extra paths and conflict notes, the same set R10 uses; the literal Files paths of a sent task only name a run path (R15.1), never a file of before

### T10

- decision | the Direct-flow lead of the "No user decides" bullet ("Every file the build changed is committed") now covers the Full flow too | lead reworded to "The files the build changed are committed", the Direct parenthetical kept, the Full flow named by a pointer to the new Full flow bullet
- decision | where the Full flow commit rule sits in root CLAUDE.md | one new bullet "Full flow commits:" right after the Full flow bullet, the two sentences of that bullet that stated the old rule (the close commit, the writers' step) reworded in place
- decision | README line of the "It runs without you" section stated the old Full rule ("every file the build touched is committed") | reworded to the files its agents wrote or reported, the rest left in the work tree

### Close

- final review | Minor | viber/skills/spec-implementor/scripts/lib/build-state.ts:74 | The `close.left` comment still states the old R13 rule: "What leftOf gave when a fix coder was sent: a file it gives after the return and did not then is that coder's change." Since T6, `fresh` in `build-close.ts:164-167` takes such a file only when the record holds an entry for it appended after the dispatch mark (`since.includes(path)`), so a newly dirty file is not the coder's change by itself.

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

### P3 - The Full flow (built)

- `build.sh <plan> start` takes the session id from the `spec-implementor` skill and opens the record, `END` closes it. After a resume only the session of the current `start` counts; the same session resuming its run keeps its record. Rejected: the state keeping the id of every session that started the run (the user's later edits in the old session would enter the commit).
- The task commit, the reviewer's diff (`diff/T<n>.diff`) and the note `- left in the tree`: a literal `Files` path is the task's by the plan alone, a path only a glob matches is the task's only when the hook recorded it or `FILES:` named it. Rejected: globs as today (`ownedFiles` expands a glob over the whole tree, so a parallel edit of any matching file enters the task's commit).
- `chore(viber): files the tasks left` stays and takes only the run's paths. Rejected: dropping the commit (the files of a held task and the paths in conflict would stay uncommitted).
- The commits of the fix coders (final review, post-test repair) take the reported files and the files dirty since the coder was sent that the hook recorded.
- `END`: `Left uncommitted:` for the run's paths, the new line for the rest; the run stays clean.
- The writers' steps (measure, `W` lines, restore after a second overrun and after a stop, `qa.md` and `qa.e2e.md` too) take only the run's files.
- `task-coder` gets the same `FILES:` rule as `simple-coder`.
