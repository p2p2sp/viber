Invoke the viber:full-implementor skill to implement this plan.

# Resume interrupted builds in Full and Simple

Intent: docs/specs/2026/2026-12-31-20-34-37_findings-memory-resume/P1/intent.md
Plan: /Users/dario/.claude-p2p2/plans/melodic-petting-platypus-of-72da5804-44ba-485d-82d8-0c5d6ed74b62.md
Phases: docs/specs/2026/2026-12-31-20-34-37_findings-memory-resume/phases.md

## Requirements

- R1: A run is interrupted by each of these causes:
  - R1.1: the user says "stop" without naming a step
  - R1.2: a task or stage is stopped
  - R1.3: a task or stage is not completed after two attempts
  - R1.4: an agent is lost twice in a row
- R2: A "stop" that names a final step (e.g. `tests`, `qa`) skips only that step and does not interrupt the run.
- R3: When a task is not completed in Full, every task independent of it is still built to the end, those not yet started included, and only then is the run interrupted.
- R4: A "stop" without a step name interrupts the run at once, in Full too: R3 does not apply to it.
- R5: An interrupted run has no finalization, and its phase stays open. [CHANGED - was: in Full no run was left open to be resumed]
  - R5.1: no final step runs after the interruption
  - R5.2: no finalizer runs
  - R5.3: no closing commit is made
  - R5.4: the run's state is not deleted
- R6: The loss of an agent, e.g. through a usage limit, does not use up an attempt.
- R7: A coder's half-done work stays in the working tree, uncommitted, when the run is interrupted.
- R8: After a resume, the new coder receives the list of the files with the half-done work of R7 and continues from them.
- R9: Files that the run did not write and that are not in the plan belong to the user and never enter a commit of the run.
- R10: A user's fix in a file of the coder enters the commit of that file.
- R11: A resume does not repeat completed tasks and stages.
- R12: A resume gives every uncompleted task and stage two new attempts.
- R13: Simple keeps the run's state and a copy of the plan in the work directory of the phase and commits them together with the stages.
- R14: An interrupted Simple run can be resumed from each of these places:
  - R14.1: a new session
  - R14.2: another computer, once the branch is pushed
- R15: In Simple the work directory disappears only after the run is fully completed, or when the run is abandoned (R17).
- R16: An interrupted run prints all of the following:
  - R16.1: the reason for the interruption
  - R16.2: the state of the tasks
  - R16.3: the ready command that resumes the run, with the path to the plan copy in the work directory
  - R16.4: the ready command that abandons the run
- R17: Abandoning a run starts no agents: a script writes into the outcome file what was done and what was not, removes the work directory and commits both.
- R18: After a run is abandoned, its code stays and the phase counts as not built.
- R19: An interrupted repair does not use up a round: it stays uncommitted as in R7, the resumed coder finishes it, and it enters the commit of that repair. [CHANGED - was: an interrupted repair was left out of the commit and used up a round]
  - R19.1: a repair of tests
  - R19.2: a repair of findings
- R20: A file of a completed task always enters a commit. [CHANGED - was: a file of a completed task could be left out of the commit]
- R21: An unusable state file does not block the run: the run recovers the completed tasks and stages from its commits on the branch, builds the rest anew and says what it recovered. [CHANGED - was: it blocked the run]
  - R21.1: the state file is corrupted
  - R21.2: the state file is missing
- R22: When commits of the run are missing on the branch, `start` refuses and gives the reason. [CHANGED - was: in Full `start` did not check that the commit of a completed task is on the branch and trusted a task marked done with a recorded commit, so later tasks built on missing code, and only an unreachable base commit made every call exit with an error; in Simple `start` never resumed: it deleted the earlier run of the session and began at stage 1, with no check of commits]
- R23: `/viber:intent` on an open run refuses at once and gives the command that resumes the run. [CHANGED - was: started from the outcome file of an open Full run, the interview ran to its end and the branch step ran too, and only then did `spec-paths.sh --next` refuse with `the run is still open: <outcome>`, naming no way to resume; an open Simple run was not detected at all, because it left no work directory in the directory of the phase]
- R24: The documentation describes the behaviour of this change and no longer the behaviour it invalidates.
  - R24.1: the README
  - R24.2: every other description this change invalidates
- R25: A run interrupted during the final steps resumes at the interrupted final step and does not repeat a final step completed before the interruption, except as R26 says.
- R26: When the code changed after the final test run was completed, a resume runs the final test run once more.

## Out of scope

- Direct: this change does not touch it. Its code review stays as it is, it still follows the checks, and it only prints open findings.

## Decisions

