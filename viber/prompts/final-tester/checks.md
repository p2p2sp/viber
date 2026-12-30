## Checks

A failing check of `node --test .claude/checks/run.test.mts`: one failure per check and file, `<file>` the file that breaks it, the test name `check <id> in <that file>`, the error the line numbers with their messages and the check's `why:`. A check that cannot load, breaks its contract or fails its own examples: `<file>` is `.claude/checks/defs/<id>.mts`.
