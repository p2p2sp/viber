## Checks run

Run `node --test .claude/checks/run.test.mts` once from the repository root: the project's checks on the whole repository. A failing check is a failed test, repaired and judged like any other: one failure per check and file, `<file>` the file that breaks it, the test name `check <id> in <that file>`, the error the line numbers with their messages and the check's `why:`. A check that cannot load, breaks its contract or fails its own examples: `<file>` is `.claude/checks/defs/<id>.mts`. `CHECK:`, `REASON:` and a `JUDGED` line name it by that test name.