- D1: In Full the independent tasks are all built before the interruption, those not yet started included. Rejected: finishing only the tasks already in progress.
- D2: Half-done work stays in the working tree. Rejected: reverting the files to the last commit, because the work would be lost.
- D3: R10 is an accepted limitation: a user's fix in a file of the coder is not told apart from the coder's own work.
- D4: Simple keeps its state in the work directory of the phase, committed. Rejected: the state in `.temp/`, because a resume would work only on the same computer.
- D5: An interrupted run stays open to be resumed. This replaces the present rule of Full that no run is left open for a resume.
- D6: Abandoning is a word in the skill that builds the run, not a new skill.

## Contracts

### Files of a run

The files that R5, R8, R13, R14, R15, R16, R17, R21 and R23 speak of:

| Name in the requirements | Path | Holds |
|---|---|---|
| work directory | `work/` in the directory of the phase | in Simple the run's state and the copy of the plan |
| plan copy | `work/plan.md` | the plan the run builds; the resume command carries the path to it |
| state file | `state.json` | the run's state |
| outcome file | `outcome.md` | for an abandoned run, what was done and what was not |

### Commands for an interrupted run

R16 prints both commands ready to run, R17 is what the abandon command does, and R23 gives the resume command.

- Resume: carries the path to `work/plan.md`.
- Abandon in Full: `/viber:full-implementor abandon "<path to work/plan.md>"`
- Abandon in Simple: `/viber:simple-implementor abandon "<path to work/plan.md>"`

## Constraints

- Every requirement that names neither Full nor Simple outside its `[CHANGED - was: ...]` holds for both.

## Code

- `README.md` | the project's description, which this change partly invalidates | R24

## Order

- Wave 1: T1, T9
- Wave 2: T2
- Wave 3: T3, T10
- Wave 4: T4, T11
- Wave 5: T5, T12
- Wave 6: T6, T13
- Wave 7: T7
- Wave 8: T8, T14, T17
- Wave 9: T15, T18
- Wave 10: T16, T19
- Wave 11: T20

## Tasks

### T1 - Interrupt a Full run on a stop that names no step
Delivers: A user who says "stop" without a step name sees the Full run end at once, still open, with its reason, its task states and the two commands to go on.
Covers: R1, R2, R4, R5, R7, R16, D5
Files: viber/scripts/lib/stop.ts, +viber/scripts/lib/run-interruption.ts, viber/skills/full-implementor/SKILL.md, viber/skills/full-implementor/scripts/build.ts, viber/skills/full-implementor/scripts/lib/build-run.ts, viber/skills/full-implementor/scripts/lib/build-close.ts, viber/skills/full-implementor/scripts/lib/build-state.ts, tests/scripts/lib/stop.test.ts, +tests/scripts/lib/run-interruption.test.ts, tests/skills/full-implementor/scripts/lib/build-run.test.ts, tests/skills/full-implementor/scripts/lib/build-close.test.ts, tests/skills/full-implementor/scripts/lib/build-state.test.ts
Blocked-by: none
Produces: `stopsRun(words: string): boolean` in viber/scripts/lib/stop.ts, true for a stop that names nothing (`stop ""`); in viber/scripts/lib/run-interruption.ts `type Flow = "full" | "simple"`, `resumeCommand(flow: Flow, plan: string): string` (`/viber:<flow>-implementor "<plan>"`), `abandonCommand(flow: Flow, plan: string): string`, `interruptedLines(run: { flow: Flow; plan: string; reason: string[]; states: string[] }): string[]`, `plan` being the path to `work/plan.md`; the optional field `interrupted` of the Full state, the lines of the reason, absent on a run that goes on
TDD: optional
Tests: unit
Model: opus
DoD:
- `stop ""` on a Full run prints `STOP` with every id awaited, a reviewer and the finalizer included, and once each came back `STOPPED` the call prints `END`; no new agent is dispatched in between, an independent task included (R1.1, R4).
- That interruption during the tasks or during a final step dispatches no further final step (R5.1) and no finalizer (R5.2), makes no closing commit (R5.3) and leaves the work directory with its state file (R5.4); the phase stays unmarked in the phases file.
- What a stopped coder changed still differs from HEAD after that `END` and is in no commit.
- That `END` prints the reason (R16.1), one line per task with its state (R16.2), the resume command with the path to `work/plan.md` (R16.3) and the abandon command (R16.4), and no `/viber:intent` line.
- A stop naming `tests` or `qa` skips that step alone: the next step is dispatched and the run is closed in full at its end.
- The full-implementor skill relays a stop without names as `stop ""`.
Verify: node --test tests/scripts/lib/stop.test.ts tests/scripts/lib/run-interruption.test.ts tests/skills/full-implementor/scripts/lib/build-run.test.ts tests/skills/full-implementor/scripts/lib/build-close.test.ts tests/skills/full-implementor/scripts/lib/build-state.test.ts => all tests pass

