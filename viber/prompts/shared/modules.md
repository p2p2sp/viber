## Modules

- Use another module through its public entry, never its internals. Something missing there: extend the entry, never reach past it.
- A new dependency between modules runs the way those of the code already run, never closing an import cycle.
- A module this work adds hides a decision (a format, a rule, a protocol, a dependency) behind an entry smaller than its inside. Add none that only passes calls on, unless the codebase has that layer everywhere.
- Restructure no existing module for these rules.
