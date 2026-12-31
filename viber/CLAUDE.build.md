# Full flow, tests, reviews

## Reviews

- A `Minor` alone waits for the `final-fix` coder, never in the register: a round of fix, review and tests for one comment line costs more than it proves.
- `spec:` stays a label beside `plan:` because extensions in users' repositories read it.
- An `after` test always means a review: a review of tasks with such tests found wrong behaviour their tests had missed. No reviewer orders a red run for a test that stands: it costs a round and changes nothing.
- No reviewer checks the states-a-type-cannot-hold rule: another design no more correct is never a finding.
- `final-reviewer` reports only an import against a boundary the project wrote down (else it would argue taste) and only code the build orphaned; older dead code is the `design` lens of `code-auditor`.
- No fix-test part on a repair of the final test run: its failure is that test.

## Integration gate

- When an integration test is earned stands in `references/integration-gate.md` alone; `prompts.ts` hands it to every agent that plans, writes or judges tests. Ten files restated it and drifted, the planner and its reviewer held summaries only. `prompts.test.ts` fails on a copy of its lists.
- The planner answers the gate in the clause (`| mistake: | why real:`); the plan reviewer, the coder and the task reviewer check that one claim. Rejected: the gate handed over with no answers (each agent judges anew, and a planned task forces a test), an agent deciding on integration tests after the build (no `R` or `DoD` ties its tests).
- A clause of a task of unit tests whose decision only the real dependency shows is paired `no test | <path> | integration`: a test on a mocked database proves nothing, the integration task proves it.

## Tasks

- A coder clears whatever keeps its `Verify` red, in a file of a task not at work too, and its task commits it. A build stopped whole when a widened type broke a file of a task waiting for that very task: the coder knew the one-line fix and was not allowed to make it.
- Only a file of a task at work is out of reach: two coders in one file undo each other. The wait for it counts as no failed return, once a path, so it always ends.
- An unclaimed changed file the session record does not hold is asked about only with no other coder at work: `FILES:` comes on the return, so before it another's file looks like nobody's. A recorded one is asked of every coder that may have written it: one stopped later names nothing.
- `lostLines` judges the result, so it sees a script's change, which the hook's note misses; it sees no line lost before its task was committed, none in a binary file. It names no culprit: any coder at work may have taken the lines out. Rejected: checking once no other task holds the file (the first commit takes the loss into HEAD), globs in `viber.yml` (no user knows them before the plan).
- A commit takes a shared file whole, other tasks' lines included: accepted for lists each task only adds to.

## Interrupted runs (Full and Simple)

- Rejected: reverting half-done files (the work is lost); in Full, finishing only the tasks already started.
- Accepted: a user's fix in a coder's half-done file is not told apart and enters its commit.

## Final test run

- A command of the whole repository is a gate (`build.gates`), never part of a `Verify`: two builds stopped whole on one, by a file of a later task and by an error older than the build, which no coder of one task could clear. Only the final test run tells what the build broke from what was there. Rejected: a `PROJECT.*.md` holding them (prose a planner copies again, and no agent may update it).
- Of `analysis` only errors naming a changed file count: old ones across the repository would flood every build.
- `UNKNOWN` is no `FAIL`: a coder cannot repair a run nobody could read.
- A new agent that runs tests gets `test-run.md` in its prompt.