### T2 - Interrupt a Full run once its independent tasks are built
Delivers: A Full run with a task that was not completed builds every task independent of it, then ends interrupted instead of closed.
Covers: R1, R3, R5, R7, R20, R24, D1
Files: viber/skills/full-implementor/scripts/build.ts, viber/skills/full-implementor/scripts/lib/build-tasks.ts, viber/skills/full-implementor/scripts/lib/build-close.ts, viber/skills/full-implementor/scripts/lib/build-run.ts, viber/skills/full-implementor/scripts/lib/build-state.ts, viber/skills/full-implementor/CLAUDE.md, viber/agents/finalizer.md, tests/skills/full-implementor/scripts/lib/build-tasks.test.ts, tests/skills/full-implementor/scripts/lib/build-close.test.ts, tests/skills/full-implementor/scripts/lib/build-run.test.ts, tests/skills/full-implementor/scripts/lib/build-state.test.ts
Blocked-by: T1
TDD: optional
Tests: unit
Model: opus
DoD:
- After a task the user stopped by its name (R1.2) and after a task whose second attempt failed (R1.3), every task that does not run after it is dispatched and committed, one not started yet included, and the return of the last one prints the `END` of an interrupted run, with the uncompleted task and its cause in the reason.
- That run has no final step, no finalizer and no closing commit, and keeps its work directory.
- Before the `END` of every interrupted Full run, one interrupted by a stop without a step name included, every file a completed task changed and its own commit did not take is committed, a path noted in conflict included.
- The files only the uncompleted task changed are in no commit and still differ from HEAD.
- The notes in the full-implementor `CLAUDE.md` and the finalizer's prompt no longer describe a Full run closed with held or skipped tasks (R24.2 for this behaviour).
Verify: node --test tests/skills/full-implementor/scripts/lib/build-tasks.test.ts tests/skills/full-implementor/scripts/lib/build-close.test.ts tests/skills/full-implementor/scripts/lib/build-run.test.ts tests/skills/full-implementor/scripts/lib/build-state.test.ts => all tests pass

### T3 - Send a lost agent of a Full run again without an attempt
Delivers: An agent of a Full run lost to a usage limit is sent again, its task keeping both attempts; a second loss in a row interrupts the run.
Covers: R1, R6
Files: viber/skills/full-implementor/scripts/build.ts, viber/skills/full-implementor/scripts/lib/build-tasks.ts, viber/skills/full-implementor/scripts/lib/build-close.ts, viber/skills/full-implementor/scripts/lib/build-state.ts, tests/skills/full-implementor/scripts/lib/build-tasks.test.ts, tests/skills/full-implementor/scripts/lib/build-close.test.ts
Blocked-by: T2
TDD: optional
Tests: unit
Model: opus
DoD:
- A coder that comes back `LOST` is dispatched again, and its task still gets two failed attempts after that before it counts as not completed.
- A coder or a task reviewer lost twice in a row leaves its task not completed, never committed unreviewed: the independent tasks are built, then the run is interrupted with the loss as its reason (R1.4).
- An agent of a final step, the code review and the finalizer included, is dispatched again after its first loss; its second in a row interrupts the run at that step (R1.4).
- A return other than `LOST` between two losses starts the count anew.
Verify: node --test tests/skills/full-implementor/scripts/lib/build-tasks.test.ts tests/skills/full-implementor/scripts/lib/build-close.test.ts => all tests pass

### T4 - Resume the uncompleted tasks of a Full run
Delivers: Resuming an interrupted Full run sends a new coder on from the half-done files and leaves completed tasks alone.
Covers: R8, R9, R10, R11, R12, D2, D3
Files: viber/skills/full-implementor/scripts/build.ts, viber/skills/full-implementor/scripts/lib/build-run.ts, viber/skills/full-implementor/scripts/lib/build-tasks.ts, viber/skills/full-implementor/scripts/lib/build-state.ts, viber/scripts/lib/prompts.ts, +viber/prompts/task-coder/half-done.md, viber/agents/task-coder.md, tests/skills/full-implementor/scripts/lib/build-run.test.ts, tests/skills/full-implementor/scripts/lib/build-tasks.test.ts, tests/skills/full-implementor/scripts/lib/build-state.test.ts, tests/scripts/lib/prompts.test.ts
Blocked-by: T3
Produces: the dispatch line `half-done: <repo-relative paths, joined with commas>` of a coder that continues an interrupted one; no such line with no half-done file
TDD: optional
Tests: unit
Model: opus
DoD:
- `start` on an interrupted Full run dispatches no agent for a completed task and dispatches the coder of each uncompleted one whose turn has come.
- That coder's dispatch names in `half-done:` the files the interrupted coder of the task left differing from HEAD, those only the session record of the interrupted session held included.
- A dispatch with `half-done:` hands the task-coder the instruction to continue from these files; one without it does not.
- After the resume a task is counted as not completed only after two more failed attempts, whatever it had used before.
- The commit of the resumed task holds its half-done files as they stand in the tree, a change the user made in one of them included.
- A file that no agent of the run wrote and the plan does not name, changed before or after the interruption, is in no commit of the resumed run.
Verify: node --test tests/skills/full-implementor/scripts/lib/build-run.test.ts tests/skills/full-implementor/scripts/lib/build-tasks.test.ts tests/skills/full-implementor/scripts/lib/build-state.test.ts tests/scripts/lib/prompts.test.ts => all tests pass

