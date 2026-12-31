# Outcome: Resume interrupted builds in Full and Simple

Phases: docs/specs/2026/2026-12-31-20-34-37_findings-memory-resume/phases.md

## Tasks

- T1 - Interrupt a Full run on a stop that names no step: done
- T2 - Interrupt a Full run once its independent tasks are built: todo
- T3 - Send a lost agent of a Full run again without an attempt: todo
- T4 - Resume the uncompleted tasks of a Full run: todo
- T5 - Resume a Full run at its interrupted final step: todo
- T6 - Finish an interrupted repair of a Full run: todo
- T7 - Recover a Full run from its commits on the branch: todo
- T8 - Abandon an interrupted Full run: todo
- T9 - Keep the state of a Simple run in its work directory: coder
- T10 - Interrupt a Simple run on a stop or an uncompleted stage: todo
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

### Close

- task reviews | not fixed:
  - Minor | viber/skills/full-implementor/scripts/build.ts:661 | Docs | The new contract says "<work> stays, no phase is marked, what the agents changed is left in the tree", and the comment of `interruptedEvent` in lib/build-close.ts "What the agent changed stays in the tree". Untrue for a check a coder may not change: `interruptedEvent` goes through `returned` and `taskEvent` -> `coderBack`, and both call `restoreCoderChecks`, which runs `restoreToHead(ctx.git, ctx.root, exempt, written)` | In both places add the exception: a coder's change to a check it may not change is restored to HEAD, as after every coder return
