# The same final test run in the Simple and Direct flows

Phase P2 of the full-suite final run: the Simple and Direct flows end on the list of tests the Full flow already runs.

## Goal

A user who builds through the Simple flow (short plan) or the Direct flow ("Build now") gets a final test run that covers only the changed packages' build and the test files the change touched. A unit, component or integration test the change breaks elsewhere is found only in CI. The Full flow already runs the whole list since commits 1194f63a to a8752abf, so the three flows give different assurance at their end.

## Requirements

- R1: The same `simple-coder` runs the whole list: the build or typecheck of the packages holding the files of `changed:`, all unit and component tests of the project, the integration tests of each changed module (R2), and the changed test files of R4. [CHANGED - was: the build or typecheck of the packages holding the files of `changed:` once, then the test files present in `changed:` once, and the fix of what the change broke]
  - R1.1: the final test run of the Simple flow
  - R1.2: the end of the fix of the review's findings in the Simple flow
  - R1.3: the final test run of the Direct flow
- R2: A changed module is one in which the build changed production code and which has integration tests; changed tests or documentation alone do not count.
- R3: The command of all unit and component tests and the command of one package's integration tests come only from the project's root `CLAUDE.md`; the coder guesses none.
- R4: A changed test file runs on its own only when the rest of the list does not cover it.
  - R4.1: an integration test of a module with no production code change
  - R4.2: a unit or component test when the root `CLAUDE.md` names no command of the whole suite
