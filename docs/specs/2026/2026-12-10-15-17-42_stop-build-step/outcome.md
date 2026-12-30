# Outcome: Stop a build step on the user's request

## Summary

Delivered: a user can stop a running step of a Full or Simple build by writing to the main session, and the later steps still run (R1-R20). Both build skills hold `TaskStop` and stop each running agent the message names, making its call with the return word `STOPPED` (R1, R2). A message naming no running agent, the finalizer or the review stops nothing and the skill writes one line (R3), and a stop seen after the return was handled does nothing (R4, R5). Full flow: a stopped Final test run is stored as `tests: STOPPED` and counts as clean (R7-R9). A stopped repair coder, final review or final fix gets its note and the close goes on (R10-R12). A stopped close writer has its paths restored to HEAD, and the other writers and the extensions go on (R13, R14). A stopped extension has only its `out:` directory restored or removed (R15). A stopped task coder holds its task at once, and a stopped task reviewer commits its task as `unreviewed` (R16, R17). Simple flow: a stopped stage coder closes the run with `## Unfinished` (R18). A stopped test run, fix, writer or extension gets its note, with the same restores, and the next step follows (R19, R20). Each stop is recorded in the outcome's `## Notes` (R6). Tests: PASS, 14 of 14 tasks done.
Not delivered: none
Spec drift: none
Next: three Minor findings are left standing. (1) `tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts:46` (T1): the test of the first `BLOCKED` retry proves no clause of the task. (2) `tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts:115` (T2): the "stop return for an id the task does not await" test repeats an existing guard. (3) `CLAUDE.md:30` still says a run closed in full has its tests `PASS` or `SKIP`, and since R8 `STOPPED` counts too. The final review's Critical fix (`simple-run.ts:584`, the Final test run list entry staying pending after a stop) was made and not reviewed again.

## Tasks

- T1 - Hold a stopped task coder's task at once: done 0be12e0
- T2 - Commit a stopped task review as unreviewed at once: done 80f659a
- T3 - Record a stopped Final test run as STOPPED: done f3d2df4
- T4 - Note a stopped repair coder of the tests: done da02378
- T5 - Note a stopped final review and run the tests: done b4afcf5
- T6 - Note a stopped final fix and commit nothing: done 57a4a1f
- T7 - Restore a stopped close writer's files to HEAD: done f846094
- T8 - Restore only a stopped extension's out: directory: done 9dccabe
- T9 - Close the Simple run on a stopped stage coder: done 946adce
- T10 - Note a stopped Simple test run or fix and go on: done fa45726
- T11 - Restore a stopped Simple writer's files to HEAD: done a3ab435
- T12 - Restore a stopped Simple extension's out: directory: done 5ff1088
- T13 - Stop a named agent on the user's word in the Full flow: done d6ead9d
- T14 - Stop a named agent on the user's word in the Simple flow: done fa0c4c7

## Notes

### T1

- decision | a STOPPED return of a task reviewer (R16 names the coder only) | left as it was: reads as no report, like LOST
- Minor | tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts:46 | Leftover: the test "a coder returning BLOCKED the first time is still sent once more" proves no DoD clause of T1 (it checks the existing BLOCKED retry, which passed in the red log before the code)

### T2

- decision | a stopped reviewer where a report with findings already exists (R17 says committed at once) | STOPPED is checked before the report is read: committed unreviewed, the report ignored
- Minor | tests/skills/spec-implementor/scripts/lib/build-tasks.test.ts:115 | Test proves no DoD clause: "a stop return for an id the task does not await changes nothing" asserts the pre-existing guard of `taskEvent` (`if (task === undefined || runOf(ctx, num).open !== id) return;`, build-tasks.ts:283), already proven by the same-named test at line 60, and passes in the red log before the code.

### T7

- decision | Whether a stopped memory or rules writer's suggestion or rules notes file still reaches the outcome | No: a stopped writer returned nothing, so only the stop line is noted
- decision | A failed restore of a stopped writer's paths | Noted as `- <name> | restore to HEAD failed, the files are left in the tree`, as for an overrun

### T8

