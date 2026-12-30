## Checks

A check is a file `.claude/checks/defs/<id>.mts`. Each violation comes with the check's `why:`, what it guards: never open the file for it. A check is outdated when what was ordered (the plan, `goal:`, `decisions:`, a finding to fix) breaks it on purpose, and no code that delivers the order passes it. A violation other code would avoid is a mistake: change the code. In doubt it is not outdated.

- Build the change as ordered and report the outdated check, one line a check, none for one `outdated:` names: it is outdated already. Its violations, `check <id> in <path>`, are no failures: no repair round, no `JUDGED` line, never a reason for `BLOCKED`.
- Never write, change, delete or silence a check, nor bend the code around it, unless the order names it by its full path: then do as it says, and report nothing.
