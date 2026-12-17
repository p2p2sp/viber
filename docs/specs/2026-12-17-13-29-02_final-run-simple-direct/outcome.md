# Outcome: The same final test run in the Simple and Direct flows

## Summary

Delivered: the Simple flow (R1.1, R1.2) and the Direct flow (R1.3) now end on the Full flow's whole test list (R1 to R13): the build of the changed packages, all unit and component tests, the integration tests of each changed module and the changed test files only where nothing else covers them, with at most 2 repair rounds per try (R7 to R9), and old, parallel and unstable failures left unrepaired (R10, R11). The Simple flow prints the three Full-flow `END` sentences and writes them to `outcome.md` (R14, R15, R17 to R19). The Direct flow's coder returns the same lists and the implementor skill relays them to the user (R16). Every text that stated the old scope now states one common sentence (R20, R21).
Not delivered: none
Spec drift: none
Next: the two Minor findings of the final review stand. In `CLAUDE.md:52` the change-together list of `final-test-run.ts` omits `build-close.ts`, which now imports it too, and the literal copy of the goal in `viber/skills/implementor/SKILL.md:40`. The ADR `docs/adr/20261217133304-simple-coder-runs-final-tests.md:5` says the Simple flow's script stays as it is, but it now sends `base:`, `before:` and `report:` and reads the report file.

## Tasks

- T1 - Share the Full flow's final-test parsers and sentences: done 6e618ce
- T2 - Run the whole test list at the end of Simple and Direct: done 0a4c923
- T3 - List the final test run's results in the Simple flow: done b5f5744
- T4 - Tell the Direct flow's user the final test run's results: done 916c67c
- T5 - State one test scope for all three flows in every text: done b57b2a1

## Notes

### T1

- decision | where the missing-command table (kind and END name) lives | moved to final-test-run.ts as MISSING_COMMANDS, so resultSentences owns all three sentences; build-close.ts imports it for missingOf

### T2

- decision | where `before:` lives for the Simple flow | the script writes <dir>/before.md (state.before, a path a line) on `start`; `base:` is state.base
- decision | `base:` in the Direct flow | none: direct.sh keeps no base and must not change (Must not change), so the coder judges parallel by DoD.7's no-`base:` rule; `before:` is the Direct state.json (its `before` list)
- decision | order of the new labels | `base:` then `before:` after `goal:` in the tests and fix dispatches

### T3

- decision | where the report file lives and how it is named | <dir>/report/<dispatch id>.md, one per tests or fix dispatch, `report:` last in the body after `before:`
- decision | which entry of a test judged in several runs is kept | the first (earlier) one
- decision | how the missing commands reach the outcome, the Full flow having no line for them | `- tests | no command in the root CLAUDE.md | <what>` per kind, before the Full flow's two line forms
- decision | where the three END sentences stand | right after the `The final test run is done` line (or where it would stand), before the review lines

### T4

- decision | where the Direct flow's whole-list coder returns its three lists | its return block, in the report file's line forms and from the same runs (D6: no file, no script reads them)
- decision | which failures count as not repaired in the Direct lists | the JUDGED lines of both tries, as the Simple flow's END does; a failure a BLOCKED return left failing stays in its REASON, which step 3 already relays
- decision | wording of the three lists in the Direct flow | the Contracts' END sentences, rendered in the conversation's language, one sentence per list

### T5

- decision | The old scope named the Full flow's Verify commands and the Simple and Direct flows' test files, and R21's sentence names neither | The sentence stands alone in each agent and reference text, word for word; the Verify commands stay in the root CLAUDE.md line on the Full flow's close

### Close

- final review | Minor | CLAUDE.md:52 | The change-together list of `final-test-run.ts` names "the files that import it (`build-list.ts`, `simple-list.ts`, `simple-run.ts`, `simple-report.ts`)", but `viber/skills/spec-implementor/scripts/lib/build-close.ts:10` now imports it too (`import { MISSING_COMMANDS, resultSentences } from "../../../../scripts/lib/final-test-run.ts";`), and the goal's literal copy in `viber/skills/implementor/SKILL.md:40` is not named either.
- final review | Minor | docs/adr/20261217133304-simple-coder-runs-final-tests.md:5 | The record says "both flows already send it the final test run as one step and their scripts stay as they are", but the Simple flow's script changed: `simple-run.ts` now sends `base:`, `before:` and `report:` and reads the report file on every return (`applyReport(listsOf(state), ctx.fs.readText(reportFile(ctx, id)))`).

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

### P2 - The same in the Simple and Direct flows (built)

- Simple flow: the same `simple-coder` runs the build, the changed test files, all unit and component tests and the integration tests of the changed modules, after the fix of the review's findings too. Rejected: a separate `final-tester` and a separate repair coder as in the Full flow, a much larger change of both flows' scripts.
- Direct flow: the same list in its final test run.
- At most 2 repair rounds, the whole list again after each.
- A new failure left: the coder returns `BLOCKED` and today's path follows, one more try, then the run closes as unfinished.
- Old failures, unstable tests, integration tests that did not run and commands missing from `CLAUDE.md` are listed in the summary at the end, and in the Simple flow in `outcome.md` too (the Direct flow writes none).
