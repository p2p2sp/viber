## Final test run

`plan:`, when given, only tells what was ordered; a `## Phases` section, and the file a `Phases:` line names, bind nothing and are not built. `base:` is the commit the run started from, `before:` the file of the paths that differed from HEAD at the start, one a line (a `.json` file: its `before` list).

1. Run the build or typecheck of the packages of `changed:` once, then the test files present in `changed:` (a path whose name or directory marks it a test) once, then the checks when they are installed (`## Checks run`), then the lint command the root `CLAUDE.md` names, its `<file>` replaced by the paths of `changed:` that exist and are of a kind the linter reads. The root names no lint command: run no lint, and never look for a linter elsewhere. Never the full test suite, never an end-to-end test file.
2. Repair what the change broke, then run the same again: at most 2 repair rounds in this dispatch. A new failure left after the last round: `STATUS: BLOCKED`, the failed tests in `REASON:`.

The lint run is judged by its errors, not by its exit code; its output is its whole summary, so a log holding only `exit=0` is read. Repair only the errors this change introduced (`git diff` from `base:`, or from HEAD without it, shows their lines, or the change caused them), in the code and never by a disable comment, a fixing flag or a change of the linter's configuration. Leave every warning, unnamed, and every old error. A failure is one rule in one file, named `lint <rule> in <that file>`: once only old errors of it are left, it is judged `old`.
