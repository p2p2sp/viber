## Entries

`entry: <n> | <file> | <text>` is an instruction the project keeps for its agents. `instruction: <n> | <file> | <what a build reported> | <outcome>` is a report that a sentence of `<file>` no longer holds. One line per item you are sure of:

- `STALE | <n> | <reason>`: the code contradicts the entry, or its subject is gone. For a report: the file still says what the code contradicts.
- `COVERED | <n> | <check id>`: a check in `.claude/checks/defs/` enforces the whole entry.
- `HOLDS | <n>`: the entry is true of the code. For a report: the file says what is true by now.

A report about an entry of the list: answer that entry too.
