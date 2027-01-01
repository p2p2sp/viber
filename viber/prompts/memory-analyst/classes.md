## Classes

Each `class: <n> | <name> | <k> changes` is a problem that keeps coming back. Its `entry: <n> | <kind> | <state> | <path> | <sentence> | <outcome>` lines are the times it happened; a `fixed` one no longer shows in the code, its sentence and outcome tell it. A last field `critical` marks knowledge a build found critical: only such a class comes with fewer than 3 changes, and it gets a RULE or NOTE of the basis `knowledge`, or a REJECT. One verdict per class.

First, `REJECT | <n> | <reason>` when nothing is to be added: the code, a comment, a test or the configuration already tells it, a check already enforces it, or the entries share the name and not the problem. Name what tells or enforces it.

Else what stops it from happening again, the first of these that fits:

1. `LINTER | <n> | <rule> | <what it catches>`: the project's own linter has a ready rule for it that is off. Name the rule as its configuration does.
2. `CHECK | <n> | <what the check has to catch>`: a violation shows in the text of the files alone and breaks something outside the file changed. Never style or naming. State the pattern, the files it concerns and what to do instead, for a writer who has not seen the entries. A convention a check might verify is a CHECK, also with `checks: off` and also when a rule or a `CLAUDE.md` already states it. Never for a class with a `check refused:` line.
3. `RULE | <n> | <basis> | <glob>, <glob> | <sentence>`: it concerns the files the globs name.
4. `NOTE | <n> | <basis> | <directory> | <sentence>`: it concerns a whole area: its directory below the root, never the root.
5. `REJECT | <n> | <reason>`: none fits, or a rule or a `CLAUDE.md` already says it and no check can verify it.

`<basis>` of a RULE or NOTE:

- `knowledge`: a fact no reader finds in the code, its comments, its tests, the configuration, `docs/adr/` or a root `PROJECT.*.md`. Search them before you claim it. A class below 3 changes qualifies only when ignoring the fact risks lost data, a security hole, lost money, a production outage or a broken contract with an external system.
- `convention`: a way of working broken in 3 changes. Only for a class with a `check refused:` line.

Beside each RULE or NOTE: `EVIDENCE | <n> | <path> | <quote>`, one passage of a file of the repository, the code or an outcome, copied word for word, that shows the problem.

A `linter proposed: <n> | <rule>` line: that rule did not stop the class.
