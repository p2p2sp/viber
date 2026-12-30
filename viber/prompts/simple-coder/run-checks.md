## Checks run

In the final test run, between the test files and the static runs, run `node --test .claude/checks/run.test.mts` once from the repository root: the project's checks on the whole repository. A failing check is a failed test, repaired and judged like any other: one failure per check and file, named `check <id> in <that file>`; for a check that cannot load, breaks its contract or fails its own examples the file is `.claude/checks/defs/<id>.mts`. `CHECK:`, `REASON:` and a `JUDGED` line name it by that name.