### T5 - Resume a Full run at its interrupted final step
Delivers: A Full run interrupted during its final steps goes on at that step, with the final tests repeated only when the code changed since.
Covers: R25, R26
Files: viber/skills/full-implementor/scripts/build.ts, viber/skills/full-implementor/scripts/lib/build-run.ts, viber/skills/full-implementor/scripts/lib/build-close.ts, viber/skills/full-implementor/scripts/lib/build-state.ts, viber/skills/full-implementor/scripts/lib/build-list.ts, tests/skills/full-implementor/scripts/lib/build-run.test.ts, tests/skills/full-implementor/scripts/lib/build-close.test.ts, tests/skills/full-implementor/scripts/lib/build-list.test.ts
Blocked-by: T4
TDD: optional
Tests: unit
Model: opus
DoD:
- `start` on a Full run interrupted in a final step dispatches the agents of that step and none of a step completed before it.
- Of agents sent together (the two final reviews, the writers, the extensions of one step) only those that had not returned a result are dispatched again, and what the others returned still counts.
- When the code differs from what the completed final test run saw, a commit or an uncommitted edit made after it, the resume dispatches the final tester once and then goes on at the interrupted step; the writers' own files and the files of the run count as no such change.
- With no such change the resume dispatches no tester.
- The task list printed by that `start` shows the steps completed before the interruption as completed.
Verify: node --test tests/skills/full-implementor/scripts/lib/build-run.test.ts tests/skills/full-implementor/scripts/lib/build-close.test.ts tests/skills/full-implementor/scripts/lib/build-list.test.ts => all tests pass

### T6 - Finish an interrupted repair of a Full run
Delivers: A repair coder interrupted in a Full run is continued after the resume, in the same round, and its work reaches the commit of the repair.
Covers: R8, R19
Files: viber/skills/full-implementor/scripts/build.ts, viber/skills/full-implementor/scripts/lib/build-run.ts, viber/skills/full-implementor/scripts/lib/build-close.ts, viber/skills/full-implementor/scripts/lib/build-state.ts, tests/skills/full-implementor/scripts/lib/build-run.test.ts, tests/skills/full-implementor/scripts/lib/build-close.test.ts
Blocked-by: T5
TDD: optional
Tests: unit
Model: opus
DoD:
- `start` on a Full run interrupted in a repair of failing tests dispatches the repair coder again on the same failures with the interrupted one's files in `half-done:`, and as many repair rounds are left as before the interruption (R19.1).
- `start` on a Full run interrupted in the fix of the final review's findings dispatches the fix coder again on the same findings with those files in `half-done:`, with no new review (R19.2).
- No commit holds the interrupted coder's files before the resumed one returns `DONE`; the commit of that repair then holds them, one the resumed coder did not touch or name included.
Verify: node --test tests/skills/full-implementor/scripts/lib/build-run.test.ts tests/skills/full-implementor/scripts/lib/build-close.test.ts => all tests pass

