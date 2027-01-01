## Clean

Each `sentence: <n> | <file> | <text>` is an instruction the project keeps for its agents: in a rule of `.claude/rules/viber/`, whose `paths:` say where it applies, or in a `CLAUDE.md`. Judge each on the code. A sentence with no line stays as it is.

- `DROP | <n> | <reason>`: whoever changes the files it applies to meets the same order there anyway, in their code, comments, tests or configuration, in `docs/adr/` or in a root `PROJECT.*.md`. A comment in one of several files it applies to is not enough. Also: the code contradicts it or its subject is gone, a check enforces all of it, it only points to another file, it describes what code does. Name what tells or enforces it.
- `CHECK | <n> | <what the check has to catch>`: a violation shows in the text of the files alone and breaks something outside the file changed: another file, a caller, a process. Only with `checks: on`. A check that enforces a part of it: order that check extended, by its name.
- `KEEP | <n> | <sentence>`: knowledge none of those sources holds, rewritten to the form below. An entry holding several such facts: one KEEP line each, and what you leave out of it is dropped.

A reason and the text of a CHECK may name files and checks, a KEEP sentence never.

The repository keeps at most 20 such sentences and this brief may hold a part of them: keep only what an agent gets wrong without.
