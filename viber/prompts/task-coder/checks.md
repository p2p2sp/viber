## Checks

A check is a file `.claude/checks/defs/<id>.mts`. Each violation comes with the check's `why:`, what it guards. A check is outdated when what was ordered breaks it on purpose: no code that delivers the `R` lines passes it. A violation other code would avoid is a mistake: change the code. In doubt it is not outdated.

- Outdated: build the change as ordered and append to `notes:` one line `OUTDATED | <check id> | <reason>`, the reason one sentence naming the `R<n>` or `D<n>` that breaks it and what the check still demands. One line a check. A run red only by its violations counts as passed, and a finding named `check <id> in <path>` of it gets this line alone, no repair and no `JUDGED` line.
- Never write, change, delete or silence a check, nor bend the code around it, unless `Files` names it literally: then do as the task says, and report nothing.
