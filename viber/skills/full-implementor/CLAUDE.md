# full-implementor

## Relay (`SKILL.md`)

- The harness may return an agent whose background command still runs, then return it again. Reporting that interim return as `LOST` puts a second coder in the same tree, a second time interrupts the run.
- The skill never messages a running agent: every correction is a new dispatch printed by the script.

## Whose change is it

- A glob of `Files` attributes nothing alone, nor do the literal `Files` of a skipped task: the user's parallel edit would enter the commit.
- Fix coders and writers count only record entries after their mark: the user's later edit of a file a task coder wrote would be committed, or restored to HEAD.
- Keep the commit `files the tasks left`: without it conflict paths and files no coder reported stay uncommitted.
- An interrupted run commits what its done tasks left, never the half-done work of the others. A stopped coder returns no `FILES:`, so an unreported file is settled when a coder returns `DONE`, before the next dispatch: kept as that task's, or asked for when another coder may have written it. `Files` of a task no longer at work explain nothing written after it: what it left is in its `claimed`.
- The abandon commit takes no code, no other file of the agents and no dirty `qa.md`: they are half-done work the user keeps. It takes the rest of the phase directory, the phases file, the mockup and the moves of an end cut off.
- A file nobody claims leaves the run clean: else any parallel edit keeps the phase unbuilt.
- The record id stays out of `state.json`, which rides in every commit.

## Final test run

- `Verify` of `Tests: none` tasks runs too: a typecheck or grep catches a later task's regression.
- `expect:` lines exist because `grep -c` expecting 0 exits 1 and was read as a failure.
- A coder judges old failures, in doubt new. Rejected: a base `git worktree` (needs dependencies installed), a full suite at start (doubles the cost).
- Old failures are not repaired: that changes code outside the plan. Parallel ones neither: two sessions could repair the same thing.
- `test-judge` exists so one unstable test in the last run does not enter the supplementary phase.
- A stopped tester is `STOPPED`, not `SKIP`: `facts.md` would read as if there were no tests.

## Writers

- Memory sections count toward the growth limit, else facts move there to pass it.
- A second overrun is restored, not left: the next build would start on a dirty tree.
- `rules-writer` empties a file and the script deletes it: with Bash the agent could reach outside its directory.

## Change together (no test reads the prompts)

- `<test>:` opening the fourth field of a failure (`testOf`, `isJudged`): `final-tester`, `task-coder`.
- `WAIT |` (`waitsFor`), `busy:`: `task-coder`.
- `JUDGED |` (`judgedIn`): `task-coder`, `simple-coder`. `DECISION |` (`decisionsOf`): `task-coder`, `memory-writer`.
- `run:`, `expect:`, `- Not started |`: `final-tester`. `W` lines, `take off:`: `memory-writer`, `rules-writer`.
- `## Summary`: `finalizer`. The next interview reads problems from the supplementary phase (`close.problems`), not from outcome notes: a new way to leave a problem is recorded there too.
- Id prefixes of the close dispatches: `STOPPABLE` (`scripts/lib/step-subjects.ts`), `KEPT` (`scripts/lib/stop.ts`).
- The hint sentence of `build-hint.ts`: the `SKILL.md` of the three implementor skills.