### T7 - Recover a Full run from its commits on the branch
Delivers: A Full run with an unusable state file goes on from its commits and says what it recovered; one whose commits are gone refuses to start.
Covers: R21, R22
Files: viber/skills/full-implementor/scripts/build.ts, viber/skills/full-implementor/scripts/lib/ports.ts, viber/skills/full-implementor/scripts/lib/adapters/git.ts, viber/skills/full-implementor/scripts/lib/build-run.ts, viber/skills/full-implementor/scripts/lib/build-tasks.ts, viber/skills/full-implementor/scripts/lib/build-state.ts, tests/fake-ports.ts, tests/skills/full-implementor/scripts/lib/build-run.test.ts, tests/skills/full-implementor/scripts/lib/build-state.test.ts
Blocked-by: T6
Produces: on the `Git` port and in the fake of tests/fake-ports.ts: `onBranch(root: string, sha: string): boolean` (the commit is HEAD or an ancestor of it), `history(root: string, path: string): string[] | null` (the full shas of the commits up to HEAD that changed the path, the newest first; null when git cannot read them), `textAt(root: string, commit: string, path: string): string | null` (the file's text in that commit)
TDD: optional
Tests: unit
Hard: the recovery rebuilds the base, the completed tasks and the dispatch numbers from commits alone, over states an interruption, a kill inside a commit or another machine left, and a wrong match skips a task that was never built
Model: opus
DoD:
- `start` with a `work/state.json` that is no readable state (R21.1) and with none beside `work/plan.md` (R21.2) takes each task whose commit of this run is on the branch as completed, dispatches the others anew and prints which tasks it recovered.
- A commit of another run with the same subject recovers nothing.
- A dispatch after a recovery never carries an id the lost state had already issued.
- A run directory that holds its outcome and no work directory is still refused as closed.
- `start` on a run whose state records a commit that is not on the branch, a completed task's or the base, exits 2, names what is missing, and changes no file and dispatches nothing.
Verify: node --test tests/skills/full-implementor/scripts/lib/build-run.test.ts tests/skills/full-implementor/scripts/lib/build-state.test.ts => all tests pass

### T8 - Abandon an interrupted Full run
Delivers: One command ends an interrupted Full run without an agent, leaving its code, an outcome of what was done and an unbuilt phase.
Covers: R17, R18, R24, D6
Files: viber/skills/full-implementor/SKILL.md, viber/skills/full-implementor/scripts/build.ts, viber/skills/full-implementor/scripts/lib/build-run.ts, viber/skills/full-implementor/scripts/lib/build-close.ts, viber/skills/full-implementor/scripts/lib/build-state.ts, viber/skills/full-implementor/CLAUDE.md, README.md, docs/viber-flow.svg, tests/skills/full-implementor/scripts/lib/build-run.test.ts, tests/skills/full-implementor/scripts/lib/build-close.test.ts, tests/skills/full-implementor/scripts/lib/build-state.test.ts
Blocked-by: T7
Produces: `build.sh "<path to work/plan.md>" abandon`, which prints `END` and dispatches nothing
TDD: optional
Tests: unit
Model: opus
DoD:
- `abandon` on an open Full run writes into `outcome.md` the tasks that were done and those that were not, removes the work directory and commits both in one commit, with no dispatch.
- The same holds with an unusable state file, the done tasks read from the commits of the run.
- The code the run committed and the half-done files in the tree stay as they were, and the abandon commit holds none of the latter.
- After it the phase is not marked built in the phases file, and a `start` on the plan is refused as closed.
- `abandon` on a run of a change with no phases file creates that file with the run's phase as an unbuilt heading, names it on the `Phases:` line of the outcome and takes it into the abandon commit (R18).
- `abandon` on a run already closed exits 2 and changes nothing.
- The full-implementor skill turns `abandon "<path>"` into that one call.
- The README (R24.1) and the flow diagram (R24.2) describe the interruption, the resume and the abandoning of a Full run and no longer a Full run closed with held or skipped tasks.
Verify: node --test tests/skills/full-implementor/scripts/lib/build-run.test.ts tests/skills/full-implementor/scripts/lib/build-close.test.ts tests/skills/full-implementor/scripts/lib/build-state.test.ts => all tests pass

### T9 - Keep the state of a Simple run in its work directory
Delivers: Each stage commit of a Simple run carries the run's state and its plan, and the work directory is gone once the run is fully completed.
Covers: R13, R15, D4
Files: viber/skills/simple-implementor/scripts/simple.ts, viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/lib/simple-state.ts, viber/skills/simple-implementor/scripts/lib/simple-checks.ts, viber/hooks/scripts/check-gate.ts, viber/hooks/scripts/lib/check-gate.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, tests/skills/simple-implementor/scripts/lib/simple-extensions.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts, tests/hooks/scripts/lib/check-gate.test.ts
Blocked-by: none
Produces: the run of the Simple flow in `<phase directory>/work/`: `state.json` and `plan.md`, the plan as started
TDD: optional
Tests: unit
Hard: the closing commit is made by the commit skill between two calls and has to hold the removal of the directory the state lies in, so a call killed on either side of it must still finish the run
Model: opus
DoD:
- `start` writes the plan and the state into `work/` of the run's phase directory, and every later call of the session finds the run there.
- The paths handed to the commit of a stage hold `work/state.json` and `work/plan.md` beside the files of the stage; no other file of the work directory is ever handed to a commit or named by `END` as left in the tree.
- The check hook finds the reported and the exempt checks of a Simple coder in the state at its new place.
- After the `END` of a run with every stage and final step over, the work directory is gone and the closing commit holds its removal.
- A closing commit interrupted before or after git made it is finished by the next call, with no second one.
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts tests/skills/simple-implementor/scripts/lib/simple-extensions.test.ts tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts tests/hooks/scripts/lib/check-gate.test.ts => all tests pass

### T10 - Interrupt a Simple run on a stop or an uncompleted stage
Delivers: A Simple run stopped by the user, or with a stage not completed, ends open, its half-done work uncommitted, with the commands to go on.
Covers: R1, R2, R4, R5, R7, R16, R20, D5
Files: viber/skills/simple-implementor/SKILL.md, viber/skills/simple-implementor/scripts/simple.ts, viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/lib/simple-state.ts, viber/agents/finalizer.md, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, tests/skills/simple-implementor/scripts/lib/simple-extensions.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts
Blocked-by: T1, T9
TDD: optional
Tests: unit
Model: opus
DoD:
- `stop ""` on a Simple run prints `STOP` with every id awaited, and once each came back `STOPPED` the call prints `END` with no further dispatch, at a stage and at a final step alike (R1.1, R4).
- A stage the user stopped by its name (R1.2) and a stage whose second attempt failed (R1.3) end the run the same way.
- An interrupted Simple run dispatches no later stage or final step (R5.1) and no finalizer (R5.2), asks for no closing commit (R5.3), keeps its work directory (R5.4) and leaves the phase unmarked.
- What the interrupted coder left in the tree is handed to no commit.
- A file of a completed stage that its own commit did not take is handed to a commit before that `END`.
- That `END` prints the reason (R16.1), one line per stage with its state (R16.2), the resume command with the path to `work/plan.md` (R16.3) and the abandon command (R16.4), and no `/viber:intent` line.
- A stop naming `tests` skips that step alone and the run goes on to its full close.
- The simple-implementor skill relays a stop without names as `stop ""`, and the finalizer's prompt no longer describes a Simple run with an unfinished stage.
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts tests/skills/simple-implementor/scripts/lib/simple-extensions.test.ts tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts => all tests pass

### T11 - Send a lost agent of a Simple run again without an attempt
Delivers: An agent of a Simple run lost to a usage limit is sent again, its stage keeping both attempts; a second loss in a row interrupts the run.
Covers: R1, R6
Files: viber/skills/simple-implementor/scripts/simple.ts, viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/lib/simple-state.ts, viber/skills/simple-implementor/scripts/lib/simple-checks.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, tests/skills/simple-implementor/scripts/lib/simple-extensions.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts
Blocked-by: T10
TDD: optional
Tests: unit
Model: opus
DoD:
- A stage coder that comes back `LOST` is dispatched again, and its stage still gets two failed attempts after that before the run is interrupted.
- Any agent of a Simple run lost twice in a row, a stage coder, the review, a writer, an extension or the finalizer, interrupts the run at its step with the loss as its reason (R1.4).
- A return other than `LOST` between two losses starts the count anew.
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts tests/skills/simple-implementor/scripts/lib/simple-extensions.test.ts tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts => all tests pass

### T12 - Resume the stages of a Simple run from its work directory
Delivers: The resume command takes an interrupted Simple run on in any session, from the half-done files of the uncompleted stage.
Covers: R8, R9, R10, R11, R12, R14, D2, D3
Files: viber/skills/simple-implementor/SKILL.md, viber/skills/simple-implementor/scripts/simple.ts, viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/lib/simple-state.ts, viber/scripts/lib/prompts.ts, +viber/prompts/simple-coder/half-done.md, viber/agents/simple-coder.md, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, tests/scripts/lib/prompts.test.ts
Blocked-by: T11
Produces: `simple.sh "<path to work/plan.md>" "<session-id>" start "<record-id>"`, which resumes the run of that work directory
TDD: optional
Tests: unit
Model: opus
DoD:
- `start` with the path to `work/plan.md` and another session id resumes the run at its uncompleted stage, and no completed stage is dispatched or committed again (R14.1).
- The same holds when only the files the last stage commit holds are there, with nothing under `.temp/`; the stage that commit closed counts as completed (R14.2).
- The paths handed to the commit of the first stage also hold the mockup of the change when it differs from HEAD, so that a resume from the files of a stage commit alone hands the coders and the review a mockup that exists (R14.2).
- After a resume from the files of a stage commit alone, the `changed:` file handed to every later coder still names the files the completed stages changed (R14.2).
- The coder of the uncompleted stage gets in a `half-done: <repo-relative paths, joined with commas>` line the files the interrupted one left differing from HEAD, and with it the instruction to continue from them; with no such file there is neither.
- The resumed stage is counted as not completed only after two more failed attempts.
- The commit of the resumed stage holds its half-done files as they stand in the tree, a change the user made in one of them included, and no file that no agent of the run wrote and the plan does not name.
- The simple-implementor skill takes the path given as its argument as the plan whenever there is one, also when the context holds a `Plan:` line, and the value of the `Plan:` line only when it was invoked with no argument.
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts tests/scripts/lib/prompts.test.ts => all tests pass

### T13 - Resume a Simple run at its interrupted final step
Delivers: A Simple run interrupted during its final steps goes on at that step, an interrupted repair included, without repeating what was completed.
Covers: R8, R19, R25, R26
Files: viber/skills/simple-implementor/scripts/simple.ts, viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/lib/simple-state.ts, viber/skills/simple-implementor/scripts/lib/simple-checks.ts, viber/skills/simple-implementor/scripts/lib/simple-list.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts, tests/skills/simple-implementor/scripts/lib/simple-extensions.test.ts, tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts
Blocked-by: T12
TDD: optional
Tests: unit
Model: opus
DoD:
- `start` on a Simple run interrupted in a final step dispatches that step and none completed before it; of agents sent together only those that had not returned a result are dispatched again.
- Interrupted in the final test run that repairs the tests (R19.1) or in the fix of the findings (R19.2), the resumed coder gets the interrupted one's files in `half-done:`, the same findings and two new attempts.
- The interrupted repair's files are handed to no commit before the resumed coder returns `DONE`, and all of them to the commit of that repair.
- Resumed at the check-writer, the copy of the checks it is judged against is the one from before the interrupted try.
- When the code differs from what the completed final test run, or a completed fix that ran the tests again, saw, the resume dispatches the final test run once and then goes on at the interrupted step; the writers' own files and the files of the run count as no such change, and without one no test run is dispatched.
- The task list printed by that `start` shows the steps completed before the interruption as completed.
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts tests/skills/simple-implementor/scripts/lib/simple-extensions.test.ts tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts => all tests pass

### T14 - Recover a Simple run from its commits on the branch
Delivers: A Simple run with an unusable state file goes on from its stage commits and says what it recovered; one whose commits are gone refuses to start.
Covers: R21, R22
Files: viber/skills/simple-implementor/scripts/simple.ts, viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/lib/simple-state.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Blocked-by: T7, T13
TDD: optional
Tests: unit
Hard: the subjects of stage commits are free text, so the completed stages have to be told from the states those commits carry, and a wrong match skips a stage that was never built
Model: opus
DoD:
- `start` with a `work/state.json` that is no readable state (R21.1) and with none beside `work/plan.md` (R21.2) takes each stage whose commit is on the branch as completed, dispatches the first other one anew and prints which stages it recovered.
- With no commit of the run on the branch the recovery begins at the first stage.
- A dispatch after a recovery never carries an id the lost state had already issued.
- `start` on a run whose state records a commit that is not on the branch, a completed stage's or the base, exits 2, names what is missing, and changes no file and dispatches nothing.
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts => all tests pass

### T15 - Abandon an interrupted Simple run
Delivers: One command ends an interrupted Simple run without an agent, leaving its code, an outcome of what was done and an unbuilt phase.
Covers: R15, R17, R18, R24, D6
Files: viber/skills/simple-implementor/SKILL.md, viber/skills/simple-implementor/scripts/simple.ts, viber/skills/simple-implementor/scripts/lib/simple-run.ts, viber/skills/simple-implementor/scripts/lib/simple-state.ts, viber/CLAUDE.md, viber/CLAUDE.simple.md, README.md, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Blocked-by: T8, T14
Produces: `simple.sh "<path to work/plan.md>" "<session-id>" abandon`, which prints `END` and dispatches nothing
TDD: optional
Tests: unit
Model: opus
DoD:
- `abandon` on an open Simple run writes into `outcome.md` the stages that were done and those that were not, removes the work directory and has the script itself commit both in one commit, with no agent and no skill dispatched.
- The same holds with an unusable state file, the done stages read from the commits of the run.
- The code the run committed and the half-done files in the tree stay as they were, and the abandon commit holds none of the latter.
- After it the phase is not marked built in the phases file, and a `start` with the path to `work/plan.md` exits 2.
- `abandon` on a run of a change with no phases file creates that file with the run's phase as an unbuilt heading, names it on the `Phases:` line of the outcome and takes it into the abandon commit (R18).
- The simple-implementor skill turns `abandon "<path>"` into that one call.
- The README describes the interruption, the resume and the abandoning of a Simple run and no longer a run closed with an unfinished stage or a resume for the full path only (R24.1).
- `viber/CLAUDE.md` and `viber/CLAUDE.simple.md` say that a run which cannot go on is interrupted and left open, and where the Simple state lies, and no longer that the script closes a step that cannot finish (R24.2).
Verify: node --test tests/skills/simple-implementor/scripts/lib/simple-run.test.ts => all tests pass

### T16 - Refuse an interview on an open run at once
Delivers: `/viber:intent` started from an outcome of a change with an open run stops before its first question and shows the command that resumes the run.
Covers: R23
Files: viber/scripts/lib/phase-dir.ts, viber/skills/intent/scripts/phase-dir.ts, viber/skills/intent/scripts/spec-paths.sh, viber/skills/intent/references/next-phase.md, viber/skills/simple-implementor/scripts/lib/simple-phases.ts, viber/skills/simple-implementor/scripts/simple.ts, tests/scripts/lib/phase-dir.test.ts, tests/skills/simple-implementor/scripts/lib/simple-run.test.ts
Blocked-by: T1
Produces: the refusal of an open run, `the run is still open: <outcome>`, followed by its resume command, from `spec-paths.sh --phase`, `spec-paths.sh --next` and the `start` of a new Simple run in that change
TDD: optional
Tests: unit
Model: opus
DoD:
- Reading the current phase of a change with an open run is refused with the resume command and prints no phase, so the interview's first call already fails; it no longer answers an open run.
- The refusal names `/viber:full-implementor` for a run whose `work/plan.md` is a Full plan and `/viber:simple-implementor` for a Simple one, each with the path to that file, also when the run's state file is unusable.
- An open run that has not written its outcome file yet, as a Simple one, is refused as open, not as an unreadable outcome.
- The choice of the next phase's directory and the start of a new Simple run in that change give the same refusal.
- The interview's instructions for a later phase show that refusal to the user and stop before any question and before the branch step.
Verify: node --test tests/scripts/lib/phase-dir.test.ts tests/skills/simple-implementor/scripts/lib/simple-run.test.ts => all tests pass

### T17 - Prove the recovery reads against a real git repository
Delivers: The git reads a recovery rests on are shown to work on a real repository.
Covers: R21, R22
Files: tests/skills/full-implementor/scripts/lib/adapters/git.test.ts
Blocked-by: T7
TDD: none (integration)
Tests: integration
Model: opus
DoD:
- In a temporary repository the adapter tells a commit on the branch from one a reset took off it, lists the commits that changed a file newest first, and gives the text a file had in one of them.
Verify: node --test tests/skills/full-implementor/scripts/lib/adapters/git.test.ts => all tests pass

### T18 - Prove a Full run resumes and is abandoned in a real clone
Delivers: An interrupted Full run is shown to go on, and to be abandoned, through the real script and git.
Covers: R5, R11, R17, R21
Files: +tests/skills/full-implementor/scripts/build.test.ts
Blocked-by: T8
TDD: none (integration)
Tests: integration
Model: opus
DoD:
- `build.sh` in a temporary repository commits a first task and is interrupted in the second; `start` in a clone of that branch, its state file deleted, dispatches the second task and not the first.
- `abandon` in that clone leaves one new commit that holds the outcome and the removal of the work directory, and the first task's code is still there.
Verify: node --test tests/skills/full-implementor/scripts/build.test.ts => all tests pass

### T19 - Prove a Simple run resumes and is abandoned in a real clone
Delivers: An interrupted Simple run is shown to go on on another computer, and to be abandoned, through the real script and git.
Covers: R13, R14, R17
Files: +tests/skills/simple-implementor/scripts/simple.test.ts
Blocked-by: T15
TDD: none (integration)
Tests: integration
Model: opus
DoD:
- `simple.sh` in a temporary repository hands out the commit of a first stage, the test makes that commit with the paths printed, and the run is interrupted in the second stage; `start` with the path to `work/plan.md` in a clone of that branch and under another session id dispatches the second stage and not the first (R14.2).
- `abandon` in that clone leaves one new commit that holds the outcome and the removal of the work directory, and the first stage's code is still there.
Verify: node --test tests/skills/simple-implementor/scripts/simple.test.ts => all tests pass

### T20 - Prove the open-run refusal through spec-paths.sh
Delivers: The script the interview calls first is shown to refuse an open run with the resume command.
Covers: R23
Files: tests/skills/intent/scripts/spec-paths.test.ts
Blocked-by: T16
TDD: none (integration)
Tests: integration
Model: opus
DoD:
- In a temporary repository with an open run, `spec-paths.sh --phase` and `spec-paths.sh --next` each exit 1, print nothing of a phase on stdout and the resume command on stderr, and create no directory.
Verify: node --test tests/skills/intent/scripts/spec-paths.test.ts => all tests pass
