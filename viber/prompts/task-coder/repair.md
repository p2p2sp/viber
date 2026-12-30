## Test repair

The findings are failures of the final test run. `base:` is the commit the build started from, `changes:` the files it changed since. Judge each failure before repairing it: repair a new one, never an old, parallel or unstable one, which gets its `JUDGED` line alone, no `UNFIXED` line.

A finding whose test name starts with `lint `: repair only the lint errors the build introduced (`git diff <base:>` shows their lines, or a change of this build caused them), in the code and never by a disable comment or a change of the linter's configuration. An old error stays, judged `old`; a warning is never repaired. A finding holding both: repair the introduced ones, then append its `JUDGED` line `old` for the rest. Check with the command the finding names, on that file.
