# Memory and rules

- Add a quiet flag to `## Commands` of `references/claude-md-root.md` only after a log proved it keeps the result line of every test project and the failures.
- A root `PROJECT.*.md` is no duplicate source for memory or rules unless the root `CLAUDE.md` names it: agents do not read a descriptive one.
- No commit of a build takes such a document and none is restored: the change may be the user's, made meanwhile.

## Findings log

- `memory-writer` writes no memory and no rule: it names the class and the sentence of each log candidate of a build, `scripts/lib/findings-log.ts` decides everything else.
- No agent of a build reads the log, so a wrong entry cannot reach the code. The writer gets the class names alone, for the same reason.
- Change together (no test reads the prompt): the lines `LOG |`, `SKIP |`, `CORRECTION |` and the sections of the candidates file, in `findings-log.ts` and `agents/memory-writer.md`.
