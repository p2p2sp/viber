# Full flow: the final test run runs the whole unit and component suite

Phase P1 of 2. The run also covers the integration tests of the changed modules and tells the build's own failures from the others.

## Goal

The maintainer of viber builds another project (WorkTeam.One) with it, and its CI often fails on tests a build did not run. Of its 50 red CI runs since 2026-12-03, 35 hold a failed unit or component test, 11 fail on integration tests only and 4 on lint only; on 2026-12-17 a build's tester returned `PASS` and CI then failed on 17 unit and 2 component tests. A build must find, before it ends, the failures that only CI shows today.

## Requirements

- R1: The final test run of the Full flow runs every part of this list. [CHANGED - was: it builds the changed packages, runs each task's `Verify` command once and runs no other test command]
  - R1.1: the build of the changed packages
  - R1.2: the `Verify` commands of the tasks
  - R1.3: all unit and component tests of the project
  - R1.4: the whole integration test project of each changed module
- R2: A changed module is one in which the build changed production code and which has integration tests; a change of tests or documentation alone does not count.
- R3: The agent takes each of these commands from the project's root `CLAUDE.md` and guesses none.
  - R3.1: the command or commands of all unit and component tests, from a line of their own
  - R3.2: the command of one package's integration tests
- R4: The commands of R3.1 run no integration test and no end-to-end test.
- R5: The reference of the root `CLAUDE.md` contents has an item for the command of all unit and component tests. [CHANGED - was: no item names a command of all unit and component tests without the integration and end-to-end tests]
- R6: `/viber:setup` reports the command of R3.1 as missing when the project's `CLAUDE.md` does not name it, as it does for the targeted test and build. [CHANGED - was: it checks the targeted test and build commands only]
- R7: A failure that the changes since the start of the build cannot have caused is an old failure; the coder of the test repair judges it, and in doubt the failure is new.
- R8: A failure from a parallel session (another build or commit on the same branch while this build ran) that the files changed by this build cannot have caused is a parallel failure; in doubt it is the build's own.
- R9: A test that failed in the final test run and passes when the coder of the test repair runs it once alone, with no change to the code, is an unstable test.
- R10: A failure of each of these kinds is not repaired and does not hold the run back. [CHANGED - was: the coder leaves a failure that predates the build, the tester fails again on the same test and the result of the tests stays `FAIL`]
  - R10.1: an old failure (R7)
  - R10.2: a parallel failure (R8)
  - R10.3: an unstable test (R9)
- R11: Each failure of R10 is listed with the test's name and the reason, an unstable test as unstable, in each of these places. [CHANGED - was: no script reads the line the coder writes for a failure that predates the build, and the notes holding it are removed at the end of the run]
  - R11.1: the summary lines at the end of the run (`END`)
  - R11.2: `outcome.md`
- R12: With no failure other than those of R10 the run is clean: its phase gets ` (built)` and the pull request hint is printed where it would be for passing tests.
- R13: When the project's `CLAUDE.md` lacks one of these commands, the run runs R1.1, R1.2 and those of the new tests whose command it knows, one sentence in `END` says which command `CLAUDE.md` lacks, and this is no failure.
  - R13.1: the command of all unit and component tests
  - R13.2: the command of one package's integration tests
- R14: Integration tests that cannot start for one of these reasons are no test failure, and the other results decide whether the run is clean.
  - R14.1: Docker is off
  - R14.2: the start command is missing
  - R14.3: the start command fails
- R15: Each of these places says which integration tests did not run and why (R14).
  - R15.1: `END`
  - R15.2: `outcome.md`
- R16: After each repair round the whole list of R1 runs again.
- R17: A new failure left after the last repair round, one judged new under R19 included, leaves the run not clean, as today.
- R18: Each of these texts, where this phase makes it false for the Full flow, states the new behaviour and still says what holds for the Simple and Direct flows.
  - R18.1: the root `CLAUDE.md` of viber
  - R18.2: the README
  - R18.3: the `final-tester` agent
  - R18.4: the `task-coder` agent
  - R18.5: the `task-reviewer` agent
  - R18.6: the `plan-writer` agent
  - R18.7: the `plan-reviewer` agent
  - R18.8: the header of the build script
  - R18.9: the close step of the build script
  - R18.10: the flow diagram
- R19: When a failure first shows in the run after the last repair round, the coder of the test repair is sent once more only to judge it by R7, R8 and R9, and changes no code; with no such failure the coder is not sent.
- R20: No final test run follows the judgement of R19.

## Out of scope

- The final test run of the Simple and Direct flows (phase P2).
- Integration tests of modules that are not changed (R2): left to CI.
- Writing or proposing project rules after a test failure (user's decision).
- Any change in the WorkTeam.One repository: branches, pull requests, required CI (user's decision).
- Running a linter at the end of a build.

## Must not change

- A task runs only its own `Verify`: `task-coder` and `task-reviewer` never run a wider suite, and the plan's `Verify` is never the whole suite.
- No agent runs the end-to-end tests or the build of a whole multi-package repository.
- The tester's words `PASS`, `SKIP`, `UNKNOWN` and `STOPPED` keep their meaning and what each does to the run.
- The shared rules of running a test command hold, among them: the environment of the integration tests is started once, when it is not up, by the command the project instructions name, and is never stopped.
- There are at most 2 repair rounds.
- A run that is not clean gets no ` (built)` and ends on `/viber:intent <outcome.md>`.
- In the Simple and Direct flows `simple-coder` runs the build or typecheck and the test files of `changed:`.
- The state of a run is committed and resumed by a later plugin version: a state saved before this change still resumes.

## Decisions

- D1: The Full flow runs all unit and component tests before it ends (R1.3). This reverses the user's decision of 2026-12-09 that a build runs only the tests it touches and the full suite is left to CI.
- D2: The change is split into two phases: P1 the Full flow, P2 the Simple and Direct flows.
- D3: Integration tests run for the changed modules only (R1.4). Rejected: also the modules that directly depend on a changed one, because in CI one module takes 3 to 10 minutes.
- D4: The commands come from the project's root `CLAUDE.md` (R3). Rejected: a new key under `build:` in the project's viber configuration read by a script, because every project would have to be filled in, while WorkTeam.One already has such a line in its `CLAUDE.md`.
- D5: The coder judges whether a failure is old (R7). Rejected: running the failed tests again on the commit before the build in a separate `git worktree`, which needs the dependencies installed and compiled there and is a mechanism viber does not have. Rejected too: running the full suite at the start of every build, because it doubles the cost of each build.
- D6: An old failure is listed, not repaired (R10.1). Rejected: repairing it together with the new failures in the same rounds, because the build would change code outside its plan.
- D7: A parallel failure is treated like an old one (R10.2). Rejected: repairing it as the build's own, because two sessions could repair the same thing at once.
- D8: An unstable test is listed, not repaired (R10.3). Accepted risk: a defect visible only under load or in a certain order of tests does not hold the run back either, but is listed. Rejected: treating it as any new failure, the coder finding and removing the cause.
- D9: A command missing from `CLAUDE.md` is reported, not searched for (R13). Rejected: the agent looking for it in `package.json`, `Makefile` and CI files, because it could run the end-to-end tests or a wrong set.
- D10: Integration tests that cannot start do not decide the result (R14). Rejected: closing the run as unfinished because the changed module was not checked.
- D11: The whole list runs again after a repair round (R16). Rejected: only the commands that failed, because a failure outside them would be seen only by CI.
- D12: A failure that first shows in the run after the last repair round is still judged (R19). Rejected: counting it as new with no judgement, because one unstable test in the last run would leave a finished build as unfinished.

## Constraints

- `.ts` runs directly on Node 22.18+: `.ts` import extensions, erasable syntax only. Bash scripts target bash 3.2.
- Agent and skill texts are extremely concise: each token is paid on every run.
- A project's root `CLAUDE.md` holds at most 1000 bytes, the new item of R5 included.
- Assumed, not settled by the user: the line WorkTeam.One's `CLAUDE.md` has today (`Local full suite = unit and component tests only: <command> and <command>`) is enough for the agent as it stands.
- Assumed, not measured: the full unit and component suite fits the wait limit of one command in the shared rules of running a test command (about 60 minutes).

## Tests

The seam is the close of the build script, at unit level: its existing tests pin the final tester step, the phases at the end and the pull request hint at the end. Tests run with `node --test "tests/**/*.test.ts"` from the repository root. Agent and skill prose has no tests.

## Code

- `viber/skills/spec-implementor/scripts/lib/build-close.ts:240-246` | the close step `tests` sends `viber:final-tester` a brief with the lines `report:`, `commands:` (the file `verify-commands.md`) and `changes:` (the file `changes.md` of the paths changed since the run's base) | R1, R16
- `viber/skills/spec-implementor/scripts/lib/build-close.ts:116-139` | `commandsOf` writes `verify-commands.md`: the `Verify` command of every task, once each, as `run: <command>` with `expect: <result>` lines | R1
- `viber/skills/spec-implementor/scripts/lib/build-close.ts:343-372` | on `FAIL` a repair round opens: `viber:task-coder` at the step `test-fix` gets `fix:` (the failures), `base:` (the commit the build started from), `changes:`, `notes:` (`work/notes/test-fix.md`) and `blocked:`, its files are committed as `fix(viber): post-test repair`, then `tests` is entered again and the tester runs the whole list again; after 2 rounds a failing run gets a `tests` note, `failing after <n> repair rounds:`, with the findings in the outcome | R7, R8, R9, R10, R11, R16, R17, R19, R20
- `viber/skills/spec-implementor/scripts/lib/build-close.ts:20` | `MAX_REPAIRS`, at most 2 repair rounds | R16, R17, R19
- `viber/skills/spec-implementor/scripts/lib/build-close.ts:204` | a run is clean when every task is done and `close.tests` is `PASS`, `SKIP` or `STOPPED`; only a clean run marks its phase ` (built)` and may end on the `/viber:pr-create` hint, any other ends on `/viber:intent <outcome.md>` | R10, R12, R14, R17
- `viber/skills/spec-implementor/scripts/lib/build-close.ts:193` | `FAIL` prints `The tests fail.` in `END` | R11, R12, R13, R15, R17
- `viber/skills/spec-implementor/scripts/lib/build-close.ts:250` | states the old rule or what the final test run runs | R18
- `viber/skills/spec-implementor/scripts/lib/adapters/git.ts` | `changes`, the diff from `base:` as `git diff --name-status <base> HEAD`: it holds the commits other sessions made on the same branch while the build ran, so their failures look like the build's own | R2, R8
- `viber/skills/spec-implementor/scripts/build.ts:273-290` | the header states the old rule or what the final test run runs | R18
- `viber/agents/final-tester.md:13-18` | the tester builds once each package holding a path of `changes:`, by the targeted build command of the project's `CLAUDE.md`, else the package's own manifest, then runs each `run:` command once; "Run no other test command and never look for one."; it never fixes and never runs again a run that was read to get a pass; no command to run, or none can start: `VERDICT: SKIP`; on a failure it writes one line per failing test or build error to `report:` (a `Critical` line of kind `Test` with the file, the test name, the error in one line and the command that shows it) and returns `VERDICT: FAIL` | R1, R3, R13, R14
- `viber/agents/final-tester.md` (description, lines 11 and 15) | states the old rule or what the final test run runs | R18
- `viber/agents/task-coder.md:45` | on a test repair, "a failing test the diff from `base:` cannot have caused predates the build. Leave it", and the coder appends a `PRE-EXISTING` line with the test and the why to `notes:`; no script reads that line and the work directory holding the notes is removed at the end of the run | R7, R8, R9, R10, R11, R19
- `viber/agents/task-coder.md:34` | states the old rule or what the final test run runs | R18
- `viber/agents/task-reviewer.md:20` | states the old rule or what the final test run runs | R18
- `viber/agents/plan-writer.md:38` | states the old rule or what the final test run runs | R18
- `viber/agents/plan-reviewer.md:19` | states the old rule or what the final test run runs | R18
- `CLAUDE.md:22` | states the old rule or what the final test run runs | R18
- `CLAUDE.md:61` | states the old rule or what the final test run runs | R18
- `README.md:64` | states the old rule or what the final test run runs | R18
- `README.md:114` | states the old rule or what the final test run runs | R18
- `docs/viber-flow.svg:381` | states the old rule or what the final test run runs | R18
- `viber/references/claude-md-root.md:9-19` | the contents of a project's root `CLAUDE.md`: item 3 the targeted test, item 4 the targeted build, item 5 the integration tests (the command that starts their Docker environment and the command of the integration tests of one package), item 6 one line `CI only, or on the user's request: <the whole test suite>, <the full build>` | R3, R5
- `viber/skills/memory/scripts/lib/memory-run.ts` | `ROOT_BUDGET`, the limit of 1000 bytes of the root `CLAUDE.md` | R5
- `viber/skills/setup/SKILL.md:31-38` | the setup skill reads the items 3 and 4 of that reference and prints `CLAUDE.md: names the targeted test and build commands` or `CLAUDE.md: missing <the missing items> - run /viber:memory update .`; it never edits `CLAUDE.md` | R6
- `viber/references/test-run.md:35-38` | before a command that runs integration tests the agent starts their environment by the command the project instructions name, once, when it is not up; they name none: it starts nothing and never guesses one; the environment is never stopped | R1, R14
- `docs/adr/20261130165910-tester-unknown-verdict.md` | the decision on the tester's words and what each does to the run | R12, R14, R17
- `docs/specs/2026/2026-12-09-09-59-15_build-runs-touched-tests/spec.md` | R1 and D5 of that spec hold the decision D1 reverses | R1
- `viber/scripts/lib/final-test-run.ts` | `TEST_RUN_GOAL`, the goal of the final test run of the Simple flow | R18
- `viber/skills/implementor/SKILL.md:40` | the goal of the final test run of the Direct flow | R18
- `.claude/rules/main.md` | the rule that agent and skill texts are extremely concise | R18
- `tests/skills/spec-implementor/scripts/lib/build-close.test.ts:639` | the block `final tester` starts here | R1, R7, R8, R9, R10, R11, R13, R14, R15, R16, R17, R19, R20
- `tests/skills/spec-implementor/scripts/lib/build-close.test.ts:388-444` | the block `phases at the end` | R12, R17
- `tests/skills/spec-implementor/scripts/lib/build-close.test.ts:484-507` | the block `the pull request hint at the end` | R12, R17

## Phases

- Shared: the commands come from the project's root `CLAUDE.md`: a line of its own with the command of all unit and component tests, without integration and end-to-end tests, and the command of one package's integration tests. The agent guesses no command. Rejected: a key in `.claude/viber.yml`, because every project would have to be filled in.
- Shared: a changed module is one in which the build changed production code and which has integration tests; tests or documentation alone do not count. The integration tests of other modules are left to CI. Rejected: also the modules depending on a changed one, for their running time.
- Shared: an old failure is one the changes since the start of the build cannot have caused; the coder judges it, in doubt it is new. Rejected: proof on the base commit in a `git worktree`; a full run at the start of every build, which doubles the cost.
- Shared: a failure of a parallel session is one the files changed by this build cannot have caused; treated like an old one, in doubt it is the build's own. Rejected: repairing it, because two sessions could repair the same thing.
- Shared: an unstable test failed in the final run and passes when run once alone with no change to the code. Rejected: finding and removing its cause.
- Shared: none of the three kinds is repaired or holds the run back; each is listed with the test's name and the reason.
- Shared, out of scope: writing or proposing rules after a test failure, changes in the WorkTeam.One repository, a linter at the end of a build.
- Shared, must keep working: a single task runs only its own `Verify`; no agent runs the end-to-end tests or the build of a whole multi-package repository.

### P1 - Full tests at the end of the Full flow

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
