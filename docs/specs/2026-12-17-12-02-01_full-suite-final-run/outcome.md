# Outcome: Full flow: the final test run runs the whole unit and component suite

## Summary

Delivered: In the Full flow the final test run now runs the build, the tasks' `Verify` commands, all unit and component tests and the integration tests of each changed module (R1 to R4, T2), with the commands taken from the root `CLAUDE.md` only. The root `CLAUDE.md` contents reference has an item for the unit and component command and `/viber:setup` reports it as missing (R5, R6, T1). A missing command is named in one `END` sentence and is no failure (R13, T3). Integration tests that could not start are listed in `END` and `outcome.md` and are no failure (R14, R15, T4). Old, parallel and unstable failures are listed with test name and reason in `END` and `outcome.md`, are not repaired, and leave the run clean (R7 to R12, T5). The whole list runs again after each repair round, and a failure first shown after the last round is only judged by the coder, with no further run (R16 to R20, T6). The texts of R18 were updated.
Not delivered: none
Spec drift: none
Next: P2 is left, the same change for the Simple and Direct flows (`/viber:intent` on this outcome). Viber's own root `CLAUDE.md` names no integration test command, so its integration item runs nothing here.

## Tasks

- T1 - Ask for the command of all unit and component tests: done 1194f63
- T2 - Run all unit and changed modules' integration tests: done cca918d
- T3 - Name in END the test command CLAUDE.md lacks: done 627a2e8
- T4 - List the integration tests that could not start: done 5679b84
- T5 - List old, parallel and unstable failures, end clean: done 75a03b6
- T6 - Judge a failure that first shows after the last repair: done a8752ab

## Notes

### T1

- decision | placement of the new item of R5 in the root contents | item 5, after the targeted build; integration tests move to 6, the CI line to 7, the traps to 8
- decision | CI line 7 named the whole test suite, which the new item contradicts (DoD.2) | it names the integration and end-to-end tests of all packages
- decision | the Commands section copies literally only the commands it names | items 5 and 7 and the Docker command are copied literally, the new unit command included
- decision | setup missing line had no names for its items, and the new one would be indistinguishable | the missing line names them: targeted test, targeted build, unit and component tests

### T2

