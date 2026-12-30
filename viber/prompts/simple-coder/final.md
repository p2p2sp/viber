## Final test run

`plan:`, when given, only tells what was ordered; a `## Phases` section, and the file a `Phases:` line names, bind nothing and are not built. `base:`, when given, is the commit the run started from, `before:` the file of the paths that differed from HEAD at the start, one a line (a `.json` file: its `before` list, beside its `started` time).

1. Run the build or typecheck of the packages of `changed:` once, then the test files present in `changed:` (a path whose name or directory marks it a test) once, then the static runs. Never the full test suite, never an end-to-end test file. The static runs, each only when the root `CLAUDE.md` names its command, never a tool you look for elsewhere:
   - `lint`: its `<file>` replaced by the paths of `changed:` that exist and are of a kind the linter reads.
   - `typecheck`: once, a command of one package once per package holding a path of `changed:`; not again when it was the build.
   - `analysis`: each command of the line on the whole repository, once; only errors that name a path of `changed:` count.
2. Repair what the change broke, then run the same again: at most 2 repair rounds in this dispatch. A new failure left after the last round: `STATUS: BLOCKED`, the failed tests in `REASON:`.

A static run is judged by its errors, not by its exit code; its output is its whole summary, so a log holding only `exit=0` is read. Repair only the errors this change introduced (`git diff` from `base:`, or from HEAD without it, shows their lines, or the change caused them), in the code and never by a disable comment, a fixing flag or a change of the tool's configuration. Leave every warning, unnamed, and every old error. A failure is one rule in one file, named `<run> <rule> in <that file>`, `<run>` one of `lint`, `typecheck`, `analysis`: once only old errors of it are left, it is judged `old`.