- R5: An end-to-end test file is never run, one named in `changed:` included. [CHANGED - was: the coder's rule does not exclude an end-to-end test file of `changed:`]
- R6: All unit and component tests run always, also when `changed:` holds no production code and no test, documentation only included; the coder does not judge whether a change deserves tests. [CHANGED - was: with no test file in `changed:` the coder runs no test and returns `DONE`]
- R7: One try has at most 2 repair rounds, and the whole list runs again after each.
- R8: Each try of a step (the first dispatch and the one after a `BLOCKED`) has its own 2 rounds: one try is at most 3 runs of the whole list, one step at most 6. The step fixing the review's findings counts its rounds from zero.
- R9: When a new failure is left after the last round of a try, the coder returns `BLOCKED`: one more try follows, then the run closes as unfinished.
- R10: A failure of one of these kinds is not repaired and never holds the run back.
  - R10.1: old: the changes since the start of the build cannot have caused it; a failure caused by changes lying uncommitted in the tree before the start is old too
  - R10.2: parallel: caused by a commit of another session made after the start of the build, or by an uncommitted file outside `changed:` that was not among the changes before the start
  - R10.3: unstable: the failed test, run once alone with no change to the code, passes
- R11: A failure is new when the coder is in doubt about its kind.
- R12: A command missing from the root `CLAUDE.md` is no failure: the rest of the list runs.
- R13: Integration tests that cannot start are no failure: the rest of the list runs.
- R14: The summary at the end lists the missing commands, the integration tests that did not run with the reason, and the failures not repaired with the test's name, the kind and the reason.
- R15: In the Simple flow the coder writes the results of R14 to a file; the script prints them in `END` in the same three sentences as the Full flow (see Contracts) and writes them to `outcome.md`.
- R16: In the Direct flow the coder gives the same lines in its return and the implementor skill passes them to the user in the conversation's language; this flow writes no `outcome.md`.
- R17: The missing commands and the integration tests that did not run come from the last run of the list.
- R18: The failures not repaired come from all runs of the list, each failure listed once.
  - R18.1: both tries of a step
  - R18.2: in the Simple flow, the final test run and the fix of the review's findings
- R19: The lists of R14 are shown, in every place R15 and R16 name, whenever the final test run took place at least once, as far as the coder wrote them.
  - R19.1: after a finished build
  - R19.2: after two `BLOCKED`
  - R19.3: after the user stopped the run
- R20: Every text that states the old scope says what the run now does, changed together with the code. [CHANGED - was: only the test files of `changed:` run]
  - R20.1: the goal of the final test run and its `END` sentences, shared by the flows
  - R20.2: the `plan-writer` agent
  - R20.3: the `plan-reviewer` agent
  - R20.4: the `spec-writer` agent
  - R20.5: the `task-coder` agent
  - R20.6: the `task-reviewer` agent
  - R20.7: the `simple-coder` agent, its description and its rule for this goal
  - R20.8: the intent skill's reference on parts
  - R20.9: the implementor skill
  - R20.10: the README
  - R20.11: the root `CLAUDE.md` of this repository: the line on the tests of the flows and the Simple and Direct flow bullets
  - R20.12: the contract header of the Simple flow's script
  - R20.13: the tests asserting the old texts
- R21: One common sentence states the scope of the tests of all three flows; it leaves the end-to-end tests and the integration tests of unchanged modules to CI.

## Out of scope

- A separate `final-tester` and a separate repair coder in the Simple and Direct flows (D1).

## Must not change

- The behaviour of the Full flow; only its texts named in R20 change.
- The coder of a single stage, in both flows, runs only the build or typecheck of its packages and the test files it touches.
- A run stopped at an earlier stage runs no final test run and has no lists.
- An unread run: a second unread run of one command, or a run stopped after its fifth wait, returns `BLOCKED`, one more try follows, then the run closes as unfinished (D10).
- The Direct flow's script has nothing to do with test results; its calls stay as they are in that respect.
- The close of both flows: the pull request hint and ` (built)` follow the same rules, and the results of R14 do not hold them back. A `STOPPED` final test run or fix in the Simple flow still lets the run go on.
- No agent runs the build of a whole repository of several packages.

## Decisions

- D1: The same `simple-coder` runs the list and repairs (R1). Rejected: a separate `final-tester` and a separate repair coder as in the Full flow, a much larger change of both flows' scripts.
- D2: Changed test files run on their own only where R4 says so. Rejected: first all changed test files on their own, then the whole list; those tests would run twice.
- D3: The whole suite runs for every change (R6); the cost, that a small Direct change waits for it, is accepted. Rejected: only the build when every path of `changed:` is documentation; in a repository like viber the `.md` files are the product.
- D4: The repair rounds are counted per try (R8). Rejected: 2 rounds in all for a step, the second try getting only those the first left.
- D5: A parallel failure covers another session's uncommitted files too (R10.2). Rejected: the Full flow's definition as it is, commits only; the coder would repair a failure of another session's uncommitted changes.
- D6: In the Direct flow the results travel in the coder's return (R16). Rejected: the coder writes a file that the flow's script reads and prints in `END`; it would give that script a new responsibility.
- D7: The failures not repaired are gathered from all runs (R18), the other two lists from the last one (R17). Rejected: everything from the last run only; an unstable test that passed the second time would vanish from the summary.
- D8: The lists do not depend on how the run ended (R19). Rejected: only after a finished build.
- D9: All texts of R20 change in this change. Rejected: only the code, `simple-coder` and the two skills now, the other texts apart; agents and documentation would state what is false until then.
- D10: An unread run keeps its second try; the cost, up to about two hours for a command that never ends, is accepted. Rejected: closing the run at once with no second try, which needs a new word in the coder's return and in the scripts.

## Contracts

The three `END` sentences of the Full flow, printed by the Simple flow too (R15), whether the run is clean or not:

```
The root CLAUDE.md names no command for <all unit and component tests and one package's integration tests>.
Integration tests did not run: <what> (<reason>); ....
Failures not repaired: <test> (<kind>: <reason>); ....
```

## Tests

The highest seam is the Simple flow's script: its dispatch texts, its `END` sentences and the `outcome.md` it writes. Beside it stand the Full flow's parsers and sentences and the Direct flow's script. All are covered by the unit and component tests, run with `node --test "tests/**/*.test.ts"` from the repository root. Agent and skill texts have no automated test.

## Code

- `docs/specs/2026/2026-12-17-12-02-01_full-suite-final-run/outcome.md` | the outcome this change starts from, phase P2 "The same in the Simple and Direct flows"; it names no issue | R1
- `docs/specs/2026/2026-12-17-12-02-01_full-suite-final-run/spec.md` | the Full flow's spec | R1
- `viber/scripts/lib/final-test-run.ts:14` | `TEST_RUN_GOAL`, the goal with the old scope | R1, R20
- `viber/scripts/lib/final-test-run.ts:17` | `TESTS_DONE`: "The final test run is done: the test files the change touched ran once and what the change broke was fixed." | R20
- `viber/scripts/lib/final-test-run.ts:20` | `FIXED_AND_RAN`, the `END` sentence after the fix of the findings | R20
- `viber/skills/simple-implementor/scripts/lib/simple-run.ts:24-25` | `TESTS_GOAL` and `FIX_GOAL` ("fix every finding except the nit ones, then <TEST_RUN_GOAL>"), both made of `TEST_RUN_GOAL` | R1
- `viber/skills/simple-implementor/scripts/lib/simple-run.ts:27` | `MAX_TRIES = 2`: a coder return that is no `DONE` sends the same step once more to a new coder, which reads the first one's reason in the `blocked:` file; a second one closes the run as unfinished | R8, R9
- `viber/skills/simple-implementor/scripts/lib/simple-run.ts:86-112` | `send`: gives the steps `tests` and `fix` the lines `changed:`, `blocked:`, `deviations:`, `goal:` (and `mockup:`, `findings:` for the fix), neither the commit the run started from nor the files that differed from HEAD before it | R10, R15
- `viber/skills/simple-implementor/scripts/lib/simple-run.ts:122-135` | `summary`: prints `TESTS_DONE` and `FIXED_AND_RAN` in `END` | R15, R19, R20
- `viber/skills/simple-implementor/scripts/lib/simple-run.ts:194` | `renderOutcome`: writes `## Stages`, `## Unfinished`, `## Notes` (the stop lines) and `## Phases`, no test result | R15, R19
- `viber/skills/simple-implementor/scripts/lib/simple-run.ts:209` | `writeOutcome`: writes the outcome after the last code-changing step; the file already imports from the spec-implementor's `lib/` | R15
- `viber/skills/simple-implementor/scripts/lib/simple-run.ts:606` | `fail`, the close after a second failed try | R9, R19
- `viber/skills/simple-implementor/scripts/lib/simple-run.ts:632` | `event`, the handling of a coder's return | R9, R19
- `viber/skills/simple-implementor/scripts/lib/simple-state.ts:20-22` | the state with `base` (the commit the run started from) and `before` (the files that differed from HEAD) | R10
- `viber/skills/simple-implementor/scripts/simple.ts:200` | contract header, a text with the old scope | R20
- `viber/skills/simple-implementor/scripts/simple.ts:207` | contract header, a text with the old scope | R20
- `viber/skills/simple-implementor/scripts/simple.ts:271` | contract header, a text with the old scope | R20
- `viber/skills/implementor/SKILL.md:40` | step 1 of Finish: the same goal as its own literal text; `BLOCKED` twice goes on to `direct.sh done` with `BLOCKED` | R1, R9, R20
- `viber/skills/implementor/SKILL.md` | Stages step 3: the second try, as in the Simple flow; Finish step 3: the summary to the user, written from the coders' returns alone | R9, R16, R19
- `viber/skills/implementor/scripts/lib/direct-run.ts` | the Direct flow's script: knows nothing of test results, `done` takes `<FILES> [BLOCKED] [<issue>...]`; nothing is committed before the end (`done`, then one `viber:commit` call); `start` keeps the files that differed from HEAD as `before` in `.temp/viber/<session-id>/direct/state.json`, prints `STARTED` and succeeds outside a git repository with a commit too | R10, R16
- `viber/agents/simple-coder.md:3` | the agent's description, with the old scope | R20
- `viber/agents/simple-coder.md:26` | the rule for this goal: the build or typecheck once, the test files present in `changed:` once, "Never the full test suite" | R1, R4, R5, R6, R7, R10, R20
- `viber/agents/simple-coder.md` | returns only the lines `STATUS:`, `FILES:`, `CHECK:`, `DEVIATION:`, `REASON:`; the simple-implementor skill passes on only the word and the `FILES:` value ("Pass nothing else of a return"); nothing in either flow writes or reads missing commands, integration tests not started or judged failures | R14, R15, R16
- `viber/agents/final-tester.md:16-20` | the Full flow's list, its definition of a changed module and the lines `- Missing | unit|integration | <reason>` and `- Not started | <module or command> | <reason>` | R1, R2, R12, R13, R14
- `viber/agents/task-coder.md` | section Fix: the Full flow's judging rules (old, parallel, unstable), a failure being parallel only when a commit of another session since the base caused it, and the line `JUDGED | <test> | old|parallel|unstable | <reason>` | R10, R11, R14
- `viber/agents/task-coder.md:35` | a text with the old scope | R20, R21
- `viber/agents/plan-writer.md:38` | a text with the old scope | R20, R21
- `viber/agents/plan-reviewer.md:19` | a text with the old scope | R20, R21
- `viber/agents/spec-writer.md:39` | a text with the old scope | R20, R21
- `viber/agents/task-reviewer.md:20` | a text with the old scope | R20, R21
- `viber/skills/intent/references/parts.md:5` | a text with the old scope | R20, R21
- `README.md:114` | a text with the old scope | R20, R21
- `CLAUDE.md:24` | the line on the tests of the flows, with the old scope; the Simple and Direct flow bullets of the same file state it too | R20, R21
- `viber/skills/spec-implementor/scripts/lib/build-close.ts:25-34` | `missingOf` and `notStartedOf`, the Full flow's parsers, pure and not exported | R14, R15
- `viber/skills/spec-implementor/scripts/lib/build-close.ts:220-225` | makes the Full flow's three `END` sentences | R15
- `viber/skills/spec-implementor/scripts/lib/build-close.ts:394-401` | the Full flow takes the missing commands and the integration tests not started from the last run's report, the judged failures from every round, each once (also at `:454` and `:469`) | R17, R18
- `viber/skills/spec-implementor/scripts/lib/build-state.ts:176` | `judgedOf`, exported, reads a notes file through the build's `Ctx` | R14, R15
- `viber/skills/spec-implementor/scripts/lib/build-state.ts:190` | the Full flow's outcome lines `- tests | integration tests did not run | <what> | <reason>` and `- tests | not repaired | <test> | <kind> | <reason>` | R15
- `viber/references/test-run.md` | the rules that bind `simple-coder` for every test or build command, the start of the integration tests' environment and the reasons they cannot start included; names no flow and no list | R1, R13
- `viber/references/claude-md-root.md` | items 5 and 6 already name the command of all unit and component tests and the command of one package's integration tests; `/viber:setup` already reports the missing one | R3, R12
- `docs/adr/20261217123620-test-commands-from-claude-md.md` | the decision record with the same rule for the Full flow; no record under `docs/adr/` contradicts the change | R3
- `docs/adr/20261217123620-coder-judges-old-failures.md` | the decision record with the same rule for the Full flow | R10, R11
- `tests/skills/simple-implementor/scripts/lib/simple-run.test.ts:195-205` | asserts the dispatch texts | R1, R20
- `tests/skills/simple-implementor/scripts/lib/simple-run.test.ts:235` | asserts an `END` sentence | R15, R20
- `tests/skills/simple-implementor/scripts/lib/simple-run.test.ts:453` | asserts an `END` sentence | R15, R20
- `tests/skills/simple-implementor/scripts/lib/simple-writers.test.ts:252` | a test of the Simple flow's script | R20
- `tests/skills/spec-implementor/scripts/lib/build-close.test.ts` | tests of the Full flow's parsers and sentences | R15
- `tests/skills/implementor/scripts/lib/direct-run.test.ts` | tests of the Direct flow's script | R16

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
