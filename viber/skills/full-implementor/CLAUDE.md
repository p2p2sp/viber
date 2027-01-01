# full-implementor

## Relay (`SKILL.md`)

- The harness may return an agent whose background command still runs, then return it again. Reporting that interim return as `LOST` puts a second coder in the same tree.

## Final test run

- `Verify` of `Tests: none` tasks runs too: a typecheck or grep catches a later task's regression.
- `expect:` lines exist because `grep -c` expecting 0 exits 1 and was read as a failure.
- Rejected for telling old failures: a base `git worktree` (needs dependencies installed), a full suite at start (doubles the cost).
- Old failures are not repaired: that changes code outside the plan. Parallel ones neither: two sessions could repair the same thing.
- `test-judge` exists so one unstable test in the last run does not enter the supplementary phase.
- A stopped tester is `STOPPED`, not `SKIP`: `facts.md` would read as if there were no tests.

## Findings log

- The step is `log`, its dispatch ids `memory.<n>`: the step `memory` and a `memory.<n>` awaited in any other step are those of a state saved by an older version (`isRetired`).
- It runs after the last extension and before the finalizer. `close.log` absent once it is over: no return of the writer was judged.
- An error, a stop or a second loss of the writer leads to the finalizer and is no entry of `close.problems`: a build never fails on its log.
- The log file is the build's own (`buildOwn`): only the `close` commit takes it, and `END` has a line for one git ignores.

## Change together (no test reads the prompts)

- `<test>:` opening the fourth field of a failure (`testOf`, `isJudged`): `final-tester`, `task-coder`.
- `WAIT |` (`waitsFor`), `busy:`: `task-coder`.
- `JUDGED |` (`judgedIn`): `task-coder`, `simple-coder`. `DECISION |` (`decisionsOf`): `task-coder`.
- `CAUSE |`, `TRAP |`, `INSTRUCTION |` (`reportedIn`, `scripts/lib/log-candidates.ts`): `task-coder`, `simple-coder`.
- `run:`, `expect:`, `- Not started |`: `final-tester`.
- `## Summary`: `finalizer`. The next interview reads problems from the supplementary phase (`close.problems`), not from outcome notes: a new way to leave a problem is recorded there too.
- Id prefixes of the close dispatches: `STOPPABLE` (`scripts/lib/step-subjects.ts`), `KEPT` (`scripts/lib/stop.ts`).
- The hint sentence of `build-hint.ts`: the `SKILL.md` of the three implementor skills.
