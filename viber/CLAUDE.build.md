# Full flow, tests, reviews

## Reviews

- A `Minor` alone waits for the `final-fix` coder, never in the register: a round of fix, review and tests for one comment line costs more than it proves.
- `spec:` stays a label beside `plan:` because extensions in users' repositories read it.
- An `after` test always means a review: a review of tasks with such tests found wrong behaviour their tests had missed. No reviewer orders a red run for a test that stands: it costs a round and changes nothing.
- No reviewer checks the states-a-type-cannot-hold rule: another design no more correct is never a finding.
- `final-reviewer` reports only an import against a boundary the project wrote down (else it would argue taste) and only code the build orphaned; older dead code is the `design` lens of `code-auditor`.
- No fix-test part on a repair of the final test run: its failure is that test.

## Tasks

- An unclaimed changed file is asked about only with no other coder at work: `FILES:` comes on the return, so before it another's file looks like nobody's.
- `lostLines` judges the result, so it sees a script's change, which the hook's note misses; it sees no line lost before its task was committed, none in a binary file. It names no culprit: any coder at work may have taken the lines out. Rejected: checking once no other task holds the file (the first commit takes the loss into HEAD), globs in `viber.yml` (no user knows them before the plan).
- A commit takes a shared file whole, other tasks' lines included: accepted for lists each task only adds to.

## Supplementary phase

- Its phase is found by title, never by number: the full-planner's split renumbers phases.
- The run's phase is marked built before the problems are appended: else a supplementary build would add to the phase it just built.
- `Nit` and `pre_existing` never open it (a review always finds something, the change would never end), nor do disputed findings or judged failures.

## Final test run

- Of `analysis` only errors naming a changed file count: old ones across the repository would flood every build.
- No `:` in a test name (`final-tester` writes `-`): `build-close.ts` cuts the name there.
- `UNKNOWN` is no `FAIL`: a coder cannot repair a run nobody could read.
- A new agent that runs tests gets `test-run.md` in its prompt.
