# Outcome: Stop a build step on the user's request

## Tasks

- T1 - Hold a stopped task coder's task at once: review
- T2 - Commit a stopped task review as unreviewed at once: todo
- T3 - Record a stopped Final test run as STOPPED: todo
- T4 - Note a stopped repair coder of the tests: todo
- T5 - Note a stopped final review and run the tests: todo
- T6 - Note a stopped final fix and commit nothing: todo
- T7 - Restore a stopped close writer's files to HEAD: todo
- T8 - Restore only a stopped extension's out: directory: todo
- T9 - Close the Simple run on a stopped stage coder: todo
- T10 - Note a stopped Simple test run or fix and go on: todo
- T11 - Restore a stopped Simple writer's files to HEAD: todo
- T12 - Restore a stopped Simple extension's out: directory: todo
- T13 - Stop a named agent on the user's word in the Full flow: done d6ead9d
- T14 - Stop a named agent on the user's word in the Simple flow: done

## Notes

### T1

- decision | a STOPPED return of a task reviewer (R16 names the coder only) | left as it was: reads as no report, like LOST

### T13

- decision | a stop naming a step that several agents run (`memory`, `rules`, `qa`, `ext.<name>`) | every running agent of that step matches and is stopped with its own call

### T14

- decision | A message naming the finalizer or the review together with a running agent (R3.2, R3.3 read with R2) | Stop nothing, as R3 states the skill stops nothing when the message names them; the named agent keeps running
- decision | How a stop line of R3 and R4 is worded (no wording in the spec) | `Nothing stopped.` for R3, `That step already finished.` for R4
- decision | A message naming a step that is neither running nor finished (no agent matches) | Treated as R3.1: `Nothing stopped.`
