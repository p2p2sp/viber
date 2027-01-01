# Memory

- Add a quiet flag to `## Commands` of `references/claude-md-root.md` only after a log proved it keeps the result line of every test project and the failures.
- No commit of a build takes a root `PROJECT.*.md` and none is restored: the change may be the user's, made meanwhile.

## Findings log

- `memory-writer` writes no memory and no rule: it names the class and the sentence of each log candidate of a build, `scripts/lib/findings-log.ts` decides everything else.
- No agent of a build reads the log, so a wrong entry cannot reach the code. The writer gets the class names alone, for the same reason, those of settled classes too: a class that comes back has to take its old name, or no recurrence is ever seen.
- Change together (no test reads the prompt): the lines `LOG |`, `SKIP |`, `CORRECTION |`, `CRITICAL |` and the sections of the candidates file, in `findings-log.ts` and `agents/memory-writer.md`.

## The memory skill

- An open defect never leaves the log because its class was settled: a check for the class does not fix the bug that stands.
- The refuter is told the sentence, its place and its basis only: told the evidence, it confirms it.
- A convention becomes prose only after the check-writer refused its check (`uncheckable`): the analyst's word that no check is possible is not enough.
- Decisions lie in a file per run, merged by the next run: one shared file would conflict between branches. A run saves only the subjects it decided on (`changed`) and takes every other from the disk: a snapshot from `start` would erase what another session decided meanwhile.
- Every write and removal of a user's file asks `writable`: the questions are answered minutes after `start`, and the user may have changed the file between.
- The limit is judged before anything is removed for a new entry: an entry taken out for one that cannot come in is lost.
- Rejected: the skill rewriting a sentence that did not help. A class back after its entry gets a check or loses the entry, never a longer one.
- Change together (no test reads the prompts): the note lines of `prompts/memory-analyst/*.md` and `agents/memory-refuter.md` with `skills/memory/scripts/lib/memory-{review,clean,run}.ts`; `covers:`, `refused:`, `linter:` of `prompts/check-writer/candidates.md` with `memory-checks.ts`.