- decision | Tests: unit, yet the rule "an integration test is written last on every task" | No integration test written: the task's Tests names unit and no DoD clause needs one.
- decision | A list item (unit and component tests, or a changed module's integration tests) whose command the root CLAUDE.md names on no line | Not run, nothing searched for (D9); its reason goes to report:, the other items run and the verdict follows them. R13 is outside this task's Covers, so the text is the minimal reading.
- decision | R3.1 needs the unit test command on a line of its own; the viber root CLAUDE.md had it inside a sentence | Split onto its own line "Unit and component tests: `node --test ...`" so the tester takes it.
- decision | Viber's root CLAUDE.md names no integration test command | The list's integration item has no command here; the tester reports nothing for it and runs the rest.

### T3

- decision | The report line the script reads | `- Missing | unit | <reason>` and `- Missing | integration | <reason>`; readFindings ignores them, build-close.ts reads them on every return of the tests step into the optional `close.missing`, deleted when the last report has none.
- decision | Where the END sentence stands | After the test-word sentences, before `Left uncommitted`: "The root CLAUDE.md names no command for <all unit and component tests and one package's integration tests>."

### T4

- decision | The report line the script reads for integration tests that cannot start | `- Not started | <module or command> | <reason>`; build-close.ts keeps the last report's lines as `<what> | <reason>` in the optional `close.notStarted`, deleted when the last report has none.
- decision | Where END and the outcome say it | END: one line `Integration tests did not run: <what> (<reason>); ...` after the CLAUDE.md-lacks sentence; outcome: `renderOutcome` adds a `- tests | integration tests did not run | <what> | <reason>` line per entry under `### Close` from the state, so a repair round never duplicates it.

### T5

- decision | The notes line the script reads for a judged failure, and how it matches a finding | `JUDGED | <test> | old|parallel|unstable | <reason>` (`judgedOf` in build-state.ts), kept as `<test> | <kind> | <reason>` in the optional `close.judged`; a finding is judged when the text of its fourth field equals `<test>` or starts with `<test>:`.
- decision | The result word of a final test run failing on judged failures only | `close.tests` becomes `PASS`: the run is clean with no change to `end()`; the judged failures are listed from `close.judged` whatever `tests` is.
- decision | Where END says it | One line `Failures not repaired: <test> (<kind>: <reason>); ...` before `Left uncommitted`; outcome: `renderOutcome` adds `- tests | not repaired | <test> | <kind> | <reason>` per entry under `### Close` from the state.

### T6

- decision | How a failure "no earlier run reported" is told | optional `close.seen` (state.json) keeps the test names (fourth field before the first `:`) of every final test run's findings; a state saved before it sees all as new.
- decision | The judging brief | step `test-judge`, id `test-judge.<n>`, `task-coder` sent with `spec:`, `fix: fix/tests-judge.md`, `base:`, `changes:`, `judge: only`, `notes: notes/test-judge.md`, `blocked:`; fails left are noted `- tests | failing after <round> repair rounds:`; a non-DONE return notes `- tests | failing, the judging coder returned <word>:`.
- decision | Existing tests changed | "a repair round ... no new field" ignores `seen`; the last-round failure test reports B in the first run so the earlier-reported path still closes by it.
- review | Critical by kind | DoD 1
- decision | Where the judged failures live across a resume (fix T6-1) | optional `close.judging` `{ unseen, failing }` set on entering `test-judge`, deleted at its return; `enter("test-judge")` rewrites `fix/tests-judge.md` from it; `left` and the non-DONE note come from `failing` (every unjudged failure of that run, not only the ones sent), the report read only under a state without the field.

## Phases

- Shared: the commands come from the project's root `CLAUDE.md`: a line of its own with the command of all unit and component tests, without integration and end-to-end tests, and the command of one package's integration tests. The agent guesses no command. Rejected: a key in `.claude/viber.yml`, because every project would have to be filled in.
- Shared: a changed module is one in which the build changed production code and which has integration tests; tests or documentation alone do not count. The integration tests of other modules are left to CI. Rejected: also the modules depending on a changed one, for their running time.
- Shared: an old failure is one the changes since the start of the build cannot have caused; the coder judges it, in doubt it is new. Rejected: proof on the base commit in a `git worktree`; a full run at the start of every build, which doubles the cost.
- Shared: a failure of a parallel session is one the files changed by this build cannot have caused; treated like an old one, in doubt it is the build's own. Rejected: repairing it, because two sessions could repair the same thing.
- Shared: an unstable test failed in the final run and passes when run once alone with no change to the code. Rejected: finding and removing its cause.
- Shared: none of the three kinds is repaired or holds the run back; each is listed with the test's name and the reason.
- Shared, out of scope: writing or proposing rules after a test failure, changes in the WorkTeam.One repository, a linter at the end of a build.
- Shared, must keep working: a single task runs only its own `Verify`; no agent runs the end-to-end tests or the build of a whole multi-package repository.

### P1 - Full tests at the end of the Full flow (built)

- The final test run runs the build of the changed packages and the tasks' `Verify` commands, as before, and all unit and component tests of the project.
- It runs the whole integration test project of each changed module.
- The reference of the root `CLAUDE.md` contents gets an item for the command of all unit and component tests.
- `/viber:setup` reports that command as missing.
- Old failures are listed in `END` and `outcome.md`; with no other failure the run is clean: ` (built)` and the pull request hint. Rejected: repairing them with the new ones, because the build would change code outside its plan.
- Failures of a parallel session work the same way.
- Unstable tests work the same way; the coder of the test repair runs a failed test once alone.
- A command missing from `CLAUDE.md`: the rest runs, one sentence in `END` says which command is missing. Rejected: the agent looking for it in manifests and CI files.
- Integration tests that cannot start are no failure: `END` and `outcome.md` say which did not run and why. Rejected: closing the run as unfinished.
- After each of at most 2 repair rounds the whole list runs again. Rejected: only the commands that failed.
- A failure that first shows in the run after the last repair round: the coder is sent once more only to judge it, changing no code; an old one, one of a parallel session or an unstable test does not hold the run back, a new one does. Rejected: counting it as new with no judgement.
- Must keep working: the meaning of `PASS`, `SKIP`, `UNKNOWN` and `STOPPED`; the Simple and Direct flows as they are until P2.

### P2 - The same in the Simple and Direct flows

- Simple flow: the same `simple-coder` runs the build, the changed test files, all unit and component tests and the integration tests of the changed modules, after the fix of the review's findings too. Rejected: a separate `final-tester` and a separate repair coder as in the Full flow, a much larger change of both flows' scripts.
- Direct flow: the same list in its final test run.
- At most 2 repair rounds, the whole list again after each.
- A new failure left: the coder returns `BLOCKED` and today's path follows, one more try, then the run closes as unfinished.
- Old failures, unstable tests, integration tests that did not run and commands missing from `CLAUDE.md` are listed in the summary at the end, and in the Simple flow in `outcome.md` too (the Direct flow writes none).