- decision | how to restore or remove the out directory | one git.restore call on the repo-relative path <work>/ext/<name>: the adapter restores tracked files from HEAD and removes untracked ones

### T9

- decision | The wording of the stopped stage's `## Unfinished` lines (none in the spec) | `Stage <n> was stopped by the user.` then `Stopped by the user.`, the blocked file is not read
- decision | A `STOPPED` of the tests or fix coder, which R18 does not name | read as `BLOCKED` is (a second try), left to the tasks that cover those steps

### T10

- decision | The Simple outcome had no `## Notes` section | `renderOutcome` takes the stop lines (new optional `stops` of `simple-state.ts`) and prints `## Notes` after `## Unfinished`; only stop lines go there, the writers' and extensions' END notes stay END-only. T11 and T12 push their stop lines to `state.stops` too; a stop after the outcome was written (an extension's) must edit the written file.
- decision | How the next step learns the test run or fix was stopped | `advance` sets `tested`/`fixed` false when `state.stops` holds the line, so END prints no `TESTS_DONE` and says `The findings were not fixed.`

### T11

- decision | What a stopped writer's returned FILES and notes file do | They are not read: the writer's paths are taken from the tree (`writtenBy`) and restored through the new `restoreWriter`, shared with the second-overrun restore; a stopped writer's `suggest.md`/`rules.md` lines are left out of END.
- decision | Where the writers' stop line goes | `state.stops` (the outcome's `## Notes`, written once before the first extension or the finalizer, after both writers returned) and `state.notes` (END), like T10's lines.

### T12

- decision | How a stopped extension's line reaches the outcome already written before it was sent | `addNote` (exported from `simple-run.ts`) adds the line to the existing `## Notes` section, or makes the section before `## Phases` (else at the end); the line is also pushed to `state.notes` (END) and `state.stops`.
- decision | What "restored or removed" means for the out: directory | It is under the git-ignored .temp and the extension creates it, so the whole `<dir>/ext/<name>` is removed; the files it reported stay in the tree, uncommitted (never in `state.written`).

### T13

- decision | a stop naming a step that several agents run (`memory`, `rules`, `qa`, `ext.<name>`) | every running agent of that step matches and is stopped with its own call

### T14

- decision | A message naming the finalizer or the review together with a running agent (R3.2, R3.3 read with R2) | Stop nothing, as R3 states the skill stops nothing when the message names them; the named agent keeps running
- decision | How a stop line of R3 and R4 is worded (no wording in the spec) | `Nothing stopped.` for R3, `That step already finished.` for R4
- decision | A message naming a step that is neither running nor finished (no agent matches) | Treated as R3.1: `Nothing stopped.`

### Close

- final review | Minor | CLAUDE.md:30 | Stale: the "A split change" line still says a Full-flow run closed in full has "its tests `PASS` or `SKIP`". Since T3 (R8, build-close.ts:187), `STOPPED` also counts as clean.
- final review | fixed, not reviewed again:
  - Critical | viber/skills/simple-implementor/scripts/lib/simple-run.ts:584 | Bug | T10 changed what `state.tested` means: it is now false after a stopped Final test run, but `listOf` still reads it as "the test run's list entry is completed". After a stop the run moves on to the review, and the next call prints `TASKS` with `pending | Final test run`. That entry then stays pending for the rest of the run, although the step is over | Keep the list entry and the END sentence apart: mark the entry completed once the step is past `tests` (for example `state.tested || (state.stops ?? []).includes(TESTS_STOP)`, or add a field of its own), and keep `tested` for the `TESTS_DONE` sentence only
      simple-run.ts:584  `state.tested = !(state.stops ?? []).includes(TESTS_STOP);`
      simple-list.ts:31  `out.push(line(state.tested, state.step === "tests", TESTS), ...`
- decision | when a stopped Final test run's list entry reads completed | once the step is left (`state.step !== "tests"` and `stops` holds `TESTS_STOP`), so it stays in_progress through its own commit; `TESTS_STOP` moved to `simple-list.ts` and imported by `simple-run.ts`, `tested` still means a run that returned DONE
