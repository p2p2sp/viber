# Outcome: Resume interrupted builds in Full and Simple

Phases: docs/specs/2026/2026-12-31-20-34-37_findings-memory-resume/phases.md

## Tasks

- T1 - Interrupt a Full run on a stop that names no step: done 6b65fd5
- T2 - Interrupt a Full run once its independent tasks are built: done 760426f
- T3 - Send a lost agent of a Full run again without an attempt: done f57102d
- T4 - Resume the uncompleted tasks of a Full run: coder
- T5 - Resume a Full run at its interrupted final step: todo
- T6 - Finish an interrupted repair of a Full run: todo
- T7 - Recover a Full run from its commits on the branch: todo
- T8 - Abandon an interrupted Full run: todo
- T9 - Keep the state of a Simple run in its work directory: done 35e16a3
- T10 - Interrupt a Simple run on a stop or an uncompleted stage: done
- T11 - Send a lost agent of a Simple run again without an attempt: todo
- T12 - Resume the stages of a Simple run from its work directory: todo
- T13 - Resume a Simple run at its interrupted final step: todo
- T14 - Recover a Simple run from its commits on the branch: todo
- T15 - Abandon an interrupted Simple run: todo
- T16 - Refuse an interview on an open run at once: todo
- T17 - Prove the recovery reads against a real git repository: todo
- T18 - Prove a Full run resumes and is abandoned in a real clone: todo
- T19 - Prove a Simple run resumes and is abandoned in a real clone: todo
- T20 - Prove the open-run refusal through spec-paths.sh: todo

## Notes

### T1

- decision | a task in review when the whole run is stopped | held with `review stopped by the user`, not committed `unreviewed` as after a stop by name: a resume goes on with it
- decision | a return other than STOPPED (a DONE that crossed the stop) in an interrupted run | counts as STOPPED: acting on it would commit or dispatch
- decision | the files a stopped writer of the close changed | left in the tree, not restored to HEAD as after a stop by name: the resumed step takes them up
- review | sent | a ## Contracts section

### T2

- decision | a file the session record holds that no coder reported, written while a completed and an uncompleted task were both at work | counts as half-done and stays in the tree, unless the completed task was done with no other in flight: the record names no writer and a stopped coder returns no FILES
- decision | a path in conflict that an uncompleted task changed too | committed whole: commits go per file
- decision | an interruption during the close | commits nothing: the tasks' files were committed on entering it, what is left is the half-done work of a step
- decision | `close.partial` and the end of a run with a held task | kept readable, never set any more: a state an earlier version saved in its finalizer still closes
- review | Critical by kind | DoD 2
- decision | a file the session record holds that no coder reported, written while two coders were at work | the coder that returns DONE is asked for it once, also when the other was stopped before; one it leaves out counts as the half-done work of the uncompleted task and stays in the tree. With no other coder at work it is the returning task's, kept in `untaken` before the next dispatch
- review | Critical by kind | DoD 2
- decision | a recorded file in the `Files` of a task still at work or in review that the returning coder does not name | taken as that other task's, not asked: `busy:` keeps every other coder off it, and asking would cost a round on each parallel return. Only a glob match of both tasks is asked
- review | sent | an earlier review found a Critical

### T3

- decision | a `LOST` return whose report file holds findings | counted as a loss, the file is not read: it may be half-written
- decision | an agent of a joint step lost twice while others of the step are at work | the run is interrupted at once: the call prints `STOP` with the ids still awaited, as `stop ""` does, `END` follows the last of them
- decision | the model of a coder sent again after a loss | opus at high effort, as every later coder of a task
- decision | the repair round of a test-fix coder lost twice | given back: a resume enters the tests again, which open the round anew
- decision | a count of losses over a resume | starts anew, for a task and for the close
- review | sent | the red log does not show the test of DoD.3 failing

### T9

- decision | which files of the run move to `work/` | only `state.json` and `plan.md`, as the Contracts table says; changed.md, stages/, report/, kept/ and the rest stay in `.temp/viber/<session>/simple/` (`<dir>`), and `<dir>/work.md` names the work directory to later calls and to the check hook
- decision | where the state lies while the closing commit removes its directory | in `<dir>/state.json`, saved before the removal; when both exist `<dir>/state.json` wins (`stateFileOf`), `saveState` removes the other place on every save
- decision | a stage that changed no file | no commit, as before: the state and the plan ride with the files of a step, never alone; the commits of the final test run, the fix and a stage that did not finish carry them too
- decision | a run with a stage that did not finish (closed until T10 interrupts it) | keeps `work/` (R15), its closing commit does not take the two files, and no finished change is moved to its year directory then: that commit would name `docs/<specifications>` whole and take `work/` along
- decision | a closing commit returned with the removal still not in HEAD | asked for once more under the same id, a second such return ends the run with `Left uncommitted: ...`
- decision | "exempt checks" of DoD.3 | the checks in `outdated` of the state, the only field the hook reads for a Simple coder; the `before` list is read for a Full task alone, as it was
- Nit | tests/skills/simple-implementor/scripts/lib/simple-run.test.ts:5 | The header lost its joining word: "the checks a coder reports as outdated / what END names as left uncommitted" reads as one item, a comma is missing.
- review | Critical by kind | DoD 1
- review | sent | an earlier review found a Critical

### T10

- decision | `stop ""` once the closing commit is asked for | stops nothing (`SAY: Nothing stopped.`): every step is over, the phase marked and the work directory gone, as in Full at its `end`
- decision | "no further dispatch" of DoD.1 against the commit of DoD.5 | no agent is sent, but one `viber:commit` block may precede END, asked for once an interruption; END follows it even when git did not make it
- decision | a file a completed stage's commit did not take that the interrupted coder changed too | committed whole: commits go per file and R20 says always, as Full does
- decision | the files a stopped writer or extension of the close changed | left in the tree, not restored as after a stop by name, as in Full
- decision | a run an earlier version saved while closing it with an unfinished stage (`failed`) | still closes as that version did, its work directory removed with the closing commit; nothing sets `failed` any more
- decision | the END of an interrupted run | only the lines of `interruptedLines`: no deviations, commit lines, `Left uncommitted` or time table, as in Full; the state keeps them for the close of the resumed run
- review | sent | a ## Contracts section

### Close

- task reviews | not fixed:
  - Minor | viber/skills/full-implementor/scripts/build.ts:661 | Docs | The new contract says "<work> stays, no phase is marked, what the agents changed is left in the tree", and the comment of `interruptedEvent` in lib/build-close.ts "What the agent changed stays in the tree". Untrue for a check a coder may not change: `interruptedEvent` goes through `returned` and `taskEvent` -> `coderBack`, and both call `restoreCoderChecks`, which runs `restoreToHead(ctx.git, ctx.root, exempt, written)` | In both places add the exception: a coder's change to a check it may not change is restored to HEAD, as after every coder return
  - Minor | viber/skills/simple-implementor/scripts/lib/simple-run.ts:196 | Docs | The comment `The END lines every end carries before those of the commits` over `summary` is untrue since the diff: the END of an interrupted run is built by `interruptedAnswer` as `said(["END", ...interruptedLines(...)])` and carries none of these lines | Say `The END lines of a run that closed, before those of the commits: what ran and what it gave.`
